import { getSlotDetail } from '@/services/slot/inventoryAPI';
import { useQuery } from '@umijs/max';
import { Alert, Button, Descriptions, Spin, Tag } from 'antd';
import { useState } from 'react';
import { normalizeSlots, SLOT_STATES } from '../slot-model';
import InventoryOperationModal, { type InventoryOperation } from './inventory-operation-modal';
import InventoryOrderModal from './inventory-order-modal';

export default function InventorySlotDetail({ code, skus }: { code: string; skus: SkuAPI.FgSkuRespVO[] }) {
  const [operation, setOperation] = useState<InventoryOperation | 'inbound' | 'outbound'>();
  const query = useQuery({
    queryKey: ['inventory', 'detail', code],
    queryFn: ({ signal }) => getSlotDetail(code, { signal }),
    retry: false,
    refetchInterval: operation ? false : 15000,
  });
  const detail = query.data;
  if (!detail)
    return query.isError ? (
      <Alert
        type="error"
        message={query.error instanceof Error ? query.error.message : '格位详情加载失败'}
        action={<Button onClick={() => void query.refetch()}>重试</Button>}
      />
    ) : (
      <Spin />
    );
  const slot = normalizeSlots([detail.slot])[0];
  const task = detail.activeTask;
  const disabled = query.isFetching || query.isError || !!operation;
  const product = skus.find((s) => s.skuCode === slot.sku);
  const inTask = task && ['IN', 'EMPTY_IN', 'REPLENISH'].includes(task.taskType);
  return (
    <>
      <div className="demo-detail-title">
        <h2>格位详情 · {slot.code}</h2>
        <Button loading={query.isFetching} onClick={() => void query.refetch()}>
          刷新详情
        </Button>
      </div>
      {query.isError && <Alert type="error" message="格位详情刷新失败，请重试" />}
      <div className="demo-detail-grid inventory-detail-grid">
        <section className="demo-detail-card">
          <h3>基本信息</h3>
          <Descriptions
            column={1}
            items={[
              { label: '格位号', children: slot.code },
              { label: '格位状态', children: <Tag color={SLOT_STATES[slot.state].color}>{slot.statusLabel}</Tag> },
              { label: '列', children: slot.column },
              { label: '业务层号', children: slot.layer },
              { label: '绑定品类编码', children: slot.sku || '未绑定' },
              {
                label: '商品规格',
                children: [product?.goods, product?.spec].filter(Boolean).join(' ') || slot.sku || '未绑定',
              },
              { label: '在库件数', children: `${slot.qty ?? '—'} 件` },
              { label: '更新时间', children: slot.updated },
            ]}
          />
        </section>
        <section className="demo-detail-card">
          <h3>任务摘要</h3>
          <Descriptions
            column={1}
            items={[
              { label: '占用任务号', children: task?.taskNo || '—' },
              { label: '任务类型', children: task?.taskType || '—' },
              { label: '任务阶段', children: task?.phase || '—' },
              { label: '计划 / 实际', children: task ? `${task.plannedQty ?? '—'} / ${task.actualQty ?? '—'}` : '—' },
              {
                label: '关联订单',
                children:
                  [
                    ...(task?.orderNos ?? detail.lastTask?.orderNos ?? []),
                    ...(task?.salesNos ?? detail.lastTask?.salesNos ?? []),
                  ].join('、') || '—',
              },
            ]}
          />
        </section>
        <section className="demo-detail-card">
          <h3>操作</h3>
          <div className="demo-detail-buttons">
            {task ? (
              <>
                {task.phase === 'HELD' ? (
                  task.taskType === 'OUT' && task.plannedQty === 0 ? (
                    <>
                      <Button danger type="primary" disabled={disabled} onClick={() => setOperation('takeEmpty')}>
                        确认空盘离架
                      </Button>
                      <Button disabled={disabled} onClick={() => setOperation('returnEmpty')}>
                        空盘回库
                      </Button>
                    </>
                  ) : (
                    <Button type="primary" disabled={disabled} onClick={() => setOperation('confirmReturn')}>
                      {inTask ? '放货完成 · 回库' : task.taskType === 'OUT' ? '取货完成 · 回库' : '完成作业 · 回库'}
                    </Button>
                  )
                ) : (
                  <p className="demo-muted">{task.phase}，等待设备执行…</p>
                )}
                {['QUEUED', 'RUNNING', 'HELD', 'ABNORMAL'].includes(task.phase) && (
                  <Button disabled={disabled} onClick={() => setOperation('cancelTask')}>
                    取消任务
                  </Button>
                )}
              </>
            ) : slot.state === 'fault' ? (
              <Button disabled={disabled} onClick={() => setOperation('clearFault')}>
                解除故障
              </Button>
            ) : !['disabled', 'unknown', 'executing'].includes(slot.state) ? (
              <>
                {slot.sku && (
                  <Button
                    type="primary"
                    disabled={disabled || (product?.cap != null && slot.qty != null && slot.qty >= product.cap)}
                    onClick={() => setOperation('inbound')}
                  >
                    {slot.qty ? '补货' : '入库'}
                  </Button>
                )}
                {slot.state !== 'offline' && (
                  <Button danger disabled={disabled || slot.qty == null} onClick={() => setOperation('outbound')}>
                    {slot.qty === 0 ? '空盘出库' : '触发出库'}
                  </Button>
                )}
                {slot.state === 'empty' && (
                  <Button disabled={disabled} onClick={() => setOperation('fault')}>
                    设为故障
                  </Button>
                )}
                {!slot.sku && <p className="demo-muted">未绑定品类，请先在产品规格中绑定货盘。</p>}
              </>
            ) : (
              <p className="demo-muted">当前格位无可用操作</p>
            )}
          </div>
        </section>
      </div>
      {operation &&
        (operation === 'inbound' || operation === 'outbound' ? (
          <InventoryOrderModal
            detail={detail}
            skus={skus}
            inbound={operation === 'inbound'}
            onClose={() => setOperation(undefined)}
          />
        ) : (
          <InventoryOperationModal operation={operation} detail={detail} onClose={() => setOperation(undefined)} />
        ))}
    </>
  );
}
