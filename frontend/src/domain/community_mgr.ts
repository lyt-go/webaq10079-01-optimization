import type { EntryRow } from '@/data/types'

export const MODULE = 'community_mgr'
export const ENTITY = '社区共管'
export const NAME = '社区共管'
export const OPERATION_TERM = "记录沟通"
export const FIELDS = ["社区名称", "联系人员", "协调事项", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["社区名称", "联系人员", "协调事项"]
export const STATUS_ORDER = ["待沟通", "已沟通", "已协调", "已落实"]
export const ACTION_RULES: Record<string, string> = {"记录沟通": "已沟通", "登记协调": "已协调", "标记落实": "已落实"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const patrols = allRows['patrol_line'] ?? []
  const name = values['社区名称']
  if (name && patrols.length > 0) {
    const related = patrols.some(p => String(p['起止地点'] ?? '').includes(name))
    if (!related) warnings.push(`社区「${name}」与巡护线路起止地点不匹配，请确认社区范围`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  return {
    totalCommRecords: rows.length,
    communicatedCount: rows.filter(r => r.status === '已沟通').length,
    coordinatedCount: rows.filter(r => r.status === '已协调').length,
    implementedCount: rows.filter(r => r.status === '已落实').length,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  for (const row of rows) {
    if (!row['社区名称']) anomalies.push(row)
    if (row.status === '待沟通' && !row['协调事项']) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const commSet = new Set(rows.map(r => r['社区名称'])).size
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    uniqueCommunities: commSet,
    implementRate: rows.length ? ((rows.filter(r => r.status === '已落实').length / rows.length) * 100).toFixed(0) + '%' : '0%',
  }
}