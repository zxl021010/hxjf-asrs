import { Alert, Button, Descriptions, Modal, Space } from 'antd';
import { itemStatusLabel, resultLabel } from './stocktake-model';

export default function CountDetail({
  item,
  error,
  busy,
  disabled,
  onAction,
  onClose,
}: {
  item?: StocktakeAPI.Item;
  error: string;
  busy: boolean;
  disabled: boolean;
  onAction: (action: 'ignore' | 'takeout') => Promise<void>;
  onClose: () => void;
}) {
  return (
    <Modal
      open
      title={`盘点明细 · ${item?.slotCode || ''}`}
      onCancel={onClose}
      closable={!busy}
      maskClosable={false}
      footer={
        <Space wrap>
          <Button disabled={busy} onClick={onClose}>
            关闭
          </Button>
          {item?.itemStatus === 'VERIFY' && (
            <>
              <Button danger disabled={disabled} loading={busy} onClick={() => void onAction('takeout')}>
                取出核对
              </Button>
              <Button type="primary" disabled={disabled} onClick={() => void onAction('ignore')}>
                忽略
              </Button>
            </>
          )}
        </Space>
      }
    >
      {!item ? (
        <Alert type="info" message="该盘点明细已更新，请关闭后刷新查看。" />
      ) : (
        <Descriptions
          column={1}
          items={[
            { label: '品类', children: item.skuCode || '—' },
            { label: '账面', children: `${item.sysQty ?? '—'} 件` },
            { label: '实盘', children: `${item.actualQty ?? '—'} 件` },
            { label: '结果', children: resultLabel(item.result) },
            { label: '状态', children: itemStatusLabel(item.itemStatus) },
            { label: '核对任务', children: item.takeTaskNo || '—' },
          ]}
        />
      )}
      {error && <Alert type="error" showIcon message={error} />}
    </Modal>
  );
}
