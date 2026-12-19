import { describe, expect, it } from 'vitest'
import { parseNuRow, segmentContentRows } from '../financialImport'

// Imagen sintética: fondo blanco con bandas de texto oscuro.
function buildImage(width: number, height: number, bands: [number, number][]): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4).fill(255)
  for (const [top, bottom] of bands) {
    for (let y = top; y <= bottom; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (x % 3 === 2) continue // trazos, no una barra sólida
        const offset = (y * width + x) * 4
        pixels[offset] = 20
        pixels[offset + 1] = 20
        pixels[offset + 2] = 20
      }
    }
  }
  return pixels
}

describe('segmentContentRows: filas por contenido cuando no hay separadores grises', () => {
  it('detecta tres filas en fondo blanco puro (el caso de los pantallazos de Nu)', () => {
    // Cada fila = dos "líneas" de texto; entre filas hay un hueco grande.
    const pixels = buildImage(200, 300, [[20, 28], [32, 40], [120, 128], [132, 140], [220, 228], [232, 240]])
    expect(segmentContentRows(pixels, 200, 300)).toEqual([0, 80, 180, 300])
  })

  it('una sola fila ocupa toda la imagen (recorte de un movimiento)', () => {
    const pixels = buildImage(200, 120, [[30, 38], [44, 52]])
    expect(segmentContentRows(pixels, 200, 120)).toEqual([0, 120])
  })

  it('imagen en blanco no inventa filas', () => {
    const pixels = new Uint8ClampedArray(200 * 120 * 4).fill(255)
    expect(segmentContentRows(pixels, 200, 120)).toEqual([0, 120])
  })

  it('ignora motas de suciedad de menos de 6px', () => {
    const pixels = buildImage(200, 200, [[40, 48], [52, 60], [150, 152]])
    expect(segmentContentRows(pixels, 200, 200)).toEqual([0, 200])
  })
})

describe('parseNuRow: el formato de la captura de Nu', () => {
  const row = 'Agregaste dinero a tu Cajita ............\n19 dic - 16:10\n-$160.000,00'

  it('lee monto, fecha, hora y lo clasifica como aporte a inversión', () => {
    const [transaction] = parseNuRow(row, 'nu.jpg', 2026, 90, { sign: 'negative' })
    expect(transaction).toBeDefined()
    expect(transaction.amount).toBe('160000.00')
    expect(transaction.date).toBe('2026-12-19')
    expect(transaction.time).toBe('16:10')
    expect(transaction.title).toBe('Agregaste dinero a tu Cajita')
    expect(transaction.direction).toBe('transfer')
    expect(transaction.category).toBe('Aporte a inversión')
    expect(transaction.institution).toBe('Nu')
    expect(transaction.account).toBe('Cajita')
  })

  it('si el OCR pierde el monto, conserva la fila con el monto VACÍO para llenarlo a mano', () => {
    const sinMonto = 'Agregaste dinero a tu Cajita ............\n19 dic - 16:10'
    const [transaction] = parseNuRow(sinMonto, 'nu.jpg', 2026, 70, { sign: 'negative' })
    expect(transaction).toBeDefined()
    expect(transaction.amount).toBe('')
    expect(transaction.date).toBe('2026-12-19')
    expect(transaction.title).toBe('Agregaste dinero a tu Cajita')
    expect(transaction.confidence).toBe('low')
  })

  it('si el OCR pierde la fecha, la deja vacía y usa la fecha vecina si se la dan', () => {
    const sinFecha = 'Agregaste dinero a tu Cajita ....\n-$160.000,00'
    const [transaction] = parseNuRow(sinFecha, 'nu.jpg', 2026, 60, { fallbackDate: '2026-12-19' })
    expect(transaction.date).toBe('2026-12-19')
    const [sinNada] = parseNuRow(sinFecha, 'nu.jpg', 2026, 60, {})
    expect(sinNada.date).toBe('')
    expect(sinNada.amount).toBe('160000.00')
  })

  it('no inventa filas a partir de ruido sin señales de movimiento', () => {
    expect(parseNuRow('Total disponible\nhola', 'nu.jpg', 2026, 40, {})).toEqual([])
  })
})
