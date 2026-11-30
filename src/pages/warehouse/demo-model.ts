export interface DemoTray {
  id: number;
  code: string;
  column: number;
  row: number;
  sku: string;
  capacity: number;
  qty: number;
  offline: boolean;
  fault: boolean;
  orders: string[];
  updated: string;
}

export type JobKind = 'inbound' | 'outbound';
export type Phase = '执行中' | '端盘中' | '飞拍中' | '回库中' | '已完成' | '已取消';
export interface DemoJob {
  id: string;
  trayId: number;
  qty: number;
  kind: JobKind;
  orderNo: string;
  phase: Phase;
  due: number;
  cancelled?: boolean;
  replenish?: boolean;
  created: string;
}
export interface OrderItem {
  sku: string;
  qty: number;
}
export const DEMO_SKUS = ['金条 50g', '金条 100g', '金条 200g', '金砖 500g', '金砖 1000g', '金币 30g', '金豆 5g'];
export const isActiveJob = (job: Pick<DemoJob, 'phase'>) => job.phase !== '已完成' && job.phase !== '已取消';
export const trayStatus = (tray: DemoTray) =>
  tray.fault
    ? 'fault'
    : tray.offline
    ? 'offline'
    : tray.qty === 0
    ? 'empty'
    : tray.qty >= tray.capacity
    ? 'filled'
    : 'full';
export const timestamp = () => new Date().toLocaleString('zh-CN', { hour12: false });

export function createDemo(): DemoTray[] {
  return Array.from({ length: 195 }, (_, index) => {
    const id = index + 1;
    const column = Math.floor(index / 65) + 1;
    const row = (index % 65) + 1;
    const fault = id % 47 === 0;
    const offline = fault || id % 19 === 0;
    const qty = offline || id % 11 === 0 ? 0 : id % 4 === 0 ? 20 : (id % 17) + 1;
    return {
      id,
      code: `${column}-${String(row).padStart(2, '0')}`,
      column,
      row,
      sku: DEMO_SKUS[index % DEMO_SKUS.length],
      capacity: 20,
      qty,
      offline,
      fault,
      orders: qty ? [`DX-DEMO-${String(id).padStart(3, '0')}`] : [],
      updated: timestamp(),
    };
  });
}

/** Plan the complete order first: failed allocations never reserve or mutate a tray. */
export function allocate(
  trays: DemoTray[],
  jobs: Pick<DemoJob, 'trayId' | 'phase'>[],
  kind: JobKind,
  items: OrderItem[],
  targetId?: number,
): { trayId: number; qty: number }[] {
  if (!items.length) throw new Error('请添加订单商品');
  const busy = new Set(jobs.filter(isActiveJob).map((job) => job.trayId));
  const remaining = new Map<number, number>();
  const allocation = new Map<number, number>();
  const target = targetId === undefined ? undefined : trays.find((t) => t.id === targetId);
  if (targetId !== undefined && !target) throw new Error('货盘不存在');
  const eligible = trays.filter(
    (t) =>
      !t.fault &&
      !busy.has(t.id) &&
      (targetId === undefined ? !t.offline : t.id === targetId && (kind === 'inbound' || !t.offline)),
  );
  eligible.forEach((t) => remaining.set(t.id, kind === 'inbound' ? t.capacity - t.qty : t.qty));
  for (const item of items) {
    if (!Number.isInteger(item.qty) || item.qty < 0) throw new Error('请选择商品并填写整数件数');
    if (item.qty === 0) {
      if (
        !target ||
        items.length !== 1 ||
        !eligible.includes(target) ||
        target.sku !== item.sku ||
        !(kind === 'inbound' ? target.offline : target.qty === 0)
      )
        throw new Error('订单件数必须大于 0');
      allocation.set(target.id, 0);
      continue;
    }
    if (!item.sku) throw new Error('请先为货盘绑定产品');
    let left = item.qty;
    for (const t of eligible) {
      if (t.sku !== item.sku) continue;
      const amount = Math.min(left, remaining.get(t.id) ?? 0);
      if (amount <= 0) continue;
      allocation.set(t.id, (allocation.get(t.id) ?? 0) + amount);
      remaining.set(t.id, (remaining.get(t.id) ?? 0) - amount);
      left -= amount;
      if (!left) break;
    }
    if (left)
      throw new Error(
        `${item.sku} ${kind === 'inbound' ? '可用容量' : '可出库存'}不足，还差 ${left} 件（执行中、故障货盘不可分配）`,
      );
  }
  return Array.from(allocation, ([trayId, qty]) => ({ trayId, qty }));
}

export function finishJob(tray: DemoTray, job: Pick<DemoJob, 'kind' | 'qty' | 'orderNo' | 'cancelled'>): DemoTray {
  if (job.cancelled) return tray;
  const qty = tray.qty + (job.kind === 'inbound' ? job.qty : -job.qty);
  if (qty < 0 || qty > tray.capacity) throw new Error('库存数量超出货盘容量');
  return {
    ...tray,
    qty,
    offline: job.kind === 'outbound' && tray.qty === 0,
    orders: qty === 0 ? [] : job.kind === 'inbound' ? Array.from(new Set([...tray.orders, job.orderNo])) : tray.orders,
    updated: timestamp(),
  };
}
