// Llena las 5 plantillas oficiales con datos de ejemplo (sin servicios ni BD), vuelve a leer cada Excel y
// comprueba que cada dato quedó en su celda y que la plantilla se conserva (logo, pie oficial, combinaciones, área
// de impresión). Si hay LibreOffice, también convierte a PDF. Deja los archivos en salida/.
// Uso: npm run probar:documentos
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ExcelJS from 'exceljs'

process.env.JWT_PUBLIC_KEY_PATH ??= 'sin-usar'
process.env.API_URL_ACADEMY ??= 'http://sin-usar'
const { env } = await import('../src/configuraciones/env.js')
const { generarXlsx, nombreArchivo } = await import('../src/servicios/documentos.js')
const { xlsxAPdf } = await import('../src/documentos/convertir.js')
const { ejemploImprimible } = await import('./ejemplo-imprimible.js')

const SALIDA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'salida')
fs.mkdirSync(SALIDA, { recursive: true })
let ok = 0, mal = 0
const check = (n, c, extra = '') => { if (c) { ok++; console.log(`  ✔ ${n}`) } else { mal++; console.log(`  ✘ ${n} ${extra}`) } }
const usuario = { id_cat_user: 17, rol: 'ENLACE_DUAL' }

async function leer(buf) { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf); return wb }
const v = (ws, dir) => { const x = ws.getCell(dir).value; return x === null || x === undefined ? '' : typeof x === 'object' && x.richText ? x.richText.map((t) => t.text).join('') : x }
const tiene = (ws, rango) => Object.values(ws._merges).some((m) => m.range === rango || m.model && `${m.tl}:${m.br}` === rango)
const fila = (ws, col, re) => { for (let r = 1; r <= ws.rowCount; r++) if (re.test(String(v(ws, `${col}${r}`)))) return r; return -1 }
function comunes(wb, clave, codigo) {
  for (const ws of wb.worksheets) {
    if (ws.getImages().length !== 1 || !String(ws.headerFooter.oddFooter).includes(codigo) || !/huella [0-9a-f]{12}/.test(ws.headerFooter.oddHeader ?? '')) return false
  }
  return !wb.worksheets.some((w) => /Números|Llenado/.test(w.name))
}
const tieneLO = fs.existsSync(env.SOFFICE_PATH) || env.SOFFICE_PATH === 'soffice'

async function generar(clave, opciones) {
  const imp = ejemploImprimible(clave, opciones)
  const buf = await generarXlsx(imp, usuario)
  if (!opciones) fs.writeFileSync(path.join(SALIDA, nombreArchivo(imp, 'xlsx').ascii), buf)
  return { imp, buf, wb: await leer(buf) }
}

