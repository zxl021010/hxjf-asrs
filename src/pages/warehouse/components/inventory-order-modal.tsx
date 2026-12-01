import { getSlotDetail, slotInbound, slotOutbound, type SlotDetail } from '@/services/slot/inventoryAPI';
import { UserModule } from '@/store/modules/user';
import { Alert, Form, Input, InputNumber, Modal } from 'antd';
import { useRef, useState } from 'react';
import { useInventoryRefresh } from './use-inventory-refresh';

export default function InventoryOrderModal({
  detail,
  inbound,
  skus,
  onClose,
}: {
  detail: SlotDetail;
  inbound: boolean;
  skus: SkuAPI.FgSkuRespVO[];
  onClose: () => void;
}) {
  const slot = detail.slot;
  const code = slot.slotCode!;
  const [form] = Form.useForm();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const refresh = useInventoryRefresh();
  const product = skus.find((s) => s.skuCode === slot.skuCode);
  const empty = !inbound && slot.qty === 0;
  const max = inbound
    ? product?.cap == null || slot.qty == null
      ? undefined
      : Math.max(0, product.cap - slot.qty)
    : slot.qty;
  const submit = async () => {
    if (lock.current) return;
    lock.current = true;
    setError('');
    const session = UserModule.token;
    try {
      const values = await form.validateFields();
      setBusy(true);
      const latest = await getSlotDetail(code);
      if (session !== UserModule.token) return;
      if (
        latest.activeTask ||
        latest.slot.status !== slot.status ||
        latest.slot.qty !== slot.qty ||
        latest.slot.skuCode !== slot.skuCode
      )
        throw new Error('格位状态已变化，请关闭后刷新重试');
      if (inbound)
        await slotInbound(code, {
          qty: values.qty,
          ...(slot.skuCode ? { skuCode: slot.skuCode } : {}),
          ...(values.docNo?.trim() ? { orderNo: values.docNo.trim() } : {}),
        });
      else
        await slotOutbound(code, { qty: values.qty, ...(values.docNo?.trim() ? { docNo: values.docNo.trim() } : {}) });
      if (session !== UserModule.token) return;
      await refresh();
      onClose();
    } catch (e) {
      if (e instanceof Error) setError(e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      centered
      title={`${inbound ? '入库 / 补货' : '出库'} · ${code}`}
      onCancel={() => {
        if (!lock.current) onClose();
      }}
      maskClosable={false}
      closable={!busy}
      okText={inbound ? '确认入库' : '确认出库'}
      cancelText="取消"
      confirmLoading={busy}
      cancelButtonProps={{ disabled: busy }}
      onOk={() => void submit()}
    >
      <p>
        绑定品类：{slot.skuCode || '未绑定'} · 在库：{slot.qty ?? '—'} 件
      </p>
      <p className="demo-muted">
        {inbound
          ? '填写本次放入件数，货盘到位后录入放货后总数。'
          : empty
          ? '空盘按 0 件出库，到端盘台后可选择离架或放回。'
          : '填写本次取走件数，货盘到位后再确认实际取走数量。'}
      </p>
      <Form
        form={form}
        layout="vertical"
        disabled={busy}
        initialValues={{ qty: inbound ? (slot.status === 'OFF_SHELF' ? 0 : 1) : slot.qty }}
      >
        {!empty && (
          <Form.Item name="docNo" label={inbound ? '入库单号' : '出库单号'}>
            <Input placeholder="选填" />
          </Form.Item>
        )}
        <Form.Item
          name="qty"
          label={inbound ? '本次放入件数' : '出库件数'}
          rules={[
            {
              required: true,
              type: 'integer',
              min: empty || slot.status === 'OFF_SHELF' ? 0 : 1,
              max: max,
              message: max == null ? '请输入有效整数件数' : `请输入允许范围内的整数件数，上限 ${max} 件`,
            },
          ]}
        >
          <InputNumber
            aria-label="本次件数"
            min={empty || slot.status === 'OFF_SHELF' ? 0 : 1}
            max={max}
            disabled={busy || empty}
            style={{ width: '100%' }}
          />
        </Form.Item>
      </Form>
      {error && <Alert type="error" showIcon message={error} />}
    </Modal>
  );
}
