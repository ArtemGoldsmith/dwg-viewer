/**
 * DXF → SVG converter that groups entities by layer and resolves INSERT references.
 *
 * Handles: LINE, LWPOLYLINE, ARC, CIRCLE, SOLID, TEXT (direct + inside blocks).
 * INSERT entities are recursively expanded so block content appears in the drawing.
 * Layer "0" entities inside a block inherit the INSERT's layer (AutoCAD convention).
 */

type Pairs = [string, string][]

/** Parse DXF text into (groupCode, value) pairs.
 *  Handles LibreDWG's malformed MTEXT values that span real newlines. */
function parsePairs(dxf: string): Pairs {
  const lines = dxf.split(/\r?\n/)
  const pairs: Pairs = []
  let i = 0
  while (i < lines.length) {
    const codeLine = lines[i].trim()
    const code = parseInt(codeLine, 10)
    if (isNaN(code)) {
      if (pairs.length > 0) pairs[pairs.length - 1][1] += '\n' + lines[i]
      i++
      continue
    }
    pairs.push([codeLine, (lines[i + 1] ?? '').trim()])
    i += 2
  }
  return pairs
}

interface DxfEntity {
  type: string
  layer: string
  data: Record<string, string[]>
}

/** Parse one contiguous run of entity records from `pairs[start..end)`. */
function parseEntityRun(pairs: Pairs, start: number, end: number): DxfEntity[] {
  const entities: DxfEntity[] = []
  let cur: DxfEntity | null = null
  for (let j = start; j < end; j++) {
    const [code, val] = pairs[j]
    if (code === '0') {
      if (cur) entities.push(cur)
      cur = { type: val, layer: '0', data: {} }
    } else if (cur) {
      if (!cur.data[code]) cur.data[code] = []
      cur.data[code].push(val)
      if (code === '8') cur.layer = val
    }
  }
  if (cur) entities.push(cur)
  return entities
}

interface BlockDef {
  entities: DxfEntity[]
}

/** Parse the BLOCKS section and return a map of block-name → entity list.
 *  System blocks (*Model_Space, *Paper_Space, …) are included so INSERTs resolve. */
function parseBlocks(pairs: Pairs): Map<string, BlockDef> {
  const blocks = new Map<string, BlockDef>()
  let inBlocks = false
  let blockStart = -1
  let blockName = ''

  for (let i = 0; i < pairs.length; i++) {
    const [code, val] = pairs[i]

    if (code === '0' && val === 'SECTION') {
      if (pairs[i + 1]?.[0] === '2' && pairs[i + 1]?.[1] === 'BLOCKS') inBlocks = true
      continue
    }
    if (!inBlocks) continue
    if (code === '0' && val === 'ENDSEC') break

    if (code === '0' && val === 'BLOCK') {
      // Read block name (group code 2 is a few pairs ahead)
      let j = i + 2
      blockName = ''
      while (j < i + 20 && j < pairs.length) {
        if (pairs[j][0] === '2') { blockName = pairs[j][1]; break }
        j += 2
      }
      blockStart = i + 2
    }

    if (code === '0' && val === 'ENDBLK' && blockName && blockStart >= 0) {
      const entities = parseEntityRun(pairs, blockStart, i)
      blocks.set(blockName, { entities })
      blockStart = -1
      blockName = ''
    }
  }
  return blocks
}

/** Parse the ENTITIES section. */
function parseEntities(pairs: Pairs): DxfEntity[] {
  let start = -1, end = pairs.length
  for (let j = 0; j < pairs.length; j++) {
    if (pairs[j][0] === '0' && pairs[j][1] === 'SECTION' &&
        pairs[j + 1]?.[0] === '2' && pairs[j + 1]?.[1] === 'ENTITIES') {
      start = j + 2
    }
    if (start >= 0 && pairs[j][0] === '0' && pairs[j][1] === 'ENDSEC') {
      end = j; break
    }
  }
  if (start < 0) throw new Error('No ENTITIES section found in DXF')
  return parseEntityRun(pairs, start, end)
}

// ---------------------------------------------------------------------------
// INSERT resolution
// ---------------------------------------------------------------------------

