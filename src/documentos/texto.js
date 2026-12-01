// Formatos de texto que piden los instructivos de llenado de los formatos oficiales.
import { env } from '../configuraciones/env.js'

export const vacio = (v) => v === undefined || v === null || (typeof v === 'string' && !v.trim())
export const texto = (v) => (vacio(v) ? '' : String(v).trim())

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

// '2025-01-07' o un timestamp → '07 de enero de 2025' (Ej. de los instructivos). Hora de la Ciudad de México.
export function fechaLarga(valor) {
  if (vacio(valor)) return ''
  const s = String(valor)
  let a, m, d
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) [a, m, d] = s.split('-').map(Number)
  else {
    const f = new Date(valor)
    if (Number.isNaN(f.getTime())) return texto(valor)
    const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(f).split('-')
    ;[a, m, d] = partes.map(Number)
  }
  return `${String(d).padStart(2, '0')} de ${MESES[m - 1]} de ${a}`
}

export const periodo = (inicio, fin) => [fechaLarga(inicio), fechaLarga(fin)].filter(Boolean).join(' al ')
export const lugarYFecha = (fecha) => `${env.LUGAR} a ${fechaLarga(fecha ?? new Date())}`

const ORDINALES = ['', 'primero', 'segundo', 'tercero', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno', 'décimo', 'onceavo']
export const cuatrimestreConLetra = (n) => ORDINALES[n] ?? texto(n) // Ej. "séptimo" (instructivo del O)
export const CUATRIMESTRE_TITULO = (n) => `${(ORDINALES[n] ?? `${n}°`).toLocaleUpperCase('es-MX')} CUATRIMESTRE`

// Persona con grado académico (personal_dual.grado_academico): en los campos "Ing. Juan Manuel Pérez López";
// en las firmas en mayúsculas "ING. JUAN MANUEL PÉREZ LÓPEZ" (instructivos).
export const conGrado = (p) => [texto(p?.grado_academico), texto(p?.nombre_completo)].filter(Boolean).join(' ')
export const firma = (p) => conGrado(p).toLocaleUpperCase('es-MX')

// "Matemáticas para Ingeniería / 7°" (instructivo del K): la ubicación de la asignatura es su cuatrimestre
export const asignaturaConNivel = (a) => {
  const nivel = /^\d+$/.test(texto(a.ubicacion)) ? ` / ${a.ubicacion}°` : ''
  return `${texto(a.nombre)}${nivel}`
}

export const institucion = (d) => texto(d.programa?.institucion_educativa) || env.INSTITUCION
export const programa = (d) => texto(d.programa?.nombre_carrera ?? d.asignacion?.programa)
export const proyecto = (d, contenido = {}) =>
  texto(contenido.nombre_proyecto) || texto(d.iniciativa?.nombre_proyecto) || texto(d.asignacion?.proyecto)
export const empresa = (d) => texto(d.asignacion?.empresa ?? d.empresa?.razon_social)

// Reparte 100 % en partes iguales (enteros que suman exactamente 100). El sistema califica con promedio simple,
// así que no hay ponderaciones capturadas; los instructivos piden que la suma sea 100 %.
export function partesIguales(n) {
  if (n <= 0) return []
  const base = Math.floor(100 / n)
  return Array.from({ length: n }, (_, i) => base + (i < 100 - base * n ? 1 : 0))
}

// Niveles de la escala del programa del más bajo al más alto (como las columnas SE NA SA DE AU de los formatos)
export const nivelesAscendentes = (escala) => [...(escala ?? [])].sort((x, y) => y.orden - x.orden)
