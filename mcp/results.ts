export function jsonResult(value: Record<string, unknown>) {
  const text = JSON.stringify(value, null, 2)
  return {
    content: [{ type: 'text' as const, text }],
    structuredContent: value,
  }
}

export function errorResult(error: unknown) {
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: error instanceof Error ? error.message : 'Неизвестная ошибка MCP-инструмента',
      },
    ],
  }
}