/** Apply an INSERT transform (translate + rotate + uniform-ish scale) to a point. */
function transformPoint(
  x: number, y: number,
  ix: number, iy: number,
  sx: number, sy: number,
  cosA: number, sinA: number,
): [number, number] {
  return [
    ix + x * sx * cosA - y * sy * sinA,
    iy + x * sx * sinA + y * sy * cosA,
  ]
}

/** Deep-copy an entity and transform all of its geometry to world coordinates. */
function transformEntity(
  e: DxfEntity,
  ix: number, iy: number,
  sx: number, sy: number,
  cosA: number, sinA: number,
  insertLayer: string,
): DxfEntity {
  const d = e.data
  // Layer "0" inside a block inherits the INSERT's layer (AutoCAD convention)
  const layer = (e.layer === '0' || e.layer === '') ? insertLayer : e.layer

  function tp(xCode: string, yCode: string): [string, string] {
    const [nx, ny] = transformPoint(
      parseFloat(d[xCode]?.[0] ?? '0'),
      parseFloat(d[yCode]?.[0] ?? '0'),
      ix, iy, sx, sy, cosA, sinA,
    )
    return [String(nx), String(ny)]
  }

  // Start with a shallow copy of data, then override coordinate codes
  const nd: Record<string, string[]> = {}
  for (const k of Object.keys(d)) nd[k] = d[k].slice()

  switch (e.type) {
    case 'LINE': {
      const [x1, y1] = tp('10', '20'); const [x2, y2] = tp('11', '21')
      nd['10'] = [x1]; nd['20'] = [y1]; nd['11'] = [x2]; nd['21'] = [y2]
      break
    }
    case 'LWPOLYLINE': {
      const xs = (d['10'] ?? []).map(parseFloat)
      const ys = (d['20'] ?? []).map(parseFloat)
      const nxs: string[] = [], nys: string[] = []
      xs.forEach((x, k) => {
        const [nx, ny] = transformPoint(x, ys[k] ?? 0, ix, iy, sx, sy, cosA, sinA)
        nxs.push(String(nx)); nys.push(String(ny))
      })
      nd['10'] = nxs; nd['20'] = nys
      break
    }
    case 'ARC':
    case 'CIRCLE': {
      const [cx, cy] = tp('10', '20')
      nd['10'] = [cx]; nd['20'] = [cy]
      // Scale radius by x-scale (approximate for non-uniform scale)
      nd['40'] = [String(parseFloat(d['40']?.[0] ?? '1') * sx)]
      if (e.type === 'ARC' && (cosA !== 1 || sinA !== 0)) {
        const deg = Math.atan2(sinA, cosA) * 180 / Math.PI
        nd['50'] = [String((parseFloat(d['50']?.[0] ?? '0') + deg) % 360)]
        nd['51'] = [String((parseFloat(d['51']?.[0] ?? '360') + deg) % 360)]
      }
      break
    }
    case 'TEXT': {
      const [tx2, ty2] = tp('10', '20')
      nd['10'] = [tx2]; nd['20'] = [ty2]
      nd['40'] = [String(parseFloat(d['40']?.[0] ?? '1') * ((sx + sy) / 2))]
      break
    }
    case 'SOLID': {
      const pairs2: Array<[string, string]> = [['10','20'],['11','21'],['12','22'],['13','23']]
      for (const [xc, yc] of pairs2) {
        const [nx, ny] = tp(xc, yc); nd[xc] = [nx]; nd[yc] = [ny]
      }
      break
    }
    case 'INSERT': {
      // Transform the nested INSERT's insertion point
      const [nx, ny] = tp('10', '20')
      nd['10'] = [nx]; nd['20'] = [ny]
      break
    }
  }

  return { type: e.type, layer, data: nd }
}

const MAX_INSERT_DEPTH = 5

