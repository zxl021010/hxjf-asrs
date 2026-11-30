import WmsPage, { FilterChips, NoData, StatusTag } from '@/components/wms-page';
import { cancelOrder, submitOrders } from '@/features/wms-demo/operations';
import { update, useWmsDemo } from '@/features/wms-demo/store';
import type { Order } from '@/features/wms-demo/types';
import type { JobKind } from '@/pages/warehouse/demo-model';
import { history } from '@umijs/max';
import { App, Button, DatePicker, Input, Select, Space, Table } from 'antd';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import OrderDetail from './order-detail';
import OrderForm from './order-form';
export default function OrdersPage() {
  const state = useWmsDemo();
  const { modal, message } = App.useApp();
  const [kind, setKind] = useState<JobKind>('inbound');
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState('');
  const [dates, setDates] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);
  const [selected, setSelected] = useState<React.Key[]>([]);
  const [detail, setDetail] = useState<string>();
  const [create, setCreate] = useState(false);
  const [page, setPage] = useState(1);
  const clearSelection = () => {
    setSelected([]);
    setPage(1);
  };
  const rows = state.orders.filter(
    (o) =>
      o.kind === kind &&
      (!status || o.status === status) &&
      `${o.orderNo} ${o.items.map((i) => i.sku).join(' ')}`.toLowerCase().includes(keyword.trim().toLowerCase()) &&
      (!dates?.[0] || dayjs(o.created).valueOf() >= dates[0].startOf('day').valueOf()) &&
      (!dates?.[1] || dayjs(o.created).valueOf() <= dates[1].endOf('day').valueOf()),
  );
  const submit = (ids: string[]) => {
    try {
      update((s) => submitOrders(s, ids));
      setSelected([]);
      message.success('已分配演示任务，请在库存总览或出入库记录中确认放货/取货');
    } catch (e) {
      message.error((e as Error).message);
    }
  };
  const cancel = (o: Order) =>
    modal.confirm({
      title: `取消订单 ${o.orderNo}？`,
      content: '尚未确认的任务将原样回库，库存不变。',
      okText: '确认取消',
      cancelText: '返回',
      onOk: () => {
        try {
          update((s) => cancelOrder(s, o.orderNo));
        } catch (e) {
          message.error((e as Error).message);
        }
      },
    });
  return (
    <WmsPage
      title="订单管理"
      actions={
        <Button type="primary" onClick={() => setCreate(true)}>
          ＋ 新增{kind === 'inbound' ? '入库' : '出库'}单
        </Button>
      }
    >
      <FilterChips
        value={kind}
        onChange={(v) => {
          setKind(v as JobKind);
          clearSelection();
        }}
        options={[
          { value: 'inbound', label: '入库单记录' },
          { value: 'outbound', label: '出库单记录' },
        ]}
      />
      <div className="wms-toolbar">
        <Input
          allowClear
          value={keyword}
          placeholder="搜索订单号、产品规格"
          onChange={(e) => {
            setKeyword(e.target.value);
            clearSelection();
          }}
        />
        <Select
          value={status}
          onChange={(v) => {
            setStatus(v);
            clearSelection();
          }}
          options={['', '待处理', '执行中', '已完成', '部分完成', '已取消'].map((v) => ({
            value: v,
            label: v || '全部状态',
          }))}
        />
        <DatePicker.RangePicker
          value={dates}
          onChange={(v) => {
            setDates(v);
            clearSelection();
          }}
        />
        <Button
          onClick={() => {
            setKeyword('');
            setStatus('');
            setDates(null);
            clearSelection();
          }}
        >
          重置
        </Button>
      </div>
      <div className="wms-toolbar">
        <Button disabled={selected.length < 2} onClick={() => submit(selected.map(String))}>
          批量确认{kind === 'inbound' ? '入库' : '出库'}（{selected.length}）
        </Button>
        <Button onClick={() => history.push('/records')}>查看执行任务</Button>
        <span className="wms-muted">批量操作仅支持待处理订单；分配失败时保留全部订单</span>
      </div>
      <section className="wms-panel">
        <Table<Order>
          rowKey="orderNo"
          size="small"
          dataSource={rows}
          scroll={{ x: 1080 }}
          locale={{ emptyText: <NoData /> }}
          pagination={{ current: page, pageSize: 10, onChange: setPage, showSizeChanger: false }}
          rowSelection={{
            selectedRowKeys: selected,
            onChange: setSelected,
            getCheckboxProps: (o) => ({ disabled: o.status !== '待处理' }),
          }}
          columns={[
            {
              title: '订单编号',
              dataIndex: 'orderNo',
              render: (v, o) => (
                <Button type="link" size="small" onClick={() => setDetail(o.orderNo)}>
                  {v}
                </Button>
              ),
            },
            { title: '产品规格', render: (_, o) => o.items.map((i) => `${i.sku} × ${i.qty}`).join('、') },
            { title: '总件数', render: (_, o) => o.items.reduce((n, i) => n + i.qty, 0) },
            {
              title: '已完成件数',
              render: (_, o) =>
                state.jobs
                  .filter((j) => j.orderNo === o.orderNo && j.phase === '已完成')
                  .reduce((n, j) => n + j.qty, 0),
            },
            {
              title: '关联货盘',
              render: (_, o) =>
                state.jobs
                  .filter((j) => j.orderNo === o.orderNo)
                  .map((j) => state.trays.find((t) => t.id === j.trayId)?.code)
                  .join('、') || '—',
            },
            { title: '状态', render: (_, o) => <StatusTag value={o.status} /> },
            { title: '创建时间', dataIndex: 'created' },
            {
              title: '操作',
              width: 220,
              render: (_, o) => (
                <Space size={0}>
                  <Button type="link" size="small" onClick={() => setDetail(o.orderNo)}>
                    详情
                  </Button>
                  {o.status === '待处理' && (
                    <Button size="small" type="link" onClick={() => submit([o.orderNo])}>
                      确认{kind === 'inbound' ? '入库' : '出库'}
                    </Button>
                  )}
                  {['待处理', '执行中'].includes(o.status) && (
                    <Button size="small" type="link" danger onClick={() => cancel(o)}>
                      取消
                    </Button>
                  )}
                </Space>
              ),
            },
          ]}
        />
      </section>
      {create && <OrderForm kind={kind} onClose={() => setCreate(false)} />}
      <OrderDetail order={state.orders.find((o) => o.orderNo === detail)} onClose={() => setDetail(undefined)} />
    </WmsPage>
  );
}
