import type { JobKind, OrderItem } from '../../pages/warehouse/demo-model';
import { allocate, finishJob, isActiveJob, timestamp } from '../../pages/warehouse/demo-model';
import { audit } from './audit';
import type { Job, State } from './types';
export { bindTray, removeSku, saveSku } from './products';
export { createState } from './seed';
export { checkStocktakeItem, ignoreStocktakeItem, startStocktake } from './stocktake';

export function createOrder(state: State, kind: JobKind, rawNo: string, items: OrderItem[]): State {
  const orderNo = rawNo.trim() || `${kind === 'inbound' ? 'DX' : 'CK'}-NEW-${state.sequence}`;
  if (state.orders.some((o) => o.orderNo === orderNo)) throw new Error('订单编号已存在');
  if (
    !items.length ||
    items.some((i) => !state.skus.some((s) => s.name === i.sku) || !Number.isInteger(i.qty) || i.qty <= 0)
  )
    throw new Error('请选择产品并输入大于 0 的整数件数');
  return audit(
    {
      ...state,
      orders: [
        { orderNo, kind, items: items.map((i) => ({ ...i })), status: '待处理', created: timestamp() },
        ...state.orders,
      ],
    },
    kind === 'inbound' ? 'IN' : 'OUT',
    `创建${kind === 'inbound' ? '入库' : '出库'}单 ${orderNo}`,
  );
}

export function submitOrders(state: State, ids: string[], now = Date.now()): State {
  if (!ids.length || new Set(ids).size !== ids.length) throw new Error('请选择有效订单');
  let next = state;
  for (const id of ids) {
    const order = next.orders.find((o) => o.orderNo === id);
    if (!order || order.status !== '待处理') throw new Error('只能提交待处理订单');
    next = dispatch(next, order.kind, order.orderNo, order.items, now);
  }
  return next;
}

function dispatch(
  state: State,
  kind: JobKind,
  orderNo: string,
  items: OrderItem[],
  now: number,
  targetId?: number,
  replenish?: boolean,
): State {
  const locks = state.rounds.flatMap((r) =>
    r.items
      .filter((i) => ['未盘', '待核实'].includes(i.status))
      .map((i) => ({ trayId: i.trayId, phase: '执行中' as const })),
  );
  const plans = allocate(state.trays, [...state.jobs, ...locks], kind, items, targetId);
  const jobs: Job[] = plans.map((p, i) => ({
    ...p,
    id: `TASK-${state.sequence}-${i + 1}`,
    kind,
    orderNo,
    replenish,
    phase: '执行中',
    due: now + 1500,
    created: timestamp(),
    beforeQty: state.trays.find((t) => t.id === p.trayId)!.qty,
    sku: state.trays.find((t) => t.id === p.trayId)!.sku,
  }));
  const existing = state.orders.some((o) => o.orderNo === orderNo);
  return audit(
    {
      ...state,
      jobs: [...jobs, ...state.jobs],
      orders: existing
        ? state.orders.map((o) => (o.orderNo === orderNo ? { ...o, status: '执行中' } : o))
        : [{ orderNo, kind, items, status: '执行中', created: timestamp() }, ...state.orders],
    },
    replenish ? 'REPLENISH' : kind === 'inbound' ? 'IN' : 'OUT',
    `订单 ${orderNo} 已分配 ${plans.length} 个货盘任务`,
  );
}

export function submitDirect(
  state: State,
  kind: JobKind,
  rawNo: string,
  items: OrderItem[],
  targetId?: number,
  replenish?: boolean,
): State {
  const orderNo = rawNo.trim() || `${kind === 'inbound' ? 'DX' : 'CK'}-NEW-${state.sequence}`;
  if (state.orders.some((o) => o.orderNo === orderNo)) throw new Error('该订单已存在，请在订单管理中处理或输入新单号');
  return dispatch(state, kind, orderNo, items, Date.now(), targetId, replenish);
}

export function confirmJob(state: State, id: string, cancel = false, now = Date.now()): State {
  const job = state.jobs.find((j) => j.id === id);
  if (!job || job.cancelled || !(cancel ? ['执行中', '端盘中'] : ['端盘中']).includes(job.phase))
    throw new Error('当前任务状态不能执行此操作');
  return audit(
    {
      ...state,
      jobs: state.jobs.map((j) =>
        j.id === id ? { ...j, cancelled: cancel, phase: cancel ? '回库中' : '飞拍中', due: now + 1500 } : j,
      ),
    },
    job.kind === 'inbound' ? 'IN' : 'OUT',
    `${job.orderNo} / ${id}：${cancel ? '取消任务，原样回库' : '操作确认，开始飞拍'}`,
  );
}

export function cancelOrder(state: State, id: string, now = Date.now()): State {
  const order = state.orders.find((o) => o.orderNo === id);
  if (!order || !['待处理', '执行中'].includes(order.status)) throw new Error('该订单不能取消');
  const jobs = state.jobs.filter((j) => j.orderNo === id);
  if (jobs.some((j) => !['执行中', '端盘中'].includes(j.phase) || j.cancelled))
    throw new Error('部分任务已确认或正在回库，不能取消整单');
  return audit(
    {
      ...state,
      orders: state.orders.map((o) => (o.orderNo === id && !jobs.length ? { ...o, status: '已取消' } : o)),
      jobs: state.jobs.map((j) => (j.orderNo === id ? { ...j, cancelled: true, phase: '回库中', due: now + 1500 } : j)),
    },
    order.kind === 'inbound' ? 'IN' : 'OUT',
    `取消订单 ${id}，库存保持不变`,
    '警告',
  );
}

