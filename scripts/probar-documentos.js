// Genera los 5 formatos en Word y PDF con datos de ejemplo (sin servicios ni BD) y revisa su contenido.
// Deja los archivos en salida/ (ignorada por git) para revisarlos a mano.
// Uso: npm run probar:documentos
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

process.env.JWT_PUBLIC_KEY_PATH ??= 'sin-usar'
process.env.API_URL_ACADEMY ??= 'http://sin-usar'
const { mapear } = await import('../src/documentos/mappers/formatos.js')
const { renderizarDocx } = await import('../src/documentos/renderers/docx.js')
const { renderizarPdf } = await import('../src/documentos/renderers/pdf.js')
const { pieDocumento, nombreArchivo } = await import('../src/servicios/documentos.js')
const { ejemploImprimible } = await import('./ejemplo-imprimible.js')

const SALIDA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'salida')
fs.mkdirSync(SALIDA, { recursive: true })
let ok = 0, mal = 0
const check = (n, c, extra = '') => { if (c) { ok++; console.log(`  ✔ ${n}`) } else { mal++; console.log(`  ✘ ${n} ${extra}`) } }

// Texto de un .docx (word/document.xml) sin depender de unzip: lector mínimo de ZIP
function textoDocx(buf) {
  let i = 0
  const salida = []
  while ((i = buf.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), i)) !== -1) {
    const metodo = buf.readUInt16LE(i + 8), comp = buf.readUInt32LE(i + 18), lnom = buf.readUInt16LE(i + 26), lext = buf.readUInt16LE(i + 28)
    const nombre = buf.toString('utf8', i + 30, i + 30 + lnom)
    const datos = buf.subarray(i + 30 + lnom + lext, i + 30 + lnom + lext + comp)
    if (nombre.startsWith('word/') && nombre.endsWith('.xml')) salida.push((metodo === 8 ? zlib.inflateRawSync(datos) : datos).toString('utf8'))
    i += 30 + lnom + lext + comp
  }
  return salida.join(' ').replace(/<[^>]+>/g, '')
}
const paginasPdf = (buf) => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length

const usuario = { id_cat_user: 17, rol: 'ENLACE_DUAL' }
const ESPERADO = {
  K: ['PLAN DE FORMACIÓN DE EDUCACIÓN DUAL', 'SÉPTIMO CUATRIMESTRE', 'Diseño del modelo de datos', 'Mónica Herrera Lugo', 'DIRECTOR (A) DE LA DIVISIÓN', 'Universidad Tecnológica de Tecámac'],
  L: ['PLAN DE ROTACIÓN DE EDUCACIÓN DUAL', 'Plan de rotación en desarrollo de software', 'Analista de pruebas', 'Daniela Ortiz Reyes'],
  M: ['PUESTO DE APRENDIZAJE DE EDUCACIÓN DUAL', 'Desarrolladora junior', 'Analista de pruebas', 'Trabajo en equipo'],
  N: ['REPORTE DE ACTIVIDADES DEL ESTUDIANTE DE EDUCACIÓN DUAL', '1 de septiembre de 2026 al 9 de octubre de 2026', 'la evalúa la Institución Educativa', 'https://ejemplo.invalid/foto1.jpg', '5550002222', 'Cumple lo esperado'],
  O: ['SEGUIMIENTO Y EVALUACIÓN DEL ESTUDIANTE DE EDUCACIÓN DUAL', 'Parcial 2', '100 %', 'Excelente desempeño', '$3,000.00', 'DIRECTOR (A) DE DIVISIÓN ACADÉMICA'],
}

for (const clave of ['K', 'L', 'M', 'N', 'O']) {
  console.log(`— formato ${clave}`)
  const imp = ejemploImprimible(clave)
  const doc = mapear(imp)
  const pie = pieDocumento(imp, usuario, new Date('2026-12-01T18:00:00Z'))
  const docx = await renderizarDocx(doc, pie)
  const pdf = await renderizarPdf(doc, pie)
  const nombre = nombreArchivo(imp, 'pdf')
  fs.writeFileSync(path.join(SALIDA, nombreArchivo(imp, 'docx').ascii), docx)
  fs.writeFileSync(path.join(SALIDA, nombre.ascii), pdf)
  const txt = textoDocx(docx)
  const faltan = ESPERADO[clave].filter((e) => !txt.includes(e))
  check('docx válido con los datos del formato', docx.subarray(0, 2).toString() === 'PK' && faltan.length === 0, `(faltan: ${faltan.join(' | ')})`)
  check('pdf válido', pdf.subarray(0, 5).toString() === '%PDF-' && pdf.length > 2000)
  check('pie con referencia (§10.2): código, cuenta y huella', /Generado el .* por la cuenta #17 \(ENLACE_DUAL\)/.test(pie) && /Huella de los datos: [0-9a-f]{12}/.test(pie) && txt.includes('Huella de los datos'))
  if (clave === 'M') check('M: una hoja por puesto', doc.hojas.length === 2 && paginasPdf(pdf) >= 2, `(hojas ${doc.hojas.length}, páginas ${paginasPdf(pdf)})`)
  if (clave === 'N') {
    check('Ñ: nombre de archivo con código, parcial y matrícula (UTF-8 y ASCII)', nombre.utf8 === 'FOR-GSE-SAC-01-Ñ_P1_20231005.pdf' && nombre.ascii === 'FOR-GSE-SAC-01-N_P1_20231005.pdf', JSON.stringify(nombre))
    check('Ñ y O apaisados', doc.horizontal === true)
  }
}

console.log('— casos límite')
const largo = mapear(ejemploImprimible('O', { muchasActividades: true }))
const pdfLargo = await renderizarPdf(largo, 'pie')
check('45 actividades: el PDF salta de página sin romperse', paginasPdf(pdfLargo) >= 3, `(páginas ${paginasPdf(pdfLargo)})`)
for (const clave of ['K', 'L', 'M', 'N', 'O']) {
  const imp = ejemploImprimible(clave, { vacio: true })
  let error = null
  try { await renderizarPdf(mapear(imp), 'pie'); await renderizarDocx(mapear(imp), 'pie') } catch (e) { error = e }
  check(`${clave} sin datos (sin mentores, actividades ni puestos) se genera con espacios para llenar a mano`, !error, error?.message)
}
let sinMapper = null
try { mapear({ formato: { clave: 'Z' } }) } catch (e) { sinMapper = e }
check('formato desconocido → error claro', /sin mapper/.test(sinMapper?.message ?? ''))

console.log(`\nArchivos en ${SALIDA}`)
console.log(`RESULTADO: ${ok} ok, ${mal} fallos`)
process.exit(mal ? 1 : 0)
