import type { EntryRow } from '@/data/types'

export const MODULE = 'camera_trap'
export const ENTITY = '红外相机'
export const NAME = '红外相机'
export const OPERATION_TERM = "登记安装"
export const FIELDS = ["相机编号", "安装位置", "回收日期", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["相机编号", "安装位置", "回收日期"]
export const STATUS_ORDER = ["待安装", "运行中", "已回收", "已分析"]
export const ACTION_RULES: Record<string, string> = {"登记安装": "运行中", "标记回收": "已回收", "上传分析": "已分析"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const observations = allRows['observation'] ?? []
  const pos = values['安装位置']
  if (pos && observations.length > 0) {
    const nearby = observations.some(o => String(o['观察地点'] ?? '').includes(pos))
    if (!nearby) warnings.push(`红外相机位置「${pos}」附近暂无观察记录，建议同步设置观察点`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  return {
    totalCameras: rows.length,
    runningCameras: rows.filter(r => r.status === '运行中').length,
    recoveredCameras: rows.filter(r => r.status === '已回收').length,
    analyzedCameras: rows.filter(r => r.status === '已分析').length,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  for (const row of rows) {
    const date = String(row['回收日期'] ?? '')
    if (row.status === '已回收' && !date) anomalies.push(row)
    if (row.status === '运行中' && row.pending) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const running = rows.filter(r => r.status === '运行中')
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    activeLocations: [...new Set(running.map(r => r['安装位置']))].filter(Boolean),
    recoveryRate: rows.length ? ((rows.filter(r => r.status === '已回收' || r.status === '已分析').length / rows.length) * 100).toFixed(0) + '%' : '0%',
  }
}