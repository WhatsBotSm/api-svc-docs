// Formatos Ñ (Reporte de Actividades, un parcial) y O (Seguimiento y Evaluación, el cuatrimestre), sobre las
// plantillas oficiales y sus instructivos. Las matrices de evaluación se repiten tantas veces como haga falta
// copiando la primera de la plantilla.
import { abrirPlantilla, buscarFila } from '../plantilla.js'
import { combinaciones, copiarBloque, escribir, letra, quitarFilas, repetirFila } from '../hoja.js'
import {
  asignaturaConNivel, conGrado, cuatrimestreConLetra, empresa, fechaLarga, firma, institucion, nivelesAscendentes,
  partesIguales, periodo, programa, proyecto, texto,
} from '../texto.js'

const ordenComp = (x, y) => String(x.no_competencia).localeCompare(String(y.no_competencia), 'es', { numeric: true })

// Los 5 encabezados de nivel de la plantilla son los de la escala 2020 (SE NA SA DE AU). Se reescriben con la escala
// del programa del alumno (2024: NA R B A E), del más bajo al más alto.
function escribirNiveles(ws, fila, primeraCol, niveles) {
  niveles.slice(0, 5).forEach((n, i) => escribir(ws, `${letra(primeraCol + i)}${fila}`, n.codigo))
}

// Renglones de competencias (No. | Competencia | Asignaturas): la plantilla trae 3
function llenarCompetencias(ws, inicio, comps, colComp, colAsig) {
  if (comps.length > 3) repetirFila(ws, inicio + 2, comps.length - 3)
  comps.forEach((c, i) => {
    escribir(ws, `A${inicio + i}`, texto(c.no_competencia))
    escribir(ws, `${colComp}${inicio + i}`, texto(c.descripcion_competencia))
    escribir(ws, `${colAsig}${inicio + i}`, (c.asignaturas ?? []).map(asignaturaConNivel).join('\n'))
  })
}

// Deja `cuantos` copias de la matriz modelo (filas [ini..ini+alto-1], separador incluido), quitando las demás
// matrices de la plantilla (filas [ini+alto .. finPlantilla]). Devuelve la fila inicial de cada matriz.
function prepararMatrices(ws, ini, alto, finPlantilla, cuantos) {
  quitarFilas(ws, ini + alto, finPlantilla - (ini + alto) + 1)
  for (let j = 1; j < cuantos; j++) copiarBloque(ws, ini, ini + alto - 1, ini + alto * j)
  return Array.from({ length: Math.max(1, cuantos) }, (_, j) => ini + alto * j)
}

