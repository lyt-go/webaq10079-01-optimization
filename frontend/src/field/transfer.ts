import { createEntry, listEntries, moduleMeta } from '@/api/local-service'
import type { EntryRow } from '@/data/types'

export type TransferKind = 'closure' | 'fire' | 'image' | 'rescue' | 'supply' | 'case'

type Workflow = {
  label: string
  source: string
  destination: string
  sourceStatus: string[]
  fields: string[]
  defaults: (row: EntryRow) => Record<string, string>
}

const value = (row: EntryRow, field: string) => String(row[field] ?? '')

export const workflows: Record<TransferKind, Workflow> = {
  closure: {
    label: '闭线路段复查', source: 'patrol_line', destination: 'patrol_shift',
    sourceStatus: ['已关闭'], fields: ['排班日期', '线路分配', '在岗人员'],
    defaults: row => ({ 线路分配: value(row, '线路编号') }),
  },
  fire: {
    label: '气象异常复查', source: 'weather_station', destination: 'fire_prevent',
    sourceStatus: ['异常', '已评估'], fields: ['巡查区域', '火险等级', '巡查日期'],
    defaults: row => ({ 巡查日期: value(row, '观测时刻').slice(0, 10) }),
  },
  image: {
    label: '回收影像认种', source: 'camera_trap', destination: 'observation',
    sourceStatus: ['已回收', '已分析'], fields: ['观察对象', '观察时刻', '观察地点'],
    defaults: row => ({ 观察地点: value(row, '安装位置'), 观察时刻: value(row, '回收日期') }),
  },
  rescue: {
    label: '放归后观察', source: 'rescue_log', destination: 'observation',
    sourceStatus: ['已放归'], fields: ['观察对象', '观察时刻', '观察地点'],
    defaults: row => ({ 观察对象: value(row, '救护物种') }),
  },
  supply: {
    label: '装备故障补给', source: 'equip_check', destination: 'supply_log',
    sourceStatus: ['故障'], fields: ['物资类型', '数量', '接收站点'],
    defaults: row => ({ 物资类型: value(row, '装备名称'), 数量: '1' }),
  },
  case: {
    label: '违规进入移交核实', source: 'intruder_log', destination: 'illegal_act',
    sourceStatus: ['已确认', '已劝离', '已处罚'], fields: ['活动类型', '发现地点', '发现时刻'],
    defaults: row => ({ 活动类型: value(row, '活动描述'), 发现时刻: value(row, '进入时间') }),
  },
}

export interface Transfer {
  id: string
  kind: TransferKind
  sourceId: number
  sourceNumber: string
  sourceStatus: string
  values: Record<string, string>
  createdAt: string
  acceptedAt?: string
}

const key = 'reserve-journal-webaq10079:transfers'

export function listTransfers(): Transfer[] {
  const text = localStorage.getItem(key)
  return text ? JSON.parse(text) as Transfer[] : []
}

export function sourceRecords(kind: TransferKind): EntryRow[] {
  const flow = workflows[kind]
  return listEntries(flow.source).items.filter(row => flow.sourceStatus.includes(String(row.status)))
}

export function sourceLabel(kind: TransferKind, row: EntryRow): string {
  const { source } = workflows[kind]
  const [first, second, third] = moduleMeta(source).fields
  return [row['登记编号'], row[first], row[second], row[third]]
    .filter(Boolean).join(' · ')
}

export function createTransfer(kind: TransferKind, sourceId: number, fields: Record<string, string>) {
  const row = sourceRecords(kind).find(item => Number(item.id) === sourceId)
  if (!row) throw new Error('该原记录当前无法交接，请重新选择')
  const values = Object.fromEntries(workflows[kind].fields.map(field => [field, fields[field]?.trim() || '']))
  if (Object.values(values).some(value => !value)) throw new Error('请补齐全部接收信息')
  const entry: Transfer = {
    id: 'HJ-' + crypto.randomUUID().slice(0, 12).toUpperCase(),
    kind, sourceId, sourceNumber: value(row, '登记编号') || String(row.id),
    sourceStatus: String(row.status), values, createdAt: new Date().toISOString(),
  }
  localStorage.setItem(key, JSON.stringify([...listTransfers(), entry]))
  return entry
}

