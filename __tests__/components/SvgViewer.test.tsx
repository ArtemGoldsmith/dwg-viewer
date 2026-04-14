import { render } from '@testing-library/react'
import { SvgViewer } from '@/components/SvgViewer'

const svg = [
  '<svg viewBox="0 0 100 100">',
  '<g id="WALLS"><line x1="0" y1="0" x2="100" y2="0"/></g>',
  '<g id="DOORS"><rect x="10" y="10" width="20" height="20"/></g>',
  '</svg>',
].join('')

describe('SvgViewer', () => {
  it('renders the SVG into the DOM', () => {
    const { container } = render(<SvgViewer svg={svg} activeLayer={null} />)
    expect(container.querySelector('svg')).toBeInTheDocument()
    expect(container.querySelector('g#WALLS')).toBeInTheDocument()
    expect(container.querySelector('g#DOORS')).toBeInTheDocument()
  })

  it('does not inject a <style> tag when activeLayer is null', () => {
    const { container } = render(<SvgViewer svg={svg} activeLayer={null} />)
    expect(container.querySelector('style')).toBeNull()
  })

  it('injects a <style> tag when activeLayer is set', () => {
    const { container } = render(<SvgViewer svg={svg} activeLayer="WALLS" />)
    expect(container.querySelector('style')).not.toBeNull()
  })

  it('style dims all g[id] elements and highlights the active one', () => {
    const { container } = render(<SvgViewer svg={svg} activeLayer="WALLS" />)
    const style = container.querySelector('style')?.textContent ?? ''
    expect(style).toContain('g[id]')
    expect(style).toContain('opacity:0.1')
    expect(style).toContain('g[id="WALLS"]')
    expect(style).toContain('opacity:1')
  })

  it('updates the injected style when activeLayer changes', () => {
    const { container, rerender } = render(<SvgViewer svg={svg} activeLayer="WALLS" />)
    rerender(<SvgViewer svg={svg} activeLayer="DOORS" />)
    const style = container.querySelector('style')?.textContent ?? ''
    expect(style).toContain('g[id="DOORS"]')
    expect(style).not.toContain('g[id="WALLS"]{opacity:1')
  })

  it('renders nothing when svg is empty string', () => {
    const { container } = render(<SvgViewer svg="" activeLayer={null} />)
    expect(container.querySelector('svg')).toBeNull()
  })
})
