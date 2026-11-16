import { ArrowLeftOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { useModel } from '@umijs/max';
import { Alert, App, Button, Empty, Input, Modal, Progress, Table, Tag } from 'antd';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { OrderIntent } from './components/demo-order-modal';
import DemoOrderModal from './components/demo-order-modal';
import type { DemoJob, DemoTray, OrderItem } from './demo-model';
import { allocate, createDemo, DEMO_SKUS, finishJob, isActiveJob, timestamp, trayStatus } from './demo-model';
import './demo-overview.css';

const STATUS = {
  all: { label: '全部', color: '#7a8aa0' },
  full: { label: '有货', color: '#18a866' },
  filled: { label: '已满', color: '#2f7cf6' },
  empty: { label: '空盘', color: '#b0bfd2' },
  offline: { label: '不在货架', color: '#9db1c7' },
  fault: { label: '故障', color: '#e24040' },
  active: { label: '执行中', color: '#e8890c' },
};
type StatusKey = keyof typeof STATUS;
interface DemoState {
  trays: DemoTray[];
  jobs: DemoJob[];
  sequence: number;
}
const jobLabel = (job: DemoJob) => (job.replenish ? '补货' : job.kind === 'inbound' ? '入库' : '出库');
const Info: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="demo-info-row">
    <span>{label}</span>
    <div>{children}</div>
  </div>
);

