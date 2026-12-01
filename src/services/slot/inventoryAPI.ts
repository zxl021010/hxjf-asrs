import { request } from '@umijs/max';
import type { ApiResponse, RequestOptions } from '../api-response';

export interface SlotDetail {
  slot: SlotAPI.FgSlotRespVO;
  activeTask: FgTaskAPI.Task | null;
  lastTask: FgTaskAPI.Task | null;
}
export interface CaptureResult {
  counts: Record<string, number>;
  barcodes: { kind: string; format: string; text: string }[];
  barcodeText: string | null;
  recordId: number | null;
}
function slotPath(code: string) {
  if (!code?.trim()) throw new Error('请选择格位');
  return `/admin/fg/slot/${encodeURIComponent(code)}`;
}
function quantity(qty: number) {
  if (!Number.isInteger(qty) || qty < 0) throw new Error('件数必须为非负整数');
}
function read<T>(res: ApiResponse<T>): T {
  if (res?.code !== 200 || res.data === false) throw new Error(res?.msg || '操作失败');
  return res.data;
}
function taskNo(res: ApiResponse<string>) {
  const no = read(res);
  if (typeof no !== 'string' || !no.trim()) throw new Error('响应缺少任务编号，请刷新确认结果');
  return no;
}
export async function getSlotDetail(code: string, options?: RequestOptions): Promise<SlotDetail> {
  const data = read(await request<ApiResponse<SlotDetail>>(`${slotPath(code)}/detail`, { ...options, method: 'GET' }));
  if (!data?.slot?.slotCode || data.slot.slotCode !== code || !('activeTask' in data))
    throw new Error('格位详情数据异常，请重试');
  return data;
}
export async function slotInbound(code: string, data: { qty: number; skuCode?: string; orderNo?: string }) {
  quantity(data.qty);
  return taskNo(await request<ApiResponse<string>>(`${slotPath(code)}/in`, { method: 'POST', data }));
}
export async function slotOutbound(code: string, data: { qty: number; docNo?: string }) {
  quantity(data.qty);
  return taskNo(await request<ApiResponse<string>>(`${slotPath(code)}/out`, { method: 'POST', data }));
}
export async function confirmSlot(code: string, data: { actualQty: number; takeaway?: boolean }) {
  quantity(data.actualQty);
  read(await request<ApiResponse<boolean>>(`${slotPath(code)}/confirm`, { method: 'POST', data }));
}
export async function markSlotFault(code: string, mark: boolean) {
  read(await request<ApiResponse<boolean>>(`${slotPath(code)}/fault`, { method: 'POST', data: { mark } }));
}
export async function cancelInventoryTask(no: string) {
  if (!no?.trim()) throw new Error('缺少任务编号');
  read(await request<ApiResponse<boolean>>(`/admin/fg/task/${encodeURIComponent(no)}/cancel`, { method: 'POST' }));
}
export async function captureSlot(code: string, expectedQty: number): Promise<CaptureResult> {
  slotPath(code);
  quantity(expectedQty);
  const data = read(
    await request<ApiResponse<CaptureResult>>('/admin/fg/capture/capture', {
      method: 'POST',
      data: { slotCode: code, expectedQty },
      timeout: 100000,
    }),
  );
  if (
    !data?.counts ||
    typeof data.counts !== 'object' ||
    Array.isArray(data.counts) ||
    Object.values(data.counts).some((n) => !Number.isInteger(n) || n < 0) ||
    !Array.isArray(data.barcodes)
  )
    throw new Error('飞拍数据异常，请重新识别');
  return data;
}
