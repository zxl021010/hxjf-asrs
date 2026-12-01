export const STOCKTAKE_LEGEND = {
  un: { label: '未盘', color: '#c4cfdd' },
  match: { label: '已盘·相符', color: '#18a866' },
  surplus: { label: '盘盈', color: '#2f7cf6' },
  short: { label: '盘亏', color: '#e24040' },
  verify: { label: '取出核实中', color: '#e8890c' },
  returning: { label: '回库中', color: '#7c6ff0' },
  ignored: { label: '已忽略', color: '#8a98ab' },
};
export const resultLabel = (v: string | null) =>
  ({ MATCH: '相符', SURPLUS: '盘盈', SHORT: '盘亏' }[v || ''] || v || '—');
export const itemStatusLabel = (v: string) =>
  ({
    PENDING: '未盘',
    CHECKING: '核对中',
    VERIFY: '待取出核实',
    RETURNING: '回库中',
    RESOLVED: '已核对修正',
    IGNORED: '已忽略',
    CLOSED: '正常闭环',
  }[v] || v);
export function stocktakeCell(item?: StocktakeAPI.Item) {
  let key: keyof typeof STOCKTAKE_LEGEND = 'un';
  if (item) {
    if (['VERIFY', 'CHECKING'].includes(item.itemStatus)) key = 'verify';
    else if (item.itemStatus === 'RETURNING') key = 'returning';
    else if (item.itemStatus === 'IGNORED') key = 'ignored';
    else if (item.itemStatus === 'PENDING') key = 'un';
    else if (item.result === 'SURPLUS') key = 'surplus';
    else if (item.result === 'SHORT') key = 'short';
    else if (item.result === 'MATCH') key = 'match';
  }
  return { key, ...STOCKTAKE_LEGEND[key] };
}
export function buildStocktakeItemMap(
  running?: StocktakeAPI.Round,
  done?: StocktakeAPI.Round,
  verify: StocktakeAPI.Item[] = [],
) {
  const map = new Map<string, StocktakeAPI.Item>();
  for (const item of done?.items ?? []) map.set(item.slotCode, item);
  for (const item of verify)
    if (['VERIFY', 'CHECKING', 'RETURNING'].includes(item.itemStatus)) map.set(item.slotCode, item);
  for (const item of running?.items ?? []) map.set(item.slotCode, item);
  return map;
}
