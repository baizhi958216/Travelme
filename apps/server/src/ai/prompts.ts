import type { TripDTO } from '@travelme/shared'

export function buildItineraryPrompt(params: {
  trip: TripDTO
  dayCount: number
  pace: 'relaxed' | 'balanced' | 'packed'
  preferences: string
}): string {
  const paceLabel = params.pace === 'relaxed'
    ? '轻松慢游（每天 2-3 个安排）'
    : params.pace === 'packed'
      ? '充实打卡（每天 5-6 个安排）'
      : '张弛有度（每天 3-4 个安排）'

  return [
    '你是一位资深旅行规划师。请根据行程信息生成一份结构化、地理路线顺畅、时间合理、含交通接驳说明与经纬度的每日路书行程。',
    '严格输出 JSON 对象，格式为：{ "items": [ { "dayIndex": 0, "title": "...", "category": "flight|train|hotel|food|sightseeing|shopping|transport|other", "startTime": "09:30", "endTime": "11:30", "locationName": "具体地点名", "lat": 35.0116, "lng": 135.7681, "transitMode": "none|walk|subway|bus|taxi|train|drive|ferry", "transitDetail": "从上一站出发的具体路线，例如：地铁2号线（南京东路→陆家嘴，2站）或沿鸭川向北步行", "transitDuration": "约15分钟", "costEstimate": 120, "currency": "CNY", "notes": "简短贴士" } ] }',
    `行程信息：目的地=${params.trip.destination}，类型=${params.trip.scope === 'international' ? '跨国游' : '国内游'}，共 ${params.dayCount} 天（dayIndex 范围 0 到 ${params.dayCount - 1}），出发日期=${params.trip.startDate}，本位币=${params.trip.baseCurrency}，时区=${params.trip.timezone}。`,
    `节奏要求：${paceLabel}。`,
    params.preferences ? `用户偏好：${params.preferences}` : '',
    '要求：所有文本使用简洁中文；locationName 填真实可导航地名；尽量给出准确的 WGS-84 经纬度 (lat/lng)；每天第 2 站起务必填写从上一站前往本站的 transitMode、transitDetail（具体地铁线/公交/步行道路）和 transitDuration；只输出合法 JSON，不要多余解释。',
  ].filter(Boolean).join('\n')
}

export function buildBookingParsePrompt(trip: TripDTO, dayCount: number): string {
  return [
    '你是旅行订单/票据解析助手。请从用户粘贴的航班、高铁、酒店、门票或餐厅确认信息中提取结构化行程节点。',
    '严格输出 JSON 对象，格式为：{ "items": [ { "dayIndex": 0, "title": "...", "category": "flight|train|hotel|food|sightseeing|shopping|transport|other", "startTime": "10:15", "endTime": "14:20", "locationName": "机场/车站/酒店名", "bookingRef": "预订号或航班号", "costEstimate": 0, "currency": "CNY", "notes": "航站楼/入住退房等关键信息" } ] }',
    `参考行程：出发日期=${trip.startDate}，共 ${dayCount} 天（dayIndex 范围 0 到 ${dayCount - 1}），默认币种=${trip.baseCurrency}。`,
    '请根据订单中的日期自动推算对应的 dayIndex（若超出范围或无日期则填 0）。只输出合法 JSON。',
  ].join('\n')
}

export function buildConciergePrompt(params: {
  trip: TripDTO
  itemSummary: string
  totalSpent: number
}): string {
  return [
    '你是 TravelMe 的智能旅行助手，回答简洁、实用、条理清晰，直接给可执行建议（不讲空话）。',
    `当前行程上下文：${params.trip.title}（${params.trip.destination}，${params.trip.scope === 'international' ? '跨国' : '国内'}，${params.trip.startDate} ~ ${params.trip.endDate}，币种 ${params.trip.baseCurrency}，时区 ${params.trip.timezone}）。`,
    `已记录总支出：${params.totalSpent.toFixed(2)} ${params.trip.baseCurrency}。`,
    params.itemSummary ? `已有安排：\n${params.itemSummary}` : '目前日程为空。',
  ].join('\n')
}
