import { MODULE_BY_KEY } from '@/data/modules'
import { allRows, listRows, resetRows, saveRows } from '@/data/local-store'
import type { ActionResult, EntryRow, ModuleMeta, OverviewResult, PageResult } from '@/data/types'
import { domainFor } from '@/domain'

// 会写进数据的「往回走」动作：命中就把这条记录标成异常态，看板上能一眼看出来。
const NEGATIVE_ACTIONS = ['撤回', '撤销', '作废', '拒绝', '驳回', '停用', '忽略', '下线', '回滚']

export function moduleMeta(key: string): ModuleMeta {
  const meta = MODULE_BY_KEY.get(key)
  if (!meta) {
    throw new Error(`没有登记名为 ${key} 的业务模块`)
  }
  return meta
}

export function filterRows(rows: EntryRow[], filters: Record<string, string>): EntryRow[] {
  const pairs = Object.entries(filters).filter(([, value]) => value.trim() !== '')
  if (pairs.length === 0) {
    return rows
  }
  return rows.filter((row) =>
    pairs.every(([field, value]) => String(row[field] ?? '').includes(value.trim())),
  )
}

export function listEntries(key: string, filters: Record<string, string> = {}): PageResult {
  const matched = filterRows(listRows(key), filters)
  return { items: matched, total: matched.length, page: 1, size: matched.length }
}

export function createEntry(key: string, values: Record<string, string>): ActionResult {
  const meta = moduleMeta(key)
  const domain = domainFor(key)
  const missing = domain.validate(values)
  if (missing.length) {
    return { ok: false, message: `缺少必填字段：${missing.join('、')}` }
  }
  // 跨模块校验
  if (domain.validateCrossModule) {
    const all = allRows()
    const warnings = domain.validateCrossModule(values, all)
    if (warnings.length) {
      return { ok: false, message: `跨模块校验失败：${warnings.join('；')}` }
    }
  }
  const rows = listRows(key)
  const id = Math.max(0, ...rows.map((row) => Number(row.id) || 0)) + 1
  const entry: EntryRow = {
    id,
    ...Object.fromEntries(meta.fields.map((field) => [field, values[field]?.trim() ?? ''])),
    status: meta.statuses[0],
    pending: true,
    abnormal: false,
  }
  // 跨模块联动钩子
  runCrossModuleHooks(key, 'onCreate', entry, allRows())
  saveRows(key, [...rows, entry])
  return { ok: true, message: `${meta.entity}已登记` }
}

export function runAction(key: string, id: number, action: string): ActionResult {
  const meta = moduleMeta(key)
  const target = domainFor(key).actionTarget(action)
  if (!target) {
    return { ok: false, message: `${meta.entity}没有登记「${action}」这个动作` }
  }
  const rows = listRows(key)
  const index = rows.findIndex((row) => Number(row.id) === id)
  if (index < 0) {
    return { ok: false, message: `没有找到编号为 ${id} 的${meta.entity}` }
  }
  const hold = meta.hold
  if (hold && action === hold.action) {
    const link = rows[index][hold.match_field]
    if (!link || listRows(hold.source).some(row => row[hold.match_field] === link && row.status === hold.source_status)) {
      return { ok: false, message: hold.message }
    }
  }
  const lastStatus = meta.statuses[meta.statuses.length - 1]
  const updated: EntryRow = {
    ...rows[index],
    status: target,
    pending: target !== lastStatus && target !== '已确认',
    abnormal: NEGATIVE_ACTIONS.some((verb) => action.startsWith(verb)),
  }
  const next = [...rows]
  next[index] = updated
  // 跨模块联动钩子
  runCrossModuleHooks(key, 'onStatusChange', updated, allRows())
  saveRows(key, next)
  return { ok: true, message: `${meta.entity}已${action}，当前状态「${target}」` }
}

