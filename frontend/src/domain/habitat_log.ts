import type { EntryRow } from '@/data/types'

export const MODULE = 'habitat_log'
export const ENTITY = '栖息地变化'
export const NAME = '栖息地变化'
export const OPERATION_TERM = "登记变化"
export const FIELDS = ["变化类型", "变化面积", "变化时刻", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["变化类型", "变化面积", "变化时刻"]
export const STATUS_ORDER = ["待登记", "已登记", "已评估", "已决策"]
export const ACTION_RULES: Record<string, string> = {"登记变化": "已登记", "评估影响": "已评估", "决策调整": "已决策"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const surveys = allRows['animal_survey'] ?? []
  const changeType = values['变化类型']
  if (changeType && (changeType.includes('退化') || changeType.includes('碎片化')) && surveys.length > 0) {
    const hasSurvey = surveys.some(s => s.status === '已调查' || s.status === '已比对')
    if (!hasSurvey) warnings.push(`栖息地「${changeType}」变化可能影响种群，建议同步调查受影响物种`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  const areaSum = rows.filter(r => !r.abnormal).reduce((s, r) => s + Number(r['变化面积'] ?? 0), 0)
  return {
    totalChanges: rows.length,
    registeredChanges: rows.filter(r => r.status === '已登记').length,
    evaluatedChanges: rows.filter(r => r.status === '已评估').length,
    decisionedChanges: rows.filter(r => r.status === '已决策').length,
    totalAffectedArea: areaSum,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  for (const row of rows) {
    const area = Number(row['变化面积'] ?? -1)
    if (area <= 0) anomalies.push(row)
    if (row.status === '已登记' && row.pending && area > 1000) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const typeCounts: Record<string, number> = {}
  for (const r of rows) {
    const t = String(r['变化类型'] ?? '未知')
    typeCounts[t] = (typeCounts[t] || 0) + 1
  }
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    totalAffectedArea: rows.reduce((s, r) => s + Number(r['变化面积'] ?? 0), 0),
    byType: typeCounts,
  }
}