console.log('— K · Plan de Formación')
{
  const { wb } = await generar('K')
  const ws = wb.worksheets[0]
  check('solo la hoja Formato, con logo, pie oficial y referencia de generación', comunes(wb, 'K', 'FOR-GSE-SAC-01-K'))
  check('(1) lugar y fecha como el instructivo', v(ws, 'A5') === 'Tecámac, Estado de México a 07 de septiembre de 2026', v(ws, 'A5'))
  check('(2)-(9) datos generales en sus celdas', v(ws, 'E8') === 'Sistema de inventarios en la nube' && v(ws, 'E10').startsWith('Soluciones Digitales') &&
    v(ws, 'E12') === 'Universidad Tecnológica de Tecámac' && v(ws, 'D16') === 1 && v(ws, 'H16') === 1 && v(ws, 'E18') === '3 cuatrimestres')
  check('(11)-(13) competencias ordenadas, con asignatura / nivel', v(ws, 'A28') === '2' && v(ws, 'K28') === 'Habilidades Gerenciales / 7°' &&
    v(ws, 'A29') === '3' && v(ws, 'K29') === 'Bases de Datos en la Nube / 7°' && v(ws, 'K31') === 'Programación Móvil Avanzada / 8°' && tiene(ws, 'B29:J31'), `${v(ws, 'A28')} ${v(ws, 'K28')} ${v(ws, 'K31')}`)
  const tit = fila(ws, 'A', /^SÉPTIMO CUATRIMESTRE/)
  const acts = [0, 1, 2, 3, 4].map((i) => v(ws, `B${tit + 2 + i}`))
  check('(14)-(15) las 5 actividades en el bloque del 7° (se agregaron renglones)', acts.every(Boolean) && tiene(ws, `B${tit + 6}:H${tit + 6}`), acts.join(' | '))
  const pond = [0, 1, 2, 3, 4].map((i) => Number(String(v(ws, `N${tit + 2 + i}`)).replace('%', '')))
  check('(18)-(19) lugar UE/IE y ponderación que suma 100 % en el cuatrimestre', pond.reduce((s, x) => s + x, 0) === 100 && [0, 1, 2, 3, 4].map((i) => v(ws, `M${tit + 2 + i}`)).includes('IE'), pond.join(','))
  const horas = fila(ws, 'A', /^Número de horas a la semana/)
  check('(20)-(21) horas a la semana y días de seguimiento', v(ws, `G${horas}`) === 30 && v(ws, `B${horas + 4}`) === '15' && v(ws, `E${horas + 4}`) === '14')
  const firmas = fila(ws, 'B', /^MENTOR \(A\) DE LA UNIDAD/)
  check('(22)-(25) firmas con grado en mayúsculas; responsables en blanco', v(ws, `B${firmas - 1}`) === 'ING. MÓNICA HERRERA LUGO' && v(ws, `H${firmas - 1}`) === 'MTRO. HÉCTOR SALGADO IBARRA' &&
    v(ws, `B${fila(ws, 'B', /^RESPONSABLE/) - 1}`) === '')
  check('el área de impresión crece con los renglones agregados', ws.pageSetup.printArea === 'A1:N121', ws.pageSetup.printArea)
}

console.log('— L · Plan de Rotación')
{
  const { wb } = await generar('L')
  const ws = wb.worksheets[0]
  check('plantilla conservada', comunes(wb, 'L', 'FOR-GSE-SAC-01-L'))
  check('datos generales, mentores con grado y puestos', v(ws, 'E8') === 'Daniela Ortiz Reyes' && v(ws, 'E12') === 'Plan de rotación en desarrollo de software' &&
    v(ws, 'E13') === 'Mtro. Héctor Salgado Ibarra' && v(ws, 'A23') === 'Desarrolladora junior' && v(ws, 'H24') === '8°')
}

console.log('— M · Puesto de Aprendizaje')
{
  const { wb } = await generar('M')
  check('una hoja por puesto, cada una con logo y pie', wb.worksheets.length === 2 && comunes(wb, 'M', 'FOR-GSE-SAC-01-M'), wb.worksheets.map((w) => w.name).join(','))
  check('cada hoja con su puesto', v(wb.worksheets[0], 'E10') === 'Desarrolladora junior' && v(wb.worksheets[1], 'E10') === 'Analista de pruebas' && v(wb.worksheets[0], 'J28') === 'Trabajo en equipo')
}