// ---------------- Ñ · Reporte de Actividades del Estudiante ----------------
export async function llenarN(d) {
  const { wb, ws } = await abrirPlantilla('N')
  const c = d.formato.contenido ?? {}
  const a = d.asignacion ?? {}
  const parcial = d.formato.parcial
  const niveles = nivelesAscendentes(d.escala)

  escribir(ws, 'C6', texto(c.numero_reporte) || parcial)                // (1)
  escribir(ws, 'G6', fechaLarga(c.fecha_elaboracion))                    // (2)
  const celdaPeriodo = escribir(ws, 'L6', periodo(c.periodo_inicio, c.periodo_fin)) // (3)
  celdaPeriodo.font = { ...celdaPeriodo.font, size: 8 } // a 10 pt «dd de mes de aaaa al dd de mes de aaaa» no cabe en dos líneas
  escribir(ws, 'E7', proyecto(d, c))                                     // (4)
  escribir(ws, 'E8', empresa(d))                                         // (5)
  escribir(ws, 'E9', institucion(d))                                     // (6)
  escribir(ws, 'E10', programa(d))                                       // (7)
  escribir(ws, 'E11', texto(a.alumno?.nombre_completo))                  // (8)
  escribir(ws, 'L11', texto(a.alumno?.telefono))                         // (9)
  escribir(ws, 'E12', conGrado(a.mentor_ue))                             // (10)
  escribir(ws, 'L12', texto(a.mentor_ue?.telefono))                      // (11)
  escribir(ws, 'E13', conGrado(a.mentor_academico))                      // (12)
  escribir(ws, 'L13', texto(a.mentor_academico?.telefono))               // (13)

  const delParcial = d.actividades.filter((x) => x.parcial === parcial)
  // (14)-(16) Competencias del parcial, con las asignaturas en las que hubo actividades
  const conActs = d.competencias
    .map((comp) => {
      const ids = new Set(delParcial.filter((x) => x.id_cat_competencia === comp.id_cat_competencia).map((x) => x.id_asignatura))
      return { ...comp, asignaturas: (comp.asignaturas ?? []).filter((s) => ids.has(s.id_asignatura)) }
    })
    .filter((comp) => comp.asignaturas.length)
    .sort(ordenComp)
  llenarCompetencias(ws, 17, conActs.length ? conActs : d.competencias, 'B', 'I')

  escribir(ws, `A${buscarFila(ws, 'A', /^MARCO TEÓRICO/) + 1}`, texto(c.marco_teorico))                    // (17)
  escribir(ws, `A${buscarFila(ws, 'A', /^DESCRIPCIÓN DE LAS ACTIVIDADES/) + 1}`, texto(c.descripcion_actividades)) // (18)

  // (19)-(24) Matrices: "exclusivamente para las actividades que se realizan en la Unidad Económica" (instructivo)
  const ue = delParcial.filter((x) => x.ambito_evaluacion === 'UE')
  const matrices = d.competencias.filter((comp) => ue.some((x) => x.id_cat_competencia === comp.id_cat_competencia)).sort(ordenComp)
  const ini = buscarFila(ws, 'A', /^MATRIZ DE EVALUACIÓN POR COMPETENCIA/)
  const finPlantilla = buscarFila(ws, 'A', /^RETROALIMENTACIÓN AL DESEMPEÑO/) - 2 // la última matriz sin el separador final
  const inicios = prepararMatrices(ws, ini, 7, finPlantilla + 1, matrices.length)
  const fechaEval = fechaLarga(d.formato.fecha_evaluacion)
  for (let j = inicios.length - 1; j >= 0; j--) { // de abajo hacia arriba: agregar renglones no mueve las de arriba
    const s = inicios[j]
    const comp = matrices[j]
    escribirNiveles(ws, s + 3, 7, niveles) // G..K
    if (!comp) continue
    const acts = ue.filter((x) => x.id_cat_competencia === comp.id_cat_competencia)
    if (acts.length > 2) {
      const firmaRango = combinaciones(ws).find((m) => m.top === s + 4 && m.left === 12)
      if (firmaRango) ws.unMergeCells(firmaRango.top, firmaRango.left, firmaRango.bottom, firmaRango.right)
      repetirFila(ws, s + 5, acts.length - 2)
      ws.mergeCells(s + 4, 12, s + 3 + acts.length, 13) // nombre, firma y fecha del Mentor: abarca todos los renglones
    }
    escribir(ws, `C${s + 1}`, texto(comp.descripcion_competencia))           // (19)
    acts.forEach((x, i) => {
      const r = s + 4 + i
      escribir(ws, `A${r}`, texto(x.descripcion_actividad))                  // (20)
      escribir(ws, `C${r}`, texto(x.entregable))                             // (21)
      escribir(ws, `E${r}`, x.horas_dedicacion ?? null)                      // (22)
      niveles.slice(0, 5).forEach((n, k) => escribir(ws, `${letra(7 + k)}${r}`, x.desempeno === n.codigo ? 'X' : null)) // (23)
    })
    escribir(ws, `L${s + 4}`, [firma(a.mentor_ue), fechaEval].filter(Boolean).join('\n')) // (24)
  }

  const retro = buscarFila(ws, 'A', /^RETROALIMENTACIÓN AL DESEMPEÑO/)
  escribir(ws, `A${retro + 1}`, texto(d.formato.retroalimentacion))         // (25)
  escribir(ws, `K${retro + 1}`, firma(a.mentor_ue))                         // (26)
  // (27) Las URLs de evidencia se imprimen como texto: docs no descarga direcciones que captura un usuario
  const evid = (Array.isArray(c.evidencia_grafica) ? c.evidencia_grafica : []).filter((u) => typeof u === 'string' && u.trim())
  escribir(ws, `A${buscarFila(ws, 'A', /^EVIDENCIA GRÁFICA/) + 1}`, evid.join('\n'))
  const cargos = buscarFila(ws, 'A', /^ESTUDIANTE DUAL/)
  escribir(ws, `A${cargos - 3}`, texto(a.alumno?.nombre_completo).toLocaleUpperCase('es-MX')) // (28)
  escribir(ws, `G${cargos - 3}`, firma(a.mentor_academico))                                   // (29)
  return wb
}