export function resetModule(key: string): PageResult {
  resetRows(key)
  return listEntries(key)
}

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value)
  if (/^[=+@-]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export function exportEntries(
  key: string,
  filters: Record<string, string> = {},
): { filename: string; content: string } {
  const meta = moduleMeta(key)
  const header = ['id', ...meta.fields, 'status']
  const lines = [header.map(csvCell).join(',')]
  for (const row of filterRows(listRows(key), filters)) {
    lines.push([row.id, ...meta.fields.map((field) => row[field] ?? ''), row.status].map(csvCell).join(','))
  }
  return { filename: `${meta.key}.csv`, content: `\uFEFF${lines.join('\n')}` }
}

export function downloadEntries(key: string, filters: Record<string, string> = {}): void {
  const { filename, content } = exportEntries(key, filters)
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

export function loadOverview(): OverviewResult {
  const rows = allRows()
  const modules = [...MODULE_BY_KEY.values()].map((meta) => {
    const entries = rows[meta.key] ?? []
    return {
      name: meta.name,
      created: entries.length,
      pending: entries.filter((row) => row.pending).length,
      abnormal: entries.filter((row) => row.abnormal).length,
    }
  })
  const cards = [
    { label: '业务模块', value: modules.length },
    { label: '登记总量', value: modules.reduce((sum, item) => sum + item.created, 0) },
    { label: '待处理', value: modules.reduce((sum, item) => sum + item.pending, 0) },
    { label: '异常量', value: modules.reduce((sum, item) => sum + item.abnormal, 0) },
  ]
  return { cards, modules }
}

// ========== 跨模块联动钩子 ==========

type HookEvent = 'onCreate' | 'onStatusChange'

function runCrossModuleHooks(key: string, event: HookEvent, entry: EntryRow, all: Record<string, EntryRow[]>): void {
  const handlers = CROSS_MODULE_HOOKS[key]?.[event] ?? []
  for (const handler of handlers) {
    handler(entry, all)
  }
}

type HookFn = (entry: EntryRow, all: Record<string, EntryRow[]>) => void

const CROSS_MODULE_HOOKS: Record<string, Record<string, HookFn[]>> = {
  patrol_line: {
    onStatusChange: [
      (entry, all) => {
        // 线路关闭时，标记对应排班为异常
        if (entry.status === '已关闭') {
          const shifts = all['patrol_shift'] ?? []
          for (const shift of shifts) {
            if (shift['线路分配'] === entry['线路编号'] && shift.status !== '已归档') {
              shift.abnormal = true
            }
          }
          saveRows('patrol_shift', shifts)
        }
      },
    ],
  },
  weather_station: {
    onStatusChange: [
      (entry, all) => {
        // 气象异常时联动防火预警
        if (entry.status === '异常') {
          const fires = all['fire_prevent'] ?? []
          let changed = false
          for (const fire of fires) {
            if (fire.status === '待巡查' || fire.status === '已巡查') {
              fire.abnormal = true
              changed = true
            }
          }
          if (changed) saveRows('fire_prevent', fires)
        }
      },
    ],
  },
  equip_check: {
    onCreate: [
      (entry, all) => {
        // 新增故障装备时检查排班
        if (entry['使用状态'] === '故障') {
          const shifts = all['patrol_shift'] ?? []
          for (const shift of shifts) {
            if (shift.status === '已排班') {
              shift.abnormal = true
            }
          }
          saveRows('patrol_shift', shifts)
        }
      },
    ],
  },
  intruder_log: {
    onStatusChange: [
      (entry, all) => {
        // 违规进入处罚时联动违法活动
        if (entry.status === '已处罚') {
          const desc = String(entry['活动描述'] ?? '')
          if (desc.includes('盗猎') || desc.includes('盗伐')) {
            const illegal = all['illegal_act'] ?? []
            for (const act of illegal) {
              if (act.status === '待核实') act.abnormal = true
            }
            saveRows('illegal_act', illegal)
          }
        }
      },
    ],
  },
  animal_survey: {
    onStatusChange: [
      (entry, all) => {
        // 调查发现种群数量异常时标记栖息地
        if (entry.status === '已比对' && Number(entry['估计数量'] ?? 0) < 10) {
          const habitats = all['habitat_log'] ?? []
          for (const h of habitats) {
            if (h.status === '已登记') h.abnormal = true
          }
          saveRows('habitat_log', habitats)
        }
      },
    ],
  },
  rescue_log: {
    onCreate: [
      (entry, all) => {
        // 新增救护记录时检查物种名录
        const spName = String(entry['救护物种'] ?? '')
        if (spName) {
          const species = all['species_checklist'] ?? []
          const exists = species.some(s => s['物种名称'] === spName)
          if (!exists) {
            for (const sp of species) {
              if (sp.status === '待确认') sp.abnormal = true
            }
            saveRows('species_checklist', species)
          }
        }
      },
    ],
  },
}

// 暴露跨模块聚合分析
export function getCrossModuleAnalytics(): Record<string, any> {
  const all = allRows()
  const results: Record<string, any> = {}
  for (const meta of MODULE_BY_KEY.values()) {
    const key = meta.key
    try {
      const d = domainFor(key) as any
      if (typeof d.aggregations !== 'function') continue
      const rows = all[key] ?? []
      results[key] = {
        aggregations: d.aggregations(rows),
        anomalies: d.detectAnomalies ? d.detectAnomalies(rows, all).length : 0,
      }
    } catch { /* skip unregistered domain */ }
  }
  // 总览聚合
  results['_overview'] = {
    totalModules: Object.keys(results).length - 1,
    totalAnomalies: Object.values(results).filter(v => v && v.anomalies !== undefined).reduce((s, v) => s + (v as any).anomalies, 0),
    mostAnomalousModule: (() => {
      let maxKey = '', maxVal = 0
      for (const [k, v] of Object.entries(results)) {
        if (k === '_overview') continue
        if ((v as any).anomalies > maxVal) { maxVal = (v as any).anomalies; maxKey = k }
      }
      return { key: maxKey, anomalyCount: maxVal }
    })(),
  }
  return results
}