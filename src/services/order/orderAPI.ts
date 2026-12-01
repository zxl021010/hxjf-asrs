import { request } from '@umijs/max';
import type { ApiResponse, RequestOptions } from '../api-response';

export const ORDER_QUERY_KEY = ['orders'] as const;

const orderPaths: Record<OrderAPI.Kind, string> = {
  in: '/admin/fg/inbound',
  out: '/admin/fg/sales',
};

function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function orderPath(kind: OrderAPI.Kind, no: string): string {
  if (!hasText(no)) throw new Error('请选择订单');
  return `${orderPaths[kind]}/${encodeURIComponent(no)}`;
}

function pageUrl(path: string, query: OrderAPI.PageQuery | OrderAPI.TaskQuery): string {
  const search = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  return `${path}/page?${search}`;
}

function readData<T>(response: ApiResponse<T>, message: string): T {
  if (response?.code !== 200) throw new Error(response?.msg || message);
  return response.data;
}

function isOrder(order: OrderAPI.Order | null, kind: OrderAPI.Kind): boolean {
  return hasText(order?.status) && hasText(kind === 'in' ? order?.orderNo : order?.salesNo);
}

function readPage<T>(data: OrderAPI.Page<T>, validRecord: (record: T) => boolean, message: string): OrderAPI.Page<T> {
  if (!Array.isArray(data?.list) || !Number.isInteger(data.total) || data.total < 0 || !data.list.every(validRecord)) {
    throw new Error(message);
  }
  return data;
}

function readTaskNumbers(response: ApiResponse<string[]>, message: string): string[] {
  const data = readData(response, message);
  if (!Array.isArray(data) || !data.every(hasText)) throw new Error('任务编号数据格式异常，请重试');
  return data;
}

export async function getOrderPage(
  kind: OrderAPI.Kind,
  query: OrderAPI.PageQuery,
  options?: RequestOptions,
): Promise<OrderAPI.Page<OrderAPI.Order>> {
  const response = await request<ApiResponse<OrderAPI.Page<OrderAPI.Order>>>(pageUrl(orderPaths[kind], query), {
    ...options,
    method: 'GET',
  });
  const data = readData(response, '获取订单列表失败');
  return readPage(data, (order) => isOrder(order, kind), '订单列表数据格式异常，请重试');
}

export async function getOrderDetail(
  kind: OrderAPI.Kind,
  no: string,
  options?: RequestOptions,
): Promise<OrderAPI.Order | null> {
  const response = await request<ApiResponse<OrderAPI.Order | null>>(orderPath(kind, no), {
    ...options,
    method: 'GET',
  });
  const data = readData(response, '获取订单详情失败');
  if (data !== null && !isOrder(data, kind)) throw new Error('订单详情数据格式异常，请重试');
  return data;
}

export async function createOrder(kind: OrderAPI.Kind, values: OrderAPI.CreateRequest): Promise<string> {
  if (!Array.isArray(values.items) || !values.items.length) throw new Error('请至少添加一项品类');
  const items = values.items.map((item) => {
    if (!hasText(item?.skuCode)) throw new Error('请选择品类');
    if (!Number.isInteger(item.qty) || item.qty <= 0) throw new Error('数量必须为正整数');
    return { skuCode: item.skuCode, qty: item.qty };
  });
  if (new Set(items.map(({ skuCode }) => skuCode)).size !== items.length) throw new Error('同一订单不能包含重复品类');

  const data: OrderAPI.CreateRequest = { items };
  if (kind === 'in') {
    if (hasText(values.orderNo)) data.orderNo = values.orderNo;
    if (hasText(values.remark)) data.remark = values.remark;
  }
  const response = await request<ApiResponse<string>>(`${orderPaths[kind]}/create`, { method: 'POST', data });
  const orderNo = readData(response, '创建订单失败');
  if (!hasText(orderNo)) throw new Error('订单编号数据格式异常，请重试');
  return orderNo;
}

export async function submitOrder(kind: OrderAPI.Kind, no: string): Promise<string[]> {
  const response = await request<ApiResponse<string[]>>(`${orderPath(kind, no)}/submit`, { method: 'POST' });
  return readTaskNumbers(response, '提交订单失败');
}

export async function submitMergedOrders(kind: OrderAPI.Kind, nos: string[]): Promise<string[]> {
  const distinctNos = Array.from(new Set(nos));
  if (distinctNos.length < 2 || !distinctNos.every(hasText)) throw new Error('请选择至少两张不同的订单');
  const response = await request<ApiResponse<string[]>>(`${orderPaths[kind]}/submit-merged`, {
    method: 'POST',
    data: distinctNos,
  });
  return readTaskNumbers(response, '合并提交订单失败');
}

export async function cancelOrder(kind: OrderAPI.Kind, no: string): Promise<void> {
  const response = await request<ApiResponse<boolean>>(`${orderPath(kind, no)}/cancel`, { method: 'POST' });
  if (readData(response, '取消订单失败') === false) throw new Error(response.msg || '取消订单失败');
}

export async function getOrderTasks(
  query: OrderAPI.TaskQuery,
  options?: RequestOptions,
): Promise<OrderAPI.Page<OrderAPI.Task>> {
  const response = await request<ApiResponse<OrderAPI.Page<OrderAPI.Task>>>(pageUrl('/admin/fg/task', query), {
    ...options,
    method: 'GET',
  });
  const data = readData(response, '获取订单任务失败');
  return readPage(
    data,
    (task) => hasText(task?.taskNo) && hasText(task.taskType) && hasText(task.phase),
    '订单任务数据格式异常，请重试',
  );
}
