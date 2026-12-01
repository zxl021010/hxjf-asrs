import WmsPage, { FilterChips, NoData } from '@/components/wms-page';
import { getFgTaskPage, TASK_QUERY_KEY } from '@/services/task/fgTaskAPI';
import { useQuery } from '@umijs/max';
import { Alert, Button, DatePicker, Table, Tag } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import RecordDetail from './record-detail';
import { afterQty, buildRecordQuery, phaseLabel, taskTypeLabel, type RecordTab } from './record-model';
import './style.css';

export default function RecordsPage() {
  const [tab, setTab] = useState<RecordTab>('all');
  const [beginDate, setBeginDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filters, setFilters] = useState({ page: 1, size: 20, beginDate: '', endDate: '' });
  const [expanded, setExpanded] = useState<string>();
  const [error, setError] = useState('');
  const queryParams = buildRecordQuery(tab, filters);
  const query = useQuery({
    queryKey: [...TASK_QUERY_KEY, 'records', queryParams],
    queryFn: ({ signal }) => getFgTaskPage(queryParams, { signal }),
    retry: false,
  });
  const apply = (reset = false, nextTab = tab) => {
    const begin = reset ? '' : beginDate;
    const end = reset ? '' : endDate;
    if (begin && end && begin > end) {
      setError('开始日期不能晚于结束日期');
      return;
    }
    setError('');
    setExpanded(undefined);
    if (reset) {
      setBeginDate('');
      setEndDate('');
    }
    const next = { ...filters, page: 1, beginDate: begin, endDate: end };
    setTab(nextTab);
    if (nextTab === tab && JSON.stringify(next) === JSON.stringify(filters)) void query.refetch();
    else setFilters(next);
  };
  return (
    <div className="records-page">
      <WmsPage title="出入库记录" demo={false}>
        <div className="records-toolbar">
          <FilterChips
            value={tab}
            onChange={(value) => apply(false, value as RecordTab)}
            options={[
              { value: 'all', label: '出入库记录' },
              { value: 'in', label: '入库' },
              { value: 'out', label: '出库' },
              { value: 'run', label: '执行中' },
            ]}
          />
        </div>
        <div className="records-filter">
          <span>创建时间：</span>
          <DatePicker.RangePicker
            aria-label="创建时间"
            value={[beginDate ? dayjs(beginDate) : null, endDate ? dayjs(endDate) : null]}
            onChange={(dates) => {
              setBeginDate(dates?.[0]?.format('YYYY-MM-DD') || '');
              setEndDate(dates?.[1]?.format('YYYY-MM-DD') || '');
            }}
          />
          <Button type="primary" loading={query.isFetching} onClick={() => apply()}>
            查询
          </Button>
          <Button onClick={() => apply(true)}>重置</Button>
        </div>
        {(error || query.isError) && (
          <Alert
            type="error"
            showIcon
            message={error || (query.error instanceof Error ? query.error.message : '出入库记录加载失败')}
            description={query.isError && query.data ? '当前保留上次查询结果，请重试获取最新记录。' : undefined}
            action={
              <Button
                onClick={() => {
                  setError('');
                  void query.refetch();
                }}
              >
                重试
              </Button>
            }
          />
        )}
        <section className="wms-panel records-table">
          <Table<FgTaskAPI.Task>
            rowKey="taskNo"
            size="small"
            loading={query.isFetching}
            dataSource={query.data?.list ?? []}
            scroll={{ x: 1280 }}
            locale={{ emptyText: <NoData text={query.isError ? '记录加载失败，请重试' : '暂无出入库记录'} /> }}
            pagination={{
              current: filters.page,
              pageSize: filters.size,
              total: query.data?.total ?? 0,
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50, 100],
              showTotal: (total) => `共 ${total} 条`,
              onChange: (page, size) => {
                setExpanded(undefined);
                setFilters({ ...filters, page: size === filters.size ? page : 1, size });
              },
            }}
            expandable={{
              expandRowByClick: true,
              expandedRowKeys: expanded ? [expanded] : [],
              onExpand: (open, task) => setExpanded(open ? task.taskNo : undefined),
              expandedRowRender: (task) => <RecordDetail task={task} />,
            }}
            columns={[
              { title: '任务号', dataIndex: 'taskNo' },
              { title: '货盘编码', dataIndex: 'slotCode', render: (value: string) => value || '—' },
              { title: '类型', render: (_, task) => taskTypeLabel(task.taskType) },
              { title: '产品规格', dataIndex: 'skuCode', render: (value: string | null) => value ?? '—' },
              {
                title: '订单',
                render: (_, task) => [...(task.orderNos ?? []), ...(task.salesNos ?? [])].join('、') || '—',
              },
              { title: '变动前数量', dataIndex: 'beforeQty', render: (value: number | null) => value ?? '—' },
              { title: '变动数量', dataIndex: 'actualQty', render: (value: number | null) => value ?? '—' },
              { title: '变动后数量', render: (_, task) => afterQty(task) ?? '—' },
              {
                title: '状态',
                render: (_, task) => (
                  <Tag
                    className="records-status"
                    color={
                      task.phase === 'DONE' ? 'green' : ['FAILED', 'ABNORMAL'].includes(task.phase) ? 'red' : undefined
                    }
                  >
                    {phaseLabel(task.phase)}
                  </Tag>
                ),
              },
              {
                title: '创建时间',
                render: (_, task) =>
                  !task.createTime
                    ? '—'
                    : dayjs(task.createTime).isValid()
                    ? dayjs(task.createTime).format('YYYY-MM-DD HH:mm:ss')
                    : task.createTime,
              },
            ]}
          />
        </section>
      </WmsPage>
    </div>
  );
}