// ---------------- O · Seguimiento y Evaluación del Estudiante ----------------
export async function llenarO(d) {
  const { wb, ws } = await abrirPlantilla('O')
  const c = d.formato.contenido ?? {}
  const a = d.asignacion ?? {}
  const emp = d.empresa ?? {}
  const ini = d.iniciativa ?? {}
  const niveles = nivelesAscendentes(d.escala)
  const na = (v) => texto(v) || 'N/A' // "En caso de no contar con algún apoyo colocar N/A"

  escribir(ws, 'E4', proyecto(d))                                        // (1)
  escribir(ws, 'E5', empresa(d))                                         // (2)
  escribir(ws, 'E6', institucion(d))                                     // (3)
  escribir(ws, 'E7', programa(d))                                        // (4)
  escribir(ws, 'E8', conGrado(a.mentor_ue))                              // (5)
  escribir(ws, 'E9', conGrado(a.mentor_academico))                       // (6)
  escribir(ws, 'E10', fechaLarga(ini.fecha_inicio))                      // (7)
  escribir(ws, 'K10', fechaLarga(ini.fecha_fin))                         // (8)
  escribir(ws, 'E11', texto(a.alumno?.nombre_completo))                  // (9)
  escribir(ws, 'E12', cuatrimestreConLetra(a.cuatrimestre))              // (10) Ej. "séptimo"
  escribir(ws, 'K12', [texto(a.dias_asistencia), texto(a.horario || emp.horarios)].filter(Boolean).join(' de ')) // (11)
  escribir(ws, 'E13', na(emp.apoyos))                                    // (12)
  escribir(ws, 'K13', emp.monto ? `$${Number(emp.monto).toLocaleString('es-MX', { minimumFractionDigits: 2 })}` : 'N/A') // (13)
  escribir(ws, 'A16', texto(c.descripcion_proyecto))                     // (14)
  llenarCompetencias(ws, 21, [...d.competencias].sort(ordenComp), 'B', 'I') // (15)-(17)

  // (18)-(23) Una matriz por competencia y parcial con actividades
  const reportes = new Map((d.reportes ?? []).map((r) => [r.parcial, r]))
  const matrices = []
  for (const comp of [...d.competencias].sort(ordenComp)) {
    for (const p of [1, 2, 3]) {
      const acts = d.actividades.filter((x) => x.id_cat_competencia === comp.id_cat_competencia && x.parcial === p)
      if (acts.length) matrices.push({ comp, p, acts })
    }
  }
  const primera = buscarFila(ws, 'A', /^MATRIZ DE EVALUACIÓN DE LAS COMPETENCIAS/)
  const calendario = buscarFila(ws, 'A', /^CALENDARIZACIÓN/)
  const inicios = prepararMatrices(ws, primera, 8, calendario - 1, matrices.length)
  for (let j = inicios.length - 1; j >= 0; j--) {
    const s = inicios[j]
    const m = matrices[j]
    escribirNiveles(ws, s + 3, 9, niveles) // I..M
    if (!m) continue
    if (m.acts.length > 2) repetirFila(ws, s + 5, m.acts.length - 2)
    const rep = reportes.get(m.p)
    escribir(ws, `E${s + 1}`, texto(m.comp.no_competencia))                                    // (18)
    escribir(ws, `K${s + 1}`, periodo(rep?.periodo_inicio, rep?.periodo_fin) || `Parcial ${m.p}`) // (19)
    const pond = partesIguales(m.acts.length)
    m.acts.forEach((x, i) => {
      const r = s + 4 + i
      escribir(ws, `A${r}`, texto(x.descripcion_actividad))                                    // (20)
      escribir(ws, `E${r}`, x.ambito_evaluacion === 'UE' || x.ambito_evaluacion === 'IE' ? x.ambito_evaluacion : '') // (21)
      const celda = escribir(ws, `F${r}`, pond[i] / 100)                                       // (22)
      celda.numFmt = '0%'
      niveles.slice(0, 5).forEach((n, k) => escribir(ws, `${letra(9 + k)}${r}`, x.desempeno === n.codigo ? 'X' : null)) // (23)
    })
  }

  // (24)-(26) Calendario: FP (fecha programada) la captura el sistema; FR y SD las registra el Mentor Académico
  const fp = buscarFila(ws, 'A', /^FP/)
  const dias = Array.isArray(c.calendarizacion) ? c.calendarizacion : []
  for (let i = 0; i < 12; i++) escribir(ws, `${letra(2 + i)}${fp}`, texto(dias[i]) || null)

  const retro = buscarFila(ws, 'A', /^RETROALIMENTACIÓN AL DESEMPEÑO/)
  escribir(ws, `A${retro + 1}`, texto(c.retroalimentacion_final))        // (27)
  escribir(ws, `K${retro + 1}`, firma(a.mentor_ue))                      // (28)
  const cargoMentor = buscarFila(ws, 'A', /^MENTOR ACADÉMICO/)
  escribir(ws, `A${cargoMentor - 1}`, firma(a.mentor_academico))         // (29)
  escribir(ws, `H${cargoMentor - 1}`, '')                                // (30) Director(a): no lo guarda el sistema
  const cargoAlumno = buscarFila(ws, 'E', /^ESTUDIANTE DUAL/)
  escribir(ws, `E${cargoAlumno - 1}`, texto(a.alumno?.nombre_completo).toLocaleUpperCase('es-MX')) // (31)
  return wb
}
