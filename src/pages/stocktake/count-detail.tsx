import { StatusTag } from '@/components/wms-page';
import { checkStocktakeItem, ignoreStocktakeItem } from '@/features/wms-demo/operations';
import { update, useWmsDemo } from '@/features/wms-demo/store';
import type { CountItem } from '@/features/wms-demo/types';
import { App, Button, Descriptions, InputNumber, Modal, Space } from 'antd';
import { useState } from 'react';
export default function CountDetail({ item, onClose }: { item: CountItem; onClose: () => void }) {
  const state = useWmsDemo();
  const { message, modal } = App.useApp();
  const [actual, setActual] = useState<number | null>(item.actual ?? item.before);
  const editable = item.status === '待核实' || (item.status === '未盘' && state.rounds[0]?.mode === 'manual');
  const displayedActual = editable ? actual : item.actual ?? null;
  const tray = state.trays.find((t) => t.id === item.trayId)!;
  const record = (verify: boolean) => {
    try {
      update((s) => checkStocktakeItem(s, item.trayId, actual ?? NaN, verify));
      onClose();
    } catch (e) {
      message.error((e as Error).message);
    }
  };
  return (
    <Modal
      open
      onCancel={onClose}
      title={`盘点明细 · ${item.code}`}
      footer={
        <Space wrap>
          <Button onClick={onClose}>关闭</Button>
          {item.status === '未盘' && editable && (
            <Button type="primary" onClick={() => record(false)}>
              记录实盘数量
            </Button>
          )}
          {item.status === '待核实' && (
            <>
              <Button
                onClick={() => {
                  try {
                    update((s) => ignoreStocktakeItem(s, item.trayId));
                    onClose();
                  } catch (e) {
                    message.error((e as Error).message);
                  }
                }}
              >
                忽略差异
              </Button>
              <Button
                type="primary"
                onClick={() =>
                  modal.confirm({
                    title: '确认按核实数量修正演示库存？',
                    content: `货盘 ${item.code} 库存将调整为 ${actual} 件。`,
                    okText: '确认修正',
                    cancelText: '返回',
                    onOk: () => record(true),
                  })
                }
              >
                核实并修正库存
              </Button>
            </>
          )}
        </Space>
      }
    >
      <Descriptions
        column={1}
        items={[
          { label: '产品规格', children: item.sku || '未绑定' },
          { label: '账面数量', children: `${item.before} 件` },
          { label: '盘点状态', children: <StatusTag value={item.status} /> },
          {
            label: '实盘数量',
            children: (
              <InputNumber
                min={0}
                max={tray.capacity}
                value={displayedActual}
                onChange={setActual}
                disabled={!editable}
              />
            ),
          },
          { label: '数量差异', children: displayedActual === null ? '—' : displayedActual - item.before },
        ]}
      />
      <p className="wms-muted">录入差异不会立即修改库存；核实并确认后才调整账面数量。</p>
    </Modal>
  );
}
