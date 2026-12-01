// Un mapper por formato oficial (FOR-GSE-SAC-01-K, L, M, Ñ y O). Reciben lo que devuelve
// GET /formatos/:id/imprimible de academy y producen el modelo de documento (ver ../modelo.js).
// Siguen el orden y los rótulos de los formatos oficiales (Propuesta de Solución, figuras 6a a 10a). Lo que el
// sistema no guarda (firmas del Responsable de la UE y del Director(a), filas FR y SD del calendario del O,
// tiempo en plataforma de autoestudio) queda en blanco para llenarse a mano.

import {
  CALENDARIO, asignaturasDe, campo, campos, col, cuatrimestreOrdinal, dias, fechaLarga, firmas, institucion, lugar,
  lugarFecha, nivelesAscendentes, nombre, parrafo, ponderaciones, programa, proyecto, seccion, tabla, texto,
} from '../modelo.js'

const TITULOS = {
  K: 'PLAN DE FORMACIÓN DE EDUCACIÓN DUAL',
  L: 'PLAN DE ROTACIÓN DE EDUCACIÓN DUAL',
  M: 'PUESTO DE APRENDIZAJE DE EDUCACIÓN DUAL',
  N: 'REPORTE DE ACTIVIDADES DEL ESTUDIANTE DE EDUCACIÓN DUAL',
  O: 'SEGUIMIENTO Y EVALUACIÓN DEL ESTUDIANTE DE EDUCACIÓN DUAL',
}

const firmasElaboraron = (a) => firmas('ELABORARON', [
  [nombre(a.mentor_ue), 'MENTOR (A) DE LA UNIDAD ECONÓMICA'],
  [nombre(a.mentor_academico), 'MENTOR (A) ACADÉMICO'],
  ['', 'RESPONSABLE DE LA UNIDAD ECONÓMICA'],
  ['', 'DIRECTOR (A) DE LA DIVISIÓN'],
])

const tablaCompetencias = (competencias) => tabla(
  [col('NO.', 0.6, true), col('COMPETENCIAS A DESARROLLAR', 5), col('ASIGNATURAS', 3)],
  competencias.map((c) => [texto(c.no_competencia), texto(c.descripcion_competencia), asignaturasDe(c)]),
)

const calendario = (filas) => tabla([col('MES', 0.9), ...CALENDARIO.map((m) => col(m, 0.6, true))], filas)

// ---------------- K · Plan de Formación ----------------
function formatoK(d) {
  const c = d.formato.contenido ?? {}
  const a = d.asignacion ?? {}
  const pondera = ponderaciones(d.actividades)
  return [[
    lugarFecha(c.fecha_elaboracion),
    campos(
      [campo('Nombre del Proyecto o Plan de Rotación:', proyecto(d, c))],
      [campo('Unidad Económica:', a.empresa ?? d.empresa?.razon_social)],
      [campo('Institución Educativa:', institucion(d))],
      [campo('Programa Educativo:', programa(d))],
      [campo('Número de Estudiantes Dual:', '1'), campo('Número de Mentores de la UE:', a.mentor_ue ? '1' : '0'),
        campo('Número de Mentores Académicos:', a.mentor_academico ? '1' : '0')],
      [campo('Duración del Plan de Formación en Periodos:', c.duracion_periodos)],
    ),
    parrafo(c.descripcion_proyecto, 'DESCRIPCIÓN DEL PROYECTO (¿QUÉ?, ¿CÓMO?, ¿DÓNDE?, ¿CUÁNDO?, ¿PARA QUÉ?):'),
    tablaCompetencias(d.competencias),
    seccion('ACTIVIDADES A REALIZAR PARA DESARROLLAR LAS COMPETENCIAS'),
    seccion(cuatrimestreOrdinal(a.cuatrimestre)),
    tabla(
      [col('No. de Competencia', 1.3, true), col('Actividades', 5), col('Horas de Dedicación', 1.1, true), col('Evidencias o productos', 2),
        col('Lugar: UE/IE', 0.9, true), col('Escala de Ponderación', 1.1, true)],
      d.actividades.map((x) => [texto(x.no_competencia), texto(x.descripcion_actividad), texto(x.horas_dedicacion), texto(x.entregable),
        lugar(x.ambito_evaluacion), pondera(x)]),
    ),
    campos([campo('Número de horas a la semana del Estudiante Dual en la UE:', c.horas_semana)]),
    seccion('CALENDARIZACIÓN DEL SEGUIMIENTO DE LA IE EN LA UE'),
    calendario([['DÍA', ...dias(c.calendarizacion)]]),
    tabla([col('CRITERIOS DESEABLES PARA LA SUPERVISIÓN DEL PLAN DE FORMACIÓN'), col('CRITERIOS DESEABLES PARA LA EVALUACIÓN DEL PLAN DE FORMACIÓN')],
      [['1. Ejecución del plan de formación.\n2. Acompañamiento académico.\n3. Seguimiento y retroalimentación.',
        '1. Desempeño en el entorno laboral.\n2. Aplicación de conocimientos teóricos.\n3. Desarrollo de habilidades blandas.']]),
    seccion('CUMPLIMIENTO DE NORMATIVIDAD DE LA UE'),
    parrafo('La Unidad Económica dará a conocer la normatividad aplicable en el desarrollo de las actividades descritas en el Plan de Formación a efecto de ser atendida por el estudiante.'),
    firmasElaboraron(a),
  ]]
}

