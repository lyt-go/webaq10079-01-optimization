import type { EntryRow } from '@/data/types'

export const MODULE = 'annual_report'
export const ENTITY = '年度报告'
export const NAME = '年度报告'
export const OPERATION_TERM = "提交报告"
export const FIELDS = ["报告年度", "主要成果", "巡护里程", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["报告年度", "主要成果", "巡护里程"]
export const STATUS_ORDER = ["待编写", "已提交", "已审核", "已发布"]
export const ACTION_RULES: Record<string, string> = {"提交报告": "已提交", "审核报告": "已审核", "发布报告": "已发布"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const year = values['报告年度']
  const patrols = allRows['patrol_line'] ?? []
  if (year && patrols.length > 0) {
    const hasPatrol = patrols.some(p => String(p['最后记录'] ?? '').includes(year.substring(2)))
    if (!hasPatrol) warnings.push(`${year}年度报告中的巡护里程可能缺少对应巡护记录支撑`)
  }
  const illegal = allRows['illegal_act'] ?? []
  if (year && illegal.length > 0) {
    const hasReported = illegal.some(a => String(a['发现时刻'] ?? '').includes(year))
    if (!hasReported) warnings.push(`${year}年度报告中违法活动记录可能不完整`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  const mileageSum = rows.filter(r => !r.abnormal).reduce((s, r) => s + Number(r['巡护里程'] ?? 0), 0)
  return {
    totalReports: rows.length,
    submittedReports: rows.filter(r => r.status === '已提交').length,
    reviewedReports: rows.filter(r => r.status === '已审核').length,
    publishedReports: rows.filter(r => r.status === '已发布').length,
    totalMileage: mileageSum,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  const patrols = allModules?.['patrol_line'] ?? []
  const patrolYears = new Set(patrols.map(p => String(p['最后记录'] ?? '').substring(0, 4)))
  for (const row of rows) {
    const year = String(row['报告年度'] ?? '')
    if (patrols.length > 0 && year && !patrolYears.has(year)) anomalies.push(row)
    const mileage = Number(row['巡护里程'] ?? -1)
    if (mileage < 0) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const totalMileage = rows.reduce((s, r) => s + Number(r['巡护里程'] ?? 0), 0)
  const years = [...new Set(rows.map(r => r['报告年度']))].filter(Boolean)
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    totalMileage,
    coveredYears: years.length,
    avgMileage: rows.length ? +(totalMileage / rows.length).toFixed(1) : 0,
  }
}