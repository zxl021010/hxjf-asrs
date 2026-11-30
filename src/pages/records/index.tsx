import WmsPage, { FilterChips, NoData, StatusTag } from '@/components/wms-page';
import { useWmsDemo } from '@/features/wms-demo/store';
import type { Job } from '@/features/wms-demo/types';
import { isActiveJob } from '@/pages/warehouse/demo-model';
import { Button, DatePicker, Input, Table } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import RecordDetail from './record-detail';
export default function RecordsPage() {
  const state = useWmsDemo();
  const [tab, setTab] = useState('all');
  const [keyword, setKeyword] = useState('');
  const [dates, setDates] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string>();
  const list = state.jobs.filter((j) => {
    const tray = state.trays.find((t) => t.id === j.trayId);
    return (
      (tab === 'all' || (tab === 'active' ? isActiveJob(j) : j.kind === tab)) &&
      `${j.id} ${j.orderNo} ${tray?.code} ${j.sku}`.toLowerCase().includes(keyword.trim().toLowerCase()) &&
      (!dates?.[0] || dayjs(j.created).valueOf() >= dates[0].startOf('day').valueOf()) &&
      (!dates?.[1] || dayjs(j.created).valueOf() <= dates[1].endOf('day').valueOf())
    );
  });
  return (
    <WmsPage title="出入库记录">
      <FilterChips
        value={tab}
        onChange={(v) => {
          setTab(v);
          setPage(1);
        }}
        options={[
          { value: 'all', label: '全部记录' },
          { value: 'inbound', label: '入库' },
          { value: 'outbound', label: '出库' },
          { value: 'active', label: '执行中' },
        ]}
      />
      <div className="wms-toolbar">
        <Input
          allowClear
          placeholder="搜索任务号、货盘、订单或规格"
          value={keyword}
          onChange={(e) => {
            setKeyword(e.target.value);
            setPage(1);
          }}
        />
        <DatePicker.RangePicker
          value={dates}
          onChange={(v) => {
            setDates(v);
            setPage(1);
          }}
        />
        <Button
          onClick={() => {
            setKeyword('');
            setDates(null);
            setTab('all');
            setPage(1);
          }}
        >
          重置
        </Button>
        <span className="wms-muted">共 {list.length} 条记录</span>
      </div>
      <section className="wms-panel">
        <Table<Job>
          rowKey="id"
          size="small"
          dataSource={list}
          locale={{ emptyText: <NoData /> }}
          scroll={{ x: 1160 }}
          pagination={{
            current: page,
            pageSize: 10,
            onChange: setPage,
            showSizeChanger: false,
            showTotal: (n) => `共 ${n} 条`,
          }}
          columns={[
            {
              title: '任务号',
              dataIndex: 'id',
              render: (v, j) => (
                <Button type="link" size="small" onClick={() => setSelected(j.id)}>
                  {v}
                </Button>
              ),
            },
            { title: '货盘编码', render: (_, j) => state.trays.find((t) => t.id === j.trayId)?.code },
            { title: '类型', render: (_, j) => (j.replenish ? '补货' : j.kind === 'inbound' ? '入库' : '出库') },
            { title: '产品规格', dataIndex: 'sku' },
            { title: '订单', dataIndex: 'orderNo' },
            { title: '变动前', dataIndex: 'beforeQty' },
            {
              title: '变动数量',
              render: (_, j) =>
                j.phase === '已完成' ? `${j.kind === 'inbound' ? '+' : '-'}${j.qty}` : j.phase === '已取消' ? 0 : '—',
            },
            {
              title: '变动后',
              render: (_, j) =>
                j.phase === '已完成'
                  ? (j.beforeQty ?? 0) + (j.kind === 'inbound' ? j.qty : -j.qty)
                  : j.phase === '已取消'
                  ? j.beforeQty
                  : '—',
            },
            {
              title: '状态',
              render: (_, j) => <StatusTag value={j.cancelled && isActiveJob(j) ? '取消回库中' : j.phase} />,
            },
            { title: '创建时间', dataIndex: 'created' },
          ]}
        />
      </section>
      <RecordDetail job={state.jobs.find((j) => j.id === selected)} onClose={() => setSelected(undefined)} />
    </WmsPage>
  );
}
