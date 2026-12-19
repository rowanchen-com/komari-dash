const defaultDescriptions = new Set([
  "A simple server monitor tool.",
  "Komari Monitor, a simple server monitoring tool.",
])

export function resolveSiteDescription(description: string | undefined, localizedDefault: string): string {
  const value = description?.trim()
  return !value || defaultDescriptions.has(value) ? localizedDefault : value
}
