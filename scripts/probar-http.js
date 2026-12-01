// Pruebas HTTP de api-svc-docs contra un academy FALSO. Genera un par de llaves de prueba, levanta docs en
// PRUEBA_PORT (4093) y comprueba sesión, reenvío del token, errores de academy y la descarga de Excel y PDF.
// LibreOffice se sustituye por un soffice FALSO (verifica que recibe un .xlsx y deja un PDF mínimo); una segunda
// instancia sin LibreOffice comprueba que el PDF responde 503 y el Excel sigue funcionando.
// Uso: npm run probar:http
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import jwt from 'jsonwebtoken'
import { ejemploImprimible } from './ejemplo-imprimible.js'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'probar-docs-'))
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })
fs.writeFileSync(path.join(dir, 'pub.pem'), publicKey.export({ type: 'spki', format: 'pem' }))
// soffice falso: mismos argumentos que LibreOffice (--outdir dir entrada.xlsx)
const sofficeFalso = path.join(dir, 'soffice-falso.mjs')
fs.writeFileSync(sofficeFalso, `#!${process.execPath}
import fs from 'node:fs'
import path from 'node:path'
const a = process.argv.slice(2)
const out = a[a.indexOf('--outdir') + 1], entrada = a.at(-1)
if (!a.includes('--headless') || fs.readFileSync(entrada).subarray(0, 2).toString() !== 'PK') process.exit(3)
fs.writeFileSync(path.join(out, path.basename(entrada, '.xlsx') + '.pdf'), '%PDF-1.4 falso')
`, { mode: 0o755 })
const firmar = (claims, opts = {}, llave = privateKey) =>
  jwt.sign(claims, llave, { algorithm: 'RS256', issuer: 'api-svc-personal', audience: 'uttec-dual', expiresIn: '5m', ...opts })

// academy falso: /api/formatos/:id/imprimible. 600 → 403, 404 → 404, 503 → 503, 500 → 500, 700 → JSON sin formato
const recibidas = []
let caido = false
const academy = http.createServer((req, res) => {
  recibidas.push({ url: req.url, auth: req.headers.authorization, id: req.headers.idtrackingreq })
  const json = (s, c) => res.writeHead(s, { 'content-type': 'application/json' }).end(JSON.stringify(c))
  const m = /^\/api\/formatos\/(\d+)\/imprimible$/.exec(req.url)
  if (!m) return json(404, { error: 'Ruta no encontrada' })
  const id = Number(m[1])
  if (id === 600) return json(403, { error: 'No tienes relación con esta asignación' })
  if (id === 404) return json(404, { error: 'Formato no encontrado' })
  if (id === 503) return json(503, { error: 'El servicio de personal no está disponible' })
  if (id === 500) return json(500, { error: 'Error interno' })
  if (id === 700) return json(200, { cualquier: 'cosa' })
  const clave = { 1: 'K', 2: 'L', 3: 'M', 4: 'N', 5: 'O' }[id] ?? 'K'
  json(200, ejemploImprimible(clave))
})
await new Promise((r) => academy.listen(0, '127.0.0.1', r))

const PUERTO = Number(process.env.PRUEBA_PORT ?? 4093)
const BASE = `http://127.0.0.1:${PUERTO}/api`
const BASE_SIN_LO = `http://127.0.0.1:${PUERTO + 1}/api`
async function levantar(puerto, soffice) {
  const p = spawn(process.execPath, [fileURLToPath(new URL('../app.js', import.meta.url))], {
    env: {
      ...process.env, DOTENV_CONFIG_PATH: '/dev/null', PORT: String(puerto), JWT_PUBLIC_KEY_PATH: path.join(dir, 'pub.pem'),
      API_URL_ACADEMY: `http://127.0.0.1:${academy.address().port}/api`, TIMEOUT_ACADEMY_MS: '1500', NUM_REQ_MAX_API: '1000', SOFFICE_PATH: soffice,
    },
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  p.stderr.on('data', (t) => { if (!/\[convertir\]/.test(t)) process.stderr.write(t) }) // el 503 esperado del PDF no ensucia la salida
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`http://127.0.0.1:${puerto}/health`)).ok) break } catch {}
    await new Promise((r) => setTimeout(r, 100))
  }
  return p
}
const docs = await levantar(PUERTO, sofficeFalso)
const docsSinLO = await levantar(PUERTO + 1, path.join(dir, 'no-existe', 'soffice'))

