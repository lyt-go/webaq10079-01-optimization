import type { EntryRow } from '@/data/types'

export const MODULE = 'intruder_log'
export const ENTITY = '违规进入'
export const NAME = '违规进入'
export const OPERATION_TERM = "确认事件"
export const FIELDS = ["进入时间", "人数", "活动描述", "登记编号", "巡护员", "最后记录", "备注"]
export const REQUIRED_FIELDS = ["进入时间", "人数", "活动描述"]
export const STATUS_ORDER = ["待确认", "已确认", "已劝离", "已处罚"]
export const ACTION_RULES: Record<string, string> = {"确认事件": "已确认", "劝离人员": "已劝离", "登记处罚": "已处罚"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function validateCrossModule(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const warnings: string[] = []
  const illegalActs = allRows['illegal_act'] ?? []
  const desc = values['活动描述'] ?? ''
  if (desc && illegalActs.length > 0) {
    const isIllegal = desc.includes('盗猎') || desc.includes('盗伐') || desc.includes('偷猎')
    const hasRecord = illegalActs.some(a => {
      const actDesc = String(a['活动类型'] ?? '')
      return desc.includes(actDesc) || actDesc.includes(desc)
    })
    if (isIllegal && !hasRecord) warnings.push(`违规进入含违法活动迹象，建议同步登记违法活动`)
  }
  return warnings
}

export function aggregations(rows: EntryRow[]): Record<string, number> {
  return {
    totalIntrusions: rows.length,
    confirmedIntrusions: rows.filter(r => r.status === '已确认').length,
    evictedIntrusions: rows.filter(r => r.status === '已劝离').length,
    penalizedIntrusions: rows.filter(r => r.status === '已处罚').length,
    totalPeople: rows.reduce((s, r) => s + Number(r['人数'] ?? 0), 0),
  }
}

export function detectAnomalies(rows: EntryRow[], allModules?: Record<string, EntryRow[]>): EntryRow[] {
  const anomalies: EntryRow[] = []
  for (const row of rows) {
    const count = Number(row['人数'] ?? -1)
    if (count <= 0) anomalies.push(row)
    if (!row['活动描述']) anomalies.push(row)
  }
  return anomalies
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((r) => r.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((s) => [s, rows.filter((r) => r.status === s).length]),
    ),
    totalPeople: rows.reduce((s, r) => s + Number(r['人数'] ?? 0), 0),
    penalizedRate: rows.length ? ((rows.filter(r => r.status === '已处罚').length / rows.length) * 100).toFixed(0) + '%' : '0%',
  }
}