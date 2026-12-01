import { getDeviceStatus } from '@/services/device/deviceAPI';
import { getFgTaskPage } from '@/services/task/fgTaskAPI';
import { getExceptionPage } from './exceptionAPI';

export async function getExceptionCounts(signal?: AbortSignal) {
  const [plc, biz, pd, open] = await Promise.all([
    ...(['PLC', 'BIZ', 'PD'] as const).map((category) => getExceptionPage({ page: 1, size: 1, category }, { signal })),
    getExceptionPage({ page: 1, size: 1, status: 'OPEN' }, { signal }),
  ]);
  return { PLC: plc.total, BIZ: biz.total, PD: pd.total, open: open.total };
}

export async function getExceptionQueue(signal?: AbortSignal) {
  const device = await getDeviceStatus({ signal });
  let queued = 0;
  let failed = 0;
  let read = 0;
  for (let page = 1; ; page++) {
    const result = await getFgTaskPage({ page, size: 100, active: true }, { signal });
    queued += result.list.filter((t) => t.phase === 'QUEUED').length;
    failed += result.list.filter((t) => t.phase === 'FAILED').length;
    read += result.list.length;
    if (read >= result.total) break;
    if (!result.list.length) throw new Error('任务队列数据不完整，请重试');
  }
  return { queued, failed, plcConnected: device.plcConnected };
}