let ok = 0, mal = 0
const check = (n, c, extra = '') => { if (c) { ok++; console.log(`  ✔ ${n}`) } else { mal++; console.log(`  ✘ ${n} ${extra}`) } }
async function pedir(ruta, token, headers = {}, base = BASE, cuerpo) {
  const r = await fetch(base + ruta, {
    method: cuerpo === undefined ? 'GET' : 'POST',
    headers: { ...headers, ...(token ? { authorization: `Bearer ${token}` } : {}), ...(cuerpo === undefined ? {} : { 'content-type': 'application/json' }) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  })
  const buf = Buffer.from(await r.arrayBuffer())
  let json = null
  try { json = JSON.parse(buf.toString()) } catch {}
  return { status: r.status, headers: r.headers, buf, json }
}
const st = (r, s) => [r.status === s, `(status ${r.status} ${r.json ? JSON.stringify(r.json) : ''})`]
const token = firmar({ id_persona: 5, rol: 'ALUMNO' }, { subject: '21' })

try {
  console.log('— sesión')
  let r = await pedir('/formatos/1/documento'); check('sin token → 401', ...st(r, 401))
  r = await pedir('/formatos/1/documento', 'basura'); check('token basura → 401', ...st(r, 401))
  r = await pedir('/formatos/1/documento', firmar({ rol: 'ALUMNO' }, { subject: '21', expiresIn: -5 })); check('token expirado → 401', ...st(r, 401))
  const otra = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey
  r = await pedir('/formatos/1/documento', firmar({ rol: 'ALUMNO' }, { subject: '21' }, otra)); check('firmado con otra llave → 401', ...st(r, 401))
  check('lo que no trae sesión no llega a academy', recibidas.length === 0, `(${recibidas.length})`)

  console.log('— validación')
  r = await pedir('/formatos/abc/documento', token); check('id no numérico → 400', ...st(r, 400))
  r = await pedir('/formatos/1/documento?tipo=docx', token); check('Word ya no se genera → 400', ...st(r, 400))
  r = await pedir('/formatos/1/documento?tipo=xls', token); check('tipo distinto de pdf/xlsx → 400', ...st(r, 400))

  console.log('— errores de academy')
  r = await pedir('/formatos/600/documento', token); check('academy dice 403 (sin relación) → 403 con su mensaje', r.status === 403 && /relación/.test(r.json?.error ?? ''), JSON.stringify(r.json))
  r = await pedir('/formatos/404/documento', token); check('formato inexistente → 404', ...st(r, 404))
  r = await pedir('/formatos/503/documento', token); check('academy no disponible (503) → 503', ...st(r, 503))
  r = await pedir('/formatos/500/documento', token); check('error interno de academy → 502', ...st(r, 502))
  r = await pedir('/formatos/700/documento', token); check('respuesta sin formato → 502', ...st(r, 502))

  console.log('— descarga')
  recibidas.length = 0
  r = await pedir('/formatos/4/documento', token, { idTrackingReq: 'rastreo-123' })
  check('PDF por omisión: 200 application/pdf', r.status === 200 && r.headers.get('content-type') === 'application/pdf' && r.buf.subarray(0, 5).toString() === '%PDF-', `(${r.status} ${r.headers.get('content-type')})`)
  check('Content-Disposition con nombre ASCII y UTF-8 (Ñ)', /filename="FOR-GSE-SAC-01-N_P1_20231005\.pdf"/.test(r.headers.get('content-disposition') ?? '') &&
    (r.headers.get('content-disposition') ?? '').includes(`filename*=UTF-8''${encodeURIComponent('FOR-GSE-SAC-01-Ñ_P1_20231005.pdf')}`), r.headers.get('content-disposition'))
  check('el token del usuario y el idTrackingReq llegan a academy', recibidas[0]?.auth === `Bearer ${token}` && recibidas[0]?.id === 'rastreo-123' && recibidas[0]?.url === '/api/formatos/4/imprimible', JSON.stringify(recibidas[0]))
  check('Cache-Control: no-store (el documento lleva datos personales)', r.headers.get('cache-control') === 'no-store')
  for (const [id, clave] of [[1, 'K'], [2, 'L'], [3, 'M'], [4, 'Ñ'], [5, 'O']]) {
    r = await pedir(`/formatos/${id}/documento?tipo=xlsx`, token)
    check(`Excel oficial del formato ${clave}: 200 y archivo .xlsx`, r.status === 200 && r.buf.subarray(0, 2).toString() === 'PK' &&
      (r.headers.get('content-type') ?? '').includes('spreadsheetml') && /\.xlsx"/.test(r.headers.get('content-disposition') ?? ''), `(${r.status})`)
  }
  r = await pedir('/formatos/1/documento?tipo=PDF', token); check('tipo sin distinguir mayúsculas', ...st(r, 200))

  console.log('— vista previa con lo que se está capturando')
  r = await pedir('/formatos/4/vista-previa', null, {}, BASE, { contenido: {} }); check('sin token → 401', ...st(r, 401))
  r = await pedir('/formatos/4/vista-previa', token, {}, BASE, { contenido: [1] }); check('contenido que no es objeto → 400', ...st(r, 400))
  r = await pedir('/formatos/4/vista-previa', token, {}, BASE, {}); check('sin contenido → 400', ...st(r, 400))
  r = await pedir('/formatos/600/vista-previa', token, {}, BASE, { contenido: {} }); check('academy decide quién la ve (403)', ...st(r, 403))
  recibidas.length = 0
  r = await pedir('/formatos/4/vista-previa', token, {}, BASE, { contenido: { marco_teorico: 'Texto sin guardar' } })
  check('PDF para mostrarse en la página (inline)', r.status === 200 && r.headers.get('content-type') === 'application/pdf' && r.buf.subarray(0, 5).toString() === '%PDF-' &&
    /^inline;/.test(r.headers.get('content-disposition') ?? ''), `(${r.status} ${r.headers.get('content-disposition')})`)
  check('pide a academy el formato con el token del usuario', recibidas[0]?.url === '/api/formatos/4/imprimible' && recibidas[0]?.auth === `Bearer ${token}`)

  console.log('— sin LibreOffice')
  r = await pedir('/formatos/1/documento', token, {}, BASE_SIN_LO)
  check('PDF → 503 que sugiere descargar el Excel', r.status === 503 && /Excel/.test(r.json?.error ?? ''), `(${r.status} ${JSON.stringify(r.json)})`)
  r = await pedir('/formatos/1/documento?tipo=xlsx', token, {}, BASE_SIN_LO); check('el Excel sigue saliendo', ...st(r, 200))

  console.log('— academy caído')
  await new Promise((res) => academy.close(res))
  caido = true
  r = await pedir('/formatos/1/documento', token); check('academy sin responder → 503', ...st(r, 503))

  console.log(`\nRESULTADO: ${ok} ok, ${mal} fallos`)
} finally {
  docs.kill()
  docsSinLO.kill()
  if (!caido) academy.close()
  fs.rmSync(dir, { recursive: true, force: true })
}
process.exit(mal ? 1 : 0)
