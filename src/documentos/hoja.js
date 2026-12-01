// Operaciones sobre una hoja de las plantillas oficiales (exceljs) que conservan su formato: estilos, alturas de
// fila, celdas combinadas y área de impresión. exceljs no recorre las celdas combinadas al insertar o quitar
// filas, así que aquí se reconstruyen a mano.

const COL = (letra) => letra.split('').reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0)

// Celdas combinadas de la hoja como { top, left, bottom, right }
export function combinaciones(ws) {
  return Object.values(ws._merges).map((r) => ({ ...r.model }))
}

// Descombina todo, ejecuta `mover` (que desplaza las filas) y vuelve a combinar con las coordenadas nuevas.
// El orden importa: si se combina antes de mover, las combinaciones nuevas tapan contenido que aún no se movió.
function rehacer(ws, transformar, mover) {
  const antes = combinaciones(ws)
  for (const m of antes) ws.unMergeCells(m.top, m.left, m.bottom, m.right)
  mover()
  for (const m of antes.map(transformar).filter(Boolean)) ws.mergeCells(m.top, m.left, m.bottom, m.right)
}

function moverAreaImpresion(ws, desde, delta) {
  const area = ws.pageSetup.printArea
  if (!area) return
  ws.pageSetup.printArea = area.replace(/([A-Z]+)(\d+)$/, (_, c, f) => `${c}${Number(f) >= desde ? Number(f) + delta : f}`)
}

const copiarEstilo = (origen, destino, ultimaCol) => {
  destino.height = origen.height
  for (let c = 1; c <= ultimaCol; c++) destino.getCell(c).style = JSON.parse(JSON.stringify(origen.getCell(c).style ?? {}))
}

// Snapshot de filas [desde..hasta]: valores, estilos, alturas y combinaciones internas
function capturar(ws, desde, hasta) {
  const ultimaCol = ws.columnCount
  const filas = []
  for (let r = desde; r <= hasta; r++) {
    const fila = ws.getRow(r)
    filas.push({
      height: fila.height,
      celdas: Array.from({ length: ultimaCol }, (_, i) => {
        const c = fila.getCell(i + 1)
        return { value: c.isMerged && c.master !== c ? null : c.value, style: JSON.parse(JSON.stringify(c.style ?? {})) }
      }),
    })
  }
  const internas = combinaciones(ws).filter((m) => m.top >= desde && m.bottom <= hasta)
  return { filas, internas, desde, ultimaCol }
}

// Inserta `n` filas vacías antes de la fila `pos` (las de abajo bajan n). Las combinaciones que empiezan en `pos`
// o más abajo bajan; las que cruzan `pos` se alargan.
export function insertarFilas(ws, pos, n) {
  if (n <= 0) return
  rehacer(ws, (m) => {
    if (m.top >= pos) return { ...m, top: m.top + n, bottom: m.bottom + n }
    if (m.bottom >= pos) return { ...m, bottom: m.bottom + n }
    return m
  }, () => ws.spliceRows(pos, 0, ...Array.from({ length: n }, () => [])))
  moverAreaImpresion(ws, pos, n)
}

// Quita `n` filas a partir de `pos`. Se descartan las combinaciones que quedan dentro; las de abajo suben.
export function quitarFilas(ws, pos, n) {
  if (n <= 0) return
  const fin = pos + n - 1
  rehacer(ws, (m) => {
    if (m.top >= pos && m.bottom <= fin) return null
    if (m.top > fin) return { ...m, top: m.top - n, bottom: m.bottom - n }
    if (m.bottom >= pos) return { ...m, bottom: Math.max(m.top, m.bottom - Math.min(n, m.bottom - pos + 1)) }
    return m
  }, () => ws.spliceRows(pos, n))
  moverAreaImpresion(ws, fin + 1, -n)
}

// Repite `veces` la fila `modelo` justo debajo de ella, con su estilo, altura y combinaciones horizontales.
export function repetirFila(ws, modelo, veces) {
  if (veces <= 0) return
  const horizontales = combinaciones(ws).filter((m) => m.top === modelo && m.bottom === modelo)
  insertarFilas(ws, modelo + 1, veces)
  const origen = ws.getRow(modelo)
  for (let i = 1; i <= veces; i++) {
    copiarEstilo(origen, ws.getRow(modelo + i), ws.columnCount)
    for (const m of horizontales) ws.mergeCells(modelo + i, m.left, modelo + i, m.right)
  }
}

// Copia el bloque de filas [desde..hasta] (textos fijos, estilos, alturas y combinaciones) y lo inserta antes de
// la fila `destino`. Sirve para repetir una matriz de evaluación completa.
export function copiarBloque(ws, desde, hasta, destino) {
  const foto = capturar(ws, desde, hasta)
  insertarFilas(ws, destino, foto.filas.length)
  foto.filas.forEach((f, i) => {
    const fila = ws.getRow(destino + i)
    fila.height = f.height
    f.celdas.forEach((c, j) => {
      const celda = fila.getCell(j + 1)
      celda.style = c.style
      celda.value = c.value
    })
  })
  const delta = destino - desde
  for (const m of foto.internas) ws.mergeCells(m.top + delta, m.left, m.bottom + delta, m.right)
}

// Deshace y vuelve a combinar una región: útil cuando cambia el número de filas de un grupo (p. ej. las
// asignaturas de cada competencia).
export function descombinarRegion(ws, desde, hasta) {
  for (const m of combinaciones(ws)) {
    if (m.top >= desde && m.bottom <= hasta) ws.unMergeCells(m.top, m.left, m.bottom, m.right)
  }
}

export function combinar(ws, rango) {
  ws.mergeCells(rango)
}

// Escribe un valor conservando el estilo de la celda. `undefined` y null dejan la celda vacía. Si la celda de la
// plantilla no ajusta el texto en varias líneas, se reduce la letra para que quepa en lugar de cortarse (p. ej. el
// nombre completo del programa educativo).
export function escribir(ws, direccion, valor) {
  const celda = ws.getCell(direccion)
  celda.value = valor === undefined || valor === null ? null : valor
  if (typeof celda.value === 'string' && celda.value && !celda.alignment?.wrapText) {
    celda.alignment = { ...celda.alignment, shrinkToFit: true }
  }
  return celda
}

// Ajusta el texto en varias líneas (celdas altas como las de actividades)
export function ajustarTexto(celda) {
  celda.alignment = { ...celda.alignment, wrapText: true, shrinkToFit: false }
  return celda
}

// Copia el estilo de la fila `modelo` (columnas 1..ultimaCol) a las filas [desde..hasta]
export function estiloDeFila(ws, modelo, desde, hasta) {
  const origen = ws.getRow(modelo)
  for (let r = desde; r <= hasta; r++) {
    if (r === modelo) continue
    for (let c = 1; c <= ws.columnCount; c++) ws.getRow(r).getCell(c).style = JSON.parse(JSON.stringify(origen.getCell(c).style ?? {}))
  }
}

export const columna = COL
export const letra = (n) => {
  let s = ''
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(65 + ((x - 1) % 26)) + s
  return s
}
