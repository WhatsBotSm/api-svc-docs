// Excel → PDF con LibreOffice sin pantalla. El PDF sale del mismo Excel oficial llenado, así que es idéntico al
// formato real (escala de impresión, logo, pie "HOJA x DE y").
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { env } from '../configuraciones/env.js'
import { HttpError } from '../funciones/utilerias/httpError.js'

// Cupo de conversiones simultáneas: cada una levanta un proceso de LibreOffice
let enCurso = 0
const espera = []
async function turno() {
  if (enCurso < env.PDF_CONCURRENCIA) { enCurso++; return }
  await new Promise((r) => espera.push(r))
  enCurso++
}
function liberar() {
  enCurso--
  espera.shift()?.()
}

export async function xlsxAPdf(xlsx, idTrackingReq) {
  await turno()
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'docs-pdf-'))
  try {
    const entrada = path.join(dir, 'formato.xlsx')
    await fs.writeFile(entrada, xlsx)
    // Perfil propio por conversión: dos conversiones a la vez no se estorban
    const perfil = pathToFileURL(path.join(dir, 'perfil')).href
    await new Promise((resolver, rechazar) => {
      const p = spawn(env.SOFFICE_PATH, [`-env:UserInstallation=${perfil}`, '--headless', '--norestore', '--nolockcheck',
        '--convert-to', 'pdf', '--outdir', dir, entrada], { stdio: ['ignore', 'ignore', 'pipe'] })
      let error = ''
      p.stderr.on('data', (t) => { error += t })
      const reloj = setTimeout(() => { p.kill('SIGKILL'); rechazar(new Error('timeout')) }, env.PDF_TIMEOUT_MS)
      p.on('error', (e) => { clearTimeout(reloj); rechazar(e) })
      p.on('close', (codigo) => { clearTimeout(reloj); codigo === 0 ? resolver() : rechazar(new Error(`soffice terminó con ${codigo}: ${error.slice(0, 300)}`)) })
    })
    return await fs.readFile(path.join(dir, 'formato.pdf'))
  } catch (e) {
    console.error(idTrackingReq ?? '-', '[convertir] Excel → PDF:', e.code === 'ENOENT' ? `no se encontró LibreOffice en ${env.SOFFICE_PATH}` : e.message)
    throw new HttpError(503, 'No se pudo generar el PDF en este momento; descarga el Excel o intenta de nuevo')
  } finally {
    liberar()
    await fs.rm(dir, { recursive: true, force: true })
  }
}
