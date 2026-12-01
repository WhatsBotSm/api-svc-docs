import { env } from '../../configuraciones/env.js'
import { HttpError } from '../utilerias/httpError.js'

// Pide a academy los datos de un formato con el token del usuario: academy decide si puede verlo (cuenta
// activa, permisos y relación con la asignación). docs no guarda ni consulta datos por su cuenta.
// Errores de academy que el usuario debe ver tal cual (401, 403, 404); los demás se tratan como falla.
const PROPAGAR = new Set([401, 403, 404])

export async function obtenerImprimible(idRel, token, idTrackingReq) {
  let res
  try {
    res = await fetch(`${env.API_URL_ACADEMY}/formatos/${encodeURIComponent(idRel)}/imprimible`, {
      headers: { authorization: `Bearer ${token}`, ...(idTrackingReq ? { idTrackingReq } : {}) },
      signal: AbortSignal.timeout(env.TIMEOUT_ACADEMY_MS),
    })
  } catch (e) {
    console.error(idTrackingReq ?? '-', '[clienteAcademy] imprimible:', e.name === 'TimeoutError' ? 'timeout' : e.message)
    throw new HttpError(503, 'El servicio académico no está disponible, intenta de nuevo en unos momentos')
  }
  let cuerpo = null
  try { cuerpo = await res.json() } catch { /* sin cuerpo JSON */ }
  if (PROPAGAR.has(res.status)) throw new HttpError(res.status, cuerpo?.error ?? 'No se puede consultar el formato')
  if (res.status === 503) throw new HttpError(503, cuerpo?.error ?? 'El servicio académico no está disponible')
  if (!res.ok || !cuerpo?.formato) {
    console.error(idTrackingReq ?? '-', `[clienteAcademy] imprimible respondió ${res.status}`)
    throw new HttpError(502, 'Respuesta inesperada del servicio académico')
  }
  return cuerpo
}
