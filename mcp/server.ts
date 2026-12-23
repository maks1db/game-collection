import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'

import {
  getCatalogGame,
  getGameSchema,
  saveCatalogGame,
  saveGameSchema,
  validateCatalog,
} from './tools/catalog.js'
import { recordBgaSearch, recordBgaSearchSchema } from './tools/bga.js'
import { enrichBggGame, enrichBggGameSchema } from './tools/enrichment.js'
import {
  listImagesSchema,
  listRawImages,
  prepareImage,
  prepareImageSchema,
} from './tools/images.js'
import {
  getSourceGame,
  getSourceGameSchema,
  searchSource,
  searchSourceSchema,
} from './tools/sources.js'

const server = new McpServer({
  name: 'game-collection',
  version: '1.0.0',
})

server.registerTool(
  'list_raw_images',
  {
    description: 'Список JPG, PNG, WebP и AVIF в raw-images с размерами файлов',
    inputSchema: listImagesSchema,
  },
  async () => listRawImages(),
)

server.registerTool(
  'prepare_image',
  {
    description:
      'Возвращает изображение из raw-images как MCP image content. Поддерживает resize и crop для vision-LLM',
    inputSchema: prepareImageSchema,
  },
  async (args) => prepareImage(args),
)

server.registerTool(
  'search_source',
  {
    description:
      'Ищет игру или до 50 названий на Nastolio или Tesera; для BGG возвращает URL для ручного браузерного сценария',
    inputSchema: searchSourceSchema,
  },
  async (args) => searchSource(args),
)

server.registerTool(
  'get_source_game',
  {
    description:
      'Извлекает нормализованные сведения об игре со страницы Nastolio, Tesera или BGG. Не сохраняет каталог',
    inputSchema: getSourceGameSchema,
  },
  async (args) => getSourceGame(args),
)

server.registerTool(
  'enrich_bgg_game',
  {
    description:
      'Последовательно дополняет одну игру из BGG: механики, описание, рейтинг, время, возраст и сложность. При необходимости берёт ссылку BGG из Nastolio, ждёт ручной Cloudflare, не скачивает изображения и ставит bggEnrichedAt',
    inputSchema: enrichBggGameSchema,
  },
  async (args) => enrichBggGame(args),
)

server.registerTool(
  'record_bga_search',
  {
    description:
      'Сохраняет результат поиска одной игры на Board Game Arena: добавляет проверенную ссылку gamepanel в sources или только отметку bgaSearchedAt, если игра не найдена',
    inputSchema: recordBgaSearchSchema,
  },
  async (args) => recordBgaSearch(args),
)

server.registerTool(
  'get_catalog_game',
  {
    description: 'Возвращает существующую запись public/board-games по slug',
    inputSchema: getGameSchema,
  },
  async (args) => getCatalogGame(args),
)

server.registerTool(
  'save_game',
  {
    description:
      'Проверяет и сохраняет игру, скачивает изображения или читает их из raw-images, заменяет галерею по запросу и обновляет board-games/index.json. Не принимает cookie и пароли',
    inputSchema: saveGameSchema,
  },
  async (args) => saveCatalogGame(args),
)

server.registerTool(
  'validate_catalog',
  {
    description: 'Проверяет manifest, обязательные поля, ссылки и наличие локальных изображений',
    inputSchema: {},
  },
  async () => validateCatalog(),
)

server.registerPrompt(
  'import-board-games',
  {
    description: 'Переносимый сценарий импорта коллекции для любой MCP-совместимой vision-LLM',
    argsSchema: { images: z.string().optional() },
  },
  ({ images }) => ({
    messages: [
      {
        role: 'user' as const,
        content: {
          type: 'text' as const,
          text: `Импортируй настольные игры из raw-images${images ? ` (${images})` : ''}.
1. Вызови list_raw_images и prepare_image, распознай только читаемые названия, ничего не выдумывай.
2. Найди базовую игру через search_source на Nastolio и Tesera, проверь соответствие и вызови get_source_game.
3. Для BGG используй search_source и chrome-devtools. Если получен manual_browser_required, попроси пользователя пройти проверку вручную. Не запрашивай и не читай cookie, пароль, localStorage или заголовки авторизации.
4. Объедини подтверждённые поля, напиши краткое самостоятельное русское описание и вызови save_game со стабильным slug и importedFrom.
5. Вызови validate_catalog. Сообщи добавленные игры, источники, неопознанные изображения и отсутствующие поля.`,
        },
      },
    ],
  }),
)

async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error('game-collection MCP запущен')
}

process.on('uncaughtException', (error) => {
  console.error('game-collection MCP:', error)
})

main().catch((error) => {
  console.error('Не удалось запустить game-collection MCP:', error)
  process.exitCode = 1
})
