import { createDemo, DEMO_SKUS, timestamp } from '../../pages/warehouse/demo-model';
import type { State } from './types';

export function createState(): State {
  const trays = createDemo();
  const created = timestamp();
  const jobs: State['jobs'] = trays
    .filter((t) => t.qty > 0)
    .slice(0, 12)
    .map((t, i) => ({
      id: `HISTORY-${i + 1}`,
      trayId: t.id,
      sku: t.sku,
      beforeQty: 0,
      qty: t.qty,
      kind: 'inbound',
      orderNo: t.orders[0],
      phase: '已完成',
      due: 0,
      created,
    }));
  return {
    trays,
    jobs,
    sequence: 100,
    skus: DEMO_SKUS.map((name, i) => ({
      code: `AU-${i + 1}`,
      name,
      goods: name.split(' ')[0],
      category: '投资金',
      spec: name.split(' ')[1],
      cap: 20,
      trayCount: trays.filter((t) => t.sku === name).length,
    })),
    orders: [
      ...jobs.map((j) => ({
        orderNo: j.orderNo,
        kind: j.kind,
        items: [{ sku: j.sku!, qty: j.qty }],
        status: '已完成' as const,
        created,
      })),
      { orderNo: 'DX-PENDING-001', kind: 'inbound', items: [{ sku: DEMO_SKUS[0], qty: 5 }], status: '待处理', created },
      {
        orderNo: 'CK-PENDING-001',
        kind: 'outbound',
        items: [{ sku: DEMO_SKUS[1], qty: 3 }],
        status: '待处理',
        created,
      },
    ],
    logs: jobs.map((j) => ({
      id: `LOG-${j.id}`,
      module: 'IN',
      level: '成功',
      content: `演示入库单 ${j.orderNo} 完成，货盘 ${trays.find((t) => t.id === j.trayId)!.code} 入库 ${j.qty} 件`,
      operator: '演示管理员',
      created,
    })),
    exceptions: trays
      .filter((t) => t.fault)
      .map((t) => ({
        id: `INITIAL-FAULT-${t.id}`,
        category: 'PLC',
        trayId: t.id,
        message: `货盘 ${t.code} 故障离架，请检查设备后解除故障。`,
        status: '待处理',
        created,
      })),
    rounds: [],
  };
}
