import { llenarK, llenarL, llenarM } from './planes.js'
import { llenarN, llenarO } from './evaluacion.js'

const LLENADO = { K: llenarK, L: llenarL, M: llenarM, N: llenarN, O: llenarO }

// imprimible de academy → libro de Excel con la plantilla oficial del formato ya llenada
export async function llenarFormato(imprimible) {
  const clave = imprimible?.formato?.clave
  const llenar = LLENADO[clave]
  if (!llenar) throw new Error(`Formato sin plantilla: ${clave}`)
  return llenar({
    ...imprimible,
    actividades: imprimible.actividades ?? [],
    competencias: imprimible.competencias ?? [],
    asignaturas: imprimible.asignaturas ?? [],
    escala: imprimible.escala ?? [],
  })
}
