'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { LayerPanel } from '@/components/LayerPanel'
import { SvgViewer } from '@/components/SvgViewer'

interface ViewerData {
  svg: string
  layers: string[]
  filename: string
}

export default function ViewerPage() {
  const [data, setData] = useState<ViewerData | null>(null)
  const [activeLayer, setActiveLayer] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    const raw =
      localStorage.getItem('dwg-viewer-data') ??
      sessionStorage.getItem('dwg-viewer-data')

    if (!raw) {
      router.replace('/')
      return
    }

    try {
      setData(JSON.parse(raw))
    } catch {
      router.replace('/')
    }
  }, [router])

  if (!data) return null

  return (
    <div className="h-screen bg-gray-950 text-gray-100 flex flex-col overflow-hidden">
      {/* Top bar */}
      <header className="flex items-center gap-3 px-4 py-2.5 bg-[#1a1a2e] border-b border-[#2a2a3e] flex-shrink-0">
        <span className="text-sm font-mono text-gray-400 truncate">{data.filename}</span>
        <button
          onClick={() => router.push('/')}
          className="ml-auto text-xs px-3 py-1.5 border border-[#3a3a5e] rounded text-gray-400 hover:border-indigo-500 hover:text-indigo-400 transition-colors"
        >
          Upload new file
        </button>
      </header>

      {/* Main area */}
      <div className="flex flex-1 overflow-hidden">
        <LayerPanel
          layers={data.layers}
          activeLayer={activeLayer}
          onSelect={setActiveLayer}
        />
        <SvgViewer svg={data.svg} activeLayer={activeLayer} />
      </div>
    </div>
  )
}
