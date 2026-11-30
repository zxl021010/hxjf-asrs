import { request } from '@umijs/max';
import type { RequestOptions } from '../api-response';

/** 查询全部库存格位；业务失败不能作为空库存处理。 */
export async function getSlotList(options?: RequestOptions): Promise<SlotAPI.FgSlotRespVO[]> {
  const res = await request<SlotAPI.SlotListResponse>('/admin/fg/slot/list', {
    ...options,
    method: 'GET',
  });
  if (res?.code !== 200) {
    throw new Error(res?.msg || '获取库存总览失败');
  }
  if (!Array.isArray(res.data) || res.data.some((slot) => !slot || typeof slot !== 'object' || Array.isArray(slot))) {
    throw new Error('库存数据格式异常，请重试');
  }
  return res.data;
}
