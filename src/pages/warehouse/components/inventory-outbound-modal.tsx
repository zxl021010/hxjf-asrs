import { startOrderGuide } from '@/features/orders/held-guide';
import '@/pages/orders/style.css';
import { createOrder, getOrderDetail, outboundByInboundOrder, submitOrder } from '@/services/order/orderAPI';
import { UserModule } from '@/store/modules/user';
import { Alert, Button, Form, Input, InputNumber, Modal, Select } from 'antd';
import { useRef, useState } from 'react';
import { useInventoryRefresh } from './use-inventory-refresh';

type PickedOrder = { kind: OrderAPI.Kind; order: OrderAPI.Order };
function remainingItems({ kind, order }: PickedOrder) {
  return (order.items ?? [])
    .map((item) => ({
      skuCode: item.skuCode,
      qty: kind === 'in' ? item.inboundQty ?? 0 : item.qty - (item.outQty ?? 0),
    }))
    .filter((item) => item.qty > 0);
}

export default function InventoryOutboundModal({ skus, onClose }: { skus: SkuAPI.FgSkuRespVO[]; onClose: () => void }) {
  const [form] = Form.useForm<OrderAPI.CreateRequest>();
  const [input, setInput] = useState('');
  const [picked, setPicked] = useState<PickedOrder>();
  const [createdNo, setCreatedNo] = useState<string>();
  const created = useRef<string>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const refresh = useInventoryRefresh();
  const run = async (work: (session: typeof UserModule.token) => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    const session = UserModule.token;
    try {
      await work(session);
    } catch (e) {
      if (session === UserModule.token && e instanceof Error) setError(e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const loadOrder = async (session: typeof UserModule.token) => {
    const no = input.trim().toUpperCase();
    if (!no) return;
    const kind = no.startsWith('DX-') ? 'in' : 'out';
    const order = await getOrderDetail(kind, no);
    if (session !== UserModule.token) return;
    if (!order) throw new Error('单据不存在');
    const selection = { kind, order } as PickedOrder;
    const items = remainingItems(selection);
    setInput(no);
    setPicked(selection);
    form.setFieldsValue({ items });
    if (!items.length) throw new Error('该订单暂无可出库数量');
    if (kind === 'out' && !['PENDING', 'OUTBOUND'].includes(order.status)) throw new Error('该销售单当前状态不能出库');
    setNotice('已带出订单明细，请核对后点击确认出库。');
  };
  const submit = () =>
    run(async (session) => {
      // Resolve an entered order first so its actual quantities can be reviewed before dispatch.
      if (input.trim() && !picked && !created.current) {
        await loadOrder(session);
        return;
      }
      let no: string;
      let tasks: string[];
      if (picked) {
        if (!remainingItems(picked).length) throw new Error('该订单暂无可出库数量');
        if (picked.kind === 'out' && !['PENDING', 'OUTBOUND'].includes(picked.order.status))
          throw new Error('该销售单当前状态不能出库');
        no = (picked.kind === 'in' ? picked.order.orderNo : picked.order.salesNo)!;
        tasks = picked.kind === 'in' ? await outboundByInboundOrder(no) : await submitOrder('out', no);
      } else {
        if (!created.current) {
          const values = await form.validateFields();
          if (session !== UserModule.token) return;
          const result = await createOrder('out', values);
          if (session !== UserModule.token) return;
          created.current = result;
          setCreatedNo(result);
          void refresh();
        }
        no = created.current;
        tasks = await submitOrder('out', no);
      }
      if (session !== UserModule.token) return;
      if (tasks.length && (!picked || picked.kind === 'out')) startOrderGuide([no]);
      setNotice(
        tasks.length
          ? picked?.kind === 'in'
            ? `入库单 ${no} 按订单出库成功：${tasks.length} 个格位任务排队`
            : picked
            ? `销售单 ${no} 出库成功：${tasks.length} 个格位任务排队`
            : `临时销售单 ${no} 已创建并出库：${tasks.length} 个格位任务排队`
          : `单据 ${no} 当前未分配任务，请在订单管理中查看或继续出库`,
      );
      setPicked(undefined);
      setInput('');
      created.current = undefined;
      setCreatedNo(undefined);
      form.resetFields();
      await refresh();
    });
  const readOnly = busy || !!createdNo || !!picked;
  return (
    <Modal
      open
      title="出库"
      className="order-create"
      width={520}
      centered
      maskClosable={false}
      closable={!busy}
      onCancel={() => {
        if (!lock.current) onClose();
      }}
      footer={
        <>
          <Button
            disabled={busy}
            onClick={() => {
              if (!lock.current) onClose();
            }}
          >
            取消
          </Button>
          <Button type="primary" danger aria-label="确认" disabled={busy} loading={busy} onClick={() => void submit()}>
            确认
          </Button>
        </>
      }
    >
      <div className="order-create-hero">
        <span aria-hidden>📤</span>出库
      </div>
      <Form
        form={form}
        layout="vertical"
        initialValues={{ items: [{ qty: 1 }] }}
        disabled={readOnly}
        onValuesChange={() => setError('')}
      >
        <Form.Item label="订单编号">
          <Input
            aria-label="出库单号"
            placeholder="请输入订单编号"
            value={input}
            disabled={busy || !!createdNo}
            onChange={(e) => {
              setInput(e.target.value);
              if (picked) {
                setPicked(undefined);
                form.resetFields();
              }
              setError('');
              setNotice('');
            }}
            onPressEnter={(e) => {
              e.preventDefault();
              if (!createdNo && input.trim()) void run(loadOrder);
            }}
          />
        </Form.Item>
        <Form.List name="items">
          {(fields, { add, remove }) => (
            <>
              {fields.map(({ key, name }) => (
                <div className="wms-form-row" key={key}>
                  <Form.Item name={[name, 'skuCode']} rules={[{ required: true, message: '请选择商品 SKU' }]}>
                    <Select
                      aria-label={`出库商品 ${name + 1}`}
                      placeholder="选择商品 SKU"
                      showSearch
                      optionFilterProp="label"
                      options={skus
                        .filter((s) => s.skuCode)
                        .map((s) => ({
                          value: s.skuCode,
                          label: `${s.goods || s.skuCode}（${s.skuCode}）`,
                          disabled: s.status === 'DISABLED',
                        }))}
                    />
                  </Form.Item>
                  <Form.Item
                    name={[name, 'qty']}
                    rules={[{ required: true, type: 'integer', min: 1, message: '件数必须为正整数' }]}
                  >
                    <InputNumber aria-label={`出库件数 ${name + 1}`} min={1} placeholder="件数" />
                  </Form.Item>
                  <Button
                    type="text"
                    aria-label={`删除出库明细 ${name + 1}`}
                    disabled={readOnly || fields.length === 1}
                    onClick={() => remove(name)}
                  >
                    ✕
                  </Button>
                </div>
              ))}
              <Button block type="dashed" disabled={readOnly} onClick={() => add({ qty: 1 })}>
                ＋ 添加商品
              </Button>
            </>
          )}
        </Form.List>
      </Form>
      {createdNo && (
        <Alert style={{ marginTop: 12 }} type="info" message={`销售单 ${createdNo} 已创建，点击确认重试出库。`} />
      )}
      {notice && <Alert style={{ marginTop: 12 }} type="success" showIcon message={notice} />}
      {error && <Alert style={{ marginTop: 12 }} type="error" showIcon message={error} />}
    </Modal>
  );
}
