import { getSkuList, SKU_QUERY_KEY } from '@/services/sku/skuAPI';
import { getSlotList } from '@/services/slot/slotAPI';
import { ArrowLeftOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { useLocation, useQuery } from '@umijs/max';
import { Alert, Button, Empty, Input, Modal, Spin, Table, Tag } from 'antd';
import React, { useEffect, useMemo, useState } from 'react';
import type { InventoryOperation } from './components/inventory-operation-modal';
import InventoryOperationModal from './components/inventory-operation-modal';
import InventoryOrderModal from './components/inventory-order-modal';
import './demo-overview.css';
import './inventory-overview.css';
import type { SlotFilter } from './slot-model';
import { filterSlots, normalizeSlots, SLOT_STATES, summarizeSlots } from './slot-model';

const Info: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="demo-info-row">
    <span>{label}</span>
    <div>{children}</div>
  </div>
);

const InventoryOverview: React.FC = () => {
  const location = useLocation();
  const [filter, setFilter] = useState<SlotFilter>('all');
  const [column, setColumn] = useState(0);
  const [keyword, setKeyword] = useState('');
  const [skuFilter, setSkuFilter] = useState<string>();
  const [selectedKey, setSelectedKey] = useState<string | undefined>(
    () => new URLSearchParams(window.location.search).get('slotCode') || undefined,
  );
  const [tasksOpen, setTasksOpen] = useState(false);
  useEffect(() => {
    setSelectedKey(new URLSearchParams(location.search).get('slotCode') || undefined);
  }, [location.search]);
  const [operation, setOperation] = useState<InventoryOperation>();
  const query = useQuery({
    queryKey: ['inventory', 'slots'],
    queryFn: ({ signal }) => getSlotList({ signal }),
    retry: false,
    refetchOnWindowFocus: true,
  });
  const slots = useMemo(() => normalizeSlots(query.data ?? []), [query.data]);
  const skuQuery = useQuery({ queryKey: SKU_QUERY_KEY, queryFn: ({ signal }) => getSkuList({ signal }), retry: false });
  const totals = useMemo(() => summarizeSlots(slots, skuQuery.data), [slots, skuQuery.data]);
  const skuLabel = (code: string) => {
    const sku = skuQuery.data?.find((item) => item.skuCode === code);
    return [sku?.goods, sku?.spec].filter(Boolean).join(' ') || code || '未绑定';
  };
  const selected = slots.find((slot) => slot.key === selectedKey);
  const activeSlots = slots.filter((slot) => slot.hasActiveTask);
  const searched = filterSlots(slots, { keyword, sku: skuFilter, column });
  const visible = filterSlots(searched, { status: filter });
  const columns = [
    ...new Set([1, 2, 3, ...slots.map((slot) => slot.column).filter((value): value is number => value !== undefined)]),
  ].sort((a, b) => a - b);
  const resetFilters = () => {
    setFilter('all');
    setColumn(0);
    setKeyword('');
    setSkuFilter(undefined);
  };
  const filters: { key: SlotFilter; label: string; color?: string }[] = [
    { key: 'all', label: '全部' },
    ...Object.entries(SLOT_STATES).map(([key, value]) => ({ key: key as SlotFilter, ...value })),
    { key: 'active', label: '在途任务', color: '#e8890c' },
  ];

  return (
    <PageContainer pageHeaderRender={false}>
      <main className="warehouse-demo inventory-overview" aria-busy={query.isFetching}>
        <div className="demo-toolbar">
          {selectedKey ? (
            <Button icon={<ArrowLeftOutlined />} onClick={() => setSelectedKey(undefined)}>
              返回
            </Button>
          ) : (
            <h2>库存总览</h2>
          )}
          {!selectedKey && (
            <>
              <Button size="large" type="primary" className="demo-green-button" onClick={() => setOperation('inbound')}>
                ↓ 入库
              </Button>
              <Button size="large" type="primary" onClick={() => setOperation('outbound')}>
                ↑ 出库
              </Button>
            </>
          )}
          {!selectedKey && (
            <Input
              className="demo-search"
              prefix={<SearchOutlined />}
              value={keyword}
              allowClear
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="搜索格位号、品类编码或任务号"
            />
          )}
          <Button
            icon={<ReloadOutlined />}
            loading={query.isFetching || skuQuery.isFetching}
            onClick={() => {
              void query.refetch();
              void skuQuery.refetch();
            }}
          >
            刷新
          </Button>
          {!selectedKey && (
            <Button onClick={() => setTasksOpen(true)}>
              在途任务 <Tag color="orange">{activeSlots.length}</Tag>
            </Button>
          )}
        </div>
        {skuQuery.isError && (
          <Alert
            showIcon
            type="warning"
            message="品类信息加载失败"
            description="当前按格位数据展示库存，品类名称与容量暂不可用。"
            action={<Button onClick={() => void skuQuery.refetch()}>重试品类</Button>}
          />
        )}
        {query.isError && (
          <Alert
            showIcon
            type="error"
            message="库存加载失败"
            description={`${query.error instanceof Error ? query.error.message : '请稍后重试'}${
              query.data ? '（当前显示上次成功获取的数据）' : ''
            }`}
            action={
              <Button size="small" onClick={() => void query.refetch()}>
                重试
              </Button>
            }
          />
        )}
        <Spin spinning={query.isPending} tip="正在加载库存">
          <div className="inventory-content">
            {selectedKey ? (
              selected ? (
                <>
                  <div className="demo-detail-title">
                    <h2>格位详情 · {selected.code}</h2>
                  </div>
                  <div className="demo-detail-grid inventory-detail-grid">
                    <section className="demo-detail-card">
                      <h3>基本信息</h3>
                      <Info label="格位号">
                        <b>{selected.code}</b>
                      </Info>
                      <Info label="格位状态">
                        <Tag color={SLOT_STATES[selected.state].color}>{selected.statusLabel}</Tag>
                      </Info>
                      <Info label="列">{selected.column ?? '—'}</Info>
                      <Info label="业务层号">{selected.layer ?? '—'}</Info>
                      <Info label="绑定品类编码">{selected.sku || '未绑定'}</Info>
                      <Info label="商品规格">{skuLabel(selected.sku)}</Info>
                      <Info label="在库件数">{selected.qty === undefined ? '—' : `${selected.qty} 件`}</Info>
                      <Info label="更新时间">{selected.updated}</Info>
                    </section>
                    <section className="demo-detail-card">
                      <h3>任务摘要</h3>
                      <Info label="占用任务号">{selected.taskNo || '—'}</Info>
                      <Info label="任务类型">{selected.taskTypeLabel}</Info>
                      <Info label="任务阶段">{selected.taskPhaseLabel}</Info>
                      {!selected.hasActiveTask && <p className="demo-muted">当前无在途任务</p>}
                    </section>
                    <section className="demo-detail-card">
                      <h3>操作</h3>
                      <div className="demo-detail-buttons">
                        {selected.hasActiveTask ? (
                          <>
                            {selected.taskPhase === 'HELD' && selected.taskType === 'OUT' && selected.qty === 0 ? (
                              <>
                                <Button danger type="primary" onClick={() => setOperation('takeEmpty')}>
                                  确认空盘离架
                                </Button>
                                <Button onClick={() => setOperation('returnEmpty')}>空盘回库</Button>
                              </>
                            ) : (
                              <>
                                <Button type="primary" onClick={() => setOperation('confirmReturn')}>
                                  {selected.taskType === 'IN' || selected.taskType === 'REPLENISH'
                                    ? '放货完成 · 回库'
                                    : selected.taskType === 'OUT'
                                    ? '取货完成 · 回库'
                                    : '完成作业 · 回库'}
                                </Button>
                                <Button onClick={() => setOperation('cancelTask')}>取消任务</Button>
                              </>
                            )}
                          </>
                        ) : selected.state === 'fault' ? (
                          <>
                            <Tag color="red">货盘故障</Tag>
                            <Button type="primary" onClick={() => setOperation('clearFault')}>
                              解除故障
                            </Button>
                          </>
                        ) : selected.state === 'offline' ? (
                          <>
                            <Button type="primary" onClick={() => setOperation('inbound')}>
                              入库
                            </Button>
                            <Button danger onClick={() => setOperation('fault')}>
                              设为故障
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button danger type="primary" onClick={() => setOperation('outbound')}>
                              触发出库
                            </Button>
                            <Button className="demo-green-button" onClick={() => setOperation('replenish')}>
                              补货
                            </Button>
                          </>
                        )}
                      </div>
                    </section>
                  </div>
                </>
              ) : (
                !query.isPending && (
                  <Empty description="当前列表中已无此格位">
                    <Button onClick={() => setSelectedKey(undefined)}>返回库存总览</Button>
                  </Empty>
                )
              )
            ) : (
              <>
                <section className="demo-sku-stats" aria-label="品类库存统计">
                  {totals.map(({ sku, qty }) => (
                    <button
                      type="button"
                      key={sku}
                      className={`demo-stat-card ${skuFilter === sku ? 'selected' : ''}`}
                      aria-pressed={skuFilter === sku}
                      onClick={() => setSkuFilter(skuFilter === sku ? undefined : sku)}
                    >
                      <span title={sku || '未绑定'}>{skuLabel(sku)}</span>
                      <div>
                        {qty === undefined ? '—' : qty.toLocaleString()}
                        <small>件</small>
                      </div>
                    </button>
                  ))}
                </section>
                <div className="demo-legend">
                  <h3>
                    货盘状态图 <small>（点击格位查看详情）</small>
                  </h3>
                  {filters.map(({ key, label, color }) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={filter === key}
                      className={`demo-chip ${filter === key ? 'on' : ''}`}
                      onClick={() => setFilter(key)}
                    >
                      {color && <i style={{ background: color }} />}
                      {label}
                      <span>{filterSlots(searched, { status: key }).length}</span>
                    </button>
                  ))}
                  <Button type="link" size="small" onClick={resetFilters}>
                    清除筛选
                  </Button>
                </div>
                <div className="demo-column-tabs">
                  {[0, ...columns].map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={column === value}
                      className={`demo-chip ${column === value ? 'on' : ''}`}
                      onClick={() => setColumn(value)}
                    >
                      {value ? `第 ${value} 列` : '全部列'}
                    </button>
                  ))}
                  <span className="demo-result-count">
                    共 {visible.length} 个格位{skuFilter !== undefined && ` · ${skuFilter || '未绑定'}`}
                  </span>
                </div>
                {!query.isPending && !query.isError && !visible.length && (
                  <Empty description={slots.length ? '没有符合筛选条件的格位' : '暂无库存格位'}>
                    {slots.length > 0 && <Button onClick={resetFilters}>清除筛选</Button>}
                  </Empty>
                )}
                {[...columns, undefined].map((value) => {
                  const group = visible.filter((slot) => slot.column === value);
                  if (!group.length) return null;
                  return (
                    <section key={value ?? 'unknown'} className="demo-tray-section">
                      <h3>{value === undefined ? '未提供列号' : `第 ${value} 列`}</h3>
                      <div className="demo-tray-grid">
                        {group.map((slot) => (
                          <button
                            type="button"
                            key={slot.key}
                            className={`demo-tray ${SLOT_STATES[slot.state].className}`}
                            onClick={() => setSelectedKey(slot.key)}
                            aria-label={`${slot.code} ${slot.sku || '未绑定'} ${slot.statusLabel} ${
                              slot.qty ?? '未知'
                            } 件`}
                          >
                            {slot.hasActiveTask && (
                              <span className="demo-job-badge">
                                {slot.taskTypeLabel} · {slot.taskPhaseLabel}
                              </span>
                            )}
                            <span className="demo-tray-code">{slot.code}</span>
                            <strong>{slot.qty ?? '—'}</strong>
                            <span className="inventory-slot-status">{slot.statusLabel}</span>
                            <span className="demo-tray-sku" title={slot.sku || '未绑定'}>
                              {skuLabel(slot.sku)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </>
            )}
          </div>
        </Spin>
        {operation &&
          (operation === 'inbound' || operation === 'outbound' || operation === 'replenish' ? (
            <InventoryOrderModal
              intent={{
                kind: operation === 'outbound' ? 'outbound' : 'inbound',
                target: selected,
                replenish: operation === 'replenish',
              }}
              skus={skuQuery.data ?? []}
              onClose={() => setOperation(undefined)}
              onSubmit={() => {
                throw new Error('操作尚未提交：该操作接口尚未接入，未提交任何变更。');
              }}
            />
          ) : (
            <InventoryOperationModal
              operation={operation}
              slot={selected}
              skus={totals.map(({ sku }) => sku)}
              onClose={() => setOperation(undefined)}
            />
          ))}
        <Modal open={tasksOpen} title="在途任务摘要" footer={null} width={980} onCancel={() => setTasksOpen(false)}>
          <Table
            rowKey="key"
            dataSource={activeSlots}
            size="small"
            pagination={{ pageSize: 10 }}
            scroll={{ x: 720 }}
            columns={[
              { title: '占用任务号', dataIndex: 'taskNo', render: (value: string) => value || '—' },
              { title: '任务类型', dataIndex: 'taskTypeLabel' },
              { title: '格位号', dataIndex: 'code' },
              { title: '在库件数', dataIndex: 'qty', render: (value?: number) => value ?? '—' },
              { title: '任务阶段', dataIndex: 'taskPhaseLabel' },
              { title: '更新时间', dataIndex: 'updated' },
              {
                title: '操作',
                render: (_, slot) => (
                  <Button
                    type="link"
                    onClick={() => {
                      setSelectedKey(slot.key);
                      setTasksOpen(false);
                    }}
                  >
                    查看格位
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

export default InventoryOverview;
