// Modelo de documento → PDF con pdfkit (JavaScript puro: no requiere LibreOffice ni navegador en el servidor).
// Dibuja las mismas celdas que el renderer de Word: saltos de página automáticos, encabezado de tabla repetido
// en cada página y pie con la referencia del documento (propuesta técnica §10.2).
import PDFDocument from 'pdfkit'
import { env } from '../../configuraciones/env.js'

const AZUL = '#1F3864'
const GRIS = '#E7E6E6'
const BORDE = '#808080'
const TAM = 7.5
const PAD = 3
const MARGEN = 36

const repartir = (total, pesos) => {
  const suma = pesos.reduce((s, p) => s + p, 0)
  return pesos.map((p) => (total * p) / suma)
}

export function renderizarPdf(doc, pie) {
  return new Promise((resolver, rechazar) => {
    const pdf = new PDFDocument({
      size: 'LETTER', layout: doc.horizontal ? 'landscape' : 'portrait', margins: { top: MARGEN, bottom: MARGEN + 14, left: MARGEN, right: MARGEN },
      bufferPages: true, info: { Title: `${doc.codigo} ${doc.titulo}`, Author: 'UTTEC-DUAL', Creator: 'api-svc-docs' },
    })
    const partes = []
    pdf.on('data', (p) => partes.push(p))
    pdf.on('end', () => resolver(Buffer.concat(partes)))
    pdf.on('error', rechazar)

    const izq = MARGEN
    const ancho = pdf.page.width - MARGEN * 2
    const fondo = () => pdf.page.height - pdf.page.margins.bottom
    let y = MARGEN

    const fuente = (negrita) => pdf.font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(TAM)
    const alto = (texto, w, negrita) => { fuente(negrita); return pdf.heightOfString(String(texto ?? '') || ' ', { width: w - PAD * 2 }) + PAD * 2 }

    function celda(x, yy, w, h, texto, { relleno, negrita, centrado, color = '#000000', sinBorde, lineaArriba } = {}) {
      if (relleno) pdf.rect(x, yy, w, h).fill(relleno)
      if (!sinBorde) pdf.lineWidth(0.5).strokeColor(BORDE).rect(x, yy, w, h).stroke()
      if (lineaArriba) pdf.lineWidth(0.8).strokeColor('#000000').moveTo(x + 10, yy).lineTo(x + w - 10, yy).stroke()
      fuente(negrita).fillColor(color).text(String(texto ?? ''), x + PAD, yy + PAD, { width: w - PAD * 2, align: centrado ? 'center' : 'left' })
      pdf.fillColor('#000000')
    }

    // Una fila de celdas; si no cabe, nueva página (y se redibuja el encabezado de la tabla si lo hay)
    function fila(anchos, textos, opc = [], { minimo = 0, alSaltar } = {}) {
      const h = Math.max(minimo, ...textos.map((t, i) => alto(t, anchos[i], opc[i]?.negrita)))
      if (y + h > fondo()) { pdf.addPage(); y = MARGEN; encabezado(); if (alSaltar) alSaltar() }
      let x = izq
      textos.forEach((t, i) => { celda(x, y, anchos[i], h, t, opc[i]); x += anchos[i] })
      y += h
    }

    function encabezado() {
      const [a, b] = repartir(ancho, [1, 2.6])
      const h = 30
      celda(izq, y, a, h, `${env.INSTITUCION}\n${doc.codigo}${doc.parcial ? ` · Parcial ${doc.parcial}` : ''}`)
      pdf.rect(izq + a, y, b, h).fill(AZUL)
      pdf.font('Helvetica-Bold').fontSize(11).fillColor('#FFFFFF').text(doc.titulo, izq + a + PAD, y + 9, { width: b - PAD * 2, align: 'center' })
      pdf.fillColor('#000000')
      y += h + 6
    }

    function bloque(b) {
      switch (b.tipo) {
        case 'lugarFecha':
          fuente(false).text(b.texto, izq, y, { width: ancho, align: 'right' }); y += 14; break
        case 'seccion':
          fila([ancho], [b.texto], [{ negrita: true, relleno: GRIS }]); break
        case 'campos':
          for (const f of b.filas) {
            const anchos = repartir(ancho, f.flatMap((c) => [c.ancho * 1.1, c.ancho * 1.4]))
            fila(anchos, f.flatMap((c) => [c.etiqueta, c.valor]), f.flatMap(() => [{ relleno: GRIS }, {}]))
          }
          break
        case 'texto':
          if (b.etiqueta) fila([ancho], [b.etiqueta], [{ negrita: true, relleno: GRIS }])
          fila([ancho], [b.texto], [{}], { minimo: b.texto ? 0 : 28 })
          break
        case 'tabla': {
          const anchos = repartir(ancho, b.columnas.map((c) => c.ancho))
          const opcEnc = b.columnas.map((c) => ({ negrita: true, relleno: GRIS, centrado: c.centrado }))
          const dibujarEnc = () => {
            if (b.nota) fila([ancho], [b.nota], [{ negrita: true, relleno: GRIS, centrado: true }])
            fila(anchos, b.columnas.map((c) => c.titulo), opcEnc)
          }
          dibujarEnc()
          const filas = b.filas.length ? b.filas : [b.columnas.map(() => ''), b.columnas.map(() => '')]
          for (const f of filas) fila(anchos, f, b.columnas.map((c) => ({ centrado: c.centrado })), { minimo: 14, alSaltar: dibujarEnc })
          if (b.total) fila(anchos, b.total, b.columnas.map((c) => ({ negrita: true, centrado: c.centrado })))
          break
        }
        case 'firmas': {
          const mitad = ancho / 2
          if (y + 70 > fondo()) { pdf.addPage(); y = MARGEN; encabezado() }
          fuente(true).text(b.titulo, izq, y, { width: ancho }); y += 12
          for (let i = 0; i < b.firmas.length; i += 2) {
            const par = [b.firmas[i], b.firmas[i + 1]]
            if (y + 58 > fondo()) { pdf.addPage(); y = MARGEN; encabezado() }
            y += 34 // espacio para la firma autógrafa
            par.forEach((f, j) => {
              if (f) celda(izq + mitad * j, y, mitad, 24, `${f.nombre || ' '}\n${f.cargo}`, { negrita: true, centrado: true, sinBorde: true, lineaArriba: true })
            })
            y += 26
          }
          break
        }
        default:
      }
      y += 4
    }

    doc.hojas.forEach((hoja, i) => {
      if (i > 0) { pdf.addPage(); y = MARGEN }
      encabezado()
      hoja.forEach(bloque)
    })

    // Pie en todas las páginas: referencia del documento y número de página
    const rango = pdf.bufferedPageRange()
    for (let i = 0; i < rango.count; i++) {
      pdf.switchToPage(rango.start + i)
      const yPie = pdf.page.height - MARGEN
      pdf.font('Helvetica').fontSize(6).fillColor('#595959')
        .text(`${pie}   ·   Página ${i + 1} de ${rango.count}`, MARGEN, yPie, { width: pdf.page.width - MARGEN * 2, align: 'center', lineBreak: false })
    }
    pdf.end()
  })
}
