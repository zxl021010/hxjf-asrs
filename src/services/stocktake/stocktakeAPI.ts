import { request } from '@umijs/max';
import type { ApiResponse, PageResult, RequestOptions } from '../api-response';

export const STOCKTAKE_QUERY_KEY = ['stocktake'] as const;
const base = '/admin/fg/stocktake';
const hasText = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const validItem = (v: StocktakeAPI.Item) =>
  !!v && Number.isInteger(v.id) && hasText(v.slotCode) && hasText(v.itemStatus);
const validRound = (v: StocktakeAPI.Round) =>
  !!v &&
  hasText(v.roundNo) &&
  hasText(v.status) &&
  hasText(v.mode) &&
  (v.items == null || (Array.isArray(v.items) && v.items.every(validItem)));
function read<T>(res: ApiResponse<T>): T {
  if (res?.code !== 200) throw new Error(res?.msg || '盘点操作失败');
  return res.data;
}
function readPage<T>(res: ApiResponse<PageResult<T>>, valid: (row: T) => boolean): PageResult<T> {
  const data = read(res);
  if (!Array.isArray(data?.list) || !Number.isInteger(data.total) || data.total < 0 || !data.list.every(valid))
    throw new Error('盘点数据格式异常，请重试');
  return data;
}
function queryUrl(path: string, query: StocktakeAPI.PageQuery) {
  const params = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  return `${base}${path}?${params}`;
}
function requireId(id: number) {
  if (!Number.isInteger(id) || id < 0) throw new Error('请选择有效盘点明细');
}
function readNumber(res: ApiResponse<string>): string {
  const no = read(res);
  if (!hasText(no)) throw new Error('响应缺少任务或轮次编号，请刷新确认结果');
  return no;
}
export async function getStocktakePage(query: StocktakeAPI.PageQuery, options?: RequestOptions) {
  return readPage(
    await request<ApiResponse<PageResult<StocktakeAPI.Round>>>(queryUrl('/page', query), { ...options, method: 'GET' }),
    validRound,
  );
}
export async function getStocktakeDetail(no: string, options?: RequestOptions) {
  if (!hasText(no)) throw new Error('请选择盘点轮次');
  const data = read(
    await request<ApiResponse<StocktakeAPI.Round>>(`${base}/${encodeURIComponent(no)}`, { ...options, method: 'GET' }),
  );
  if (!validRound(data)) throw new Error('盘点明细格式异常，请重试');
  return data;
}
export async function getStocktakeVerifyPage(query: StocktakeAPI.PageQuery, options?: RequestOptions) {
  return readPage(
    await request<ApiResponse<PageResult<StocktakeAPI.Item>>>(queryUrl('/verify/page', query), {
      ...options,
      method: 'GET',
    }),
    validItem,
  );
}
export async function createStocktakeRound(scope: StocktakeAPI.Scope, mode: StocktakeAPI.Mode) {
  if (!['ALL', 'C1', 'C2', 'C3'].includes(scope) || !['AUTO', 'MANUAL'].includes(mode))
    throw new Error('请选择有效的盘点范围和方式');
  return readNumber(await request<ApiResponse<string>>(`${base}/round`, { method: 'POST', data: { scope, mode } }));
}
export async function createManualStocktake(slotCode: string) {
  if (!hasText(slotCode)) throw new Error('请选择货盘');
  return readNumber(await request<ApiResponse<string>>(`${base}/manual`, { method: 'POST', data: { slotCode } }));
}
export async function ignoreStocktakeItem(id: number): Promise<void> {
  requireId(id);
  const res = await request<ApiResponse<boolean>>(`${base}/item/${id}/ignore`, { method: 'POST' });
  if (read(res) === false) throw new Error(res.msg || '忽略失败');
}
export async function takeoutStocktakeItem(id: number): Promise<string> {
  requireId(id);
  return readNumber(await request<ApiResponse<string>>(`${base}/item/${id}/takeout`, { method: 'POST' }));
}
