import type { EntryRow } from '@/data/types'

export const MODULE = 'supply_log'
export const ENTITY = '物资补给'
export const NAME = '物资补给'
export const OPERATION_TERM = "登记补给"
export const FIELDS = ["物资类型", "数量", "接收站点", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["物资类型", "数量", "接收站点"]
export const STATUS_ORDER = ["待补给", "已补给", "已签收", "已消耗"]
export const ACTION_RULES: Record<string, string> = {"登记补给": "已补给", "确认签收": "已签收", "核销消耗": "已消耗"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const patrols = allRows['patrol_line'] ?? []
  const site = values['接收站点']
  if (site && patrols.length > 0) {
    const match = patrols.some(p => String(p['起止地点'] ?? '').includes(site))
    if (!match) warnings.push(`接收站点「${site}」不在任何巡护线路起止位置`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  const typeCounts: Record<string, number> = {}
  for (const r of rows) {
    const t = String(r['物资类型'] ?? '')
    typeCounts[t] = (typeCounts[t] || 0) + 1
  }
  return {
    totalSupplies: rows.length,
    suppliedCount: rows.filter(r => r.status === '已补给').length,
    signedCount: rows.filter(r => r.status === '已签收').length,
    consumedCount: rows.filter(r => r.status === '已消耗').length,
    totalQuantity: rows.reduce((s, r) => s + Number(r['数量'] ?? 0), 0),
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  for (const row of rows) {
    const qty = Number(row['数量'] ?? -1)
    if (qty <= 0) anomalies.push(row)
    if (row.status === '已消耗' && !row['物资类型']) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const types = [...new Set(rows.map(r => r['物资类型']))].filter(Boolean)
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    supplyTypes: types.length,
    totalQuantity: rows.reduce((s, r) => s + Number(r['数量'] ?? 0), 0),
    consumptionRate: rows.length ? ((rows.filter(r => r.status === '已消耗').length / rows.length) * 100).toFixed(0) + '%' : '0%',
  }
}