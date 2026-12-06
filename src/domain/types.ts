export const MEDICINE_CATEGORIES = [
  '感冒',
  '肠胃',
  '外伤',
  '慢病',
  '其他',
] as const

export type MedicineCategory = (typeof MEDICINE_CATEGORIES)[number] | string

export const MEDICINE_UNITS = ['片', '粒', '袋', '瓶', '盒', '支', '贴', 'ml'] as const

export type Member = {
  id: string
  name: string
  note?: string
  color: string
}

export type Medicine = {
  id: string
  name: string
  strength?: string
  instructions?: string
  quantity: number
  unit: string
  expiresOn: string
  category: string
  note?: string
  createdAt: string
  updatedAt: string
}

export type Reminder = {
  id: string
  memberId: string
  medicineId: string
  dose: string
  times: string[]
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export type UsageRecord = {
  id: string
  memberId: string
  medicineId: string
  medicineName: string
  dose: string
  takenAt: string
  source: 'reminder' | 'manual'
  note?: string
}

export type KitData = {
  version: 1
  updatedAt: string
  members: Member[]
  medicines: Medicine[]
  reminders: Reminder[]
  usageRecords: UsageRecord[]
}

export type AppSettings = {
  githubToken: string
  githubOwner: string
  githubRepo: string
  githubBranch: string
  dataPath: string
  lastSyncedSha: string | null
  lastSyncedAt: string | null
  pendingSync: boolean
  deductStockOnTake: boolean
}

export type ExpiryLevel = 'ok' | 'd30' | 'd7' | 'd1' | 'today' | 'expired'

export type TodayDoseSlot = {
  key: string
  reminderId: string
  memberId: string
  medicineId: string
  memberName: string
  medicineName: string
  dose: string
  time: string
  taken: boolean
}

export const MEMBER_COLORS = [
  '#1a5c45',
  '#2d6a8f',
  '#b45309',
  '#9f1239',
  '#5b21b6',
  '#0f766e',
  '#a16207',
  '#334155',
]

export function createEmptyKit(now = new Date().toISOString()): KitData {
  return {
    version: 1,
    updatedAt: now,
    members: [
      {
        id: crypto.randomUUID(),
        name: '我',
        color: MEMBER_COLORS[0],
      },
    ],
    medicines: [],
    reminders: [],
    usageRecords: [],
  }
}

export function createDefaultSettings(): AppSettings {
  return {
    githubToken: '',
    githubOwner: 'salenju',
    githubRepo: 'stock-advisor-data',
    githubBranch: 'main',
    dataPath: 'kit.json',
    lastSyncedSha: null,
    lastSyncedAt: null,
    pendingSync: false,
    deductStockOnTake: true,
  }
}
