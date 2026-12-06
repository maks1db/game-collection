# Game Collection

## Распознавание фотографий через LM Studio

Запустите Local Server в LM Studio и загрузите vision-модель. Затем передайте команде изображение из `raw-images`:

```bash
npm run image:read -- raw-images/IMG_20261206_135707.jpg
```

По умолчанию используется API `http://127.0.0.1:1234/v1` и первая не embedding-модель из списка LM Studio. Модель лучше указать явно:

```bash
npm run image:read -- raw-images/IMG_20261206_135707.jpg --model qwen/qwen3.5-9b
```

Другой сервер и модель можно задать переменными `LM_STUDIO_URL` и `LM_STUDIO_MODEL`. Команда выводит названия, которые модель смогла прочитать на коробках; результат слабой модели нужно проверять по фотографии.

### Импорт распознанных игр в каталог

Команда `image:import` последовательно ищет каждую игру на Nastolio и при необходимости на Tesera, получает сведения и изображения, создаёт краткое русское описание через ту же модель и сохраняет результат в `public/board-games`:

```bash
npm run image:import -- raw-images/IMG_20261206_135707.jpg --model qwen/qwen3.5-9b
```

Сначала рекомендуется выполнить проверку без изменения каталога:

```bash
npm run image:import -- raw-images/IMG_20261206_135707.jpg --dry-run
```

Импорт отсекает результаты, похожие на дополнения, пропускает неоднозначные совпадения, не объединяет издания с разными годами и сохраняет существующие описания при повторном запуске. BGG отдельно не запрашивается: используются рейтинги и ссылки BGG, уже опубликованные на Nastolio или Tesera. После импорта автоматически запускается проверка каталога, а итоговый JSON содержит сохранённые игры, пропущенные названия и предупреждения.

## React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
