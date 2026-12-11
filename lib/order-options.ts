export function normalizeOptions(options?: unknown, presets?: unknown): string[] {
  if (!Array.isArray(options)) return []

  const unique = Array.from(
    new Set(
      options
        .filter((v): v is string => typeof v === 'string')
        .map((v) => v.trim())
        .filter(Boolean)
    )
  )

  if (!Array.isArray(presets) || presets.length === 0) {
    return unique
  }

  const orderMap = new Map<string, number>()
  presets.forEach((v, index) => {
    if (typeof v !== 'string') return
    const trimmed = v.trim()
    if (trimmed && !orderMap.has(trimmed)) {
      orderMap.set(trimmed, index)
    }
  })

  return unique.sort((a, b) => {
    const rankA = orderMap.get(a) ?? Number.MAX_SAFE_INTEGER
    const rankB = orderMap.get(b) ?? Number.MAX_SAFE_INTEGER
    return rankA - rankB
  })
}

export function formatOptionsInline(options?: unknown, presets?: unknown): string {
  return normalizeOptions(options, presets).join(' / ')
}