// ---------------- L · Plan de Rotación ----------------
function formatoL(d) {
  const c = d.formato.contenido ?? {}
  const a = d.asignacion ?? {}
  return [[
    lugarFecha(c.fecha_elaboracion),
    campos(
      [campo('Nombre de la Unidad Económica:', a.empresa ?? d.empresa?.razon_social)],
      [campo('Nombre del estudiante:', nombre(a.alumno))],
      [campo('Nombre de la Institución Educativa:', institucion(d))],
      [campo('Programa Educativo:', programa(d))],
      [campo('Cuatrimestre:', a.cuatrimestre)],
      [campo('Nombre del Plan de Rotación:', c.nombre_plan || proyecto(d))],
      [campo('Mentor Académico:', nombre(a.mentor_academico))],
      [campo('Mentor de la Unidad Económica:', nombre(a.mentor_ue))],
    ),
    parrafo(c.descripcion_plan, 'Descripción del Plan de Rotación:'),
    campos([campo('Duración:', c.duracion_total || a.duracion_estancia_dual)]),
    seccion('LISTADO DE PUESTOS DE APRENDIZAJE'),
    tabla([col('PUESTO', 3), col('CUATRIMESTRE', 1.2, true), col('PERIODO DE EJECUCIÓN', 2)],
      (d.puestos ?? []).map((p) => [texto(p.nombre), texto(p.cuatrimestre), texto(p.periodo)])),
    firmasElaboraron(a),
  ]]
}

// ---------------- M · Puesto de Aprendizaje (una hoja por puesto) ----------------
function formatoM(d) {
  const a = d.asignacion ?? {}
  const puestos = d.puestos?.length ? d.puestos : [{}]
  return puestos.map((p) => [
    lugarFecha(d.formato.contenido?.fecha_elaboracion),
    campos(
      [campo('Nombre de la Unidad Económica:', a.empresa ?? d.empresa?.razon_social)],
      [campo('Programa Educativo:', programa(d))],
      [campo('Cuatrimestre:', p.cuatrimestre ?? a.cuatrimestre)],
      [campo('Nombre del Plan de Rotación:', proyecto(d))],
      [campo('Nombre del Puesto de Aprendizaje:', p.nombre)],
      [campo('Mentor de la Unidad Económica:', nombre(a.mentor_ue))],
      [campo('Mentor Académico:', nombre(a.mentor_academico))],
      [campo('Tiempo de formación en el puesto de aprendizaje:', p.periodo), campo('Tiempo de formación en Plataforma Autoestudio:', '')],
      [campo('Objetivo del Puesto de Aprendizaje:', p.objetivo)],
      [campo('Requerimientos:', p.requerimientos)],
    ),
    parrafo(p.actividades, 'ACTIVIDADES A DESARROLLAR'),
    seccion('CONOCIMIENTOS NECESARIOS'),
    tabla([col('TEÓRICOS'), col('PROCEDIMENTALES'), col('ACTITUDINALES')],
      [[texto(p.conocimientos_teoricos), texto(p.conocimientos_procedimentales), texto(p.conocimientos_actitudinales)]]),
    firmasElaboraron(a),
  ])
}

