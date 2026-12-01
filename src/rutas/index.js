import express from 'express'
import middlewares from '../middlewares/index.js'
import controllers from '../controladores/index.js'

const router = express.Router()

router.get('/', (_, res) => res.send('UTTEC-DUAL - Servicio Docs!'))

// Formato oficial (K, L, M, Ñ u O) llenado: ?tipo=pdf (por omisión) o ?tipo=xlsx (la plantilla oficial de Excel).
// Quién puede descargarlo lo decide academy (relación con la asignación) al pedirle los datos con este token.
router.get('/formatos/:id/documento', middlewares.verificaToken, controllers.documentos.generar)
// Vista previa en PDF con lo que el usuario está capturando, sin guardarlo: { contenido }
router.post('/formatos/:id/vista-previa', middlewares.verificaToken, controllers.documentos.vistaPrevia)

export default router
