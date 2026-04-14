'use client'

import { useMemo, useState, useEffect, useRef, useCallback } from 'react'

interface SvgViewerProps {
  svg: string
  activeLayer: string | null
}

export function SvgViewer({ svg, activeLayer }: SvgViewerProps) {
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null)

  // Non-passive wheel listener: zoom toward cursor position
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const handler = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      // Cursor position relative to container center
      const cx = e.clientX - rect.left - rect.width / 2
      const cy = e.clientY - rect.top - rect.height / 2
      setScale(prev => {
        const next = Math.min(Math.max(prev - e.deltaY * 0.003, 0.1), 20)
        // Adjust offset so the point under the cursor stays fixed
        const ratio = next / prev - 1
        setOffset(o => ({ x: o.x - cx * ratio, y: o.y - cy * ratio }))
        return next
      })
    }
    el.addEventListener('wheel', handler, { passive: false })
    return () => el.removeEventListener('wheel', handler)
  }, [])

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return
    dragRef.current = { startX: e.clientX, startY: e.clientY, originX: offset.x, originY: offset.y }
    setDragging(true)
    e.preventDefault()
  }, [offset])

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current) return
      setOffset({
        x: dragRef.current.originX + (e.clientX - dragRef.current.startX),
        y: dragRef.current.originY + (e.clientY - dragRef.current.startY),
      })
    }
    const onUp = () => {
      dragRef.current = null
      setDragging(false)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [])

  const styledSvg = useMemo(() => {
    if (!svg) return ''
    if (!activeLayer) return svg

    // CSS.escape prevents malformed layer names from injecting arbitrary CSS rules.
    const escaped = typeof CSS !== 'undefined' ? CSS.escape(activeLayer) : activeLayer.replace(/"/g, '\\"')
    const style =
      `<style>g[id]{opacity:0.1;transition:opacity 0.2s}` +
      `g[id="${escaped}"]{opacity:1}</style>`

    const result = svg.replace(/(<svg[^>]*>)/i, `$1${style}`)
    if (result === svg) {
      console.warn('SvgViewer: could not inject style — no <svg> opening tag found')
    }
    return result
  }, [svg, activeLayer])

  if (!styledSvg) return null

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      className="flex-1 bg-[#0d0d1a] overflow-hidden flex items-center justify-center relative"
      style={{ cursor: dragging ? 'grabbing' : 'grab' }}
    >
      <div
        style={{
          transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
          transformOrigin: 'center',
          transition: dragging ? 'none' : 'transform 0.1s',
        }}
        className="w-full h-full flex items-center justify-center p-8"
        dangerouslySetInnerHTML={{ __html: styledSvg }}
      />
      <span className="absolute bottom-3 right-4 text-[11px] text-gray-600 font-mono select-none">
        scroll to zoom · drag to pan
      </span>
    </div>
  )
}