/** Recursively expand INSERT entities into their constituent geometry. */
function expandInserts(
  entities: DxfEntity[],
  blocks: Map<string, BlockDef>,
  depth: number,
): DxfEntity[] {
  const result: DxfEntity[] = []

  for (const e of entities) {
    if (e.type !== 'INSERT') {
      if (e.type !== 'SEQEND' && e.type !== 'ATTRIB') result.push(e)
      continue
    }

    if (depth >= MAX_INSERT_DEPTH) continue

    const blockName = e.data['2']?.[0]
    if (!blockName) continue
    const block = blocks.get(blockName)
    if (!block) continue

    const ix = parseFloat(e.data['10']?.[0] ?? '0')
    const iy = parseFloat(e.data['20']?.[0] ?? '0')
    const sx = parseFloat(e.data['41']?.[0] ?? '1') || 1
    const sy = parseFloat(e.data['42']?.[0] ?? '1') || 1
    const angle = parseFloat(e.data['50']?.[0] ?? '0') * Math.PI / 180
    const cosA = Math.cos(angle), sinA = Math.sin(angle)

    const transformed = block.entities.map(be =>
      transformEntity(be, ix, iy, sx, sy, cosA, sinA, e.layer)
    )
    result.push(...expandInserts(transformed, blocks, depth + 1))
  }

  return result
}

// ---------------------------------------------------------------------------
// SVG generation
// ---------------------------------------------------------------------------

function toFixed(n: number, d = 4): string { return n.toFixed(d) }

const HIDDEN_LAYERS = new Set(['Defpoints', 'DEFPOINTS'])

