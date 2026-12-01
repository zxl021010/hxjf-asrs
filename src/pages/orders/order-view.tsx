import { ORDER_QUERY_KEY } from '@/services/order/orderAPI';
import { SKU_QUERY_KEY } from '@/services/sku/skuAPI';
import { useQueryClient } from '@umijs/max';
import { Tag } from 'antd';
import dayjs from 'dayjs';

const labels: Record<string, string> = {
  PENDING: '待处理',
  INBOUND: '入库中',
  OUTBOUND: '出库中',
  DONE: '已完成',
  CANCELLED: '已取消',
};
export const getOrderNo = (order: OrderAPI.Order, kind: OrderAPI.Kind) =>
  (kind === 'in' ? order.orderNo : order.salesNo) || '';
export const formatOrderTime = (value?: string | null) =>
  !value ? '—' : dayjs(value).isValid() ? dayjs(value).format('YYYY-MM-DD HH:mm:ss') : value;
export const statusOptions = (kind: OrderAPI.Kind) => [
  { value: '', label: '全部' },
  ...['PENDING', kind === 'in' ? 'INBOUND' : 'OUTBOUND', 'DONE', 'CANCELLED'].map((value) => ({
    value,
    label: labels[value],
  })),
];
export const OrderStatus = ({ status }: { status: string }) => (
  <Tag className="orders-status" color={status === 'DONE' ? 'green' : undefined}>
    {labels[status] || status}
  </Tag>
);
export function useOrderRefresh() {
  const client = useQueryClient();
  return () =>
    Promise.all(
      [ORDER_QUERY_KEY, ['order-tasks'], SKU_QUERY_KEY, ['inventory', 'slots']].map((queryKey) =>
        client.invalidateQueries({ queryKey }),
      ),
    );
}
