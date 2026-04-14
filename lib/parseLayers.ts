/**
 * Extracts layer names from a LibreDWG SVG output.
 *
 * LibreDWG's dwg2svg represents each DWG layer as a <g id="LAYERNAME"> or
 * <g id="layer-LAYERNAME"> element. This function collects all such IDs,
 * strips the "layer-" prefix if present, and deduplicates them.
 *
 * NOTE: If your DWG produces a different id format, adjust the regex here.
 */
export function parseLayers(svg: string): string[] {
  const pattern = /<g\s[^>]*id="([^"]+)"/g
  const seen = new Set<string>()
  let match: RegExpExecArray | null

  while ((match = pattern.exec(svg)) !== null) {
    const raw = match[1]
    const name = raw.startsWith('layer-') ? raw.slice(6) : raw
    seen.add(name)
  }

  return Array.from(seen)
}
