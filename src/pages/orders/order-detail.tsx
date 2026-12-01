import WmsPage, { NoData } from '@/components/wms-page';
import { getOrderDetail, getOrderTasks, ORDER_QUERY_KEY } from '@/services/order/orderAPI';
import { history, useLocation, useQuery } from '@umijs/max';
import { Alert, Button, Space, Spin, Table, Tag } from 'antd';
import { useState } from 'react';
import { formatOrderTime, OrderStatus } from './order-view';
import './style.css';

export default function OrderDetailPage() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const kind: OrderAPI.Kind = params.get('type') === 'out' ? 'out' : 'in';
  const no = params.get('no') || '';
  const [pager, setPager] = useState({ page: 1, size: 10 });
  const detail = useQuery({
    queryKey: [...ORDER_QUERY_KEY, 'detail', kind, no],
    queryFn: ({ signal }) => getOrderDetail(kind, no, { signal }),
    enabled: !!no,
    retry: false,
  });
  const tasks = useQuery({
    queryKey: ['order-tasks', kind, no, pager],
    queryFn: ({ signal }) =>
      getOrderTasks({ ...pager, ...(kind === 'in' ? { orderNo: no } : { salesNo: no }) }, { signal }),
    enabled: !!no,
    retry: false,
  });
  const order = detail.data;
  const slots = [
    ...new Set([...(order?.slots ?? []), ...(tasks.data?.list ?? []).map((t) => t.slotCode).filter(Boolean)]),
  ];
  const slotLink = (slot: string) => (
    <a key={slot} onClick={() => history.push(`/warehouse?slotCode=${encodeURIComponent(slot)}`)}>
      {slot}
    </a>
  );
  return (
    <div className="orders-page orders-detail">
      <WmsPage
        demo={false}
        title={kind === 'in' ? '入库单详情' : '销售单详情'}
        actions={<Button onClick={() => history.push(`/orders?type=${kind}`)}>← 返回</Button>}
      >
        {!no ? (
          <Alert type="error" message="缺少订单编号" />
        ) : (
          <>
            {detail.isError && (
              <Alert
                type="error"
                message={detail.error instanceof Error ? detail.error.message : '订单加载失败'}
                action={<Button onClick={() => void detail.refetch()}>重试</Button>}
              />
            )}
            <Spin spinning={detail.isFetching}>
              {order ? (
                <>
                  <section className="wms-panel">
                    <h3>基本信息</h3>
                    <div className="wms-detail-list">
                      <div>
                        <span>{kind === 'in' ? '入库单号' : '销售单号'}</span>
                        <b>{no}</b>
                      </div>
                      <div>
                        <span>状态</span>
                        <OrderStatus status={order.status} />
                      </div>
                      <div>
                        <span>创建时间</span>
                        <span>{formatOrderTime(order.createTime)}</span>
                      </div>
                      <div>
                        <span>{kind === 'in' ? '入库时间' : '出库时间'}</span>
                        <span>{formatOrderTime(kind === 'in' ? order.inTime : order.outTime)}</span>
                      </div>
                      {kind === 'in' && order.remark && (
                        <div>
                          <span>备注</span>
                          <span>{order.remark}</span>
                        </div>
                      )}
                    </div>
                  </section>
                  <section className="wms-panel">
                    <h3>商品明细</h3>
                    <Table<OrderAPI.Item>
                      size="small"
                      pagination={false}
                      rowKey={(_, i) => String(i)}
                      dataSource={order.items ?? []}
                      columns={[
                        { title: '品类', dataIndex: 'skuCode' },
                        { title: '计划件数', dataIndex: 'qty' },
                        {
                          title: kind === 'in' ? '已入' : '已出',
                          render: (_, i) => (kind === 'in' ? i.inboundQty : i.outQty) ?? 0,
                        },
                        {
                          title: '进度',
                          render: (_, i) => {
                            const qty = (kind === 'in' ? i.inboundQty : i.outQty) ?? 0;
                            return (
                              <Tag color={qty >= i.qty ? 'green' : undefined}>
                                {qty}/{i.qty}
                              </Tag>
                            );
                          },
                        },
                      ]}
                    />
                  </section>
                  <section className="wms-panel">
                    <h3>库位与执行信息</h3>
                    <p>
                      绑定库位： <Space wrap>{slots.length ? slots.map(slotLink) : '—'}</Space>
                    </p>
                    {tasks.isError && (
                      <Alert
                        type="error"
                        message={tasks.error instanceof Error ? tasks.error.message : '关联任务加载失败'}
                        action={<Button onClick={() => void tasks.refetch()}>重试任务</Button>}
                      />
                    )}
                    <Table<OrderAPI.Task>
                      size="small"
                      rowKey="taskNo"
                      loading={tasks.isFetching}
                      dataSource={tasks.data?.list ?? []}
                      scroll={{ x: 720 }}
                      locale={{
                        emptyText: (
                          <NoData text={tasks.isError ? '关联任务加载失败' : '尚无关联任务，单据确认后生成'} />
                        ),
                      }}
                      pagination={{
                        current: pager.page,
                        pageSize: pager.size,
                        total: tasks.data?.total ?? 0,
                        showSizeChanger: true,
                        onChange: (page, size) => setPager({ page: size === pager.size ? page : 1, size }),
                      }}
                      columns={[
                        { title: '任务号', dataIndex: 'taskNo' },
                        { title: '类型', dataIndex: 'taskType' },
                        { title: '格位', render: (_, t) => slotLink(t.slotCode) },
                        { title: '计划/实际', render: (_, t) => `${t.plannedQty ?? '—'}/${t.actualQty ?? '—'}` },
                        { title: '阶段', dataIndex: 'phase' },
                        { title: '创建时间', render: (_, t) => formatOrderTime(t.createTime) },
                      ]}
                    />
                  </section>
                </>
              ) : !detail.isPending && !detail.isError ? (
                <NoData text="单据不存在" />
              ) : (
                <div style={{ minHeight: 80 }} />
              )}
            </Spin>
          </>
        )}
      </WmsPage>
    </div>
  );
}
