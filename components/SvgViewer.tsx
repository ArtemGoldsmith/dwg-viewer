'use client'

import { useMemo, useState, useEffect, useRef } from 'react'

interface SvgViewerProps {
  svg: string
  activeLayer: string | null
}

export function SvgViewer({ svg, activeLayer }: SvgViewerProps) {
  const [scale, setScale] = useState(1)
  const containerRef = useRef<HTMLDivElement>(null)

  // Attach a non-passive wheel listener so e.preventDefault() actually prevents page scroll.
  // React's synthetic onWheel is passive in React 17+, which silently ignores preventDefault.
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const handler = (e: WheelEvent) => {
      e.preventDefault()
      setScale(prev => Math.min(Math.max(prev - e.deltaY * 0.001, 0.1), 10))
    }
    el.addEventListener('wheel', handler, { passive: false })
    return () => el.removeEventListener('wheel', handler)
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
      className="flex-1 bg-[#0d0d1a] overflow-hidden flex items-center justify-center relative"
    >
      <div
        style={{ transform: `scale(${scale})`, transformOrigin: 'center', transition: 'transform 0.1s' }}
        className="w-full h-full flex items-center justify-center p-8"
        dangerouslySetInnerHTML={{ __html: styledSvg }}
      />
      <span className="absolute bottom-3 right-4 text-[11px] text-gray-600 font-mono select-none">
        scroll to zoom
      </span>
    </div>
  )
}