// ---------------- Ñ · Reporte de Actividades (un parcial) ----------------
function formatoN(d) {
  const c = d.formato.contenido ?? {}
  const a = d.asignacion ?? {}
  const parcial = d.formato.parcial
  const acts = d.actividades.filter((x) => x.parcial === parcial)
  const niveles = nivelesAscendentes(d.escala)
  const conActividades = new Set(acts.map((x) => x.id_cat_competencia))
  const comps = d.competencias.filter((x) => conActividades.has(x.id_cat_competencia))
  const periodo = [fechaLarga(c.periodo_inicio), fechaLarga(c.periodo_fin)].filter(Boolean).join(' al ')

  const matrices = (comps.length ? comps : []).flatMap((comp) => [
    seccion('MATRIZ DE EVALUACIÓN POR COMPETENCIA'),
    campos([campo('COMPETENCIA', `${texto(comp.no_competencia)}. ${texto(comp.descripcion_competencia)}`)]),
    tabla(
      [col('ACTIVIDADES', 4), col('EVIDENCIAS O PRODUCTOS', 2.2), col('HORAS DE DEDICACIÓN', 1.2, true), ...niveles.map((n) => col(n.codigo, 0.6, true))],
      acts.filter((x) => x.id_cat_competencia === comp.id_cat_competencia).map((x) => [
        `${texto(x.descripcion_actividad)}\n(${texto(x.clave_asignatura)} · ${x.ambito_evaluacion === 'UE' ? 'UE' : 'la evalúa la Institución Educativa'})`,
        texto(x.entregable), texto(x.horas_dedicacion), ...niveles.map((n) => (x.desempeno === n.codigo ? 'X' : '')),
      ]),
      { nota: 'NIVEL DE DESEMPEÑO' },
    ),
  ])
  const evidencias = (Array.isArray(c.evidencia_grafica) ? c.evidencia_grafica : []).filter((u) => typeof u === 'string' && u.trim())

  return [[
    seccion('1.- DATOS GENERALES'),
    campos(
      [campo('Número de Reporte:', c.numero_reporte || parcial), campo('Fecha de Elaboración:', fechaLarga(c.fecha_elaboracion)), campo('Periodo del Reporte:', periodo)],
      [campo('Nombre del Proyecto o Plan de Rotación:', proyecto(d, c))],
      [campo('Unidad Económica:', a.empresa ?? d.empresa?.razon_social)],
      [campo('Institución Educativa:', institucion(d))],
      [campo('Programa Educativo:', programa(d))],
      [campo('Nombre del Estudiante Dual:', nombre(a.alumno), 2), campo('No. Teléfono:', a.alumno?.telefono)],
      [campo('Nombre del Mentor de la UE:', nombre(a.mentor_ue), 2), campo('No. Teléfono:', a.mentor_ue?.telefono)],
      [campo('Nombre del Mentor Académico:', nombre(a.mentor_academico), 2), campo('No. Teléfono:', a.mentor_academico?.telefono)],
    ),
    seccion('2.- DESARROLLO DE COMPETENCIAS'),
    tablaCompetencias(comps.length ? comps : d.competencias),
    parrafo(c.marco_teorico, 'MARCO TEÓRICO O ANTECEDENTES'),
    parrafo(c.descripcion_actividades, 'DESCRIPCIÓN DE LAS ACTIVIDADES REALIZADAS'),
    seccion('3.- EVALUACIÓN DE LA UE'),
    ...matrices,
    parrafo(d.formato.retroalimentacion, 'RETROALIMENTACIÓN AL DESEMPEÑO DEL ESTUDIANTE POR PARTE DEL MENTOR DE LA UNIDAD ECONÓMICA'),
    campos([campo('Nombre y firma del Mentor de la UE:', nombre(a.mentor_ue))]),
    // Las URLs se imprimen como texto: docs no descarga direcciones que captura un usuario.
    parrafo(evidencias.join('\n'), 'EVIDENCIA GRÁFICA DE SEGUIMIENTO Y/O SUPERVISIÓN'),
    firmas('ELABORÓ / AUTORIZÓ', [[nombre(a.alumno), 'ESTUDIANTE DUAL'], [nombre(a.mentor_academico), 'MENTOR ACADÉMICO']]),
  ]]
}

