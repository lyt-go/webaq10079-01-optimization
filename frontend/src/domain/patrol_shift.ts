import type { EntryRow } from '@/data/types'

export const MODULE = 'patrol_shift'
export const ENTITY = '巡护排班'
export const NAME = '巡护排班'
export const OPERATION_TERM = "排定班次"
export const FIELDS = ["排班日期", "线路分配", "在岗人员", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["排班日期", "线路分配", "在岗人员"]
export const STATUS_ORDER = ["待排班", "已排班", "已执行", "已归档"]
export const ACTION_RULES: Record<string, string> = {"排定班次": "已排班", "标记执行": "已执行", "归档排班": "已归档"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const lines = allRows['patrol_line'] ?? []
  const vehicles = allRows['vehicle_log'] ?? []
  const lineId = values['线路分配']
  if (lineId && lines.length > 0) {
    const exists = lines.some(l => l['线路编号'] === lineId)
    if (!exists) warnings.push(`线路「${lineId}」在巡护线路中不存在`)
  }
  const hasVehicle = vehicles.some(v => v.status === '已出车')
  if (!hasVehicle && vehicles.length > 0) warnings.push('当前无可用出勤车辆，建议先调度车辆')
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  return {
    totalShifts: rows.length,
    scheduledShifts: rows.filter(r => r.status === '已排班').length,
    executedShifts: rows.filter(r => r.status === '已执行').length,
    archivedShifts: rows.filter(r => r.status === '已归档').length,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  const lines = allModules?.['patrol_line'] ?? []
  const lineIds = new Set(lines.map(l => l['线路编号']))
  for (const row of rows) {
    if (!row['排班日期']) anomalies.push(row)
    const alloc = String(row['线路分配'] ?? '')
    if (lines.length > 0 && alloc && !lineIds.has(alloc)) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const dates = [...new Set(rows.map(r => r['排班日期']))].filter(Boolean)
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    scheduleDays: dates.length,
    executionRate: rows.length ? ((rows.filter(r => r.status === '已执行' || r.status === '已归档').length / rows.length) * 100).toFixed(0) + '%' : '0%',
  }
}