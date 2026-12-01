import { getOrderTasks } from '@/services/order/orderAPI';
import { UserModule } from '@/store/modules/user';
import { history } from '@umijs/max';
import { useEffect } from 'react';

let salesNos: string[] = [];
let generation = 0;
let currentTask: { taskNo: string; slotCode: string } | undefined;
let guided = new Set<string>();
let session = UserModule.token;

export function startOrderGuide(nos: string[]) {
  session = UserModule.token;
  salesNos = [...new Set(nos.filter(Boolean))];
  generation++;
  currentTask = undefined;
  guided = new Set();
}

/** Follows all selected sales orders; never navigates away from a held tray being handled. */
export function OrderHeldGuide() {
  useEffect(() => {
    let disposed = false;
    let running = false;
    let controller: AbortController | undefined;
    const check = async () => {
      if (disposed || running || !salesNos.length) return;
      if (!session || session !== UserModule.token || window.location.pathname === '/login') {
        salesNos = [];
        generation++;
        return;
      }
      running = true;
      const version = generation;
      controller = new AbortController();
      try {
        const tasks: OrderAPI.Task[] = [];
        for (const salesNo of salesNos) {
          let page = 1;
          let count = 0;
          while (!disposed && version === generation) {
            const result = await getOrderTasks(
              { page, size: 100, active: true, salesNo },
              { signal: controller.signal },
            );
            if (disposed || version !== generation) return;
            if (session !== UserModule.token || window.location.pathname === '/login') {
              salesNos = [];
              generation++;
              return;
            }
            tasks.push(...result.list);
            count += result.list.length;
            if (count >= result.total || !result.list.length) break;
            page++;
          }
        }
        if (disposed || version !== generation) return;
        if (!tasks.length) {
          salesNos = [];
          return;
        }
        const here = new URLSearchParams(window.location.search).get('slotCode');
        if (
          currentTask &&
          window.location.pathname === '/warehouse' &&
          here === currentTask.slotCode &&
          tasks.some((t) => t.taskNo === currentTask?.taskNo && t.phase === 'HELD')
        )
          return;
        const next = tasks.find((t) => t.phase === 'HELD' && t.slotCode && !guided.has(t.taskNo));
        if (next) {
          guided.add(next.taskNo);
          currentTask = { taskNo: next.taskNo, slotCode: next.slotCode };
          history.push(`/warehouse?slotCode=${encodeURIComponent(next.slotCode)}`);
        }
      } catch {
        /* A transient polling failure does not discard the pending guidance. */
      } finally {
        running = false;
      }
    };
    const timer = window.setInterval(() => void check(), 3000);
    return () => {
      disposed = true;
      controller?.abort();
      window.clearInterval(timer);
    };
  }, []);
  return null;
}