export function acceptTransfer(id: string): Transfer {
  const entries = listTransfers()
  const entry = entries.find(item => item.id === id)
  if (!entry) throw new Error('未找到这张交接单')
  if (entry.acceptedAt) return entry
  const flow = workflows[entry.kind]
  const alreadyRegistered = listEntries(flow.destination).items.some(row => row['登记编号'] === entry.id)
  if (!alreadyRegistered) {
    const result = createEntry(flow.destination, {
      ...entry.values,
      登记编号: entry.id,
      最后记录: entry.createdAt.slice(0, 10),
      备注: `来源 ${entry.sourceNumber}（${entry.sourceStatus}）`,
    })
    if (!result.ok) throw new Error(result.message)
  }
  entry.acceptedAt = new Date().toISOString()
  localStorage.setItem(key, JSON.stringify(entries))
  return entry
}

function validRecord(raw: unknown): raw is Record<string, unknown> {
  return Boolean(raw) && typeof raw === 'object' && !Array.isArray(raw)
}

export function encodeTransferFile(entries: Transfer[]): string {
  return JSON.stringify({
    format: 'reserve-patrol-transfer',
    version: 1,
    transfers: entries.filter(entry => !entry.acceptedAt),
  }, null, 2)
}

export function decodeTransferFile(content: string): Transfer[] {
  const document: unknown = JSON.parse(content)
  if (!validRecord(document) || document.format !== 'reserve-patrol-transfer'
      || document.version !== 1 || !Array.isArray(document.transfers)) {
    throw new Error('无法读取该外业交接文件')
  }
  const result: Transfer[] = []
  const seen = new Set<string>()
  for (const row of document.transfers) {
    if (!validRecord(row) || typeof row.id !== 'string' || !/^HJ-[A-F0-9-]{12}$/.test(row.id)
        || typeof row.kind !== 'string' || !Object.prototype.hasOwnProperty.call(workflows, row.kind)
        || typeof row.sourceId !== 'number' || !Number.isSafeInteger(row.sourceId) || row.sourceId < 1
        || typeof row.sourceNumber !== 'string' || !row.sourceNumber.trim()
        || typeof row.sourceStatus !== 'string' || typeof row.createdAt !== 'string'
        || !Number.isFinite(Date.parse(row.createdAt)) || !validRecord(row.values)) {
      throw new Error('文件中含有不完整的交接单')
    }
    const kind = row.kind as TransferKind
    const workflow = workflows[kind]
    if (!workflow.sourceStatus.includes(row.sourceStatus)) throw new Error(`原记录状态不能交接：${row.id}`)
    if (seen.has(row.id)) throw new Error(`同一文件内交接单重复：${row.id}`)
    const values: Record<string, string> = {}
    for (const field of workflow.fields) {
      const entered = row.values[field]
      if (typeof entered !== 'string' || !entered.trim()) throw new Error(`交接单 ${row.id} 缺少${field}`)
      values[field] = entered.trim()
    }
    result.push({
      id: row.id, kind, values, sourceId: row.sourceId, sourceNumber: row.sourceNumber,
      sourceStatus: row.sourceStatus, createdAt: row.createdAt,
    })
    seen.add(row.id)
  }
  return result
}

export function importTransfers(entries: Transfer[]): number {
  const existing = listTransfers()
  const usedIds = new Set(existing.map(entry => entry.id))
  const incoming = entries.filter(entry => !usedIds.has(entry.id))
  localStorage.setItem(key, JSON.stringify([...existing, ...incoming]))
  return incoming.length
}
