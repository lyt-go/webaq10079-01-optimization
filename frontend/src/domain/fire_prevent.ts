import type { EntryRow } from '@/data/types'

export const MODULE = 'fire_prevent'
export const ENTITY = '防火巡查'
export const NAME = '防火巡查'
export const OPERATION_TERM = "登记巡查"
export const FIELDS = ["巡查区域", "火险等级", "巡查日期", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["巡查区域", "火险等级", "巡查日期"]
export const STATUS_ORDER = ["待巡查", "已巡查", "已预警", "已解除"]
export const ACTION_RULES: Record<string, string> = {"登记巡查": "已巡查", "启动预警": "已预警", "解除预警": "已解除"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const weather = allRows['weather_station'] ?? []
  const area = values['巡查区域']
  if (area && weather.length > 0) {
    const hasRecent = weather.some(w => {
      const ts = String(w['观测时刻'] ?? '')
      return ts.length > 0
    })
    if (!hasRecent) warnings.push(`「${area}」最近无气象观测数据，火险评估可能不准确`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  const levelCounts: Record<string, number> = {}
  for (const r of rows) {
    const lv = String(r['火险等级'] ?? '未知')
    levelCounts[lv] = (levelCounts[lv] || 0) + 1
  }
  return {
    totalPatrols: rows.length,
    alertedAreas: rows.filter(r => r.status === '已预警').length,
    resolvedAreas: rows.filter(r => r.status === '已解除').length,
    highRiskCount: levelCounts['高'] || levelCounts['极高'] || 0,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  for (const row of rows) {
    const lv = String(row['火险等级'] ?? '')
    if ((lv === '高' || lv === '极高') && row.status === '待巡查') anomalies.push(row)
    if (row.status === '已预警' && row.pending) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const zoneSet = new Set(rows.map(r => r['巡查区域'])).size
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    coveredZones: zoneSet,
    pendingAlert: rows.filter(r => (r['火险等级'] === '高' || r['火险等级'] === '极高') && r.status === '待巡查').length,
  }
}