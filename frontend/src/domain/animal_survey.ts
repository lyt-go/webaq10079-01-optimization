import type { EntryRow } from '@/data/types'

export const MODULE = 'animal_survey'
export const ENTITY = '种群调查'
export const NAME = '种群调查'
export const OPERATION_TERM = "登记调查"
export const FIELDS = ["目标物种", "调查方法", "估计数量", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["目标物种", "调查方法", "估计数量"]
export const STATUS_ORDER = ["待调查", "已调查", "已比对", "已报告"]
export const ACTION_RULES: Record<string, string> = {"登记调查": "已调查", "比对历年": "已比对", "生成报告": "已报告"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const species = allRows['species_checklist'] ?? []
  const obs = allRows['observation'] ?? []
  const target = values['目标物种']
  if (target && species.length > 0) {
    const inList = species.some(s => s['物种名称'] === target)
    if (!inList) warnings.push(`目标物种「${target}」未列入物种名录，建议先补充名录`)
  }
  if (target && obs.length > 0) {
    const hasObs = obs.some(o => String(o['观察对象'] ?? '').includes(target))
    if (!hasObs) warnings.push(`暂无「${target}」的观察记录，种群调查数据可能不可靠`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  const estSum = rows.filter(r => !r.abnormal).reduce((s, r) => s + Number(r['估计数量'] ?? 0), 0)
  return {
    totalSurveys: rows.length,
    surveyedCount: rows.filter(r => r.status === '已调查').length,
    comparedCount: rows.filter(r => r.status === '已比对').length,
    reportedCount: rows.filter(r => r.status === '已报告').length,
    totalEstimated: estSum,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  const speciesList = allModules?.['species_checklist'] ?? []
  const speciesNames = new Set(speciesList.map(s => s['物种名称']))
  for (const row of rows) {
    const est = Number(row['估计数量'] ?? -1)
    if (est < 0) anomalies.push(row)
    if (row['目标物种'] && speciesList.length > 0 && !speciesNames.has(String(row['目标物种']))) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const estSum = rows.reduce((s, r) => s + Number(r['估计数量'] ?? 0), 0)
  const methods = [...new Set(rows.map(r => r['调查方法']))].filter(Boolean)
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    totalPopulation: estSum,
    methods: methods,
    reportedRatio: rows.length ? ((rows.filter(r => r.status === '已报告').length / rows.length) * 100).toFixed(0) + '%' : '0%',
  }
}