import type { EntryRow } from '@/data/types'

export const MODULE = 'weather_station'
export const ENTITY = '气象站数据'
export const NAME = '气象站数据'
export const OPERATION_TERM = "确认数据"
export const FIELDS = ["观测时刻", "气温", "降水量", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["观测时刻", "气温", "降水量"]
export const STATUS_ORDER = ["待确认", "已确认", "异常", "已评估"]
export const ACTION_RULES: Record<string, string> = {"确认数据": "已确认", "标记异常": "异常", "评估影响": "已评估"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const fires = allRows['fire_prevent'] ?? []
  const temp = Number(values['气温'] ?? 0)
  if (temp > 35 && fires.length > 0) {
    const hasAlert = fires.some(f => f.status === '已预警')
    if (!hasAlert) warnings.push(`气温高达${temp}℃，建议对防火巡查启动预警`)
  }
  const rain = Number(values['降水量'] ?? 0)
  if (rain > 100) warnings.push(`降水量${rain}mm超过100mm，关注as栖息地洪涝风险`)
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  const valid = rows.filter(r => !r.abnormal)
  const temps = valid.map(r => Number(r['气温'] ?? 0)).filter(t => !isNaN(t))
  return {
    totalRecords: rows.length,
    confirmedRecords: rows.filter(r => r.status === '已确认').length,
    anomalyRecords: rows.filter(r => r.status === '异常').length,
    evaluatedRecords: rows.filter(r => r.status === '已评估').length,
    avgTemp: temps.length ? +(temps.reduce((s, t) => s + t, 0) / temps.length).toFixed(1) : 0,
    maxTemp: temps.length ? Math.max(...temps) : 0,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  for (const row of rows) {
    const temp = Number(row['气温'] ?? 0)
    const rain = Number(row['降水量'] ?? 0)
    if (isNaN(temp) || isNaN(rain)) anomalies.push(row)
    if (temp > 40 || temp < -20) anomalies.push(row)
    if (rain < 0) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const valid = rows.filter(r => !r.abnormal)
  const temps = valid.map(r => Number(r['气温'] ?? 0)).filter(t => !isNaN(t))
  const rains = valid.map(r => Number(r['降水量'] ?? 0)).filter(t => !isNaN(t))
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    avgTemp: temps.length ? +(temps.reduce((s, t) => s + t, 0) / temps.length).toFixed(1) : 0,
    totalRainfall: rains.reduce((s, r) => s + r, 0),
    extremeDays: rows.filter(r => Number(r['气温'] ?? 0) > 35).length,
  }
}