// ---------------- O · Seguimiento y Evaluación (cuatrimestre) ----------------
function formatoO(d) {
  const c = d.formato.contenido ?? {}
  const a = d.asignacion ?? {}
  const niveles = nivelesAscendentes(d.escala)
  const ini = d.iniciativa ?? {}
  const emp = d.empresa ?? {}
  const matrices = []
  for (const comp of d.competencias) {
    for (const p of [1, 2, 3]) {
      const acts = d.actividades.filter((x) => x.id_cat_competencia === comp.id_cat_competencia && x.parcial === p)
      if (!acts.length) continue
      const pondP = ponderaciones(acts)
      matrices.push(
        seccion('MATRIZ DE EVALUACIÓN DE LAS COMPETENCIAS'),
        campos([campo('NO. DE COMPETENCIA', comp.no_competencia), campo('PERIODO', `Parcial ${p}`)]),
        tabla(
          [col('ACTIVIDADES', 4), col('LUGAR: UE/IE', 0.9, true), col('PONDERACIÓN DE ACTIVIDADES %', 1.4, true), ...niveles.map((n) => col(n.codigo, 0.6, true))],
          acts.map((x) => [texto(x.descripcion_actividad), lugar(x.ambito_evaluacion), pondP(x), ...niveles.map((n) => (x.desempeno === n.codigo ? 'X' : ''))]),
          { total: ['', 'TOTAL:', '100 %', ...niveles.map(() => '')] },
        ),
      )
    }
  }
  const finales = c.calificaciones && typeof c.calificaciones === 'object' ? c.calificaciones : {}
  const filasFinales = d.asignaturas.filter((s) => finales[s.id_asignatura]).map((s) => [
    `${texto(s.clave)} ${texto(s.nombre)}`, texto(finales[s.id_asignatura].codigo), texto(finales[s.id_asignatura].valor),
  ])

  return [[
    campos(
      [campo('Nombre del Proyecto o Plan de Rotación:', proyecto(d))],
      [campo('Unidad Económica:', a.empresa ?? emp.razon_social)],
      [campo('Institución Educativa:', institucion(d))],
      [campo('Programa Educativo:', programa(d))],
      [campo('Nombre del Mentor de la UE:', nombre(a.mentor_ue))],
      [campo('Nombre del Mentor Académico:', nombre(a.mentor_academico))],
      [campo('Periodo Inicio:', fechaLarga(ini.fecha_inicio)), campo('Periodo término:', fechaLarga(ini.fecha_fin))],
      [campo('Nombre del Estudiante Dual:', nombre(a.alumno))],
      [campo('Cuatrimestre:', a.cuatrimestre), campo('Horarios:', a.horario || emp.horarios)],
      [campo('Apoyo:', emp.apoyos), campo('Monto:', emp.monto ? `$${Number(emp.monto).toLocaleString('es-MX', { minimumFractionDigits: 2 })}` : '')],
    ),
    parrafo(c.descripcion_proyecto, 'DESCRIPCIÓN DEL PROYECTO (¿QUÉ?, ¿CÓMO?, ¿DÓNDE?, ¿CUÁNDO?, ¿PARA QUÉ?)'),
    tablaCompetencias(d.competencias),
    ...matrices,
    seccion('CALIFICACIÓN FINAL DEL CUATRIMESTRE POR ASIGNATURA (MENTOR DE LA UE)'),
    tabla([col('ASIGNATURA', 4), col('NIVEL', 1, true), col('VALOR', 1, true)], filasFinales),
    seccion('CALENDARIZACIÓN DEL SEGUIMIENTO DE LA IE EN LA UE'),
    calendario([['FP', ...dias(c.calendarizacion)], ['FR', ...dias()], ['SD', ...dias()]]),
    parrafo(c.retroalimentacion_final, 'RETROALIMENTACIÓN AL DESEMPEÑO DEL ESTUDIANTE POR PARTE DEL MENTOR DE LA UNIDAD ECONÓMICA'),
    campos([campo('Nombre y firma del Mentor de la UE:', nombre(a.mentor_ue))]),
    firmas('AUTORIZARON', [[nombre(a.mentor_academico), 'MENTOR ACADÉMICO'], ['', 'DIRECTOR (A) DE DIVISIÓN ACADÉMICA'], [nombre(a.alumno), 'ESTUDIANTE DUAL']]),
  ]]
}

const MAPPERS = { K: formatoK, L: formatoL, M: formatoM, N: formatoN, O: formatoO }

// imprimible (de academy) → documento
export function mapear(imprimible) {
  const clave = imprimible?.formato?.clave
  const mapper = MAPPERS[clave]
  if (!mapper) throw new Error(`Formato sin mapper: ${clave}`)
  return {
    clave,
    titulo: TITULOS[clave],
    codigo: imprimible.formato.codigo,
    parcial: imprimible.formato.parcial || null,
    horizontal: clave === 'N' || clave === 'O', // los formatos Ñ y O tienen la matriz de niveles: van apaisados
    hojas: mapper({ ...imprimible, actividades: imprimible.actividades ?? [], competencias: imprimible.competencias ?? [], asignaturas: imprimible.asignaturas ?? [] }),
  }
}
