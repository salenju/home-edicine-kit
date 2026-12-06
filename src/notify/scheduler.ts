import dayjs from 'dayjs'
import { medicinesNeedingExpiryAlert, expiryLabel } from '@/domain/expiry'
import { buildTodayDoseSlots, isSlotDue } from '@/domain/schedule'
import type { KitData } from '@/domain/types'
import { markNotified, wasNotified, pruneOldNotifications } from '@/db/dexie'
import { showLocalNotification } from './permissions'

export async function runNotificationPass(kit: KitData): Promise<void> {
  await pruneOldNotifications()

  const today = dayjs()
  const day = today.format('YYYY-MM-DD')

  const slots = buildTodayDoseSlots(kit, today)
  for (const slot of slots) {
    if (!isSlotDue(slot, today)) continue
    const key = `dose|${slot.key}`
    if (await wasNotified(key)) continue
    await showLocalNotification(`该吃药了 · ${slot.memberName}`, {
      body: `${slot.time} ${slot.medicineName} ${slot.dose}`,
      tag: key,
    })
    await markNotified(key)
  }

  const alerts = medicinesNeedingExpiryAlert(kit.medicines, today)
  for (const { medicine, level } of alerts) {
    const key = `expiry|${medicine.id}|${level}|${day}`
    if (await wasNotified(key)) continue
    await showLocalNotification(`药物${expiryLabel(level)}`, {
      body: `${medicine.name}（有效期 ${medicine.expiresOn}）`,
      tag: key,
    })
    await markNotified(key)
  }
}
