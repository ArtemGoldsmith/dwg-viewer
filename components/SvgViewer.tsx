'use client'

import { useMemo, useState, useCallback } from 'react'

interface SvgViewerProps {
  svg: string
  activeLayer: string | null
}

export function SvgViewer({ svg, activeLayer }: SvgViewerProps) {
  const [scale, setScale] = useState(1)

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault()
    setScale(prev => Math.min(Math.max(prev - e.deltaY * 0.001, 0.1), 10))
  }, [])

  const styledSvg = useMemo(() => {
    if (!svg) return ''
    if (!activeLayer) return svg

    const style =
      `<style>g[id]{opacity:0.1;transition:opacity 0.2s}` +
      `g[id="${activeLayer}"]{opacity:1}</style>`

    return svg.replace(/(<svg[^>]*>)/, `$1${style}`)
  }, [svg, activeLayer])

  if (!styledSvg) return null

  return (
    <div
      className="flex-1 bg-[#0d0d1a] overflow-hidden flex items-center justify-center relative"
      onWheel={handleWheel}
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
