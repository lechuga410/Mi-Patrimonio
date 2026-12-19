import { describe, expect, it } from 'vitest'
import { formatVerifiedAt } from '../format'

describe('formatVerifiedAt', () => {
  it('usa la zona horaria del dispositivo (sin Bogotá forzada)', () => {
    const ISO = '2026-12-19T15:30:00.000Z'
    const local = new Date(ISO)
    const expectedHour = local.getHours() % 12 || 12
    const out = formatVerifiedAt(ISO)
    const hourText = out.match(/(\d{1,2}):(\d{2})/)?.[1]
    expect(Number(hourText)).toBe(expectedHour)
  })
})
