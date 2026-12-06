import dayjs from 'dayjs'
import type { ExpiryLevel, Medicine } from './types'

export function daysUntilExpiry(expiresOn: string, today = dayjs()): number {
  return dayjs(expiresOn).startOf('day').diff(today.startOf('day'), 'day')
}

export function getExpiryLevel(expiresOn: string, today = dayjs()): ExpiryLevel {
  const days = daysUntilExpiry(expiresOn, today)
  if (days < 0) return 'expired'
  if (days === 0) return 'today'
  if (days <= 1) return 'd1'
  if (days <= 7) return 'd7'
  if (days <= 30) return 'd30'
  return 'ok'
}

export function expiryLabel(level: ExpiryLevel): string {
  switch (level) {
    case 'expired':
      return '已过期'
    case 'today':
      return '今天到期'
    case 'd1':
      return '1天内到期'
    case 'd7':
      return '7天内到期'
    case 'd30':
      return '30天内到期'
    default:
      return '正常'
  }
}

export function medicinesNeedingExpiryAlert(medicines: Medicine[], today = dayjs()) {
  return medicines
    .map((m) => ({ medicine: m, level: getExpiryLevel(m.expiresOn, today) }))
    .filter((x) => x.level !== 'ok')
    .sort((a, b) => daysUntilExpiry(a.medicine.expiresOn, today) - daysUntilExpiry(b.medicine.expiresOn, today))
}