export function dxfToSvg(dxfContent: string): { svg: string; layers: string[] } {
  const pairs = parsePairs(dxfContent)

  const blocks = parseBlocks(pairs)
  const rawEntities = parseEntities(pairs)

  // Expand all INSERT references
  const entities = expandInserts(rawEntities, blocks, 0)
    .filter(e => !HIDDEN_LAYERS.has(e.layer))

  // --- Percentile bounding box to ignore stray outliers ---
  const allX: number[] = [], allY: number[] = []
  function sample(x: number, y: number) {
    if (isFinite(x)) allX.push(x)
    if (isFinite(y)) allY.push(y)
  }
  for (const e of entities) {
    switch (e.type) {
      case 'LINE':
        sample(parseFloat(e.data['10']?.[0] ?? '0'), parseFloat(e.data['20']?.[0] ?? '0'))
        sample(parseFloat(e.data['11']?.[0] ?? '0'), parseFloat(e.data['21']?.[0] ?? '0'))
        break
      case 'LWPOLYLINE': {
        const xs = (e.data['10'] ?? []).map(Number)
        const ys = (e.data['20'] ?? []).map(Number)
        xs.forEach((x, k) => sample(x, ys[k] ?? 0))
        break
      }
      case 'ARC': case 'CIRCLE': case 'TEXT':
        sample(parseFloat(e.data['10']?.[0] ?? '0'), parseFloat(e.data['20']?.[0] ?? '0'))
        break
    }
  }

  function percentile(arr: number[], p: number): number {
    if (arr.length === 0) return 0
    const sorted = arr.slice().sort((a, b) => a - b)
    return sorted[Math.floor((p / 100) * (sorted.length - 1))]
  }

  let minX = percentile(allX, 1), maxX = percentile(allX, 99)
  let minY = percentile(allY, 1), maxY = percentile(allY, 99)
  if (!isFinite(minX) || minX === maxX) { minX = 0; minY = 0; maxX = 100; maxY = 100 }

  const W = maxX - minX, H = maxY - minY
  const pad = Math.max(W, H) * 0.01

  const tx = (x: number) => toFixed(x - minX + pad)
  const ty = (y: number) => toFixed(maxY - y + pad)

  function deg2rad(d: number) { return d * Math.PI / 180 }
  function arcPathD(cx: number, cy: number, r: number, s: number, en: number): string {
    s = s % 360; en = en % 360
    if (en <= s) en += 360
    const large = (en - s) > 180 ? 1 : 0
    const x1 = cx + r * Math.cos(deg2rad(s)), y1 = cy + r * Math.sin(deg2rad(s))
    const x2 = cx + r * Math.cos(deg2rad(en)), y2 = cy + r * Math.sin(deg2rad(en))
    return `M ${tx(x1)},${ty(y1)} A ${toFixed(r)},${toFixed(r)} 0 ${large},0 ${tx(x2)},${ty(y2)}`
  }

  const sw = toFixed(Math.max(W, H) * 0.0003)
  const STROKE = `fill:none;stroke:#e2e8f0;stroke-width:${sw}`

  function toSvg(e: DxfEntity): string {
    switch (e.type) {
      case 'LINE': {
        const x1 = parseFloat(e.data['10']?.[0] ?? '0'), y1 = parseFloat(e.data['20']?.[0] ?? '0')
        const x2 = parseFloat(e.data['11']?.[0] ?? '0'), y2 = parseFloat(e.data['21']?.[0] ?? '0')
        return `<line x1="${tx(x1)}" y1="${ty(y1)}" x2="${tx(x2)}" y2="${ty(y2)}" style="${STROKE}"/>`
      }
      case 'LWPOLYLINE': {
        const xs = (e.data['10'] ?? []).map(Number), ys = (e.data['20'] ?? []).map(Number)
        const closed = (parseInt(e.data['70']?.[0] ?? '0') & 1) !== 0
        if (!xs.length) return ''
        let d = `M ${tx(xs[0])},${ty(ys[0])}`
        for (let k = 1; k < xs.length; k++) d += ` L ${tx(xs[k])},${ty(ys[k])}`
        return `<path d="${d}${closed ? ' Z' : ''}" style="${STROKE}"/>`
      }
      case 'ARC': {
        const cx = parseFloat(e.data['10']?.[0] ?? '0'), cy = parseFloat(e.data['20']?.[0] ?? '0')
        const r = parseFloat(e.data['40']?.[0] ?? '1')
        return `<path d="${arcPathD(cx, cy, r, parseFloat(e.data['50']?.[0] ?? '0'), parseFloat(e.data['51']?.[0] ?? '360'))}" style="${STROKE}"/>`
      }
      case 'CIRCLE': {
        const cx = parseFloat(e.data['10']?.[0] ?? '0'), cy = parseFloat(e.data['20']?.[0] ?? '0')
        return `<circle cx="${tx(cx)}" cy="${ty(cy)}" r="${toFixed(parseFloat(e.data['40']?.[0] ?? '1'))}" style="${STROKE}"/>`
      }
      case 'SOLID': {
        const pts = (['10','11','12','13'] as const).map((xc, k) => {
          const yc = ['20','21','22','23'][k] as string
          return `${tx(parseFloat(e.data[xc]?.[0] ?? '0'))},${ty(parseFloat(e.data[yc]?.[0] ?? '0'))}`
        })
        return `<polygon points="${pts.join(' ')}" style="fill:#e2e8f0;stroke:none"/>`
      }
      case 'TEXT': {
        const x = parseFloat(e.data['10']?.[0] ?? '0'), y = parseFloat(e.data['20']?.[0] ?? '0')
        const h = parseFloat(e.data['40']?.[0] ?? '1')
        const text = (e.data['1']?.[0] ?? '').replace(/[<>&"]/g, c =>
          ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c] ?? c))
        const rot = parseFloat(e.data['50']?.[0] ?? '0')
        const xform = rot !== 0 ? ` transform="rotate(${-rot} ${tx(x)} ${ty(y)})"` : ''
        return `<text x="${tx(x)}" y="${ty(y)}" font-size="${toFixed(h)}" fill="#e2e8f0"${xform}>${text}</text>`
      }
      default: return ''
    }
  }

  // Group by layer
  const byLayer = new Map<string, DxfEntity[]>()
  for (const e of entities) {
    if (!byLayer.has(e.layer)) byLayer.set(e.layer, [])
    byLayer.get(e.layer)!.push(e)
  }

  const vw = toFixed(W + 2 * pad), vh = toFixed(H + 2 * pad)
  const parts = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 ${vw} ${vh}">`,
  ]

  const layerNames: string[] = []
  Array.from(byLayer.entries()).forEach(([layer, ents]) => {
    const elems = ents.map(toSvg).filter(Boolean)
    if (!elems.length) return
    parts.push(`<g id="${layer.replace(/[<>&"]/g, '_')}">`, ...elems, `</g>`)
    layerNames.push(layer)
  })
  parts.push('</svg>')

  return { svg: parts.join('\n'), layers: layerNames.sort() }
}
