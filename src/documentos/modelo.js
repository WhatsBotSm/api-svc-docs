// Modelo intermedio de un documento: lo producen los mappers (uno por formato) y lo dibujan los renderers
// (docx y pdf). Así el Word y el PDF salen del mismo contenido y no pueden contradecirse.
//
// documento = { titulo, codigo, horizontal, hojas: [[bloque, ...], ...], pie }
//   Cada hoja empieza en página nueva (el formato M lleva una hoja por puesto).
// bloque:
//   { tipo: 'lugarFecha', texto }
//   { tipo: 'seccion', texto }                       barra de título en negritas
//   { tipo: 'campos', filas: [[{ etiqueta, valor, ancho }]] }  etiqueta: valor; ancho relativo dentro de la fila
//   { tipo: 'texto', texto, etiqueta? }              recuadro de texto libre
//   { tipo: 'tabla', columnas: [{ titulo, ancho, centrado }], filas: [[texto]], total? }
//   { tipo: 'firmas', titulo, firmas: [{ nombre, cargo }] }   en dos columnas, con línea para firma autógrafa

import { env } from '../configuraciones/env.js'

export const vacio = (v) => v === undefined || v === null || (typeof v === 'string' && !v.trim())
export const texto = (v) => (vacio(v) ? '' : String(v).trim())
export const nombre = (persona) => texto(persona?.nombre_completo)

const fmtFecha = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Mexico_City' })

// '2026-09-01' o un timestamp → '1 de septiembre de 2026'. Las fechas sin hora se toman como día local.
export function fechaLarga(valor) {
  if (vacio(valor)) return ''
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(valor)) ? new Date(`${valor}T12:00:00-06:00`) : new Date(valor)
  return Number.isNaN(d.getTime()) ? texto(valor) : fmtFecha.format(d)
}

export const lugarFecha = (fecha) => ({ tipo: 'lugarFecha', texto: `${env.LUGAR}, a ${fechaLarga(fecha ?? new Date())}` })
export const seccion = (t) => ({ tipo: 'seccion', texto: t })
export const campos = (...filas) => ({ tipo: 'campos', filas })
export const campo = (etiqueta, valor, ancho = 1) => ({ etiqueta, valor: texto(valor), ancho })
export const parrafo = (t, etiqueta) => ({ tipo: 'texto', texto: texto(t), ...(etiqueta ? { etiqueta } : {}) })
export const tabla = (columnas, filas, extra = {}) => ({ tipo: 'tabla', columnas, filas, ...extra })
export const col = (titulo, ancho = 1, centrado = false) => ({ titulo, ancho, centrado })
export const firmas = (titulo, lista) => ({ tipo: 'firmas', titulo, firmas: lista.map(([n, cargo]) => ({ nombre: texto(n), cargo })) })

const ORDINALES = ['', 'PRIMER', 'SEGUNDO', 'TERCER', 'CUARTO', 'QUINTO', 'SEXTO', 'SÉPTIMO', 'OCTAVO', 'NOVENO', 'DÉCIMO', 'ONCEAVO']
export const cuatrimestreOrdinal = (n) => (ORDINALES[n] ? `${ORDINALES[n]} CUATRIMESTRE` : `CUATRIMESTRE ${texto(n)}`)

export const institucion = (d) => texto(d.programa?.institucion_educativa) || env.INSTITUCION
export const programa = (d) => [texto(d.programa?.nombre_carrera ?? d.asignacion?.programa), d.programa?.version ? `(versión ${d.programa.version})` : '']
  .filter(Boolean).join(' ')
export const proyecto = (d, contenido = {}) =>
  texto(contenido.nombre_proyecto) || texto(d.iniciativa?.nombre_proyecto) || texto(d.asignacion?.proyecto)
export const asignaturasDe = (c) => (c.asignaturas ?? []).map((a) => `${a.clave ? `${a.clave} ` : ''}${a.nombre}`).join('\n')
export const lugar = (ambito) => (ambito === 'UE' || ambito === 'IE' ? ambito : '')

// Ponderación de cada actividad dentro de su competencia: partes iguales, igual que el promedio simple con el que
// el sistema calcula la calificación (no hay ponderaciones capturadas).
export function ponderaciones(actividades) {
  const porComp = new Map()
  for (const a of actividades) porComp.set(a.id_cat_competencia, (porComp.get(a.id_cat_competencia) ?? 0) + 1)
  return (a) => `${Math.round((100 / porComp.get(a.id_cat_competencia)) * 10) / 10} %`
}

// Niveles de la escala del programa, del más bajo al más alto (como en los formatos oficiales: SE NA SA DE AU)
export const nivelesAscendentes = (escala) => [...(escala ?? [])].sort((x, y) => y.orden - x.orden)

export const CALENDARIO = Array.from({ length: 12 }, (_, i) => String(i + 1))
export const dias = (valores) => CALENDARIO.map((_, i) => texto(Array.isArray(valores) ? valores[i] : ''))
