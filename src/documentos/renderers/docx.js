// Modelo de documento → Word (.docx) con tablas nativas, para que el Enlace pueda ajustarlo si hace falta.
import {
  AlignmentType, BorderStyle, Document, Footer, PageOrientation, Packer, Paragraph, ShadingType, Table, TableCell, TableRow,
  TextRun, VerticalAlign, WidthType,
} from 'docx'
import { env } from '../../configuraciones/env.js'

const AZUL = '1F3864'
const GRIS = 'E7E6E6'
const FUENTE = 'Arial'
const TAM = 16 // medios puntos: 8 pt
const CARTA = { ancho: 12240, alto: 15840 } // twips
const MARGEN = 720 // 0.5"

const borde = { style: BorderStyle.SINGLE, size: 4, color: '808080' }
const bordes = { top: borde, bottom: borde, left: borde, right: borde }
const sinBordes = Object.fromEntries(['top', 'bottom', 'left', 'right'].map((k) => [k, { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }]))

// Texto con saltos de línea → párrafos
function parrafos(texto, { negrita = false, centrado = false, color, tam = TAM } = {}) {
  const lineas = String(texto ?? '').split('\n')
  return lineas.map((l) => new Paragraph({
    alignment: centrado ? AlignmentType.CENTER : AlignmentType.LEFT,
    spacing: { before: 20, after: 20 },
    children: [new TextRun({ text: l, bold: negrita, font: FUENTE, size: tam, ...(color ? { color } : {}) })],
  }))
}

const celda = (texto, ancho, opc = {}) => new TableCell({
  width: { size: ancho, type: WidthType.DXA },
  borders: opc.sinBordes ? sinBordes : (opc.bordes ?? bordes),
  verticalAlign: VerticalAlign.CENTER,
  ...(opc.relleno ? { shading: { type: ShadingType.CLEAR, color: 'auto', fill: opc.relleno } } : {}),
  ...(opc.span ? { columnSpan: opc.span } : {}),
  margins: { top: 40, bottom: 40, left: 80, right: 80 },
  children: parrafos(texto, opc),
})

const tablaDe = (anchos, filas) => new Table({
  width: { size: anchos.reduce((s, a) => s + a, 0), type: WidthType.DXA },
  columnWidths: anchos,
  rows: filas,
})

const repartir = (total, pesos) => {
  const suma = pesos.reduce((s, p) => s + p, 0)
  const anchos = pesos.map((p) => Math.floor((total * p) / suma))
  anchos[anchos.length - 1] += total - anchos.reduce((s, a) => s + a, 0)
  return anchos
}

function bloque(b, ancho) {
  switch (b.tipo) {
    case 'lugarFecha':
      return [new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { after: 80 }, children: [new TextRun({ text: b.texto, font: FUENTE, size: TAM })] })]
    case 'seccion':
      return [tablaDe([ancho], [new TableRow({ children: [celda(b.texto, ancho, { negrita: true, relleno: GRIS })] })])]
    case 'campos':
      return b.filas.map((fila) => {
        const pesos = fila.flatMap((c) => [c.ancho * 1.1, c.ancho * 1.4])
        const anchos = repartir(ancho, pesos)
        return tablaDe(anchos, [new TableRow({
          children: fila.flatMap((c, i) => [celda(c.etiqueta, anchos[i * 2], { relleno: GRIS }), celda(c.valor, anchos[i * 2 + 1])]),
        })])
      })
    case 'texto': {
      const filas = []
      if (b.etiqueta) filas.push(new TableRow({ children: [celda(b.etiqueta, ancho, { negrita: true, relleno: GRIS })] }))
      filas.push(new TableRow({ height: { value: b.texto ? 0 : 500, rule: 'atLeast' }, children: [celda(b.texto, ancho)] }))
      return [tablaDe([ancho], filas)]
    }
    case 'tabla': {
      const anchos = repartir(ancho, b.columnas.map((c) => c.ancho))
      const enc = new TableRow({ tableHeader: true, children: b.columnas.map((c, i) => celda(c.titulo, anchos[i], { negrita: true, relleno: GRIS, centrado: c.centrado })) })
      const cuerpo = (b.filas.length ? b.filas : [b.columnas.map(() => ''), b.columnas.map(() => '')]) // filas vacías para llenar a mano
        .map((f) => new TableRow({ children: f.map((t, i) => celda(t, anchos[i], { centrado: b.columnas[i].centrado })) }))
      const total = b.total ? [new TableRow({ children: b.total.map((t, i) => celda(t, anchos[i], { negrita: true, centrado: b.columnas[i].centrado })) })] : []
      const filas = [enc, ...cuerpo, ...total]
      if (b.nota) filas.unshift(new TableRow({ children: [celda(b.nota, ancho, { negrita: true, relleno: GRIS, span: b.columnas.length, centrado: true })] }))
      return [tablaDe(anchos, filas)]
    }
    case 'firmas': {
      const mitad = Math.floor(ancho / 2)
      const filas = [new TableRow({ children: [celda(b.titulo, mitad * 2, { negrita: true, span: 2, sinBordes: true })] })]
      for (let i = 0; i < b.firmas.length; i += 2) {
        const par = [b.firmas[i], b.firmas[i + 1]]
        filas.push(new TableRow({ height: { value: 700, rule: 'atLeast' }, children: par.map(() => celda('', mitad, { sinBordes: true })) }))
        filas.push(new TableRow({
          children: par.map((f) => celda(f ? `${f.nombre || ' '}\n${f.cargo}` : '', mitad, {
            negrita: true, centrado: true,
            bordes: f ? { ...sinBordes, top: { style: BorderStyle.SINGLE, size: 6, color: '000000' } } : sinBordes,
          })),
        }))
      }
      return [tablaDe([mitad, mitad], filas)]
    }
    default:
      return []
  }
}

function encabezado(doc, ancho) {
  const anchos = repartir(ancho, [1, 2.6])
  return tablaDe(anchos, [new TableRow({
    children: [
      celda(`${env.INSTITUCION}\n${doc.codigo}${doc.parcial ? ` · Parcial ${doc.parcial}` : ''}`, anchos[0], { tam: 14 }),
      celda(doc.titulo, anchos[1], { negrita: true, centrado: true, relleno: AZUL, color: 'FFFFFF', tam: 22 }),
    ],
  })])
}

export async function renderizarDocx(doc, pie) {
  const ancho = (doc.horizontal ? CARTA.alto : CARTA.ancho) - MARGEN * 2
  const separador = () => new Paragraph({ spacing: { after: 60 }, children: [] })
  const sections = doc.hojas.map((hoja) => ({
    properties: {
      page: {
        size: { width: CARTA.ancho, height: CARTA.alto, orientation: doc.horizontal ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT },
        margin: { top: MARGEN, bottom: MARGEN, left: MARGEN, right: MARGEN },
      },
    },
    footers: { default: new Footer({ children: parrafos(pie, { tam: 12, color: '595959' }) }) },
    children: [encabezado(doc, ancho), separador(), ...hoja.flatMap((b) => [...bloque(b, ancho), separador()])],
  }))
  const word = new Document({ creator: 'UTTEC-DUAL', title: `${doc.codigo} ${doc.titulo}`, sections })
  return Packer.toBuffer(word)
}
