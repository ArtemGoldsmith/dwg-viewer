/**
 * @jest-environment node
 */
import { parseLayers } from '@/lib/parseLayers'

describe('parseLayers', () => {
  it('returns empty array for SVG with no <g id> elements', () => {
    expect(parseLayers('<svg><rect/></svg>')).toEqual([])
  })

  it('extracts a single layer id', () => {
    const svg = '<svg><g id="WALLS"><line/></g></svg>'
    expect(parseLayers(svg)).toEqual(['WALLS'])
  })

  it('extracts multiple layer ids in order', () => {
    const svg = '<svg><g id="WALLS"><line/></g><g id="DOORS"><rect/></g></svg>'
    expect(parseLayers(svg)).toEqual(['WALLS', 'DOORS'])
  })

  it('strips "layer-" prefix if present', () => {
    const svg = '<svg><g id="layer-WALLS"><line/></g><g id="layer-DOORS"><rect/></g></svg>'
    expect(parseLayers(svg)).toEqual(['WALLS', 'DOORS'])
  })

  it('handles <g> tags with other attributes before id', () => {
    const svg = '<svg><g fill="none" stroke="red" id="ELECTRICAL"><path/></g></svg>'
    expect(parseLayers(svg)).toEqual(['ELECTRICAL'])
  })

  it('returns empty array for empty string', () => {
    expect(parseLayers('')).toEqual([])
  })

  it('deduplicates repeated ids', () => {
    const svg = '<svg><g id="WALLS"><line/></g><g id="WALLS"><line/></g></svg>'
    expect(parseLayers(svg)).toEqual(['WALLS'])
  })
})
