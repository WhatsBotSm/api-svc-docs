import crypto from 'node:crypto'
import { xlsxAPdf } from '../documentos/convertir.js'
import { llenarFormato } from '../documentos/llenado/index.js'
import { obtenerImprimible } from '../funciones/academy/clienteAcademy.js'
import { HttpError } from '../funciones/utilerias/httpError.js'

const TIPOS = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
}

const fmtFechaHora = new Intl.DateTimeFormat('es-MX', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Mexico_City' })

// Referencia de cada generación (propuesta técnica §10.2, recomendado): fecha, quién lo pidió, estatus del formato
// y una huella de los datos (permite saber si dos impresiones salieron de los mismos datos).
export function referencia(imprimible, user, ahora = new Date()) {
  const f = imprimible.formato
  const huella = crypto.createHash('sha256').update(JSON.stringify(imprimible)).digest('hex').slice(0, 12)
  return `Generado el ${fmtFechaHora.format(ahora)} por la cuenta #${user.id_cat_user} (${user.rol}) · ` +
    `formato ${f.estatus}${f.estatus_evaluacion ? `, evaluación ${f.estatus_evaluacion}` : ''} · huella ${huella}`
}

// La referencia va en el encabezado de cada hoja (fuera del cuerpo del formato, que queda como el oficial) y en las
// propiedades del archivo. El pie oficial (versión, HOJA x DE y, código) no se toca.
function marcar(wb, ref, imprimible) {
  wb.creator = 'UTTEC-DUAL'
  wb.title = `${imprimible.formato.codigo} ${imprimible.formato.nombre ?? ''}`.trim()
  wb.description = ref
  for (const ws of wb.worksheets) ws.headerFooter.oddHeader = `&R&"Arial,Normal"&6${ref.replace(/&/g, '&&')}`
}

const ascii = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/Ñ/g, 'N').replace(/ñ/g, 'n').replace(/[^\w.-]+/g, '_')

export function nombreArchivo(imprimible, ext) {
  const f = imprimible.formato
  const base = `${f.codigo}${f.parcial ? `_P${f.parcial}` : ''}_${imprimible.asignacion?.matricula ?? f.id_rel}`
  return { utf8: `${base}.${ext}`, ascii: `${ascii(base)}.${ext}` }
}

export async function generarXlsx(imprimible, user, prefijo = '') {
  const wb = await llenarFormato(imprimible)
  marcar(wb, prefijo + referencia(imprimible, user), imprimible)
  return Buffer.from(await wb.xlsx.writeBuffer())
}

function idFormato(idTexto) {
  const id = typeof idTexto === 'string' && /^\d+$/.test(idTexto) ? Number(idTexto) : NaN
  if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, 'id de formato inválido')
  return id
}

// GET /formatos/:id/documento?tipo=pdf|xlsx
export async function generar(user, token, idTexto, tipoTexto = 'pdf', idTrackingReq) {
  const id = idFormato(idTexto)
  const tipo = String(tipoTexto).toLowerCase()
  if (!TIPOS[tipo]) throw new HttpError(400, 'tipo debe ser pdf o xlsx')

  const imprimible = await obtenerImprimible(id, token, idTrackingReq)
  const xlsx = await generarXlsx(imprimible, user)
  const contenido = tipo === 'pdf' ? await xlsxAPdf(xlsx, idTrackingReq) : xlsx
  return { contenido, contentType: TIPOS[tipo], nombre: nombreArchivo(imprimible, tipo) }
}

// POST /formatos/:id/vista-previa { contenido }: el PDF del formato oficial con lo que el usuario está capturando y
// aún no guarda. Solo se sustituye formato.contenido; lo demás (y si puede verlo) sale de academy como en la
// descarga. No se guarda nada, y el encabezado de cada hoja dice que es una vista previa.
export async function vistaPrevia(user, token, idTexto, cuerpo, idTrackingReq) {
  const id = idFormato(idTexto)
  const contenido = cuerpo?.contenido
  if (!contenido || typeof contenido !== 'object' || Array.isArray(contenido)) throw new HttpError(400, 'contenido debe ser un objeto')
  const imprimible = await obtenerImprimible(id, token, idTrackingReq)
  imprimible.formato = { ...imprimible.formato, contenido }
  const xlsx = await generarXlsx(imprimible, user, 'VISTA PREVIA, SIN GUARDAR · ')
  return { contenido: await xlsxAPdf(xlsx, idTrackingReq), contentType: TIPOS.pdf, nombre: nombreArchivo(imprimible, 'pdf') }
}
