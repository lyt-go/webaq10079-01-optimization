import type { EntryRow } from '@/data/types'

export const MODULE = 'illegal_act'
export const ENTITY = '违法活动'
export const NAME = '违法活动'
export const OPERATION_TERM = "核实证据"
export const FIELDS = ["活动类型", "发现地点", "发现时刻", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["活动类型", "发现地点", "发现时刻"]
export const STATUS_ORDER = ["待核实", "已核实", "已移交", "已结案"]
export const ACTION_RULES: Record<string, string> = {"核实证据": "已核实", "移交公安": "已移交", "结案归档": "已结案"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const patrols = allRows['patrol_line'] ?? []
  const loc = values['发现地点']
  if (loc && patrols.length > 0) {
    const onRoute = patrols.some(p => {
      const startEnd = `${p['起止地点'] ?? ''}`
      return startEnd.includes(loc)
    })
    if (!onRoute) warnings.push(`违法地点「${loc}」不在任何巡护线路范围内，请核实`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  const typeCounts = new Map<string, number>()
  for (const r of rows) {
    const t = String(r['活动类型'] ?? '')
    typeCounts.set(t, (typeCounts.get(t) || 0) + 1)
  }
  return {
    totalCases: rows.length,
    verifiedCases: rows.filter(r => r.status === '已核实').length,
    transferredCases: rows.filter(r => r.status === '已移交').length,
    closedCases: rows.filter(r => r.status === '已结案').length,
    topTypeCount: typeCounts.size ? Math.max(...typeCounts.values()) : 0,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  const patrols = allModules?.['patrol_line'] ?? []
  const routeLocs = new Set(patrols.map(p => {
    const se = String(p['起止地点'] ?? '')
    return se.split('至').map(s => s.trim())
  }).flat())
  for (const row of rows) {
    if (!row['活动类型']) anomalies.push(row)
    if (row.status === '已核实' && !row['发现地点']) anomalies.push(row)
    if (row['发现地点'] && patrols.length > 0 && !routeLocs.has(String(row['发现地点']))) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const typeCounts: Record<string, number> = {}
  for (const r of rows) {
    const t = String(r['活动类型'] ?? '未知')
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
    byType: typeCounts,
    closeRate: rows.length ? `${((rows.filter(r => r.status === '已结案').length / rows.length) * 100).toFixed(0)}%` : '0%',
  }
}