import { request } from '@umijs/max';
import type { ApiResponse, PageResult, RequestOptions } from '../api-response';

export interface OperationLog {
  id: number;
  module: string;
  level: string;
  content: string;
  operator: string | null;
  createTime: string | null;
}
export const LOG_QUERY_KEY = ['operation-logs'] as const;

export async function getOperationLogs(
  query: { page: number; size: number; module?: string },
  options?: RequestOptions,
): Promise<PageResult<OperationLog>> {
  const params = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  const response = await request<ApiResponse<PageResult<OperationLog>>>(`/admin/fg/log/page?${params}`, {
    ...options,
    method: 'GET',
  });
  if (response?.code !== 200) throw new Error(response?.msg || '操作日志加载失败');
  const data = response.data;
  if (
    !Array.isArray(data?.list) ||
    !Number.isInteger(data.total) ||
    data.total < 0 ||
    data.list.some(
      (log) =>
        !log ||
        !Number.isInteger(log.id) ||
        typeof log.module !== 'string' ||
        typeof log.level !== 'string' ||
        typeof log.content !== 'string' ||
        (log.operator != null && typeof log.operator !== 'string') ||
        (log.createTime != null && typeof log.createTime !== 'string'),
    )
  )
    throw new Error('日志数据格式异常，请重试');
  return data;
}
