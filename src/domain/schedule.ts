import dayjs from 'dayjs'
import type { KitData, TodayDoseSlot, UsageRecord } from './types'

function dateKey(d = dayjs()) {
  return d.format('YYYY-MM-DD')
}

export function buildTodayDoseSlots(kit: KitData, today = dayjs()): TodayDoseSlot[] {
  const day = dateKey(today)
  const takenKeys = new Set(
    kit.usageRecords
      .filter((r) => dayjs(r.takenAt).format('YYYY-MM-DD') === day)
      .map((r) => `${r.memberId}|${r.medicineId}|${dayjs(r.takenAt).format('HH:mm')}`),
  )

  const slots: TodayDoseSlot[] = []

  for (const reminder of kit.reminders) {
    if (!reminder.enabled) continue
    const member = kit.members.find((m) => m.id === reminder.memberId)
    const medicine = kit.medicines.find((m) => m.id === reminder.medicineId)
    if (!member || !medicine) continue

    for (const time of reminder.times) {
      const fuzzyTaken =
        takenKeys.has(`${reminder.memberId}|${reminder.medicineId}|${time}`) ||
        kit.usageRecords.some(
          (r) =>
            r.memberId === reminder.memberId &&
            r.medicineId === reminder.medicineId &&
            dayjs(r.takenAt).format('YYYY-MM-DD') === day &&
            Math.abs(dayjs(`${day}T${time}`).diff(dayjs(r.takenAt), 'minute')) <= 90,
        )

      slots.push({
        key: `${reminder.id}|${day}|${time}`,
        reminderId: reminder.id,
        memberId: reminder.memberId,
        medicineId: reminder.medicineId,
        memberName: member.name,
        medicineName: medicine.name,
        dose: reminder.dose,
        time,
        taken: fuzzyTaken,
      })
    }
  }

  return slots.sort((a, b) => a.time.localeCompare(b.time))
}

export function isSlotDue(slot: TodayDoseSlot, now = dayjs()): boolean {
  if (slot.taken) return false
  const [h, m] = slot.time.split(':').map(Number)
  const due = now.startOf('day').hour(h).minute(m).second(0)
  return !now.isBefore(due)
}

export function findUsageForSlot(
  records: UsageRecord[],
  slot: TodayDoseSlot,
  day = dateKey(),
): UsageRecord | undefined {
  return records.find(
    (r) =>
      r.memberId === slot.memberId &&
      r.medicineId === slot.medicineId &&
      dayjs(r.takenAt).format('YYYY-MM-DD') === day &&
      Math.abs(dayjs(`${day}T${slot.time}`).diff(dayjs(r.takenAt), 'minute')) <= 90,
  )
}
