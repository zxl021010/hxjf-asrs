export const SLOT_STATES = {
  occupied: { label: '有货', color: '#18a866', className: 'full' },
  full: { label: '已满', color: '#2f7cf6', className: 'filled' },
  empty: { label: '空位', color: '#b0bfd2', className: 'empty' },
  offline: { label: '盘离架', color: '#9db1c7', className: 'offline' },
  fault: { label: '故障', color: '#e24040', className: 'fault' },
  disabled: { label: '不可用', color: '#697586', className: 'disabled' },
  executing: { label: '执行中', color: '#e8890c', className: 'active' },
  unknown: { label: '未知状态', color: '#697586', className: 'unknown' },
} as const;

type SlotState = keyof typeof SLOT_STATES;
export type SlotFilter = SlotState | 'all' | 'active';
const STATE_MAP: Record<SlotAPI.Status, SlotState> = {
  EMPTY: 'empty',
  OCCUPIED: 'occupied',
  PARTIAL: 'occupied',
  FULL: 'full',
  OFF_SHELF: 'offline',
  FAULT: 'fault',
  DISABLED: 'disabled',
  EXECUTING: 'executing',
};
const PHASE_LABELS: Record<SlotAPI.ActiveTaskPhase, string> = {
  QUEUED: '排队',
  RUNNING: '执行中',
  HELD: '端盘中',
  RETURNING: '回库中',
  ABNORMAL: '异常',
  CANCELLED: '已取消',
  CHECKING: '检查中',
  DONE: '已完成',
  FAILED: '失败',
  IDLE: '空闲',
};
const TYPE_LABELS: Record<SlotAPI.ActiveTaskType, string> = {
  IN: '入库',
  EMPTY_IN: '空盘入库',
  OUT: '出库',
  PD: '盘点',
  PD_TAKEOUT: '盘点取出',
  PD_RETURN: '盘点回库',
  REPLENISH: '补货',
};
const INACTIVE_PHASES = new Set(['CANCELLED', 'DONE', 'FAILED', 'IDLE']);

export interface InventorySlot {
  key: string;
  code: string;
  column?: number;
  layer?: number;
  sku: string;
  qty?: number;
  state: SlotState;
  statusLabel: string;
  hasActiveTask: boolean;
  taskNo: string;
  taskType?: SlotAPI.ActiveTaskType | null;
  taskPhase?: SlotAPI.ActiveTaskPhase | null;
  taskTypeLabel: string;
  taskPhaseLabel: string;
  updated: string;
}

export function normalizeSlots(data: readonly SlotAPI.FgSlotRespVO[]): InventorySlot[] {
  return data
    .map((slot, index): InventorySlot => {
      const position = slot.slotCode?.match(/^(\d+)-(\d+)$/);
      const column = slot.col ?? (position ? Number(position[1]) : undefined);
      const layer = slot.layer ?? (position ? Number(position[2]) : undefined);
      const code = slot.slotCode || (column && layer ? `${column}-${String(layer).padStart(2, '0')}` : undefined);
      const state = (slot.status && STATE_MAP[slot.status]) || 'unknown';
      const phase = slot.activeTaskPhase;
      return {
        key: code || `missing-${index}`,
        code: code || '未提供格位号',
        column,
        layer,
        sku: slot.skuCode || '',
        qty: typeof slot.qty === 'number' && Number.isFinite(slot.qty) ? slot.qty : undefined,
        state,
        statusLabel: state === 'unknown' && slot.status ? `未知状态（${slot.status}）` : SLOT_STATES[state].label,
        hasActiveTask:
          phase && INACTIVE_PHASES.has(phase)
            ? false
            : Boolean(phase || slot.activeTaskType || slot.occupiedTaskNo || slot.status === 'EXECUTING'),
        taskNo: slot.occupiedTaskNo || '',
        taskType: slot.activeTaskType,
        taskPhase: phase,
        taskTypeLabel: slot.activeTaskType ? TYPE_LABELS[slot.activeTaskType] || slot.activeTaskType : '—',
        taskPhaseLabel: phase ? PHASE_LABELS[phase] || phase : '—',
        updated: slot.updateTime || '—',
      };
    })
    .sort(
      (a, b) =>
        (a.column ?? Infinity) - (b.column ?? Infinity) ||
        (a.layer ?? Infinity) - (b.layer ?? Infinity) ||
        a.code.localeCompare(b.code),
    );
}

export function summarizeSlots(slots: readonly InventorySlot[], skus: readonly SkuAPI.FgSkuRespVO[] = []) {
  const totals = new Map<string, { sku: string; qty: number | undefined }>();
  for (const slot of slots) {
    const total = totals.get(slot.sku);
    if (!total) totals.set(slot.sku, { sku: slot.sku, qty: slot.qty });
    else total.qty = total.qty === undefined || slot.qty === undefined ? undefined : total.qty + slot.qty;
  }
  for (const sku of skus) {
    if (sku.skuCode) totals.set(sku.skuCode, { sku: sku.skuCode, qty: sku.qty ?? totals.get(sku.skuCode)?.qty });
  }
  return [...totals.values()];
}

export function filterSlots(
  slots: readonly InventorySlot[],
  filters: { keyword?: string; column?: number; sku?: string; status?: SlotFilter },
) {
  const term = filters.keyword?.trim().toLowerCase();
  return slots.filter(
    (slot) =>
      (!filters.column || slot.column === filters.column) &&
      (filters.sku === undefined || slot.sku === filters.sku) &&
      (!term || [slot.code, slot.sku, slot.taskNo].some((value) => value.toLowerCase().includes(term))) &&
      (!filters.status ||
        filters.status === 'all' ||
        (filters.status === 'active' ? slot.hasActiveTask : slot.state === filters.status)),
  );
}
