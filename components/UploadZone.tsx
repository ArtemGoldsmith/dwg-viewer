'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'

export function UploadZone() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith('.dwg')) {
        setError('Only .dwg files are supported')
        return
      }

      setLoading(true)
      setError(null)

      try {
        const formData = new FormData()
        formData.append('file', file)

        const res = await fetch('/api/convert', { method: 'POST', body: formData })
        const data = await res.json()

        if (!res.ok) throw new Error(data.error ?? 'Conversion failed')

        // Primary: localStorage (persists across tabs). Falls back to sessionStorage
        // if localStorage throws (private browsing, quota exceeded). The viewer page
        // reads localStorage ?? sessionStorage, so both paths are handled there.
        try {
          localStorage.setItem('dwg-viewer-data', JSON.stringify(data))
        } catch {
          sessionStorage.setItem('dwg-viewer-data', JSON.stringify(data))
        }

        router.push('/viewer')
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Conversion failed')
      } finally {
        setLoading(false)
      }
    },
    [router]
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      const file = e.dataTransfer.files[0]
      if (file) handleFile(file)
    },
    [handleFile]
  )

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) handleFile(file)
    },
    [handleFile]
  )

  return (
    <div
      onDrop={handleDrop}
      onDragOver={e => e.preventDefault()}
      className="border-2 border-dashed border-gray-600 rounded-xl p-20 text-center hover:border-indigo-500 transition-colors"
    >
      <input
        type="file"
        accept=".dwg"
        onChange={handleChange}
        className="hidden"
        id="dwg-file-input"
      />
      <label htmlFor="dwg-file-input" className="cursor-pointer block">
        {loading ? (
          <p className="text-gray-400 text-lg">Converting...</p>
        ) : (
          <>
            <p className="text-gray-200 text-xl">Drop your .dwg file here</p>
            <p className="text-gray-500 text-sm mt-2">or click to browse</p>
          </>
        )}
      </label>
      {error && <p className="text-red-400 mt-5 text-sm">{error}</p>}
    </div>
  )
}
