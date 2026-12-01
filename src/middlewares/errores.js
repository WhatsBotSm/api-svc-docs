import { HttpError } from '../funciones/utilerias/httpError.js'

export const noEncontrado = (_req, _res, next) => next(new HttpError(404, 'Ruta no encontrada'))

// eslint-disable-next-line no-unused-vars
export const manejadorErrores = (err, _req, res, _next) => {
  if (res.headersSent) return res.end() // el documento ya empezó a enviarse
  if (err.status) return res.status(err.status).json({ error: err.message })
  console.error(res.locals.idTrackingReq, err)
  res.status(500).json({ error: 'Error interno del servidor', requestId: res.locals.idTrackingReq })
}
