// Formatos compartidos (extraídos de src/App.tsx sin cambios de comportamiento).

export const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 2,
  }).format(amount)

export const formatDate = (value: string) =>
  new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value}T00:00:00Z`))

export const formatLocalDate = (value: Date) => {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export const formatLocalDateTime = (value: Date) => {
  const date = formatLocalDate(value)
  const hours = String(value.getHours()).padStart(2, '0')
  const minutes = String(value.getMinutes()).padStart(2, '0')
  const seconds = String(value.getSeconds()).padStart(2, '0')
  const milliseconds = String(value.getMilliseconds()).padStart(3, '0')
  return `${date}T${hours}:${minutes}:${seconds}.${milliseconds}`
}

export const dateBeforeMonths = (value: Date, months: number) => {
  const targetDay = value.getDate()
  const result = new Date(value)
  result.setDate(1)
  result.setMonth(result.getMonth() - months)
  const finalDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate()
  result.setDate(Math.min(targetDay, finalDay))
  return result
}

export const dateBeforeDays = (value: Date, days: number) =>
  new Date(value.getFullYear(), value.getMonth(), value.getDate() - days)

export const formatPreciseCurrency = (amount: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)

export const formatLiveCurrency = (amount: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  }).format(amount)

/** Pesos sin centavos: para cifras derivadas que se mueven (no para saldos). */
export const formatPesos = (amount: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(amount)

export const formatVerifiedAt = (value: string) =>
  new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(new Date(value))
