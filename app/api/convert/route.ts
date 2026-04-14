import { execFile } from 'child_process'
import { promisify } from 'util'
import { writeFile, readFile, unlink } from 'fs/promises'
import { randomUUID } from 'crypto'
import { join } from 'path'
import { tmpdir, homedir } from 'os'
import { dxfToSvg } from '@/lib/dxfToSvg'

const execFileAsync = promisify(execFile)
const MAX_FILE_BYTES = 50 * 1024 * 1024 // 50 MB
const DWG2DXF_BIN = join(homedir(), '.local', 'bin', 'dwg2dxf')

export async function POST(request: Request) {
  let inputPath: string | null = null
  let dxfPath: string | null = null

  try {
    const formData = await request.formData()
    const file = formData.get('file')

    // `File` is not available as a global in the Node.js App Router runtime;
    // check for the shape of the value instead.
    if (!file || typeof (file as { arrayBuffer?: unknown }).arrayBuffer !== 'function') {
      return Response.json({ error: 'No file provided' }, { status: 400 })
    }
    const uploadedFile = file as File

    if (!uploadedFile.name.toLowerCase().endsWith('.dwg')) {
      return Response.json(
        { error: 'Invalid file type. Only .dwg files are accepted.' },
        { status: 400 }
      )
    }

    if (uploadedFile.size > MAX_FILE_BYTES) {
      return Response.json({ error: 'File too large (max 50 MB)' }, { status: 413 })
    }

    const id = randomUUID()
    inputPath = join(tmpdir(), `${id}.dwg`)
    dxfPath = join(tmpdir(), `${id}.dxf`)

    const buffer = Buffer.from(await uploadedFile.arrayBuffer())
    await writeFile(inputPath, buffer)

    // Step 1: DWG → DXF (preserves layer information)
    // dwg2dxf emits ~1.7 MB of warnings to stderr for this file format; ignore them.
    await execFileAsync(DWG2DXF_BIN, [inputPath, '-o', dxfPath, '-y'], {
      maxBuffer: 10 * 1024 * 1024,
    })

    // Step 2: DXF → layer-grouped SVG
    const dxfContent = await readFile(dxfPath, 'utf-8')
    const { svg, layers } = dxfToSvg(dxfContent)

    if (!svg) {
      return Response.json({ error: 'Conversion produced no output' }, { status: 500 })
    }

    return Response.json({ svg, layers, filename: uploadedFile.name })
  } catch (err: unknown) {
    const nodeErr = err instanceof Error ? (err as NodeJS.ErrnoException) : null

    if (nodeErr?.code === 'ENOENT' && nodeErr?.path === DWG2DXF_BIN) {
      return Response.json(
        { error: 'dwg2dxf not found. Install LibreDWG 0.13+: brew install libredwg' },
        { status: 500 }
      )
    }

    const errStderr = nodeErr && 'stderr' in nodeErr ? (nodeErr as { stderr?: string }).stderr : undefined
    if (errStderr) console.error('[convert] dwg2dxf stderr:', (errStderr as string).slice(0, 500))
    else if (nodeErr) console.error('[convert] error:', nodeErr.message?.slice(0, 300))

    return Response.json({ error: 'Conversion failed' }, { status: 500 })
  } finally {
    if (inputPath) await unlink(inputPath).catch(() => {})
    if (dxfPath) await unlink(dxfPath).catch(() => {})
  }
}
