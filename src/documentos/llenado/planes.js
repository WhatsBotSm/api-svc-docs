// Formatos K (Plan de Formación), L (Plan de Rotación) y M (Puesto de Aprendizaje): se llenan sobre las plantillas
// oficiales siguiendo sus instructivos de llenado (hojas "Llenado" de cada plantilla).
import { abrirPlantilla, buscarFila, duplicarHoja } from '../plantilla.js'
import { ajustarTexto, combinar, descombinarRegion, escribir, estiloDeFila, repetirFila } from '../hoja.js'
import {
  CUATRIMESTRE_TITULO, asignaturaConNivel, conGrado, empresa, firma, institucion, lugarYFecha, partesIguales,
  programa, proyecto, texto,
} from '../texto.js'

const MESES_K = ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N'] // columnas de los meses 1-12 (la I está oculta)

// ---------------- K · Plan de Formación ----------------
export async function llenarK(d) {
  const { wb, ws } = await abrirPlantilla('K')
  const c = d.formato.contenido ?? {}
  const a = d.asignacion ?? {}

  escribir(ws, 'A5', lugarYFecha(c.fecha_elaboracion))                     // (1)
  escribir(ws, 'E8', proyecto(d, c))                                     // (2)
  escribir(ws, 'E10', empresa(d))                                        // (3)
  escribir(ws, 'E12', institucion(d))                                    // (4)
  escribir(ws, 'E14', programa(d))                                       // (5)
  escribir(ws, 'D16', 1)                                                 // (6) estudiantes del plan
  escribir(ws, 'H16', a.mentor_ue ? 1 : 0)                               // (7)
  escribir(ws, 'M16', a.mentor_academico ? 1 : 0)                        // (8)
  escribir(ws, 'E18', texto(c.duracion_periodos) || texto(a.duracion_estancia_dual)) // (9)
  escribir(ws, 'A21', texto(c.descripcion_proyecto))                     // (10)

  // (11)(12)(13) Competencias: 6 renglones en la plantilla; cada competencia ocupa tantos como asignaturas tenga
  const INICIO = 28
  const comps = [...d.competencias].sort((x, y) => String(x.no_competencia).localeCompare(String(y.no_competencia), 'es', { numeric: true }))
  const necesarios = comps.reduce((s, x) => s + Math.max(1, x.asignaturas?.length ?? 0), 0)
  const renglones = Math.max(6, necesarios)
  if (renglones > 6) repetirFila(ws, INICIO + 5, renglones - 6)
  if (comps.length) {
    descombinarRegion(ws, INICIO, INICIO + renglones - 1)
    // Los renglones vacíos de la plantilla no traen el formato del primero (negrita, centrado, ajuste de texto)
    estiloDeFila(ws, INICIO, INICIO + 1, INICIO + renglones - 1)
    let r = INICIO
    for (const comp of comps) {
      const asigs = comp.asignaturas?.length ? comp.asignaturas : [{}]
      const fin = r + asigs.length - 1
      combinar(ws, `A${r}:A${fin}`)
      combinar(ws, `B${r}:J${fin}`)
      escribir(ws, `A${r}`, texto(comp.no_competencia))
      escribir(ws, `B${r}`, texto(comp.descripcion_competencia))
      asigs.forEach((s, i) => { combinar(ws, `K${r + i}:N${r + i}`); escribir(ws, `K${r + i}`, s.nombre ? asignaturaConNivel(s) : '') })
      r = fin + 1
    }
    for (; r < INICIO + renglones; r++) { combinar(ws, `B${r}:J${r}`); combinar(ws, `K${r}:N${r}`) }
  }

  // (14)-(21) Actividades del cuatrimestre de la asignación. La plantilla trae bloques de 7° a 11°; si la
  // asignación es de otro cuatrimestre se usa el primer bloque con su título correcto.
  const cuatri = Number(a.cuatrimestre)
  const titulo = buscarFila(ws, 'A', new RegExp(`^${CUATRIMESTRE_TITULO(cuatri >= 7 && cuatri <= 11 ? cuatri : 7)}`))
  if (!(cuatri >= 7 && cuatri <= 11) && cuatri) escribir(ws, `A${titulo}`, CUATRIMESTRE_TITULO(cuatri))
  const primera = titulo + 2
  const acts = [...d.actividades].sort((x, y) => x.parcial - y.parcial || String(x.no_competencia).localeCompare(String(y.no_competencia), 'es', { numeric: true }))
  if (acts.length > 2) repetirFila(ws, primera + 1, acts.length - 2)
  const pond = partesIguales(acts.length)
  acts.forEach((x, i) => {
    const r = primera + i
    escribir(ws, `A${r}`, texto(x.no_competencia))                      // (14)
    escribir(ws, `B${r}`, texto(x.descripcion_actividad))               // (15)
    escribir(ws, `J${r}`, x.horas_dedicacion ?? null)                   // (16)
    ajustarTexto(escribir(ws, `K${r}`, texto(x.entregable)))            // (17)
    escribir(ws, `M${r}`, x.ambito_evaluacion === 'UE' || x.ambito_evaluacion === 'IE' ? x.ambito_evaluacion : '') // (18)
    escribir(ws, `N${r}`, `${pond[i]}%`)                                // (19) suma 100 % en el cuatrimestre
  })
  const horas = buscarFila(ws, 'A', /^Número de horas a la semana/, primera)
  escribir(ws, `G${horas}`, c.horas_semana ?? null)                     // (20)
  const dia = buscarFila(ws, 'A', /^DÍA/, horas)
  const dias = Array.isArray(c.calendarizacion) ? c.calendarizacion : []
  MESES_K.forEach((col, i) => escribir(ws, `${col}${dia}`, texto(dias[i]) || null)) // (21)

  // (22)-(25) Firmas: grado y nombre en mayúsculas; lo que el sistema no guarda queda en blanco
  const cargoMentores = buscarFila(ws, 'B', /^MENTOR \(A\) DE LA UNIDAD/)
  escribir(ws, `B${cargoMentores - 1}`, firma(a.mentor_ue))
  escribir(ws, `H${cargoMentores - 1}`, firma(a.mentor_academico))
  const cargoResponsables = buscarFila(ws, 'B', /^RESPONSABLE DE LA UNIDAD/)
  escribir(ws, `B${cargoResponsables - 1}`, '')
  escribir(ws, `H${cargoResponsables - 1}`, '')
  return wb
}

