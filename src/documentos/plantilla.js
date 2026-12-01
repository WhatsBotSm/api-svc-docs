// Abre la plantilla oficial de un formato (plantillas/FOR-GSE-SAC-01-<clave>.xlsx) y deja solo la hoja
// "Formato": las hojas "Números" y "Llenado" son el instructivo de la propia plantilla y no van en el documento.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ExcelJS from 'exceljs'

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'plantillas')
export const archivoPlantilla = (clave) => path.join(DIR, `FOR-GSE-SAC-01-${clave}.xlsx`)

export async function abrirPlantilla(clave) {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(archivoPlantilla(clave))
  for (const ws of [...wb.worksheets]) if (ws.name !== 'Formato') wb.removeWorksheet(ws.id)
  const ws = wb.getWorksheet('Formato')
  if (!ws) throw new Error(`La plantilla ${clave} no tiene la hoja "Formato"`)
  return { wb, ws }
}

// Copia la hoja (estilos, combinaciones, configuración de impresión, pie y logo) dentro del mismo libro.
// El formato M lleva una hoja por puesto de aprendizaje.
export function duplicarHoja(wb, ws, nombre) {
  const copia = wb.addWorksheet(nombre)
  const modelo = JSON.parse(JSON.stringify({ ...ws.model, merges: undefined }))
  copia.model = { ...modelo, name: nombre, mergeCells: ws.model.merges }
  // El modelo ya trae las imágenes en algunas versiones de exceljs; solo se agregan si no llegaron
  if (!copia.getImages().length) for (const img of ws.getImages()) copia.addImage(img.imageId, { tl: img.range.tl, br: img.range.br, editAs: img.range.editAs })
  return copia
}

// Primera fila (desde `desde`) cuya celda en la columna `col` coincide con la expresión
export function buscarFila(ws, col, regex, desde = 1) {
  for (let r = desde; r <= ws.rowCount; r++) {
    const v = ws.getCell(`${col}${r}`).value
    const t = typeof v === 'object' && v?.richText ? v.richText.map((x) => x.text).join('') : v
    if (typeof t === 'string' && regex.test(t)) return r
  }
  throw new Error(`No se encontró ${regex} en la columna ${col}`)
}
