import crypto from 'node:crypto'
import { mapear } from '../documentos/mappers/formatos.js'
import { renderizarDocx } from '../documentos/renderers/docx.js'
import { renderizarPdf } from '../documentos/renderers/pdf.js'
import { obtenerImprimible } from '../funciones/academy/clienteAcademy.js'
import { HttpError } from '../funciones/utilerias/httpError.js'

const TIPOS = {
  pdf: { contentType: 'application/pdf', renderizar: renderizarPdf },
  docx: { contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', renderizar: renderizarDocx },
}

const fmtFechaHora = new Intl.DateTimeFormat('es-MX', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Mexico_City' })

// Referencia de cada generación (propuesta técnica §10.2, recomendado): fecha, quién lo pidió, versión del
// formato, su estatus y una huella de los datos con los que se generó (permite saber si dos impresiones
// salieron de los mismos datos).
export function pieDocumento(imprimible, user, ahora = new Date()) {
  const f = imprimible.formato
  const huella = crypto.createHash('sha256').update(JSON.stringify(imprimible)).digest('hex').slice(0, 12)
  return [
    `${f.codigo}${f.parcial ? ` · Parcial ${f.parcial}` : ''}`,
    `Generado el ${fmtFechaHora.format(ahora)} por la cuenta #${user.id_cat_user} (${user.rol})`,
    `Formato ${f.estatus}${f.estatus_evaluacion ? ` / evaluación ${f.estatus_evaluacion}` : ''}`,
    `Huella de los datos: ${huella}`,
  ].join('   ·   ')
}

const ascii = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/Ñ/g, 'N').replace(/ñ/g, 'n').replace(/[^\w.-]+/g, '_')

export function nombreArchivo(imprimible, ext) {
  const f = imprimible.formato
  const base = `${f.codigo}${f.parcial ? `_P${f.parcial}` : ''}_${imprimible.asignacion?.matricula ?? f.id_rel}`
  return { utf8: `${base}.${ext}`, ascii: `${ascii(base)}.${ext}` }
}

// GET /formatos/:id/documento?tipo=pdf|docx
export async function generar(user, token, idTexto, tipoTexto = 'pdf', idTrackingReq) {
  const id = typeof idTexto === 'string' && /^\d+$/.test(idTexto) ? Number(idTexto) : NaN
  if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, 'id de formato inválido')
  const tipo = TIPOS[String(tipoTexto).toLowerCase()]
  if (!tipo) throw new HttpError(400, 'tipo debe ser pdf o docx')

  const imprimible = await obtenerImprimible(id, token, idTrackingReq)
  const documento = mapear(imprimible)
  const contenido = await tipo.renderizar(documento, pieDocumento(imprimible, user))
  const ext = tipoTexto.toLowerCase()
  return { contenido, contentType: tipo.contentType, nombre: nombreArchivo(imprimible, ext) }
}
