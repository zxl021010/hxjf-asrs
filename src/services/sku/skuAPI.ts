import { request } from '@umijs/max';
import type { RequestOptions } from '../api-response';

export const SKU_QUERY_KEY = ['inventory', 'skus'] as const;

export async function deleteSku(skuCode: string): Promise<void> {
  if (!skuCode?.trim()) throw new Error('请选择品类');
  const res = await request<SkuAPI.Result<boolean>>(`/admin/fg/sku/delete?skuCode=${encodeURIComponent(skuCode)}`, {
    method: 'POST',
  });
  if (res?.code !== 200 || res.data === false) throw new Error(res?.msg || '删除品类失败');
}

export async function bindSkuTray(skuCode: string, slotCode: string): Promise<void> {
  if (!skuCode?.trim() || !slotCode?.trim()) throw new Error('请选择品类和货盘');
  const res = await request<SkuAPI.Result<boolean>>(
    `/admin/fg/sku/bind?skuCode=${encodeURIComponent(skuCode)}&slotCode=${encodeURIComponent(slotCode)}`,
    { method: 'POST' },
  );
  if (res?.code !== 200) throw new Error(res?.msg || '绑定失败');
}

export async function unbindSkuTray(slotCode: string): Promise<void> {
  if (!slotCode?.trim()) throw new Error('请选择货盘');
  const res = await request<SkuAPI.Result<boolean>>(`/admin/fg/sku/unbind?slotCode=${encodeURIComponent(slotCode)}`, {
    method: 'POST',
  });
  if (res?.code !== 200) throw new Error(res?.msg || '解绑失败');
}

export async function getSkuList(options?: RequestOptions): Promise<SkuAPI.FgSkuRespVO[]> {
  const res = await request<SkuAPI.Result<SkuAPI.FgSkuRespVO[]>>('/admin/fg/sku/list', { ...options, method: 'GET' });
  if (res?.code !== 200) throw new Error(res?.msg || '获取品类列表失败');
  if (!Array.isArray(res.data) || res.data.some((sku) => !sku || typeof sku !== 'object' || Array.isArray(sku))) {
    throw new Error('品类数据格式异常，请重试');
  }
  return res.data;
}

export async function saveSku(values: SkuAPI.FgSkuSaveReqVO): Promise<void> {
  if (!values.skuCode?.trim()) throw new Error('请输入产品编码');
  if (!Number.isInteger(values.cap) || values.cap < 1) throw new Error('每盘件数必须为正整数');
  if (!Number.isInteger(values.trayCount) || values.trayCount < 0) throw new Error('货盘数量必须为非负整数');
  const data: SkuAPI.FgSkuSaveReqVO = {
    skuCode: values.skuCode.trim(),
    cap: values.cap,
    trayCount: values.trayCount,
    goods: values.goods?.trim(),
    cat: values.cat?.trim(),
    spec: values.spec?.trim(),
  };
  const res = await request<SkuAPI.Result<unknown>>('/admin/fg/sku/save', { method: 'POST', data });
  if (res?.code !== 200) throw new Error(res?.msg || '保存品类失败');
}
