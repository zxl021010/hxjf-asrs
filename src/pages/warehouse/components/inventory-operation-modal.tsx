import {
  cancelInventoryTask,
  captureSlot,
  confirmSlot,
  getSlotDetail,
  markSlotFault,
  type CaptureResult,
  type SlotDetail,
} from '@/services/slot/inventoryAPI';
import { UserModule } from '@/store/modules/user';
import { Alert, Button, Descriptions, Form, InputNumber, Modal, Space } from 'antd';
import { useRef, useState } from 'react';
import { useInventoryRefresh } from './use-inventory-refresh';

export type InventoryOperation = 'confirmReturn' | 'cancelTask' | 'takeEmpty' | 'returnEmpty' | 'fault' | 'clearFault';
const labels: Record<InventoryOperation, string> = {
  confirmReturn: '取放货确认',
  cancelTask: '取消任务',
  takeEmpty: '确认空盘离架',
  returnEmpty: '空盘回库',
  fault: '设为故障',
  clearFault: '解除故障',
};
const IN = new Set(['IN', 'EMPTY_IN', 'REPLENISH']);
export default function InventoryOperationModal({
  operation,
  detail,
  onClose,
}: {
  operation: InventoryOperation;
  detail: SlotDetail;
  onClose: () => void;
}) {
  const task = detail.activeTask;
  const code = detail.slot.slotCode!;
  const isOut = task?.taskType === 'OUT';
  const before = task?.beforeQty ?? detail.slot.qty;
  const planned = task?.plannedQty;
  const expected = isOut
    ? before != null && planned != null
      ? Math.max(0, before - planned)
      : undefined
    : task?.taskType === 'REPLENISH'
    ? before != null && planned != null
      ? before + planned
      : undefined
    : planned ?? undefined;
  const [actual, setActual] = useState<number | null>(isOut ? planned ?? null : expected ?? null);
  const [capture, setCapture] = useState<CaptureResult>();
  const [captureFailed, setCaptureFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const refresh = useInventoryRefresh();
  const confirm = operation === 'confirmReturn';
  const values = capture ? Object.values(capture.counts).filter((qty) => qty > 0) : [];
  const scanned = !capture ? undefined : values.length === 0 ? 0 : values.length === 1 ? values[0] : undefined;
  const codes = capture ? [...capture.barcodes.map((b) => b.text), capture.barcodeText].filter(Boolean) : [];
  const validBarcode = codes.includes(code);
  const run = async (work: (current: SlotDetail) => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const session = UserModule.token;
    try {
      const current = await getSlotDetail(code);
      if (session !== UserModule.token) return;
      if (task) {
        if (
          current.activeTask?.taskNo !== task.taskNo ||
          current.activeTask.phase !== task.phase ||
          current.activeTask.beforeQty !== task.beforeQty ||
          current.activeTask.plannedQty !== task.plannedQty
        )
          throw new Error('任务状态已变化，请关闭后刷新');
      } else if (current.activeTask || current.slot.status !== detail.slot.status)
        throw new Error('格位状态已变化，请关闭后刷新');
      await work(current);
    } catch (e) {
      if (session === UserModule.token) setError(e instanceof Error ? e.message : '操作失败，请重试');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const takePicture = () =>
    run(async () => {
      if (expected == null || !task || task.phase !== 'HELD') throw new Error('任务缺少数量信息或货盘尚未到位');
      setCapture(undefined);
      setCaptureFailed(false);
      const session = UserModule.token;
      try {
        const result = await captureSlot(code, expected);
        if (session !== UserModule.token) return;
        setCapture(result);
        const counts = Object.values(result.counts).filter((qty) => qty > 0);
        const qty = counts.length === 0 ? 0 : counts.length === 1 ? counts[0] : null;
        setActual(qty == null ? null : isOut ? (before == null ? null : Math.max(0, before - qty)) : qty);
      } catch (e) {
        setCaptureFailed(true);
        throw e;
      }
    });
  const execute = () =>
    run(async (current) => {
      const session = UserModule.token;
      if (confirm) {
        if (
          current.activeTask?.phase !== 'HELD' ||
          !task ||
          (!isOut && !IN.has(task.taskType) && !task.taskType.startsWith('PD'))
        )
          throw new Error('当前任务不能确认取放货');
        if (!capture && !captureFailed) throw new Error('请先进行飞拍识别');
        if (actual == null || !Number.isInteger(actual) || actual < 0) throw new Error('请输入非负整数件数');
        if (isOut && (before == null || actual > before || actual === 0))
          throw new Error('实际取走件数必须大于 0 且不超过变动前数量');
        await confirmSlot(code, { actualQty: actual });
      } else if (operation === 'takeEmpty' || operation === 'returnEmpty') {
        if (
          current.activeTask?.phase !== 'HELD' ||
          current.activeTask.taskType !== 'OUT' ||
          current.activeTask.plannedQty !== 0
        )
          throw new Error('当前不是已到位的空盘出库任务');
        await confirmSlot(code, { actualQty: 0, ...(operation === 'takeEmpty' ? { takeaway: true } : {}) });
      } else if (operation === 'cancelTask') {
        if (!current.activeTask) throw new Error('当前无可取消任务');
        await cancelInventoryTask(current.activeTask.taskNo);
      } else await markSlotFault(code, operation === 'fault');
      if (session !== UserModule.token) return;
      await refresh();
      onClose();
    });
  return (
    <Modal
      open
      title={`${labels[operation]} · ${code}`}
      centered
      width={550}
      closable={!busy}
      maskClosable={false}
      onCancel={() => {
        if (!lock.current) onClose();
      }}
      footer={
        <Space wrap>
          <Button disabled={busy} onClick={onClose}>
            取消
          </Button>
          {confirm ? (
            <>
              <Button disabled={busy} loading={busy} onClick={() => void takePicture()}>
                {capture ? '重新飞拍' : '飞拍识别'}
              </Button>
              {(capture || captureFailed) && (
                <Button type="primary" disabled={busy} loading={busy} onClick={() => void execute()}>
                  {captureFailed ? '跳过识别，人工确认' : '确认无误，回库'}
                </Button>
              )}
            </>
          ) : (
            <Button
              type="primary"
              danger={['cancelTask', 'takeEmpty', 'fault'].includes(operation)}
              loading={busy}
              onClick={() => void execute()}
            >
              确认
            </Button>
          )}
        </Space>
      }
    >
      {confirm ? (
        <>
          <p>
            任务：{task?.taskNo} ·{' '}
            {isOut
              ? `计划取走 ${planned ?? '—'} 件，飞拍预期剩余 ${expected ?? '—'} 件`
              : `放货后预期总数 ${expected ?? '—'} 件`}
          </p>
          <p className="demo-muted">飞拍结果只作核对，确认无误后才提交回库。</p>
          {capture && (
            <>
              <Descriptions
                column={1}
                items={[
                  {
                    label: '盘码校验',
                    children: validBarcode
                      ? `盘码一致 · ${code}`
                      : codes.length
                      ? `盘码不符：${codes.join('、')}`
                      : '未识别到条码，请人工核对',
                  },
                  {
                    label: '物料计数',
                    children:
                      Object.entries(capture.counts)
                        .map(([key, qty]) => `${key} ${qty}`)
                        .join('、') || '未识别到物料',
                  },
                  {
                    label: isOut ? '飞拍识别剩余' : '飞拍识别数量',
                    children:
                      scanned == null
                        ? '多类物料，请人工核对'
                        : `${scanned} 件 · ${scanned === expected ? '与预期一致' : `与预期 ${expected} 件不符`}`,
                  },
                ]}
              />
              {!validBarcode && <Alert type="warning" showIcon message="请核对盘码和盘面后再确认。" />}
            </>
          )}
          {(capture || captureFailed) && (
            <Form layout="vertical">
              <Form.Item label={isOut ? '实际取走件数' : '放货后实际总数'}>
                <InputNumber
                  aria-label="实际确认件数"
                  value={actual}
                  onChange={setActual}
                  disabled={busy}
                  min={0}
                  max={isOut ? before ?? undefined : undefined}
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Form>
          )}
        </>
      ) : (
        <p>
          {operation === 'cancelTask'
            ? '取消此任务并按后端流程回库？'
            : operation === 'takeEmpty'
            ? '确认空盘整盘离场，货盘不回架？'
            : operation === 'returnEmpty'
            ? '确认将空盘放回货架？'
            : operation === 'fault'
            ? '确认标记该格位为故障？'
            : '确认解除该格位故障？'}
        </p>
      )}
      {error && <Alert type="error" showIcon message={error} />}
    </Modal>
  );
}
