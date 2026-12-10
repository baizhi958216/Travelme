export interface CurrencyInfo {
  code: string
  symbol: string
  name: string
  rateToCNY: number
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: 'CNY', symbol: '¥', name: '人民币', rateToCNY: 1 },
  { code: 'JPY', symbol: '¥', name: '日元', rateToCNY: 0.048 },
  { code: 'USD', symbol: '$', name: '美元', rateToCNY: 7.22 },
  { code: 'EUR', symbol: '€', name: '欧元', rateToCNY: 7.82 },
  { code: 'GBP', symbol: '£', name: '英镑', rateToCNY: 9.18 },
  { code: 'HKD', symbol: 'HK$', name: '港币', rateToCNY: 0.93 },
  { code: 'MOP', symbol: 'MOP$', name: '澳门元', rateToCNY: 0.90 },
  { code: 'TWD', symbol: 'NT$', name: '新台币', rateToCNY: 0.22 },
  { code: 'KRW', symbol: '₩', name: '韩元', rateToCNY: 0.0052 },
  { code: 'THB', symbol: '฿', name: '泰铢', rateToCNY: 0.21 },
  { code: 'SGD', symbol: 'S$', name: '新加坡元', rateToCNY: 5.38 },
  { code: 'MYR', symbol: 'RM', name: '马来西亚林吉特', rateToCNY: 1.62 },
  { code: 'AUD', symbol: 'A$', name: '澳元', rateToCNY: 4.72 },
  { code: 'NZD', symbol: 'NZ$', name: '新西兰元', rateToCNY: 4.30 },
  { code: 'CAD', symbol: 'CA$', name: '加拿大元', rateToCNY: 5.20 },
  { code: 'CHF', symbol: 'CHF', name: '瑞士法郎', rateToCNY: 8.18 },
  { code: 'VND', symbol: '₫', name: '越南盾', rateToCNY: 0.00028 },
  { code: 'IDR', symbol: 'Rp', name: '印尼盾', rateToCNY: 0.00045 },
  { code: 'PHP', symbol: '₱', name: '菲律宾比索', rateToCNY: 0.125 },
  { code: 'AED', symbol: 'AED', name: '阿联酋迪拉姆', rateToCNY: 1.97 },
]

export function getCurrencyInfo(code: string): CurrencyInfo {
  return CURRENCIES.find(c => c.code === code) ?? { code, symbol: code, name: code, rateToCNY: 1 }
}

/**
 * Convert 1 unit of `from` currency into `to` currency.
 * Uses `ratesToCNY` (live rates map where value = 1 unit in CNY) when available,
 * falling back to built-in baseline rates.
 */
export function getExchangeRate(
  from: string,
  to: string,
  ratesToCNY?: Record<string, number> | null,
): number {
  if (from === to)
    return 1
  const fromRate = ratesToCNY?.[from] ?? getCurrencyInfo(from).rateToCNY
  const toRate = ratesToCNY?.[to] ?? getCurrencyInfo(to).rateToCNY
  if (!Number.isFinite(fromRate) || !Number.isFinite(toRate) || toRate <= 0)
    return 1
  return Number((fromRate / toRate).toFixed(6))
}

export interface SettlementTransfer {
  fromUserId: string
  toUserId: string
  amount: number
}

/**
 * Calculate minimum number of transfers to settle AA expenses in base currency.
 */
export function calculateSettlements(
  expenses: Array<{ paidByUserId: string, splitUserIds: string[], baseAmount: number }>,
): SettlementTransfer[] {
  const balances = new Map<string, number>()

  for (const exp of expenses) {
    if (!exp.splitUserIds.length)
      continue
    balances.set(exp.paidByUserId, (balances.get(exp.paidByUserId) ?? 0) + exp.baseAmount)
    const share = exp.baseAmount / exp.splitUserIds.length
    for (const uid of exp.splitUserIds) {
      balances.set(uid, (balances.get(uid) ?? 0) - share)
    }
  }

  const debtors: Array<{ userId: string, amount: number }> = []
  const creditors: Array<{ userId: string, amount: number }> = []

  for (const [userId, bal] of balances.entries()) {
    const rounded = Math.round(bal * 100) / 100
    if (rounded < -0.01)
      debtors.push({ userId, amount: -rounded })
    else if (rounded > 0.01)
      creditors.push({ userId, amount: rounded })
  }

  debtors.sort((a, b) => b.amount - a.amount)
  creditors.sort((a, b) => b.amount - a.amount)

  const transfers: SettlementTransfer[] = []
  let i = 0
  let j = 0

  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount)
    if (pay > 0.01) {
      transfers.push({
        fromUserId: debtors[i].userId,
        toUserId: creditors[j].userId,
        amount: Math.round(pay * 100) / 100,
      })
    }
    debtors[i].amount -= pay
    creditors[j].amount -= pay
    if (debtors[i].amount < 0.01)
      i++
    if (creditors[j].amount < 0.01)
      j++
  }

  return transfers
}