console.log('— Ñ · Reporte de Actividades')
{
  const { wb } = await generar('N')
  const ws = wb.worksheets[0]
  check('plantilla conservada', comunes(wb, 'N', 'FOR-GSE-SAC-01-Ñ'))
  check('(1)-(13) datos generales; periodo y teléfonos', v(ws, 'C6') === '1' && v(ws, 'L6') === '01 de septiembre de 2026 al 09 de octubre de 2026' &&
    v(ws, 'E12') === 'Ing. Mónica Herrera Lugo' && v(ws, 'L12') === '5550002222')
  check('(14)-(16) competencias del parcial con las asignaturas trabajadas', v(ws, 'A17') === '2' && v(ws, 'A18') === '3' &&
    v(ws, 'I18') === 'Bases de Datos en la Nube / 7°\nSeguridad Informática / 7°', JSON.stringify(v(ws, 'I18')))
  const m1 = fila(ws, 'A', /^MATRIZ DE EVALUACIÓN POR COMPETENCIA/)
  const m2 = fila(ws, 'A', /^MATRIZ DE EVALUACIÓN POR COMPETENCIA/) === m1 ? (() => { for (let r = m1 + 1; r <= ws.rowCount; r++) if (/^MATRIZ DE EVALUACIÓN POR COMPETENCIA/.test(v(ws, `A${r}`))) return r; return -1 })() : -1
  check('una matriz por competencia con actividades UE (2 matrices)', m2 > m1 && /^Actuar y dirigir/.test(v(ws, `C${m1 + 1}`)) && /^Desarrollar soluciones/.test(v(ws, `C${m2 + 1}`)), `${m1} ${m2}`)
  check('niveles con la escala del programa (2024: NA R B A E)', ['G', 'H', 'I', 'J', 'K'].map((c) => v(ws, `${c}${m1 + 3}`)).join(' ') === 'NA R B A E')
  check('(20)-(23) actividad con X en su nivel (B)', v(ws, `A${m1 + 4}`) === 'Coordinación del equipo de pruebas' && v(ws, `I${m1 + 4}`) === 'X' && v(ws, `J${m1 + 4}`) === '')
  const todo = Array.from({ length: ws.rowCount }, (_, i) => String(v(ws, `A${i + 1}`))).join('\n')
  check('la actividad IE no entra en las matrices ("exclusivamente actividades en la UE")', !todo.includes('Análisis de vulnerabilidades'))
  check('(24) nombre del Mentor con grado y fecha de evaluación', v(ws, `L${m2 + 4}`) === 'ING. MÓNICA HERRERA LUGO\n12 de octubre de 2026', JSON.stringify(v(ws, `L${m2 + 4}`)))
  const ret = fila(ws, 'A', /^RETROALIMENTACIÓN AL DESEMPEÑO/)
  const fin = fila(ws, 'A', /^ESTUDIANTE DUAL/)
  check('(25)-(29) retroalimentación, evidencias (URL como texto) y firmas', /^Cumple lo esperado/.test(v(ws, `A${ret + 1}`)) && v(ws, `K${ret + 1}`) === 'ING. MÓNICA HERRERA LUGO' &&
    v(ws, `A${fila(ws, 'A', /^EVIDENCIA GRÁFICA/) + 1}`) === 'https://ejemplo.invalid/foto1.jpg' && v(ws, `A${fin - 3}`) === 'DANIELA ORTIZ REYES' && v(ws, `G${fin - 3}`) === 'MTRO. HÉCTOR SALGADO IBARRA')
}

