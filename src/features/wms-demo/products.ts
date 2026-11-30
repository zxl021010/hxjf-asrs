import { isActiveJob } from '../../pages/warehouse/demo-model';
import { audit } from './audit';
import type { Product, State } from './types';

const isLocked = (state: State, id: number) =>
  state.jobs.some((j) => j.trayId === id && isActiveJob(j)) ||
  state.rounds.some((r) => r.items.some((i) => i.trayId === id && ['未盘', '待核实'].includes(i.status)));
export function saveSku(state: State, value: Product, editing?: string): State {
  const product = {
    ...value,
    code: value.code.trim(),
    goods: value.goods.trim(),
    spec: value.spec.trim(),
    name: `${value.goods.trim()} ${value.spec.trim()}`,
  };
  if (
    !product.code ||
    !product.goods ||
    !product.spec ||
    !Number.isInteger(product.cap) ||
    product.cap < 1 ||
    !Number.isInteger(product.trayCount) ||
    product.trayCount < 0
  )
    throw new Error('请填写完整产品信息和有效整数');
  const old = state.skus.find((s) => s.code === editing);
  if (editing && !old) throw new Error('产品不存在');
  if (state.skus.some((s) => s.code !== editing && (s.code === product.code || s.name === product.name)))
    throw new Error('产品编码或商品规格重复');
  const bound = old ? state.trays.filter((t) => t.sku === old.name) : [];
  if (bound.some((t) => isLocked(state, t.id))) throw new Error('关联货盘正在作业，请完成后修改');
  if (bound.some((t) => t.qty > product.cap)) throw new Error('每盘容量不能小于现有库存');
  const delta = product.trayCount - bound.length;
  const free = state.trays.filter((t) => !t.sku && !t.qty && !t.fault && !isLocked(state, t.id));
  const releasable = bound.filter((t) => !t.qty && !t.fault);
  if (delta > free.length) throw new Error(`未绑定空盘不足，目前可分配 ${free.length} 盘`);
  if (-delta > releasable.length) throw new Error('缩减盘数时只能释放空闲空盘');
  const release = new Set(releasable.slice(0, Math.max(0, -delta)).map((t) => t.id));
  const assign = new Set(free.slice(0, Math.max(0, delta)).map((t) => t.id));
  const trays = state.trays.map((t) =>
    release.has(t.id)
      ? { ...t, sku: '' }
      : (old && t.sku === old.name) || assign.has(t.id)
      ? { ...t, sku: product.name, capacity: product.cap }
      : t,
  );
  const orders = old
    ? state.orders.map((o) =>
        o.status === '待处理'
          ? { ...o, items: o.items.map((i) => (i.sku === old.name ? { ...i, sku: product.name } : i)) }
          : o,
      )
    : state.orders;
  return audit(
    {
      ...state,
      trays,
      orders,
      skus: old ? state.skus.map((s) => (s.code === editing ? product : s)) : [...state.skus, product],
    },
    'SYS',
    `${old ? '修改' : '新增'}产品 ${product.name}`,
  );
}
export function removeSku(state: State, code: string): State {
  const sku = state.skus.find((s) => s.code === code);
  if (!sku) throw new Error('产品不存在');
  if (
    state.trays.some((t) => t.sku === sku.name && (t.qty > 0 || isLocked(state, t.id))) ||
    state.orders.some((o) => ['待处理', '执行中'].includes(o.status) && o.items.some((i) => i.sku === sku.name))
  )
    throw new Error('该产品仍有库存或未完成订单，不能删除');
  return audit(
    {
      ...state,
      skus: state.skus.filter((s) => s.code !== code),
      trays: state.trays.map((t) => (t.sku === sku.name ? { ...t, sku: '' } : t)),
    },
    'SYS',
    `删除产品 ${sku.name} 并释放空盘`,
  );
}
export function bindTray(state: State, id: number, code?: string): State {
  const tray = state.trays.find((t) => t.id === id);
  const sku = state.skus.find((s) => s.code === code);
  if (!tray || tray.qty || tray.fault || isLocked(state, id) || (code && (!sku || !!tray.sku)))
    throw new Error('请选择未绑定的空闲空盘');
  const trays = state.trays.map((t) =>
    t.id === id ? { ...t, sku: sku?.name || '', capacity: sku?.cap || t.capacity } : t,
  );
  return audit(
    {
      ...state,
      trays,
      skus: state.skus.map((s) => ({ ...s, trayCount: trays.filter((t) => t.sku === s.name).length })),
    },
    'SLOT',
    `货盘 ${tray.code} ${sku ? `绑定 ${sku.name}` : '解除绑定'}`,
  );
}
