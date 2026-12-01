import WmsPage, { FilterChips, NoData } from '@/components/wms-page';
import {
  createStocktakeRound,
  ignoreStocktakeItem,
  STOCKTAKE_QUERY_KEY,
  takeoutStocktakeItem,
} from '@/services/stocktake/stocktakeAPI';
import { UserModule } from '@/store/modules/user';
import { useQuery, useQueryClient } from '@umijs/max';
import { Alert, Button, Progress, Spin, Table } from 'antd';
import dayjs from 'dayjs';
import React, { useRef, useState } from 'react';
import CountDetail from './count-detail';
import { getStocktakeSnapshot } from './stocktake-data';
import { buildStocktakeItemMap, itemStatusLabel, STOCKTAKE_LEGEND, stocktakeCell } from './stocktake-model';
import './style.css';

export default function StocktakePage() {
  const client = useQueryClient();
  const [column, setColumn] = useState('0');
  const [selected, setSelected] = useState<{ id: number; slotCode: string }>();
  const [error, setError] = useState('');
  const [itemError, setItemError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const query = useQuery({
    queryKey: [...STOCKTAKE_QUERY_KEY, 'snapshot'],
    queryFn: ({ signal }) => getStocktakeSnapshot(signal),
    retry: false,
    refetchInterval: busy ? false : 15000,
    refetchOnWindowFocus: false,
  });
  const { rounds = [], slots = [], running, latestDone, verifyItems = [] } = query.data ?? {};
  const itemMap = buildStocktakeItemMap(running, latestDone, verifyItems);
  const item = selected ? itemMap.get(selected.slotCode) : undefined;
  const selectedItem = item?.id === selected?.id ? item : undefined;
  const onShelf = slots.filter((s) => s.status !== 'OFF_SHELF' && s.status !== 'FAULT');
  const totalQty = slots.some((s) => s.qty == null) ? '—' : slots.reduce((total, s) => total + (s.qty ?? 0), 0);
  const anomalies = [...itemMap.values()].filter((i) => i.itemStatus === 'VERIFY');
  const canWrite = !busy && !query.isFetching && !query.isError && !!query.data;
  const refresh = async () => {
    await client.cancelQueries({ queryKey: STOCKTAKE_QUERY_KEY });
    await Promise.all([
      client.invalidateQueries({ queryKey: STOCKTAKE_QUERY_KEY }),
      client.invalidateQueries({ queryKey: ['inventory', 'slots'] }),
      client.invalidateQueries({ queryKey: ['inventory', 'skus'] }),
      client.invalidateQueries({ queryKey: ['order-tasks'] }),
    ]);
  };
  const create = async (mode: StocktakeAPI.Mode) => {
    if (submitting.current || !canWrite) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    const session = UserModule.token;
    try {
      const no = await createStocktakeRound(column === '0' ? 'ALL' : (`C${column}` as StocktakeAPI.Scope), mode);
      if (session !== UserModule.token) return;
      setMessage(mode === 'AUTO' ? `自动盘点 ${no} 已开启，任务排队执行` : `盘点轮次 ${no} 已创建，任务排队中`);
      await refresh();
    } catch (e) {
      if (session === UserModule.token) setError(e instanceof Error ? e.message : '创建失败，请重试');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };
  const act = async (action: 'ignore' | 'takeout') => {
    if (submitting.current || !canWrite || selectedItem?.itemStatus !== 'VERIFY') return;
    submitting.current = true;
    setBusy(true);
    setItemError('');
    setMessage('');
    const session = UserModule.token;
    try {
      if (action === 'ignore') {
        await ignoreStocktakeItem(selectedItem.id);
        if (session !== UserModule.token) return;
        setMessage('明细已忽略（账面不动）');
      } else {
        const no = await takeoutStocktakeItem(selectedItem.id);
        if (session !== UserModule.token) return;
        setMessage(`取出核对任务 ${no} 已排队，请在货盘到位后核对实点数量`);
      }
      setSelected(undefined);
      await refresh();
    } catch (e) {
      if (session === UserModule.token) setItemError(e instanceof Error ? e.message : '操作失败，请重试');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };
  const openItem = (slotCode: string) => {
    const found = itemMap.get(slotCode);
    if (found) {
      setSelected({ id: found.id, slotCode });
      setItemError('');
    }
  };
  return (
    <div className="stocktake-page">
      <WmsPage
        title="库存盘点"
        demo={false}
        actions={
          <Button loading={query.isFetching} disabled={busy} onClick={() => void query.refetch()}>
            刷新
          </Button>
        }
      >
        <section className="wms-stats">
          {[
            { label: '库存总数', value: query.data ? totalQty : '—', unit: '件' },
            { label: '在架货仓', value: query.data ? onShelf.length : '—', unit: '盘' },
            { label: '空货仓', value: query.data ? onShelf.filter((s) => s.qty === 0).length : '—', unit: '盘' },
            {
              label: '盘点进度',
              value: running
                ? `${running.checkedCount ?? '—'}/${running.totalCount ?? '—'}`
                : query.data
                ? '未开始'
                : '—',
              unit: '',
            },
          ].map((stat) => (
            <div className="wms-stat" key={stat.label}>
              <span>{stat.label}</span>
              <strong>
                {stat.value}
                <small>{stat.unit}</small>
              </strong>
              {stat.label === '盘点进度' && running && <div className="wms-muted">轮次 {running.roundNo}</div>}
            </div>
          ))}
        </section>
        <div className="wms-heading stocktake-scope">
          <div>
            <p className="wms-muted">按列筛选（点击筛选盘点范围）</p>
            <FilterChips
              value={column}
              onChange={(value) => {
                if (!submitting.current) setColumn(value);
              }}
              options={[0, 1, 2, 3].map((c) => ({ value: String(c), label: c ? `第 ${c} 列` : '全部' }))}
            />
          </div>
          <div className="wms-actions">
            <Button type="primary" disabled={!canWrite} loading={busy} onClick={() => void create('AUTO')}>
              开启自动盘点
            </Button>
            <Button className="stocktake-manual" disabled={!canWrite} onClick={() => void create('MANUAL')}>
              开始盘点
            </Button>
          </div>
        </div>
        <div className="count-legend">
          {Object.entries(STOCKTAKE_LEGEND).map(([key, value]) => (
            <span key={key}>
              <i style={{ background: value.color }} />
              {value.label}
            </span>
          ))}
        </div>
        {message && <Alert type="success" showIcon message={message} closable onClose={() => setMessage('')} />}
        {(error || query.isError) && (
          <Alert
            type="error"
            showIcon
            message={error || (query.error instanceof Error ? query.error.message : '盘点加载失败')}
            description={query.data ? '当前显示上次查询结果，请刷新后再操作。' : undefined}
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
        {running && (
          <Alert
            type="info"
            showIcon
            message={running.mode === 'AUTO' ? '自动盘点执行中' : '盘点执行中'}
            description={`已盘 ${running.checkedCount ?? '—'}/${running.totalCount ?? '—'} 盘 · ${running.roundNo}`}
          />
        )}
        {!running && anomalies.length > 0 && (
          <Alert
            type="warning"
            showIcon
            message={`本轮盘点发现 ${anomalies.length} 盘账实不符，仍在架`}
            description="点击橙色货盘，可取出核对或忽略差异。"
            action={
              <Button
                onClick={() =>
                  document.querySelector('.stocktake-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
              >
                去处理
              </Button>
            }
          />
        )}
        {running && !!running.totalCount && (
          <Progress
            percent={Math.min(100, Math.round(((running.checkedCount ?? 0) / running.totalCount) * 100))}
            status="active"
          />
        )}
        <Spin spinning={query.isPending}>
          <div className="stocktake-grid">
            {!query.isPending && !slots.length && <NoData text={query.isError ? '盘点数据加载失败' : '暂无库存格位'} />}
            {[1, 2, 3]
              .filter((c) => column === '0' || Number(column) === c)
              .map((c) => {
                const group = slots.filter((s) => s.col === c).sort((a, b) => (a.layer ?? 0) - (b.layer ?? 0));
                if (!group.length) return null;
                return (
                  <section className="wms-panel" key={c}>
                    <h3>
                      第 {c} 列{' '}
                      <span className="wms-muted">
                        · {group.length} 个货位 · 在架{' '}
                        {group.filter((s) => s.status !== 'OFF_SHELF' && s.status !== 'FAULT').length} 盘 · 共{' '}
                        {group.some((s) => s.qty == null) ? '—' : group.reduce((sum, s) => sum + (s.qty ?? 0), 0)} 件
                      </span>
                    </h3>
                    <div className="count-grid">
                      {group.map((slot) => {
                        const detail = slot.slotCode ? itemMap.get(slot.slotCode) : undefined;
                        const cell = stocktakeCell(detail);
                        return (
                          <button
                            key={slot.slotCode}
                            type="button"
                            className="count-cell"
                            style={{ '--count-color': cell.color } as React.CSSProperties}
                            disabled={busy || !detail}
                            onClick={() => slot.slotCode && openItem(slot.slotCode)}
                          >
                            <b>{slot.slotCode}</b>
                            <span>{slot.skuCode || '未绑定'}</span>
                            <strong>
                              {slot.qty ?? '—'}
                              <small> 件</small>
                            </strong>
                            <em>{detail ? itemStatusLabel(detail.itemStatus) : '未盘'}</em>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
          </div>
        </Spin>
        {!!rounds.length && (
          <section className="wms-panel">
            <h3>盘点历史</h3>
            <Table<StocktakeAPI.Round>
              rowKey="roundNo"
              size="small"
              pagination={{ pageSize: 10 }}
              scroll={{ x: 700 }}
              dataSource={rounds}
              columns={[
                { title: '轮次', dataIndex: 'roundNo' },
                {
                  title: '方式',
                  render: (_, r) => (r.mode === 'AUTO' ? '自动' : r.mode === 'MANUAL' ? '人工' : r.mode),
                },
                { title: '范围', render: (_, r) => (r.scope === 'ALL' ? '全部' : r.scope.replace('C', '第 ') + ' 列') },
                { title: '状态', dataIndex: 'status' },
                { title: '已盘 / 总数', render: (_, r) => `${r.checkedCount ?? '—'} / ${r.totalCount ?? '—'}` },
                { title: '差异数', dataIndex: 'diffCount' },
                {
                  title: '开始时间',
                  render: (_, r) => (r.startTime ? dayjs(r.startTime).format('YYYY-MM-DD HH:mm:ss') : '—'),
                },
              ]}
            />
          </section>
        )}
        {selected && (
          <CountDetail
            item={selectedItem}
            error={itemError}
            busy={busy}
            disabled={!canWrite}
            onAction={act}
            onClose={() => {
              if (!submitting.current) setSelected(undefined);
            }}
          />
        )}
      </WmsPage>
    </div>
  );
}
