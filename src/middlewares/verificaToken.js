import { verificarToken as verificarJwt } from '../funciones/seguridad/tokens.js'
import { HttpError } from '../funciones/utilerias/httpError.js'

// Rechaza pronto lo que no trae un JWT válido de api-svc-personal. El resto de la autorización (cuenta activa,
// permisos y relación con la asignación) la decide academy al pedirle los datos con este mismo token.
export const verificaToken = (req, _res, next) => {
  const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
  if (!token) throw new HttpError(401, 'Sesión requerida')
  let p
  try {
    p = verificarJwt(token)
  } catch {
    throw new HttpError(401, 'Sesión inválida o expirada')
  }
  const idCatUser = Number(p.sub)
  if (!Number.isSafeInteger(idCatUser) || typeof p.rol !== 'string') throw new HttpError(401, 'Sesión inválida o expirada')
  req.token = token
  req.user = { id_cat_user: idCatUser, rol: p.rol }
  next()
}