export interface DestinationPreset {
  name: string
  countryCode: string
  scope: 'domestic' | 'international'
  baseCurrency: string
  timezone: string
  coverTheme: string
}

export const DESTINATION_PRESETS: DestinationPreset[] = [
  { name: '京都 · 大阪', countryCode: 'JP', scope: 'international', baseCurrency: 'JPY', timezone: 'Asia/Tokyo', coverTheme: 'sakura' },
  { name: '大理 · 丽江', countryCode: 'CN', scope: 'domestic', baseCurrency: 'CNY', timezone: 'Asia/Shanghai', coverTheme: 'sage' },
  { name: '巴黎 · 南法', countryCode: 'FR', scope: 'international', baseCurrency: 'EUR', timezone: 'Europe/Paris', coverTheme: 'sky' },
  { name: '曼谷 · 清迈', countryCode: 'TH', scope: 'international', baseCurrency: 'THB', timezone: 'Asia/Bangkok', coverTheme: 'apricot' },
  { name: '阿勒泰 · 伊犁', countryCode: 'CN', scope: 'domestic', baseCurrency: 'CNY', timezone: 'Asia/Shanghai', coverTheme: 'lavender' },
  { name: '首尔 · 济州岛', countryCode: 'KR', scope: 'international', baseCurrency: 'KRW', timezone: 'Asia/Seoul', coverTheme: 'sky' },
  { name: '成都 · 九寨沟', countryCode: 'CN', scope: 'domestic', baseCurrency: 'CNY', timezone: 'Asia/Shanghai', coverTheme: 'apricot' },
  { name: '新加坡', countryCode: 'SG', scope: 'international', baseCurrency: 'SGD', timezone: 'Asia/Singapore', coverTheme: 'sage' },
]

/**
 * WGS-84 to GCJ-02 coordinate transform for domestic China map compatibility.
 */
export function wgs84ToGcj02(lat: number, lng: number): { lat: number, lng: number } {
  if (lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271)
    return { lat, lng }
  const a = 6378245.0
  const ee = 0.006693421622965943
  const dLat = transformLat(lng - 105.0, lat - 35.0)
  const dLng = transformLng(lng - 105.0, lat - 35.0)
  const radLat = (lat / 180.0) * Math.PI
  let magic = Math.sin(radLat)
  magic = 1 - ee * magic * magic
  const sqrtMagic = Math.sqrt(magic)
  return {
    lat: lat + (dLat * 180.0) / (((a * (1 - ee)) / (magic * sqrtMagic)) * Math.PI),
    lng: lng + (dLng * 180.0) / ((a / sqrtMagic) * Math.cos(radLat) * Math.PI),
  }
}

function transformLat(x: number, y: number): number {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x))
  ret += ((20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0) / 3.0
  ret += ((20.0 * Math.sin(y * Math.PI) + 40.0 * Math.sin((y / 3.0) * Math.PI)) * 2.0) / 3.0
  ret += ((160.0 * Math.sin((y / 12.0) * Math.PI) + 320 * Math.sin((y * Math.PI) / 30.0)) * 2.0) / 3.0
  return ret
}

function transformLng(x: number, y: number): number {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x))
  ret += ((20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0) / 3.0
  ret += ((20.0 * Math.sin(x * Math.PI) + 40.0 * Math.sin((x / 3.0) * Math.PI)) * 2.0) / 3.0
  ret += ((150.0 * Math.sin((x / 12.0) * Math.PI) + 300.0 * Math.sin((x / 30.0) * Math.PI)) * 2.0) / 3.0
  return ret
}

/**
 * Build external map URL: Amap (高德) for domestic China, Google Maps for international.
 */
export function buildMapUrl(params: {
  scope: 'domestic' | 'international'
  locationName: string
  lat?: number | null
  lng?: number | null
}): string {
  const q = encodeURIComponent(params.locationName || '')
  if (params.scope === 'domestic') {
    if (params.lat != null && params.lng != null) {
      const gcj = wgs84ToGcj02(params.lat, params.lng)
      return `https://uri.amap.com/marker?position=${gcj.lng.toFixed(6)},${gcj.lat.toFixed(6)}&name=${q}`
    }
    return `https://uri.amap.com/search?keyword=${q}`
  }
  if (params.lat != null && params.lng != null) {
    return `https://www.google.com/maps/search/?api=1&query=${params.lat},${params.lng}`
  }
  return `https://www.google.com/maps/search/?api=1&query=${q}`
}

export function getTripDayCount(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00Z`)
  const end = new Date(`${endDate}T00:00:00Z`)
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
  return Math.max(1, Math.min(diff + 1, 60))
}

export function getDateForDayIndex(startDate: string, dayIndex: number): string {
  const d = new Date(`${startDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + dayIndex)
  return d.toISOString().slice(0, 10)
}
