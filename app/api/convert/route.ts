import { execFile } from 'child_process'
import { promisify } from 'util'
import { writeFile, readFile, unlink } from 'fs/promises'
import { randomUUID } from 'crypto'
import { join } from 'path'
import { tmpdir } from 'os'
import { parseLayers } from '@/lib/parseLayers'

const execFileAsync = promisify(execFile)

export async function POST(request: Request) {
  let inputPath: string | null = null
  let outputPath: string | null = null

  try {
    const formData = await request.formData()
    const file = formData.get('file')

    if (!file || !(file instanceof File)) {
      return Response.json({ error: 'No file provided' }, { status: 400 })
    }

    if (!file.name.toLowerCase().endsWith('.dwg')) {
      return Response.json(
        { error: 'Invalid file type. Only .dwg files are accepted.' },
        { status: 400 }
      )
    }

    const id = randomUUID()
    inputPath = join(tmpdir(), `${id}.dwg`)
    outputPath = join(tmpdir(), `${id}.svg`)

    const buffer = Buffer.from(await file.arrayBuffer())
    await writeFile(inputPath, buffer)

    await execFileAsync('dwg2svg', [inputPath, '-o', outputPath])

    const svg = await readFile(outputPath, 'utf-8')
    const layers = parseLayers(svg)

    return Response.json({ svg, layers, filename: file.name })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Conversion failed'

    if (
      message.includes('ENOENT') ||
      message.includes('not found') ||
      message.includes('dwg2svg')
    ) {
      return Response.json(
        { error: 'dwg2svg not found. Install LibreDWG: brew install libredwg' },
        { status: 500 }
      )
    }

    return Response.json({ error: message }, { status: 500 })
  } finally {
    if (inputPath) await unlink(inputPath).catch(() => {})
    if (outputPath) await unlink(outputPath).catch(() => {})
  }
}
