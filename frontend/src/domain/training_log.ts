import type { EntryRow } from '@/data/types'

export const MODULE = 'training_log'
export const ENTITY = '培训记录'
export const NAME = '培训记录'
export const OPERATION_TERM = "通知培训"
export const FIELDS = ["培训主题", "培训日期", "参加人员", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["培训主题", "培训日期", "参加人员"]
export const STATUS_ORDER = ["待通知", "已参加", "已考核", "已通过"]
export const ACTION_RULES: Record<string, string> = {"通知培训": "已参加", "登记考核": "已考核", "标记通过": "已通过"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const shifts = allRows['patrol_shift'] ?? []
  const personnel = values['参加人员']
  if (personnel && shifts.length > 0) {
    const assigned = shifts.some(s => String(s['在岗人员'] ?? '').includes(personnel))
    if (!assigned) warnings.push(`参加人员「${personnel}」未在任何排班记录中出现`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  return {
    totalTrainings: rows.length,
    attendedCount: rows.filter(r => r.status === '已参加').length,
    assessedCount: rows.filter(r => r.status === '已考核').length,
    passedCount: rows.filter(r => r.status === '已通过').length,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  const shifts = allModules?.['patrol_shift'] ?? []
  const shiftPersonnel = new Set(shifts.map(s => s['在岗人员']).filter(Boolean))
  for (const row of rows) {
    const person = String(row['参加人员'] ?? '')
    if (shifts.length > 0 && person && !shiftPersonnel.has(person)) anomalies.push(row)
    if (row.status === '待通知' && !row['培训主题']) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const topics = [...new Set(rows.map(r => r['培训主题']))].filter(Boolean)
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    uniqueTopics: topics.length,
    passRate: rows.filter(r => r.status !== '待通知').length ? ((rows.filter(r => r.status === '已通过').length / rows.filter(r => r.status !== '待通知').length) * 100).toFixed(0) + '%' : '0%',
  }
}