import type { EntryRow } from '@/data/types'

export const MODULE = 'rescue_log'
export const ENTITY = '救护记录'
export const NAME = '救护记录'
export const OPERATION_TERM = "开始救护"
export const FIELDS = ["救护物种", "救护原因", "救护日期", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["救护物种", "救护原因", "救护日期"]
export const STATUS_ORDER = ["待处理", "救护中", "已康复", "已放归"]
export const ACTION_RULES: Record<string, string> = {"开始救护": "救护中", "标记康复": "已康复", "登记放归": "已放归"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const species = allRows['species_checklist'] ?? []
  const spName = values['救护物种']
  if (spName && species.length > 0) {
    const inList = species.some(s => s['物种名称'] === spName)
    if (!inList) warnings.push(`救护物种「${spName}」未列入物种名录，建议补充录入`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  return {
    totalRescues: rows.length,
    rescuingCount: rows.filter(r => r.status === '救护中').length,
    recoveredCount: rows.filter(r => r.status === '已康复').length,
    releasedCount: rows.filter(r => r.status === '已放归').length,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  for (const row of rows) {
    if (!row['救护物种']) anomalies.push(row)
    if (!row['救护原因']) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const reasons: Record<string, number> = {}
  for (const r of rows) {
    const re = String(r['救护原因'] ?? '未知')
    reasons[re] = (reasons[re] || 0) + 1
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
    byReason: reasons,
    releaseRate: rows.length ? ((rows.filter(r => r.status === '已放归').length / rows.length) * 100).toFixed(0) + '%' : '0%',
  }
}