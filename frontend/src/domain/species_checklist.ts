import type { EntryRow } from '@/data/types'

export const MODULE = 'species_checklist'
export const ENTITY = '物种名录'
export const NAME = '物种名录'
export const OPERATION_TERM = "确认记录"
export const FIELDS = ["物种名称", "保护等级", "记录来源", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["物种名称", "保护等级", "记录来源"]
export const STATUS_ORDER = ["待确认", "已确认", "已列入", "已复核"]
export const ACTION_RULES: Record<string, string> = {"确认记录": "已确认", "列入名录": "已列入", "复核名录": "已复核"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const obs = allRows['observation'] ?? []
  const rescues = allRows['rescue_log'] ?? []
  const surveys = allRows['animal_survey'] ?? []
  const spName = values['物种名称']
  if (spName) {
    const hasObs = obs.some(o => String(o['观察对象'] ?? '').includes(spName))
    const hasRescue = rescues.some(r => String(r['救护物种'] ?? '') === spName)
    const hasSurvey = surveys.some(s => String(s['目标物种'] ?? '') === spName)
    if (!hasObs && !hasRescue && !hasSurvey && (obs.length + rescues.length + surveys.length > 0)) {
      warnings.push(`物种「${spName}」在观察、救护、种群调查中均无记录，请确认来源`)
    }
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  const levels: Record<string, number> = {}
  for (const r of rows) {
    const lv = String(r['保护等级'] ?? '未知')
    levels[lv] = (levels[lv] || 0) + 1
  }
  return {
    totalSpecies: rows.length,
    confirmedSpecies: rows.filter(r => r.status === '已确认').length,
    listedSpecies: rows.filter(r => r.status === '已列入').length,
    reviewedSpecies: rows.filter(r => r.status === '已复核').length,
    protectedSpecies: (levels['国家一级'] || 0) + (levels['国家二级'] || 0),
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  for (const row of rows) {
    if (!row['物种名称']) anomalies.push(row)
    if (!row['保护等级']) anomalies.push(row)
    if (!row['记录来源']) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const levels: Record<string, number> = {}
  for (const r of rows) {
    const lv = String(r['保护等级'] ?? '未知')
    levels[lv] = (levels[lv] || 0) + 1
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
    byLevel: levels,
    confirmedRate: rows.length ? ((rows.filter(r => r.status !== '待确认').length / rows.length) * 100).toFixed(0) + '%' : '0%',
  }
}