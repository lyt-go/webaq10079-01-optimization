import type { EntryRow } from '@/data/types'

export const MODULE = 'vehicle_log'
export const ENTITY = '车辆调度'
export const NAME = '车辆调度'
export const OPERATION_TERM = "安排出车"
export const FIELDS = ["车牌号", "使用日期", "出勤任务", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["车牌号", "使用日期", "出勤任务"]
export const STATUS_ORDER = ["待调度", "已出车", "已归还", "已维护"]
export const ACTION_RULES: Record<string, string> = {"安排出车": "已出车", "登记归还": "已归还", "送修维护": "已维护"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const shifts = allRows['patrol_shift'] ?? []
  const date = values['使用日期']
  if (date && shifts.length > 0) {
    const hasShift = shifts.some(s => String(s['排班日期'] ?? '') === date)
    if (!hasShift) warnings.push(`${date} 无巡护排班记录，出车可能无对应任务`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  const plates = new Set(rows.map(r => r['车牌号'])).size
  return {
    totalDispatches: rows.length,
    dispatchedVehicles: rows.filter(r => r.status === '已出车').length,
    returnedVehicles: rows.filter(r => r.status === '已归还').length,
    maintainedVehicles: rows.filter(r => r.status === '已维护').length,
    uniquePlates: plates,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  const shifts = allModules?.['patrol_shift'] ?? []
  const shiftDates = new Set(shifts.map(s => s['排班日期']))
  for (const row of rows) {
    if (!row['车牌号']) anomalies.push(row)
    const date = String(row['使用日期'] ?? '')
    if (shifts.length > 0 && date && !shiftDates.has(date)) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    activePlates: [...new Set(rows.filter(r => r.status === '已出车').map(r => r['车牌号']))].filter(Boolean),
    returnRate: rows.length ? ((rows.filter(r => r.status === '已归还' || r.status === '已维护').length / rows.length) * 100).toFixed(0) + '%' : '0%',
  }
}