import { isActiveJob, timestamp } from '../../pages/warehouse/demo-model';
import { audit } from './audit';
import type { State } from './types';
export function startStocktake(state: State, column: number, mode: 'auto' | 'manual', now = Date.now()): State {
  if (state.rounds.some((r) => r.items.some((i) => ['未盘', '待核实'].includes(i.status))))
    throw new Error('请先完成当前盘点及差异核实');
  const trays = state.trays.filter((t) => (!column || t.column === column) && !t.offline && !t.fault);
  if (!trays.length) throw new Error('该范围没有可盘点的在架货盘');
  if (trays.some((t) => state.jobs.some((j) => j.trayId === t.id && isActiveJob(j))))
    throw new Error('选定范围内存在出入库作业，请完成后盘点');
  const round = {
    id: `PD-${state.sequence}`,
    column,
    mode,
    created: timestamp(),
    due: now + 180,
    items: trays.map((t) => ({ trayId: t.id, code: t.code, sku: t.sku, before: t.qty, status: '未盘' as const })),
  };
  return audit(
    { ...state, rounds: [round, ...state.rounds] },
    'PD',
    `创建${mode === 'auto' ? '自动' : '人工'}盘点 ${round.id}，共 ${trays.length} 盘`,
  );
}
export function checkStocktakeItem(state: State, id: number, actual: number, verify: boolean): State {
  const round = state.rounds[0];
  const item = round?.items.find((i) => i.trayId === id);
  const tray = state.trays.find((t) => t.id === id);
  if (!round || !item || !tray || !['未盘', '待核实'].includes(item.status)) throw new Error('当前明细不可修改');
  if (!Number.isInteger(actual) || actual < 0 || actual > tray.capacity)
    throw new Error(`实盘数量必须是 0～${tray.capacity} 的整数`);
  if (actual > 0 && !tray.sku) throw new Error('未绑定产品的货盘不能录入库存，请先绑定产品');
  if (verify && item.status !== '待核实') throw new Error('请先录入盘点结果');
  const status = verify ? ('已修正' as const) : actual === item.before ? ('相符' as const) : ('待核实' as const);
  const next = {
    ...state,
    rounds: [
      { ...round, items: round.items.map((i) => (i.trayId === id ? { ...i, actual, status } : i)) },
      ...state.rounds.slice(1),
    ],
    trays: verify
      ? state.trays.map((t) =>
          t.id === id ? { ...t, qty: actual, orders: actual ? t.orders : [], updated: timestamp() } : t,
        )
      : state.trays,
  };
  return audit(
    next,
    'PD',
    `${round.id} / ${tray.code}：账面 ${item.before} 件，实盘 ${actual} 件，${status}`,
    status === '待核实' ? '警告' : '成功',
  );
}
export function ignoreStocktakeItem(state: State, id: number): State {
  const round = state.rounds[0];
  if (!round?.items.some((i) => i.trayId === id && i.status === '待核实')) throw new Error('仅差异明细可以忽略');
  return audit(
    {
      ...state,
      rounds: [
        { ...round, items: round.items.map((i) => (i.trayId === id ? { ...i, status: '已忽略' } : i)) },
        ...state.rounds.slice(1),
      ],
    },
    'PD',
    `${round.id} 忽略差异，账面库存保持不变`,
    '警告',
  );
}
