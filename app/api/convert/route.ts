import { execFile } from 'child_process'
import { promisify } from 'util'
import { writeFile, readFile, unlink } from 'fs/promises'
import { randomUUID } from 'crypto'
import { join } from 'path'
import { tmpdir } from 'os'
import { parseLayers } from '@/lib/parseLayers'

const execFileAsync = promisify(execFile)
const MAX_FILE_BYTES = 50 * 1024 * 1024 // 50 MB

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

    if (file.size > MAX_FILE_BYTES) {
      return Response.json({ error: 'File too large (max 50 MB)' }, { status: 413 })
    }

    const id = randomUUID()
    inputPath = join(tmpdir(), `${id}.dwg`)
    outputPath = join(tmpdir(), `${id}.svg`)

    const buffer = Buffer.from(await file.arrayBuffer())
    await writeFile(inputPath, buffer)

    await execFileAsync('dwg2svg', [inputPath, '-o', outputPath])

    const svg = await readFile(outputPath, 'utf-8').catch(() => null)
    if (!svg) {
      return Response.json({ error: 'Conversion produced no output' }, { status: 500 })
    }

    const layers = parseLayers(svg)

    return Response.json({ svg, layers, filename: file.name })
  } catch (err: unknown) {
    const nodeErr = err instanceof Error ? (err as NodeJS.ErrnoException) : null

    if (nodeErr?.code === 'ENOENT' && nodeErr?.path === 'dwg2svg') {
      return Response.json(
        { error: 'dwg2svg not found. Install LibreDWG: brew install libredwg' },
        { status: 500 }
      )
    }

    const stderr = nodeErr && 'stderr' in nodeErr ? (nodeErr as { stderr?: string }).stderr : undefined
    if (stderr) console.error('[convert] dwg2svg stderr:', stderr)

    return Response.json({ error: 'Conversion failed' }, { status: 500 })
  } finally {
    if (inputPath) await unlink(inputPath).catch(() => {})
    if (outputPath) await unlink(outputPath).catch(() => {})
  }
}