const DemoOverview: React.FC = () => {
  const { message, modal } = App.useApp();
  const setDeviceStatus = useModel('warehouse-demo-status', (model) => model.setStatus);
  const [state, setState] = useState<DemoState>(() => ({ trays: createDemo(), jobs: [], sequence: 1 }));
  const latest = useRef(state);
  const commit = (next: DemoState) => {
    latest.current = next;
    setState(next);
  };
  const [filter, setFilter] = useState<StatusKey>('all');
  const [column, setColumn] = useState(0);
  const [keyword, setKeyword] = useState('');
  const [skuFilter, setSkuFilter] = useState<string>();
  const [selectedId, setSelectedId] = useState<number>();
  const [intent, setIntent] = useState<OrderIntent>();
  const [recordsOpen, setRecordsOpen] = useState(false);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = latest.current;
      let trays = current.trays;
      let changed = false;
      const jobs = current.jobs.map((job) => {
        if (!isActiveJob(job) || job.phase === '端盘中' || job.due > Date.now()) return job;
        changed = true;
        if (job.phase === '执行中') return { ...job, phase: '端盘中' as const, due: 0 };
        if (job.phase === '飞拍中') return { ...job, phase: '回库中' as const, due: Date.now() + 1600 };
        trays = trays.map((tray) => (tray.id === job.trayId ? finishJob(tray, job) : tray));
        return { ...job, phase: job.cancelled ? ('已取消' as const) : ('已完成' as const), due: 0 };
      });
      if (changed) commit({ ...current, jobs, trays });
    }, 300);
    return () => window.clearInterval(interval);
  }, []);

  const activeJobs = useMemo(
    () => new Map(state.jobs.filter(isActiveJob).map((job) => [job.trayId, job])),
    [state.jobs],
  );
  const outerBusy = [...activeJobs.values()].some((job) => job.kind === 'inbound');
  const innerBusy = [...activeJobs.values()].some((job) => job.kind === 'outbound');
  const cameraBusy = [...activeJobs.values()].some((job) => job.phase === '飞拍中');
  useEffect(() => {
    setDeviceStatus({ outerBusy, innerBusy, cameraBusy });
  }, [outerBusy, innerBusy, cameraBusy, setDeviceStatus]);
  useEffect(
    () => () => {
      setDeviceStatus({ outerBusy: false, innerBusy: false, cameraBusy: false });
    },
    [setDeviceStatus],
  );
  const selected = state.trays.find((tray) => tray.id === selectedId);
  const selectedJob = selected && activeJobs.get(selected.id);
  const totals = useMemo(
    () =>
      DEMO_SKUS.map((sku) => ({
        sku,
        qty: state.trays.filter((t) => t.sku === sku).reduce((sum, t) => sum + t.qty, 0),
      })),
    [state.trays],
  );
  const searched = state.trays.filter((tray) => {
    const term = keyword.trim().toLowerCase();
    return (
      (!skuFilter || tray.sku === skuFilter) &&
      (!term ||
        [
          tray.code,
          tray.sku,
          ...tray.orders,
          ...state.jobs.filter((job) => job.trayId === tray.id).map((job) => job.orderNo),
        ].some((value) => value.toLowerCase().includes(term)))
    );
  });
  const visible = searched.filter(
    (tray) =>
      (!column || tray.column === column) &&
      (filter === 'all' ||
        (filter === 'active' ? activeJobs.has(tray.id) : trayStatus(tray) === filter && !activeJobs.has(tray.id))),
  );
  const resetFilters = () => {
    setFilter('all');
    setColumn(0);
    setKeyword('');
    setSkuFilter(undefined);
  };

  const submitOrder = (orderNo: string, items: OrderItem[]) => {
    if (!intent) return;
    const current = latest.current;
    const documentNo =
      orderNo || `${intent.kind === 'inbound' ? 'DX' : 'CK'}-DEMO-${String(current.sequence).padStart(5, '0')}`;
    if (current.jobs.some((job) => job.orderNo === documentNo)) throw new Error('该订单已提交，请使用新的订单编号');
    const plans = allocate(current.trays, current.jobs, intent.kind, items, intent.target?.id);
    const jobs: DemoJob[] = plans.map((plan, i) => ({
      ...plan,
      id: `${current.sequence}-${i}`,
      kind: intent.kind,
      replenish: intent.replenish,
      orderNo: documentNo,
      phase: '执行中',
      due: Date.now() + 1500,
      created: timestamp(),
    }));
    commit({ ...current, jobs: [...jobs, ...current.jobs], sequence: current.sequence + 1 });
    setIntent(undefined);
    setSelectedId(undefined);
    resetFilters();
    setFilter('active');
    message.success(`演示任务已创建，分配 ${plans.length} 个货盘；到达出库端后请点击货盘继续操作`);
  };

  const progressJob = (id: string, cancelled = false) => {
    const current = latest.current;
    const job = current.jobs.find((value) => value.id === id);
    if (!job || !['执行中', '端盘中'].includes(job.phase) || (!cancelled && job.phase !== '端盘中')) return;
    commit({
      ...current,
      jobs: current.jobs.map((value) =>
        value.id === id
          ? { ...value, cancelled, phase: cancelled ? '回库中' : '飞拍中', due: Date.now() + 1500 }
          : value,
      ),
    });
    message.info(cancelled ? '取消任务，货盘原样回库，库存不变' : '正在模拟飞拍识别，随后完成回库');
  };
  const takeEmptyTray = (job: DemoJob) => {
    const current = latest.current;
    const active = current.jobs.find((value) => value.id === job.id);
    const tray = current.trays.find((value) => value.id === job.trayId);
    if (!active || active.phase !== '端盘中' || !tray || tray.qty !== 0 || active.kind !== 'outbound') return;
    commit({
      ...current,
      trays: current.trays.map((value) => (value.id === tray.id ? finishJob(value, active) : value)),
      jobs: current.jobs.map((value) => (value.id === job.id ? { ...value, phase: '已完成', due: 0 } : value)),
    });
    message.success('空盘已离架（演示）');
  };
  const changeFault = (tray: DemoTray) => {
    modal.confirm({
      title: tray.fault ? '解除货盘故障？' : '将货盘标记为故障？',
      content: '仅修改演示数据；解除故障后货盘仍不在货架，可重新入库。',
      okText: '确认',
      cancelText: '取消',
      onOk: () => {
        const current = latest.current;
        commit({
          ...current,
          trays: current.trays.map((t) =>
            t.id === tray.id ? { ...t, fault: !t.fault, offline: true, updated: timestamp() } : t,
          ),
        });
      },
    });
  };
  const resetDemo = () =>
    modal.confirm({
      title: '重置演示数据？',
      content: '将恢复初始库存并清空本页的演示任务。',
      okText: '重置',
      cancelText: '取消',
      onOk: () => {
        commit({ trays: createDemo(), jobs: [], sequence: 1 });
        resetFilters();
        setSelectedId(undefined);
      },
    });

  const taskPanel = selected && selectedJob && (
    <>
      <Info label="当前状态">
        <Tag color="orange">
          {jobLabel(selectedJob)} · {selectedJob.phase}
        </Tag>
      </Info>
      <Info label="订单编号">{selectedJob.orderNo}</Info>
      <Info label="变动前数量">{selected.qty} 件</Info>
      <Info label={selectedJob.kind === 'inbound' ? '待放入' : '本盘应取'}>
        <b>{selectedJob.qty} 件</b>
      </Info>
      <Info label="完成后数量">
        {selected.qty +
          (selectedJob.cancelled ? 0 : selectedJob.kind === 'inbound' ? selectedJob.qty : -selectedJob.qty)}{' '}
        件
      </Info>
      {selectedJob.phase === '端盘中' ? (
        <div className="demo-detail-buttons">
          {selectedJob.kind === 'outbound' && selected.qty === 0 ? (
            <>
              <Button danger type="primary" onClick={() => takeEmptyTray(selectedJob)}>
                确认空盘离架
              </Button>
              <Button onClick={() => progressJob(selectedJob.id, true)}>空盘回库</Button>
            </>
          ) : (
            <>
              <Button type="primary" onClick={() => progressJob(selectedJob.id)}>
                {selectedJob.kind === 'inbound' ? '放货完成 · 回库' : '取货完成 · 回库'}
              </Button>
              <Button onClick={() => progressJob(selectedJob.id, true)}>取消{jobLabel(selectedJob)}</Button>
            </>
          )}
        </div>
      ) : (
        <div className="demo-task-progress">
          <Progress
            percent={selectedJob.phase === '执行中' ? 20 : selectedJob.phase === '飞拍中' ? 65 : 85}
            status="active"
          />
          <p>{selectedJob.cancelled ? '取消任务，正在原样回库…' : `${selectedJob.phase}，请稍候…`}</p>
          {selectedJob.phase === '执行中' && (
            <Button onClick={() => progressJob(selectedJob.id, true)}>取消任务</Button>
          )}
        </div>
      )}
    </>
  );

  return (
    <PageContainer pageHeaderRender={false}>
      <main className="warehouse-demo">
        <div className="demo-mode-banner">
          <span>
            <b>演示模式</b> 模拟库存与设备流程，不连接真实出入库指令
          </span>
          <span>
            刷新页面将恢复初始数据{' '}
            <Button type="link" size="small" onClick={resetDemo}>
              重置演示
            </Button>
          </span>
        </div>
        {selected ? (
          <>
            <div className="demo-detail-title">
              <Button
                className="demo-detail-back"
                icon={<ArrowLeftOutlined />}
                onClick={() => setSelectedId(undefined)}
              >
                返回
              </Button>
              <h2>📋 货位详情</h2>
            </div>
            <div className="demo-detail-grid">
              <section className="demo-detail-card">
                <h3>📋 基本信息</h3>
                <Info label="货位编号">
                  <b>{selected.code}</b>
                </Info>
                <Info label="当前状态">
                  <span
                    className={`demo-detail-tag ${
                      selectedJob
                        ? 'running'
                        : selected.fault
                        ? 'fault'
                        : selected.offline
                        ? 'offline'
                        : selected.qty
                        ? 'occupied'
                        : 'idle'
                    }`}
                  >
                    {selectedJob
                      ? `${jobLabel(selectedJob)}·${selectedJob.phase}`
                      : selected.fault
                      ? '⚠ 故障 · 离架'
                      : selected.offline
                      ? '不在货架'
                      : selected.qty
                      ? '占用'
                      : '空闲'}
                  </span>
                </Info>
                <Info label="是否在架">
                  <span className={selected.offline || selectedJob ? 'demo-detail-orange' : 'demo-detail-green'}>
                    {selectedJob
                      ? selectedJob.phase === '执行中'
                        ? '调取中'
                        : '作业中'
                      : selected.offline
                      ? '不在货架'
                      : '在货架'}
                  </span>
                </Info>
                <Info label="所属区域">
                  第 {selected.row} 行&nbsp;&nbsp;第 {selected.column} 列
                </Info>
                <Info label="绑定品类">
                  <span className="demo-detail-chip">{selected.sku}</span>
                </Info>
                <Info label="最后操作">
                  {selected.fault
                    ? '故障离架'
                    : selected.offline
                    ? '离架'
                    : selected.qty
                    ? `占用：${selected.sku}`
                    : '空闲'}{' '}
                  <span className="demo-detail-chip">人工</span>
                </Info>
                <Info label="最近更新">{selected.updated}</Info>
              </section>
              <section className="demo-detail-card">
                <h3>💎 关联信息</h3>
                <Info label="订单来源">
                  {selected.orders.length ? <span className="demo-detail-tag offline">人工 · 人工操作</span> : '—'}
                </Info>
                <Info label="物品名称">{selected.sku}</Info>
                <Info label="件数">{selected.qty} 件</Info>
                <Info label="状态">{selected.orders.length ? '已入库' : '—'}</Info>
                <Info label="入库时间">{selected.orders.length ? selected.updated : '—'}</Info>
                <Info label="操作人">{selected.orders.length ? 'admin' : '—'}</Info>
              </section>
              <section className="demo-detail-card">
                <h3>⚡ 操作</h3>
                {taskPanel || (
                  <>
                    {!selected.fault && !selected.offline && (
                      <Info label="在库件数">
                        <b>{selected.qty}</b> 件（{selected.qty ? selected.sku : '空盘'}）
                      </Info>
                    )}
                    <div className={`demo-detail-buttons ${selected.fault || selected.offline ? 'stacked' : ''}`}>
                      {selected.fault ? (
                        <>
                          <Button disabled>⚠ 货盘故障 · 不在货架</Button>
                          <Button type="primary" onClick={() => changeFault(selected)}>
                            ✓ 解除故障
                          </Button>
                        </>
                      ) : selected.offline ? (
                        <>
                          <Button type="primary" onClick={() => setIntent({ kind: 'inbound', target: selected })}>
                            ⬇️ 入库
                          </Button>
                          <Button danger onClick={() => changeFault(selected)}>
                            ⚠ 设为故障
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            danger
                            type="primary"
                            onClick={() => setIntent({ kind: 'outbound', target: selected })}
                          >
                            📤 触发出库
                          </Button>
                          <Button
                            className="demo-green-button"
                            disabled={selected.qty >= selected.capacity}
                            onClick={() => setIntent({ kind: 'inbound', target: selected, replenish: true })}
                          >
                            ➕ 补货
                          </Button>
                        </>
                      )}
                    </div>
                    {selected.qty >= selected.capacity && <p className="demo-muted">该货盘已满，无法继续补货。</p>}
                  </>
                )}
              </section>
            </div>
          </>
        ) : (
          <>
            <div className="demo-toolbar">
              <Button
                size="large"
                type="primary"
                className="demo-green-button"
                onClick={() => setIntent({ kind: 'inbound' })}
              >
                ↓ 入库
              </Button>
              <Button size="large" type="primary" onClick={() => setIntent({ kind: 'outbound' })}>
                ↑ 出库
              </Button>
              <Input
                prefix={<SearchOutlined />}
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                allowClear
                placeholder="搜索货仓编号、订单号或商品规格"
                className="demo-search"
              />
              <Button onClick={() => setRecordsOpen(true)}>
                演示任务 {activeJobs.size > 0 && <Tag color="orange">{activeJobs.size}</Tag>}
              </Button>
            </div>
            <section className="demo-sku-stats" aria-label="商品规格库存统计">
              {totals.map(({ sku, qty }) => (
                <button
                  type="button"
                  key={sku}
                  className={`demo-stat-card ${skuFilter === sku ? 'selected' : ''}`}
                  aria-pressed={skuFilter === sku}
                  onClick={() => setSkuFilter(skuFilter === sku ? undefined : sku)}
                >
                  <span>{sku}</span>
                  <div>
                    {qty.toLocaleString()}
                    <small>件</small>
                  </div>
                </button>
              ))}
            </section>
            <div className="demo-legend">
              <h3>
                货盘状态图 <small>（点击货盘查看详情）</small>
              </h3>
              {(Object.entries(STATUS) as [StatusKey, typeof STATUS.all][]).map(([key, value]) => {
                const count = searched.filter(
                  (tray) =>
                    key === 'all' ||
                    (key === 'active' ? activeJobs.has(tray.id) : trayStatus(tray) === key && !activeJobs.has(tray.id)),
                ).length;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filter === key}
                    className={`demo-chip ${filter === key ? 'on' : ''}`}
                    onClick={() => setFilter(key)}
                  >
                    {key !== 'all' && <i style={{ background: value.color }} />}
                    {value.label}
                    <span>{count}</span>
                  </button>
                );
              })}
              <Button type="link" size="small" onClick={resetFilters}>
                清除筛选
              </Button>
            </div>
            <div className="demo-column-tabs">
              {[0, 1, 2, 3].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={column === value}
                  className={`demo-chip ${column === value ? 'on' : ''}`}
                  onClick={() => setColumn(value)}
                >
                  {value ? `第 ${value} 列` : '全部'}
                </button>
              ))}
              <span className="demo-result-count">
                共 {visible.length} 个货盘{skuFilter && ` · ${skuFilter}`}
              </span>
              <Button
                type="text"
                size="small"
                icon={<ReloadOutlined />}
                onClick={() => message.success('演示库存已同步')}
              >
                刷新
              </Button>
            </div>
            {!visible.length && (
              <Empty description="没有符合筛选条件的货盘">
                <Button onClick={resetFilters}>清除筛选</Button>
              </Empty>
            )}
            {[1, 2, 3].map((value) => {
              const group = visible.filter((tray) => tray.column === value);
              if (!group.length) return null;
              return (
                <section key={value} className="demo-tray-section">
                  <h3>
                    第 {value} 列{' '}
                    <span>
                      （{value}-01 – {value}-65）
                    </span>
                  </h3>
                  <div className="demo-tray-grid">
                    {group.map((tray) => {
                      const job = activeJobs.get(tray.id);
                      const status = job ? 'active' : trayStatus(tray);
                      return (
                        <button
                          type="button"
                          key={tray.id}
                          className={`demo-tray ${status}`}
                          onClick={() => setSelectedId(tray.id)}
                          aria-label={`${tray.code} ${tray.sku} ${job ? job.phase : STATUS[status].label} ${
                            tray.qty
                          } 件`}
                        >
                          {job && (
                            <span className="demo-job-badge">
                              {jobLabel(job)}·{job.phase}
                            </span>
                          )}
                          <span className="demo-tray-code">{tray.code}</span>
                          <strong className={job || tray.offline ? 'word' : ''}>
                            {job ? job.phase : tray.fault ? '故障' : tray.offline ? '不在货架' : tray.qty}
                          </strong>
                          <span className="demo-tray-sku">{tray.sku}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </>
        )}
        {intent && <DemoOrderModal intent={intent} onClose={() => setIntent(undefined)} onSubmit={submitOrder} />}
        <Modal
          open={recordsOpen}
          title="演示出入库任务"
          width={980}
          footer={null}
          onCancel={() => setRecordsOpen(false)}
          className="warehouse-demo-modal"
        >
          <Alert type="info" showIcon message="仅显示当前页面的演示任务，与系统真实出入库记录相互独立。" />
          <Table
            rowKey="id"
            dataSource={state.jobs}
            size="small"
            pagination={{ pageSize: 8 }}
            scroll={{ x: 720 }}
            columns={[
              { title: '订单编号', dataIndex: 'orderNo' },
              {
                title: '类型',
                render: (_, job) => <Tag color={job.kind === 'inbound' ? 'green' : 'blue'}>{jobLabel(job)}</Tag>,
              },
              { title: '货位', render: (_, job) => state.trays.find((t) => t.id === job.trayId)?.code },
              { title: '件数', dataIndex: 'qty' },
              {
                title: '状态',
                render: (_, job) => (
                  <Tag color={isActiveJob(job) ? 'orange' : job.phase === '已完成' ? 'green' : 'default'}>
                    {job.cancelled && isActiveJob(job) ? '取消回库中' : job.phase}
                  </Tag>
                ),
              },
              { title: '创建时间', dataIndex: 'created' },
              {
                title: '操作',
                render: (_, job) => (
                  <Button
                    type="link"
                    size="small"
                    onClick={() => {
                      setSelectedId(job.trayId);
                      setRecordsOpen(false);
                    }}
                  >
                    查看货盘
                  </Button>
                ),
              },
            ]}
          />
        </Modal>
      </main>
    </PageContainer>
  );
};
export default DemoOverview;
