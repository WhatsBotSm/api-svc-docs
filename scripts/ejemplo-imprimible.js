// Datos de ejemplo con la misma forma que GET /formatos/:id/imprimible de academy. Personas y empresa ficticias.
export function ejemploImprimible(clave, { parcial = clave === 'N' ? 1 : 0, muchasActividades = false, vacio = false } = {}) {
  const codigo = clave === 'N' ? 'FOR-GSE-SAC-01-Ñ' : `FOR-GSE-SAC-01-${clave}`
  const escala = [
    { codigo: 'E', nombre: 'Estratégico', valor: 10, orden: 1 }, { codigo: 'A', nombre: 'Autónomo', valor: 9, orden: 2 },
    { codigo: 'B', nombre: 'Básico', valor: 8, orden: 3 }, { codigo: 'R', nombre: 'Receptivo', valor: 7, orden: 4 },
    { codigo: 'NA', nombre: 'No Acreditado', valor: 0, orden: 5 },
  ]
  const asignaturas = [
    { id_asignatura: 11, clave: 'ITIID-D-08', nombre: 'Bases de Datos en la Nube', ambito_evaluacion: 'UE', ubicacion: '7' },
    { id_asignatura: 12, clave: 'ITIID-D-09', nombre: 'Seguridad Informática', ambito_evaluacion: 'IE', ubicacion: '7' },
    { id_asignatura: 13, clave: 'ITIID-D-14', nombre: 'Programación Móvil Avanzada', ambito_evaluacion: 'UE', ubicacion: '8' },
    { id_asignatura: 15, clave: 'ITIID-D-04', nombre: 'Habilidades Gerenciales', ambito_evaluacion: 'UE', ubicacion: '7' },
  ]
  const competencias = [{
    id_cat_competencia: 3, no_competencia: '3',
    descripcion_competencia: 'Desarrollar soluciones innovadoras de integración de tecnologías de la información mediante metodologías y herramientas de seguridad informática.',
    asignaturas: asignaturas.slice(0, 3),
  }, {
    id_cat_competencia: 4, no_competencia: '2',
    descripcion_competencia: 'Actuar y dirigir su vida, con base en valores, principios éticos y habilidades gerenciales.',
    asignaturas: asignaturas.slice(3),
  }]
  const base = [
    [1, 11, 'Diseño del modelo de datos del inventario en la nube', 'Diagrama entidad-relación', 12, 'A'],
    [1, 12, 'Análisis de vulnerabilidades del prototipo', 'Reporte de hallazgos', 8, null],
    [2, 13, 'Desarrollo de la app móvil de captura', 'APK y repositorio', 20, 'E'],
    [3, 11, 'Migración de datos y pruebas de carga', 'Bitácora de pruebas', 10, 'B'],
    [1, 15, 'Coordinación del equipo de pruebas', 'Minutas de reunión', 6, 'B'],
  ]
  const filas = muchasActividades ? Array.from({ length: 45 }, (_, i) => [1 + (i % 3), [11, 12, 13, 15][i % 4], `Actividad ${i + 1}: ${'trabajo detallado con descripción larga '.repeat(3)}`, `Evidencia ${i + 1}`, 4, i % 3 === 1 ? null : 'A']) : base
  const actividades = vacio ? [] : filas.map(([p, idA, desc, ent, horas, des], i) => {
    const a = asignaturas.find((x) => x.id_asignatura === idA)
    const comp = competencias.find((c) => c.asignaturas.some((x) => x.id_asignatura === idA))
    return {
      id_actividades: i + 1, parcial: p, id_asignatura: idA, id_cat_competencia: comp.id_cat_competencia, no_competencia: comp.no_competencia,
      descripcion_competencia: comp.descripcion_competencia, descripcion_actividad: desc, entregable: ent,
      horas_dedicacion: horas, desempeno: des, valor: escala.find((e) => e.codigo === des)?.valor ?? null,
      clave_asignatura: a.clave, nombre_asignatura: a.nombre, ambito_evaluacion: a.ambito_evaluacion,
    }
  })
  const contenidos = {
    K: { fecha_elaboracion: '2026-09-07', duracion_periodos: '3 cuatrimestres', horas_semana: 30, descripcion_proyecto: 'Sistema de inventarios en la nube para la planta de Tecámac: qué se hará, cómo, dónde, cuándo y para qué.', calendarizacion: ['15', '12', '10', '14'] },
    L: { nombre_plan: 'Plan de rotación en desarrollo de software', duracion_total: '12 meses', descripcion_plan: 'Rotación por análisis, desarrollo y pruebas.' },
    M: {},
    N: { numero_reporte: '1', fecha_elaboracion: '2026-10-10', periodo_inicio: '2026-09-01', periodo_fin: '2026-10-09', nombre_proyecto: 'Sistema de inventarios en la nube', marco_teorico: 'Arquitecturas en la nube y bases de datos administradas.', descripcion_actividades: 'Se diseñó el modelo de datos y se revisó la seguridad del prototipo.', evidencia_grafica: ['https://ejemplo.invalid/foto1.jpg', ''] },
    O: { descripcion_proyecto: 'Sistema de inventarios en la nube.', calendarizacion: ['15', '12', '10', '14'], calificaciones: { 11: { codigo: 'A', valor: 9 }, 13: { codigo: 'E', valor: 10 } }, retroalimentacion_final: 'Excelente desempeño durante la estancia.' },
  }
  return {
    formato: {
      fecha_evaluacion: clave === 'N' ? '2026-10-12T17:00:00Z' : null,
      id_rel: 501, clave, codigo, nombre: 'Formato de ejemplo', parcial, estatus: 'ACEPTADO', estatus_evaluacion: clave === 'N' || clave === 'O' ? 'EVALUADO' : 'PENDIENTE',
      retroalimentacion: clave === 'N' ? 'Cumple lo esperado; mejorar la documentación técnica.' : null, observaciones: null, contenido: vacio ? {} : contenidos[clave],
    },
    asignacion: vacio
      ? { id_asignacion: 9, matricula: '20231005', cuatrimestre: 7, empresa: 'Empresa sin datos', alumno: { nombre_completo: 'Daniela Ortiz Reyes' }, mentor_ue: null, mentor_academico: null }
      : {
          id_asignacion: 9, matricula: '20231005', cuatrimestre: 7, empresa: 'Soluciones Digitales Tecámac, S.A. de C.V.', programa: 'Licenciatura en Ingeniería en TI e Innovación Digital',
          proyecto: 'Sistema de inventarios en la nube', horario: '09:00 a 15:00 horas', dias_asistencia: 'Lunes a viernes', duracion_estancia_dual: '4 meses',
          alumno: { nombre_completo: 'Daniela Ortiz Reyes', telefono: '5550001111' },
          mentor_ue: { nombre_completo: 'Mónica Herrera Lugo', telefono: '5550002222', grado_academico: 'Ing.' },
          mentor_academico: { nombre_completo: 'Héctor Salgado Ibarra', telefono: null, grado_academico: 'Mtro.' },
        },
    programa: { nombre_carrera: 'Licenciatura en Ingeniería en Tecnologías de la Información e Innovación Digital (Desarrollo)', version: '2024', institucion_educativa: null, division: 'TI' },
    empresa: { razon_social: 'Soluciones Digitales Tecámac, S.A. de C.V.', apoyos: 'Apoyo económico y transporte', horarios: 'Lunes a viernes, 9:00 a 15:00', monto: '3000.00' },
    iniciativa: vacio ? null : { nombre_proyecto: 'Sistema de inventarios en la nube', fecha_inicio: '2026-09-01', fecha_fin: '2026-12-15' },
    asignaturas, escala, competencias: vacio ? [] : competencias, actividades,
    puestos: vacio ? [] : [
      { id_puesto: 1, nombre: 'Desarrolladora junior', cuatrimestre: 7, periodo: 'Septiembre a diciembre 2026', objetivo: 'Apoyar el desarrollo del sistema.', requerimientos: 'Conocimientos de SQL.', actividades: 'Modelado de datos y pruebas.', conocimientos_teoricos: 'Bases de datos', conocimientos_procedimentales: 'Git, SQL', conocimientos_actitudinales: 'Trabajo en equipo' },
      { id_puesto: 2, nombre: 'Analista de pruebas', cuatrimestre: 8, periodo: 'Enero a abril 2027', objetivo: 'Asegurar la calidad.' },
    ],
    calificaciones: {},
    reportes: [{ parcial: 1, periodo_inicio: '2026-09-01', periodo_fin: '2026-10-09' }, { parcial: 2, periodo_inicio: '2026-10-10', periodo_fin: '2026-11-13' }],
  }
}