export function tick(state: State, now = Date.now()): State {
  let next = state;
  let trays = state.trays;
  let changed = false;
  const jobs = state.jobs.map((job) => {
    if (!isActiveJob(job) || job.phase === '端盘中' || job.due > now) return job;
    changed = true;
    if (job.phase === '执行中') return { ...job, phase: '端盘中' as const, due: 0 };
    if (job.phase === '飞拍中') return { ...job, phase: '回库中' as const, due: now + 1500 };
    trays = trays.map((t) => (t.id === job.trayId ? finishJob(t, job) : t));
    next = audit(
      next,
      job.replenish ? 'REPLENISH' : job.kind === 'inbound' ? 'IN' : 'OUT',
      `订单 ${job.orderNo} / ${job.id} ${job.cancelled ? '已取消，库存不变' : `完成，变动 ${job.qty} 件`}`,
    );
    return { ...job, phase: job.cancelled ? ('已取消' as const) : ('已完成' as const), due: 0 };
  });
  if (changed) {
    const orders = state.orders.map((order) => {
      const linked = jobs.filter((j) => j.orderNo === order.orderNo);
      if (order.status !== '执行中' || !linked.length || linked.some(isActiveJob)) return order;
      return {
        ...order,
        status: linked.every((j) => j.phase === '已取消')
          ? ('已取消' as const)
          : linked.some((j) => j.phase === '已取消')
          ? ('部分完成' as const)
          : ('已完成' as const),
      };
    });
    next = { ...next, jobs, trays, orders };
  }
  const round = next.rounds[0];
  if (round?.mode === 'auto' && round.due <= now) {
    const pending = round.items.find((i) => i.status === '未盘');
    if (pending) {
      const items = round.items.map((i) => (i === pending ? { ...i, actual: i.before, status: '相符' as const } : i));
      next = { ...next, rounds: [{ ...round, items, due: now + 180 }, ...next.rounds.slice(1)] };
      if (items.every((i) => i.status !== '未盘'))
        next = audit(next, 'PD', `自动盘点 ${round.id} 已完成，共 ${items.length} 盘，账实相符`);
    }
  }
  return next;
}

export function takeEmptyTray(state: State, id: string): State {
  const job = state.jobs.find((j) => j.id === id);
  const tray = state.trays.find((t) => t.id === job?.trayId);
  if (!job || !tray || job.phase !== '端盘中' || job.kind !== 'outbound' || tray.qty !== 0)
    throw new Error('仅端盘中的空盘可确认离架');
  const next = {
    ...state,
    trays: state.trays.map((t) => (t.id === tray.id ? finishJob(t, job) : t)),
    jobs: state.jobs.map((j) => (j.id === id ? { ...j, phase: '已完成' as const } : j)),
    orders: state.orders.map((o) => (o.orderNo === job.orderNo ? { ...o, status: '已完成' as const } : o)),
  };
  return audit(next, 'OUT', `空盘 ${tray.code} 已确认离架，订单 ${job.orderNo}`);
}

export function markFault(state: State, id: number): State {
  const tray = state.trays.find((t) => t.id === id);
  if (
    !tray ||
    tray.qty ||
    state.jobs.some((j) => j.trayId === id && isActiveJob(j)) ||
    state.rounds.some((r) => r.items.some((i) => i.trayId === id && ['未盘', '待核实'].includes(i.status)))
  )
    throw new Error('只有空闲空盘可切换故障状态');
  const fault = !tray.fault;
  return audit(
    {
      ...state,
      trays: state.trays.map((t) => (t.id === id ? { ...t, fault, offline: true, updated: timestamp() } : t)),
      exceptions: fault
        ? [
            {
              id: `FAULT-${state.sequence}`,
              trayId: id,
              category: 'PLC',
              message: `货盘 ${tray.code} 故障离架`,
              status: '待处理',
              created: timestamp(),
            },
            ...state.exceptions,
          ]
        : state.exceptions.map((e) =>
            e.trayId === id && e.status === '待处理' ? { ...e, status: '已处理', action: '解除故障' } : e,
          ),
    },
    'SLOT',
    `货盘 ${tray.code} ${fault ? '标记故障' : '解除故障，可重新入库'}`,
    fault ? '警告' : '成功',
  );
}

export function handleException(state: State, id: string, action: string, remark: string): State {
  const exception = state.exceptions.find((e) => e.id === id);
  if (!exception || exception.status !== '待处理') throw new Error('异常已处理');
  let next = state;
  if (exception.trayId && state.trays.find((t) => t.id === exception.trayId)?.fault)
    next = markFault(state, exception.trayId);
  return audit(
    { ...next, exceptions: next.exceptions.map((e) => (e.id === id ? { ...e, status: '已处理', action, remark } : e)) },
    'DEV',
    `异常 ${id} 已${action}${remark ? `：${remark}` : ''}`,
  );
}
