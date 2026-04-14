import { UploadZone } from '@/components/UploadZone'

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-950 text-gray-100 flex flex-col items-center justify-center p-8">
      <h1 className="text-2xl font-semibold text-gray-100 mb-2">DWG Layer Viewer</h1>
      <p className="text-gray-400 text-sm mb-10">Upload a .dwg file to explore its layers</p>
      <div className="w-full max-w-xl">
        <UploadZone />
      </div>
    </main>
  )
}
