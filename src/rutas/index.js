import express from 'express'
import middlewares from '../middlewares/index.js'
import controllers from '../controladores/index.js'

const router = express.Router()

router.get('/', (_, res) => res.send('UTTEC-DUAL - Servicio Docs!'))

// Formato oficial (K, L, M, Ñ u O) llenado: ?tipo=pdf (por omisión) o ?tipo=xlsx (la plantilla oficial de Excel).
// Quién puede descargarlo lo decide academy (relación con la asignación) al pedirle los datos con este token.
router.get('/formatos/:id/documento', middlewares.verificaToken, controllers.documentos.generar)

export default router
