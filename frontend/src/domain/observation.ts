import type { EntryRow } from '@/data/types'

export const MODULE = 'observation'
export const ENTITY = '观察记录'
export const NAME = '观察记录'
export const OPERATION_TERM = "登记观察"
export const FIELDS = ["观察对象", "观察时刻", "观察地点", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["观察对象", "观察时刻", "观察地点"]
export const STATUS_ORDER = ["待登记", "已登记", "已核实", "已归档"]
export const ACTION_RULES: Record<string, string> = {"登记观察": "已登记", "提交核实": "已核实", "归档记录": "已归档"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const species = allRows['species_checklist'] ?? []
  const objName = values['观察对象']
  if (objName && species.length > 0) {
    const matched = species.some(s => (s['物种名称'] === objName || s['记录来源'] === objName))
    if (!matched) warnings.push(`观察对象「${objName}」未出现在物种名录中，建议新增物种记录`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  const targetSet = new Set(rows.filter(r => !r.abnormal).map(r => r['观察对象']))
  return {
    totalObservations: rows.length,
    verifiedCount: rows.filter(r => r.status === '已核实').length,
    archivedCount: rows.filter(r => r.status === '已归档').length,
    uniqueTargets: targetSet.size,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  const species = allModules?.['species_checklist'] ?? []
  const speciesNames = new Set(species.map(s => s['物种名称']))
  for (const row of rows) {
    if (row.status === '已归档' && !row['观察对象']) anomalies.push(row)
    if (row['观察对象'] && species.length > 0 && !speciesNames.has(String(row['观察对象']))) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const targets = [...new Set(rows.map(r => r['观察对象']))].filter(Boolean)
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    observedTargets: targets,
    topRanger: [...new Set(rows.map(r => r['巡护员']))].slice(0, 3).filter(Boolean),
    pendingRatio: rows.length ? (rows.filter(r => r.pending).length / rows.length).toFixed(2) : '0',
  }
}