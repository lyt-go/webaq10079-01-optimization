import type { EntryRow } from '@/data/types'

export const MODULE = 'equip_check'
export const ENTITY = '装备核验'
export const NAME = '装备核验'
export const OPERATION_TERM = "核验装备"
export const FIELDS = ["装备名称", "使用状态", "核验日期", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["装备名称", "使用状态", "核验日期"]
export const STATUS_ORDER = ["待核验", "已核验", "故障", "已维修"]
export const ACTION_RULES: Record<string, string> = {"核验装备": "已核验", "标记故障": "故障", "登记维修": "已维修"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const patrols = allRows['patrol_shift'] ?? []
  const equipState = values['使用状态']
  if (equipState === '故障' && patrols.length > 0) {
    const hasRunning = patrols.some(p => p.status === '已排班' || p.status === '已执行')
    if (hasRunning) warnings.push(`装备「${values['装备名称']}」故障但仍有在途排班，请调整排班`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  return {
    totalEquipment: rows.length,
    verifiedEquipment: rows.filter(r => r.status === '已核验').length,
    faultyEquipment: rows.filter(r => r.status === '故障').length,
    repairedEquipment: rows.filter(r => r.status === '已维修').length,
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  for (const row of rows) {
    if (!row['装备名称']) anomalies.push(row)
    if (row['使用状态'] === '故障' && row.status === '待核验') anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  const names = [...new Set(rows.map(r => r['装备名称']))].filter(Boolean)
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    equipmentTypes: names.length,
    faultRate: rows.length ? ((rows.filter(r => r.status === '故障').length / rows.length) * 100).toFixed(0) + '%' : '0%',
  }
}