// ---------------- L · Plan de Rotación ----------------
export async function llenarL(d) {
  const { wb, ws } = await abrirPlantilla('L')
  const c = d.formato.contenido ?? {}
  const a = d.asignacion ?? {}
  escribir(ws, 'A5', lugarYFecha(c.fecha_elaboracion))
  escribir(ws, 'E7', empresa(d))
  escribir(ws, 'E8', texto(a.alumno?.nombre_completo))
  escribir(ws, 'E9', institucion(d))
  escribir(ws, 'E10', programa(d))
  escribir(ws, 'E11', a.cuatrimestre ? `${a.cuatrimestre}°` : '')
  escribir(ws, 'E12', texto(c.nombre_plan) || proyecto(d))
  escribir(ws, 'E13', conGrado(a.mentor_academico))
  escribir(ws, 'E14', conGrado(a.mentor_ue))
  escribir(ws, 'E15', texto(c.descripcion_plan))
  escribir(ws, 'E19', texto(c.duracion_total) || texto(a.duracion_estancia_dual))

  const puestos = d.puestos ?? []
  if (puestos.length > 5) repetirFila(ws, 27, puestos.length - 5)
  puestos.forEach((p, i) => {
    escribir(ws, `A${23 + i}`, texto(p.nombre))
    escribir(ws, `H${23 + i}`, p.cuatrimestre ? `${p.cuatrimestre}°` : '')
    escribir(ws, `M${23 + i}`, texto(p.periodo))
  })
  const cargoMentores = buscarFila(ws, 'A', /^MENTOR DE LA UNIDAD/)
  escribir(ws, `A${cargoMentores - 1}`, firma(a.mentor_ue))
  escribir(ws, `J${cargoMentores - 1}`, firma(a.mentor_academico))
  const cargoResponsables = buscarFila(ws, 'A', /^RESPONSABLE DE LA UNIDAD/)
  escribir(ws, `A${cargoResponsables - 1}`, '')
  escribir(ws, `J${cargoResponsables - 1}`, '')
  return wb
}

// ---------------- M · Puesto de Aprendizaje (una hoja por puesto) ----------------
function llenarHojaM(ws, d, p) {
  const c = d.formato.contenido ?? {}
  const a = d.asignacion ?? {}
  escribir(ws, 'A4', lugarYFecha(c.fecha_elaboracion))
  escribir(ws, 'E6', empresa(d))
  escribir(ws, 'E7', programa(d))
  escribir(ws, 'E8', (p.cuatrimestre ?? a.cuatrimestre) ? `${p.cuatrimestre ?? a.cuatrimestre}°` : '')
  escribir(ws, 'E9', proyecto(d))
  escribir(ws, 'E10', texto(p.nombre))
  escribir(ws, 'E11', conGrado(a.mentor_ue))
  escribir(ws, 'E12', conGrado(a.mentor_academico))
  escribir(ws, 'E13', texto(p.periodo))
  escribir(ws, 'K13', '') // tiempo en plataforma de autoestudio: el sistema no lo guarda
  escribir(ws, 'E14', texto(p.objetivo))
  escribir(ws, 'E16', texto(p.requerimientos))
  escribir(ws, 'A20', texto(p.actividades))
  escribir(ws, 'A28', texto(p.conocimientos_teoricos))
  escribir(ws, 'E28', texto(p.conocimientos_procedimentales))
  escribir(ws, 'J28', texto(p.conocimientos_actitudinales))
  const cargoMentores = buscarFila(ws, 'A', /^MENTOR DE LA UNIDAD/)
  escribir(ws, `A${cargoMentores - 1}`, firma(a.mentor_ue))
  escribir(ws, `H${cargoMentores - 1}`, firma(a.mentor_academico))
  const cargoResponsables = buscarFila(ws, 'A', /^RESPONSABLE DE LA UNIDAD/)
  escribir(ws, `A${cargoResponsables - 1}`, '')
  escribir(ws, `H${cargoResponsables - 1}`, '')
}

export async function llenarM(d) {
  const { wb, ws } = await abrirPlantilla('M')
  const puestos = d.puestos?.length ? d.puestos : [{}]
  const hojas = [ws, ...puestos.slice(1).map((_, i) => duplicarHoja(wb, ws, `Puesto ${i + 2}`))]
  if (puestos.length > 1) ws.name = 'Puesto 1'
  puestos.forEach((p, i) => llenarHojaM(hojas[i], d, p))
  return wb
}

