import WmsPage, { FilterChips, NoData } from '@/components/wms-page';
import { startOrderGuide } from '@/features/orders/held-guide';
import { cancelOrder, getOrderPage, ORDER_QUERY_KEY, submitMergedOrders, submitOrder } from '@/services/order/orderAPI';
import { UserModule } from '@/store/modules/user';
import { history, useQuery } from '@umijs/max';
import { Alert, Button, DatePicker, Input, Modal, Select, Space, Table } from 'antd';
import dayjs from 'dayjs';
import { useRef, useState } from 'react';
import OrderForm from './order-form';
import { formatOrderTime, getOrderNo, OrderStatus, statusOptions, useOrderRefresh } from './order-view';
import './style.css';

export default function OrdersPage() {
  const [kind, setKind] = useState<OrderAPI.Kind>(() =>
    new URLSearchParams(window.location.search).get('type') === 'out' ? 'out' : 'in',
  );
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState('');
  const [dates, setDates] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);
  const [filters, setFilters] = useState<OrderAPI.PageQuery>({ page: 1, size: 20 });
  const [selected, setSelected] = useState<string[]>([]);
  const [create, setCreate] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<string>();
  const [cancelError, setCancelError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const refresh = useOrderRefresh();
  const query = useQuery({
    queryKey: [...ORDER_QUERY_KEY, kind, filters],
    queryFn: ({ signal }) => getOrderPage(kind, filters, { signal }),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const eligibleSelection = selected.filter((no) =>
    query.data?.list.some(
      (o) => getOrderNo(o, kind) === no && (o.status === 'PENDING' || (kind === 'out' && o.status === 'OUTBOUND')),
    ),
  );
  const applyFilters = (reset = false) => {
    if (busyRef.current) return;
    if (!reset && dates?.[0] && dates?.[1] && dates[0].isAfter(dates[1], 'day')) {
      setError('开始日期不能晚于结束日期');
      return;
    }
    setSelected([]);
    setError('');
    const next: OrderAPI.PageQuery = {
      page: 1,
      size: filters.size,
      ...(!reset && {
        keyword: keyword.trim() || undefined,
        status: status || undefined,
        beginDate: dates?.[0]?.format('YYYY-MM-DD'),
        endDate: dates?.[1]?.format('YYYY-MM-DD'),
      }),
    };
    if (reset) {
      setKeyword('');
      setStatus('');
      setDates(null);
    }
    if (JSON.stringify(next) === JSON.stringify(filters)) void query.refetch();
    else setFilters(next);
  };
  const submit = async (nos: string[], merged = false) => {
    if (busyRef.current || query.isFetching || query.isError) return;
    const session = UserModule.token;
    busyRef.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const tasks = merged ? await submitMergedOrders(kind, nos) : await submitOrder(kind, nos[0]);
      if (!session || session !== UserModule.token) return;
      setSelected([]);
      if (kind === 'out' && tasks.length) startOrderGuide(nos);
      setNotice(
        tasks.length
          ? `已分配 ${tasks.length} 个格位任务排队${kind === 'out' ? '，货盘到位后将自动前往格位详情' : ''}`
          : kind === 'in'
          ? '当前无可用格位，剩余件数已留单，可稍后继续入库'
          : '未能分配出库任务：需求已全部在途或可用货盘不足',
      );
      await refresh();
      if (kind === 'in' && session === UserModule.token) history.push('/warehouse');
    } catch (e) {
      setError(e instanceof Error ? e.message : '提交失败，请重试');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const confirmCancel = async () => {
    if (busyRef.current || !cancelTarget || query.isFetching || query.isError) return;
    busyRef.current = true;
    setBusy(true);
    setCancelError('');
    try {
      await cancelOrder(kind, cancelTarget);
      setCancelTarget(undefined);
      setSelected([]);
      setNotice('订单已取消');
      await refresh();
    } catch (e) {
      setCancelError(e instanceof Error ? e.message : '取消失败，请重试');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  return (
    <div className="orders-page">
      <WmsPage
        demo={false}
        title={kind === 'in' ? '入库单记录' : '出库单记录'}
        actions={
          <Space wrap>
            <Button type="primary" disabled={busy} onClick={() => setCreate(true)}>
              {kind === 'in' ? '＋ 创建入库单' : '＋ 新建销售单'}
            </Button>
            <Button
              className="orders-merge"
              disabled={busy || query.isFetching || query.isError || eligibleSelection.length < 2}
              loading={busy && !cancelTarget}
              onClick={() => void submit(eligibleSelection, true)}
            >
              合并{kind === 'in' ? '入库' : '出库'}（{eligibleSelection.length}）
            </Button>
          </Space>
        }
      >
        <FilterChips
          value={kind}
          options={[
            { value: 'in', label: '入库单' },
            { value: 'out', label: '出库单' },
          ]}
          onChange={(value) => {
            if (busyRef.current) return;
            const next = value as OrderAPI.Kind;
            setKind(next);
            setStatus('');
            setSelected([]);
            setError('');
            setNotice('');
            setFilters({ ...filters, page: 1, status: undefined });
            history.replace(`/orders?type=${next}`);
          }}
        />
        <div className="orders-filter">
          <label htmlFor="order-keyword">订单编号：</label>
          <Input
            id="order-keyword"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onPressEnter={() => applyFilters()}
            placeholder="请输入订单编号"
            allowClear
            disabled={busy}
          />
          <label htmlFor="order-status">状态：</label>
          <Select id="order-status" value={status} options={statusOptions(kind)} onChange={setStatus} disabled={busy} />
          <span>创建时间：</span>
          <DatePicker.RangePicker aria-label="创建时间" value={dates} onChange={setDates} disabled={busy} />
          <Button type="primary" disabled={busy} loading={query.isFetching} onClick={() => applyFilters()}>
            查询
          </Button>
          <Button disabled={busy} onClick={() => applyFilters(true)}>
            重置
          </Button>
        </div>
        {notice && <Alert type="success" showIcon message={notice} closable onClose={() => setNotice('')} />}
        {(error || query.isError) && (
          <Alert
            type="error"
            showIcon
            message={error || (query.error instanceof Error ? query.error.message : '订单加载失败')}
            action={
              <Button
                disabled={busy}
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
        <section className="wms-panel orders-table">
          <Table<OrderAPI.Order>
            rowKey={(o) => getOrderNo(o, kind)}
            size="small"
            loading={query.isFetching}
            dataSource={query.data?.list ?? []}
            scroll={{ x: 1080 }}
            locale={{
              emptyText: (
                <NoData
                  text={
                    query.isError
                      ? '订单加载失败，请重试'
                      : kind === 'in'
                      ? '暂无入库单，点击右上角「创建入库单」创建'
                      : '暂无出库单，点击右上角「新建销售单」创建'
                  }
                />
              ),
            }}
            pagination={{
              current: filters.page,
              pageSize: filters.size,
              total: query.data?.total ?? 0,
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50, 100],
              disabled: busy,
              showTotal: (total) => `共 ${total} 条`,
              onChange: (page, size) => {
                setSelected([]);
                setFilters({ ...filters, page: size !== filters.size ? 1 : page, size });
              },
            }}
            rowSelection={{
              selectedRowKeys: eligibleSelection,
              onChange: (keys) => setSelected(keys.map(String)),
              getCheckboxProps: (o) => ({
                disabled:
                  busy ||
                  query.isFetching ||
                  query.isError ||
                  !getOrderNo(o, kind) ||
                  !(o.status === 'PENDING' || (kind === 'out' && o.status === 'OUTBOUND')),
              }),
            }}
            columns={[
              { title: kind === 'in' ? '订单编号' : '销售单号', render: (_, o) => getOrderNo(o, kind) },
              {
                title: '商品',
                render: (_, o) => (
                  <span className="orders-items">{o.items?.map((i) => `${i.skuCode}×${i.qty}`).join('、') || '—'}</span>
                ),
              },
              {
                title: '数量',
                render: (_, o) => (
                  <>
                    {kind === 'out' && o.status === 'OUTBOUND' && (o.outQty ?? 0) > 0 && (
                      <>
                        <b className="orders-progress">{o.outQty}</b>/
                      </>
                    )}
                    {o.items?.reduce((sum, i) => sum + i.qty, 0) ?? 0}
                  </>
                ),
              },
              { title: '状态', render: (_, o) => <OrderStatus status={o.status} /> },
              {
                title: '绑定库位',
                render: (_, o) =>
                  o.slots?.length ? (
                    <Space size={4} wrap>
                      {[...new Set(o.slots)].map((slot) => (
                        <a key={slot} onClick={() => history.push(`/warehouse?slotCode=${encodeURIComponent(slot)}`)}>
                          {slot}
                        </a>
                      ))}
                    </Space>
                  ) : (
                    '—'
                  ),
              },
              { title: '创建时间', render: (_, o) => formatOrderTime(o.createTime) },
              {
                title: '操作',
                width: 240,
                render: (_, o) => {
                  const no = getOrderNo(o, kind);
                  const pending = o.status === 'PENDING';
                  const continuing = o.status === (kind === 'in' ? 'INBOUND' : 'OUTBOUND');
                  return (
                    <Space size={4} wrap>
                      <Button
                        size="small"
                        disabled={busy}
                        onClick={() => history.push(`/order-detail?type=${kind}&no=${encodeURIComponent(no)}`)}
                      >
                        详情
                      </Button>
                      {(pending || continuing) && (
                        <Button
                          size="small"
                          type="primary"
                          disabled={busy || query.isFetching || query.isError}
                          onClick={() => void submit([no])}
                        >
                          {pending ? '确认' : '继续'}
                          {kind === 'in' ? '入库' : '出库'}
                        </Button>
                      )}
                      {pending && (
                        <Button
                          size="small"
                          danger
                          disabled={busy || query.isFetching || query.isError}
                          onClick={() => {
                            setCancelError('');
                            setCancelTarget(no);
                          }}
                        >
                          取消
                        </Button>
                      )}
                    </Space>
                  );
                },
              },
            ]}
          />
        </section>
        {create && <OrderForm kind={kind} onClose={() => setCreate(false)} />}
        <Modal
          open={!!cancelTarget}
          title={`确认取消 ${cancelTarget || ''}？`}
          okText="确认取消"
          cancelText="返回"
          okButtonProps={{ danger: true }}
          confirmLoading={busy}
          cancelButtonProps={{ disabled: busy }}
          closable={!busy}
          maskClosable={false}
          onCancel={() => {
            if (!busyRef.current) setCancelTarget(undefined);
          }}
          onOk={confirmCancel}
        >
          <p>取消后该订单将不再安排出入库任务。</p>
          {cancelError && <Alert type="error" showIcon message={cancelError} />}
        </Modal>
      </WmsPage>
    </div>
  );
}