console.log('— O · Seguimiento y Evaluación')
{
  const { wb } = await generar('O')
  const ws = wb.worksheets[0]
  check('plantilla conservada', comunes(wb, 'O', 'FOR-GSE-SAC-01-O'))
  check('(7)-(13) periodo, cuatrimestre con letra, horario, apoyo y monto', v(ws, 'E10') === '01 de septiembre de 2026' && v(ws, 'E12') === 'séptimo' &&
    v(ws, 'K12') === 'Lunes a viernes de 09:00 a 15:00 horas' && v(ws, 'E13') === 'Apoyo económico y transporte' && v(ws, 'K13') === '$3,000.00', `${v(ws, 'K12')} ${v(ws, 'K13')}`)
  const inicios = []
  for (let r = 1; r <= ws.rowCount; r++) if (/^MATRIZ DE EVALUACIÓN DE LAS COMPETENCIAS/.test(v(ws, `A${r}`))) inicios.push(r)
  check('una matriz por competencia y parcial con actividades (4)', inicios.length === 4, inicios.join(','))
  const s2 = inicios[1]
  check('(18)-(19) competencia y periodo tomado del reporte Ñ del parcial', v(ws, `E${inicios[0] + 1}`) === '2' && v(ws, `K${s2 + 1}`) === '01 de septiembre de 2026 al 09 de octubre de 2026' &&
    v(ws, `K${inicios[3] + 1}`) === 'Parcial 3', `${v(ws, `K${s2 + 1}`)} | ${v(ws, `K${inicios[3] + 1}`)}`)
  check('(20)-(23) actividades UE e IE, ponderación en % y X solo en la calificada', v(ws, `E${s2 + 4}`) === 'UE' && v(ws, `E${s2 + 5}`) === 'IE' &&
    v(ws, `F${s2 + 4}`) === 0.5 && ws.getCell(`F${s2 + 4}`).numFmt === '0%' && v(ws, `L${s2 + 4}`) === 'X' && ['I', 'J', 'K', 'L', 'M'].every((c) => v(ws, `${c}${s2 + 5}`) === ''))
  const fp = fila(ws, 'A', /^FP/)
  check('(24)-(26) FP con los días capturados; FR y SD en blanco', v(ws, `B${fp}`) === '15' && v(ws, `B${fp + 1}`) === '' && v(ws, `B${fp + 2}`) === '')
  const cargo = fila(ws, 'A', /^MENTOR ACADÉMICO/)
  check('(27)-(31) retroalimentación final y firmas', /^Excelente/.test(v(ws, `A${fila(ws, 'A', /^RETROALIMENTACIÓN AL DESEMPEÑO/) + 1}`)) &&
    v(ws, `A${cargo - 1}`) === 'MTRO. HÉCTOR SALGADO IBARRA' && v(ws, `E${fila(ws, 'E', /^ESTUDIANTE DUAL/) - 1}`) === 'DANIELA ORTIZ REYES')
}

console.log('— casos límite')
for (const clave of ['K', 'L', 'M', 'N', 'O']) {
  let error = null
  try { await generar(clave, { vacio: true }) } catch (e) { error = e }
  check(`${clave} sin datos (sin mentores, actividades ni puestos) se genera con la plantilla en blanco`, !error, error?.message)
}
for (const clave of ['K', 'N', 'O']) {
  let error = null, wb
  try { ({ wb } = await generar(clave, { muchasActividades: true })) } catch (e) { error = e }
  // Ñ solo lleva las actividades UE del parcial; K y O todas las del cuatrimestre / parcial
  const imp = ejemploImprimible(clave, { muchasActividades: true })
  const esperadas = imp.actividades.filter((a) => clave === 'K' || (a.parcial === imp.formato.parcial || clave === 'O') && (clave !== 'N' || a.ambito_evaluacion === 'UE'))
  const textos = new Set()
  wb?.worksheets[0].eachRow((r) => r.eachCell((c) => typeof c.value === 'string' && textos.add(c.value.trim())))
  const faltan = esperadas.filter((a) => !textos.has(a.descripcion_actividad.trim())).length
  check(`${clave} con 45 actividades: agrega renglones sin encimar celdas combinadas`, !error && esperadas.length > 10 && faltan === 0, error?.message ?? `${faltan} de ${esperadas.length} sin escribir`)
}

console.log('— PDF con LibreOffice')
if (tieneLO) {
  for (const clave of ['K', 'N', 'O']) {
    const imp = ejemploImprimible(clave)
    let pdf = null, error = null
    try { pdf = await xlsxAPdf(await generarXlsx(imp, usuario)) } catch (e) { error = e }
    check(`${clave}: PDF convertido desde el Excel oficial`, pdf?.subarray(0, 5).toString() === '%PDF-', error?.message)
    if (pdf) fs.writeFileSync(path.join(SALIDA, nombreArchivo(imp, 'pdf').ascii), pdf)
  }
} else {
  console.log(`  (omitido: no se encontró LibreOffice en ${env.SOFFICE_PATH})`)
}

console.log(`\nArchivos en ${SALIDA}`)
console.log(`RESULTADO: ${ok} ok, ${mal} fallos`)
process.exit(mal ? 1 : 0)
