import { getSlotList } from '@/services/slot/slotAPI';
import { getStocktakeDetail, getStocktakePage, getStocktakeVerifyPage } from '@/services/stocktake/stocktakeAPI';

async function collect<T>(getPage: (page: number) => Promise<{ list: T[]; total: number }>): Promise<T[]> {
  const result: T[] = [];
  for (let page = 1; ; page++) {
    const data = await getPage(page);
    result.push(...data.list);
    if (result.length >= data.total) return result;
    if (!data.list.length) throw new Error('盘点分页数据不完整，请重试');
  }
}

/** Publish one consistent snapshot; a partial refresh must not enable stale item actions. */
export async function getStocktakeSnapshot(signal?: AbortSignal) {
  const options = { signal };
  const [rounds, slots, verifyItems] = await Promise.all([
    collect((page) => getStocktakePage({ page, size: 100 }, options)),
    getSlotList(options),
    collect((page) => getStocktakeVerifyPage({ page, size: 100 }, options)),
  ]);
  const runningSummary = rounds.find((r) => !['DONE', 'CANCELLED'].includes(r.status));
  const doneSummary = rounds.find((r) => r.status === 'DONE');
  const [running, latestDone] = await Promise.all([
    runningSummary ? getStocktakeDetail(runningSummary.roundNo, options) : undefined,
    doneSummary ? getStocktakeDetail(doneSummary.roundNo, options) : undefined,
  ]);
  return { rounds, slots, verifyItems, running, latestDone };
}
