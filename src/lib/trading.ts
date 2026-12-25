// Telemetría de trading: tipos, lectura del puente y armado de lotes.
//
// La verdad son los DEALS que sube scripts/trading-bridge.py. Aquí se agrupan por lote
// (position_id) para saber si una operación se ganó o se perdió, y se resume la cuenta.
// Nada de esto puede operar: solo lee lo que MetaTrader ya registró.

export interface CuentaTrading {
  login: string
  server: string
  broker: string
  currency: string
  leverage: number
  mode: 'demo' | 'real'
  balance: number
  equity: number
  marginFree: number
  openPositions: number
  updatedAt: string
}

export interface PosicionTrading {
  positionId: number
  symbol: string
  side: 'buy' | 'sell'
  volume: number
  priceOpen: number
  priceCurrent: number
  profit: number
  swap: number
  openedAt: string | null
}

export interface DealTrading {
  ticket: number
  positionId: number
  symbol: string
  type: string
  entry: 'in' | 'out' | 'inout' | string
  volume: number
  price: number
  profit: number
  commission: number
  swap: number
  fee: number
  time: string
  comment?: string
}

export interface EstadoTrading {
  account: CuentaTrading | null
  positions: PosicionTrading[]
  deals: DealTrading[]
}

export type ResultadoLote = 'ganada' | 'perdida' | 'sin cambios'

export interface Lote {
  positionId: number
  symbol: string
  side: 'buy' | 'sell'
  /** Volumen que entró al mercado. */
  volume: number
  /** Volumen ya cerrado. */
  closedVolume: number
  /** profit + commission + swap + fee de la operación. */
  net: number
  bruto: number
  costos: number
  openedAt: string | null
  closedAt: string | null
  minutos: number | null
  result: ResultadoLote
  /** Temas de verdad de la operación: un precio de entrada y otro de salida. */
  entryPrice: number | null
  exitPrice: number | null
}

export interface ResumenTrading {
  cerradas: number
  ganadas: number
  perdidas: number
  sinCambios: number
  neto: number
  tasaAcierto: number
  mejor: Lote | null
  peor: Lote | null
}

const numero = (value: unknown): number => (Number.isFinite(Number(value)) ? Number(value) : 0)
const fecha = (value: string | null | undefined): number | null => {
  if (!value) return null
  const tiempo = new Date(value).getTime()
  return Number.isFinite(tiempo) ? tiempo : null
}

/** Agrupa los deals por lote y calcula su resultado neto. */
export function construirLotes(deals: DealTrading[]): Lote[] {
  const porLote = new Map<number, DealTrading[]>()
  for (const deal of deals) {
    if (!Number.isFinite(deal.positionId) || deal.positionId <= 0) continue
    const lista = porLote.get(deal.positionId)
    if (lista) lista.push(deal)
    else porLote.set(deal.positionId, [deal])
  }

  const lotes: Lote[] = []
  for (const [positionId, grupo] of porLote) {
    const orden = [...grupo].sort((a, b) => (fecha(a.time) ?? 0) - (fecha(b.time) ?? 0))
    const entrada = orden.find((deal) => deal.entry === 'in') ?? orden[0]
    const salidas = orden.filter((deal) => deal.entry === 'out' || deal.entry === 'inout')
    const bruto = orden.reduce((total, deal) => total + numero(deal.profit), 0)
    const costos = orden.reduce((total, deal) => total + numero(deal.commission) + numero(deal.swap) + numero(deal.fee), 0)
    const net = bruto + costos
    const closedVolume = salidas.reduce((total, deal) => total + numero(deal.volume), 0)
    const primeraSalida = salidas.length ? salidas[0] : null
    const ultimaSalida = salidas.length ? salidas[salidas.length - 1] : null
    const abierto = fecha(entrada?.time)
    const cerrado = fecha(ultimaSalida?.time)

    lotes.push({
      positionId,
      symbol: entrada?.symbol ?? orden[0].symbol,
      side: entrada?.type === 'sell' ? 'sell' : 'buy',
      volume: numero(entrada?.volume),
      closedVolume,
      net,
      bruto,
      costos,
      openedAt: entrada?.time ?? null,
      closedAt: ultimaSalida?.time ?? null,
      minutos: abierto !== null && cerrado !== null ? Math.max(Math.round((cerrado - abierto) / 60000), 0) : null,
      result: net > 0.004 ? 'ganada' : net < -0.004 ? 'perdida' : 'sin cambios',
      entryPrice: entrada ? numero(entrada.price) : null,
      exitPrice: primeraSalida ? numero(primeraSalida.price) : null,
    })
  }

  return lotes.sort((a, b) => (fecha(b.closedAt) ?? fecha(b.openedAt) ?? 0) - (fecha(a.closedAt) ?? fecha(a.openedAt) ?? 0))
}

/** Resumen de las operaciones cerradas. */
export function resumirLotes(lotes: Lote[]): ResumenTrading {
  const cerradas = lotes.filter((lote) => lote.closedAt !== null)
  const ganadas = cerradas.filter((lote) => lote.result === 'ganada')
  const perdidas = cerradas.filter((lote) => lote.result === 'perdida')
  const sinCambios = cerradas.filter((lote) => lote.result === 'sin cambios')
  const neto = cerradas.reduce((total, lote) => total + lote.net, 0)
  const decididas = ganadas.length + perdidas.length
  const tasaAcierto = decididas ? (ganadas.length / decididas) * 100 : 0
  const ordenadas = [...cerradas].sort((a, b) => b.net - a.net)

  return {
    cerradas: cerradas.length,
    ganadas: ganadas.length,
    perdidas: perdidas.length,
    sinCambios: sinCambios.length,
    neto,
    tasaAcierto,
    mejor: ordenadas[0] ?? null,
    peor: ordenadas[ordenadas.length - 1] ?? null,
  }
}

/** "1 h 05 min" o "12 min". */
export function duracion(minutos: number | null): string {
  if (minutos === null) return '—'
  if (minutos < 60) return `${minutos} min`
  const horas = Math.floor(minutos / 60)
  const resto = minutos % 60
  if (horas < 24) return resto ? `${horas} h ${String(resto).padStart(2, '0')} min` : `${horas} h`
  const dias = Math.floor(horas / 24)
  return `${dias} d ${horas % 24} h`
}

/** Lee la telemetría del puente. Devuelve null si el servidor no responde (modo local). */
export async function leerEstadoTrading(): Promise<EstadoTrading | null> {
  try {
    const respuesta = await fetch('/api/trading', { headers: { accept: 'application/json' } })
    if (!respuesta.ok) return null
    const datos = (await respuesta.json()) as EstadoTrading
    return {
      account: datos.account ?? null,
      positions: Array.isArray(datos.positions) ? datos.positions : [],
      deals: Array.isArray(datos.deals) ? datos.deals : [],
    }
  } catch {
    return null
  }
}
