import type { EntryRow } from '@/data/types'

export const MODULE = 'patrol_line'
export const ENTITY = '巡护线路'
export const NAME = '巡护线路'
export const OPERATION_TERM = "分配线路"
export const FIELDS = ["线路编号", "起止地点", "线路长度", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["线路编号", "起止地点", "线路长度"]
export const STATUS_ORDER = ["待分配", "已分配", "已完成", "已关闭"]
export const ACTION_RULES: Record<string, string> = {"分配线路": "已分配", "标记完成": "已完成", "关闭线路": "已关闭"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const shifts = allRows['patrol_shift'] ?? []
  const hasShift = shifts.some(s => s['线路分配'] === values['线路编号'])
  if (values['线路编号'] && !hasShift && shifts.length > 0) {
    warnings.push(`线路编号「${values['线路编号']}」未在任何排班记录中使用`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  const lines = rows.filter(r => !r.abnormal)
  return {
    totalLines: rows.length,
    assignedLines: rows.filter(r => r.status === '已分配').length,
    completedLines: rows.filter(r => r.status === '已完成').length,
    avgLength: lines.length ? lines.reduce((s, r) => s + Number(r['线路长度'] ?? 0), 0) / lines.length : 0,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  const shifts = allModules?.['patrol_shift'] ?? []
  const shiftLineIds = new Set(shifts.map(s => s['线路分配']))
  for (const row of rows) {
    const len = Number(row['线路长度'] ?? 0)
    if (len <= 0) anomalies.push(row)
    if (row.status === '已完成' && !shiftLineIds.has(String(row['线路编号'] ?? ''))) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const assigned = rows.filter((r) => r.status === '已分配')
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    totalLength: rows.reduce((s, r) => s + Number(r['线路长度'] ?? 0), 0),
    assignedRangers: [...new Set(assigned.map(r => r['巡护员']))].filter(Boolean),
    closedRatio: rows.length ? (rows.filter(r => r.status === '已关闭').length / rows.length).toFixed(2) : '0',
  }
}