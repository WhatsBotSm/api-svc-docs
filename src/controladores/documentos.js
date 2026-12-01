import { asyncH } from '../funciones/utilerias/asynch.js'
import * as documentos from '../servicios/documentos.js'

export const generar = asyncH(async (req, res) => {
  const { contenido, contentType, nombre } = await documentos.generar(req.user, req.token, req.params.id, req.query.tipo ?? 'pdf', res.locals.idTrackingReq)
  res.setHeader('Content-Type', contentType)
  res.setHeader('Content-Disposition', `attachment; filename="${nombre.ascii}"; filename*=UTF-8''${encodeURIComponent(nombre.utf8)}`)
  res.setHeader('Content-Length', contenido.length)
  res.send(contenido)
})
