import { startOrderGuide } from '@/features/orders/held-guide';
import {
  createOrder,
  getOrderDetail,
  getOrderPage,
  outboundByInboundOrder,
  submitOrder,
} from '@/services/order/orderAPI';
import { UserModule } from '@/store/modules/user';
import { useQuery } from '@umijs/max';
import { Alert, Button, Form, Input, InputNumber, Modal, Select, Space } from 'antd';
import { useRef, useState } from 'react';
import { useInventoryRefresh } from './use-inventory-refresh';

export default function InventoryOutboundModal({ skus, onClose }: { skus: SkuAPI.FgSkuRespVO[]; onClose: () => void }) {
  const [form] = Form.useForm<OrderAPI.CreateRequest>();
  const [input, setInput] = useState('');
  const [manual, setManual] = useState(false);
  const [picked, setPicked] = useState<{ kind: OrderAPI.Kind; order: OrderAPI.Order }>();
  const [createdNo, setCreatedNo] = useState<string>();
  const created = useRef<string>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const refresh = useInventoryRefresh();
  const pending = useQuery({
    queryKey: ['orders', 'inventory-pending'],
    queryFn: async ({ signal }) => {
      const rows: OrderAPI.Order[] = [];
      for (let page = 1; ; page++) {
        const data = await getOrderPage('out', { page, size: 100, status: 'PENDING' }, { signal });
        rows.push(...data.list);
        if (rows.length >= data.total || !data.list.length) return rows;
      }
    },
    retry: false,
  });
  const run = async (work: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : '操作失败，请重试');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const lookup = () =>
    run(async () => {
      const session = UserModule.token;
      const no = input.trim();
      if (!no) throw new Error('请输入单号');
      const kind = no.toUpperCase().startsWith('DX-') ? 'in' : 'out';
      const order = await getOrderDetail(kind, no);
      if (session !== UserModule.token) return;
      if (!order) throw new Error('单据不存在');
      setPicked({ kind, order });
      setManual(false);
    });
  const submit = () =>
    run(async () => {
      const session = UserModule.token;
      let no: string;
      let tasks: string[];
      if (picked) {
        no = (picked.kind === 'in' ? picked.order.orderNo : picked.order.salesNo)!;
        tasks = picked.kind === 'in' ? await outboundByInboundOrder(no) : await submitOrder('out', no);
      } else {
        if (!created.current) {
          const values = await form.validateFields();
          if (session !== UserModule.token) return;
          created.current = await createOrder('out', values);
          if (session !== UserModule.token) return;
          setCreatedNo(created.current);
          void refresh();
        }
        no = created.current;
        tasks = await submitOrder('out', no);
      }
      if (session !== UserModule.token) return;
      if (tasks.length && (!picked || picked.kind === 'out')) startOrderGuide([no]);
      setNotice(
        tasks.length
          ? `单据 ${no} 已安排 ${tasks.length} 个格位任务，货盘到位后可取货`
          : `单据 ${no} 当前未分配任务，请在订单管理中查看或继续出库`,
      );
      setPicked(undefined);
      setManual(false);
      created.current = undefined;
      setCreatedNo(undefined);
      await refresh();
    });
  const reset = () => {
    setPicked(undefined);
    setManual(false);
    setError('');
    created.current = undefined;
    setCreatedNo(undefined);
  };
  const rows =
    picked?.order.items
      ?.map((i) => ({ skuCode: i.skuCode, qty: picked.kind === 'in' ? i.inboundQty ?? 0 : i.qty - (i.outQty ?? 0) }))
      .filter((i) => i.qty > 0) ?? [];
  return (
    <Modal
      open
      title="出库"
      width={560}
      centered
      maskClosable={false}
      closable={!busy}
      onCancel={() => {
        if (!lock.current) onClose();
      }}
      footer={
        <Button disabled={busy} onClick={onClose}>
          关闭
        </Button>
      }
    >
      <p className="demo-muted">输入销售单号（CK-）或入库单号（DX-）带出明细；也可选择待出库销售单或手动录入。</p>
      {!picked && !createdNo && (
        <Space.Compact block>
          <Input
            aria-label="出库单号"
            placeholder="输入 CK- 销售单号 / DX- 入库单号"
            value={input}
            disabled={busy}
            onChange={(e) => setInput(e.target.value)}
            onPressEnter={() => void lookup()}
          />
          <Button disabled={busy || !input.trim()} onClick={() => void lookup()}>
            带出
          </Button>
        </Space.Compact>
      )}
      {picked && (
        <div className="demo-target-summary">
          <b>{picked.order.orderNo || picked.order.salesNo}</b>
          {rows.map((r) => (
            <p key={r.skuCode}>
              {r.skuCode} × {r.qty} 件
            </p>
          ))}
          {!rows.length && <p>暂无可出库数量</p>}
          <Space>
            <Button disabled={busy} onClick={reset}>
              返回
            </Button>
            <Button
              type="primary"
              loading={busy}
              disabled={
                !rows.length || (picked.kind === 'out' && !['PENDING', 'OUTBOUND'].includes(picked.order.status))
              }
              onClick={() => void submit()}
            >
              确认出库
            </Button>
          </Space>
        </div>
      )}
      {!picked && (
        <>
          {!manual && (
            <Button
              block
              type="dashed"
              style={{ marginTop: 16 }}
              disabled={busy}
              onClick={() => {
                setManual(true);
                form.resetFields();
              }}
            >
              ＋ 手动录入明细出库
            </Button>
          )}
          {manual && (
            <Form
              form={form}
              initialValues={{ items: [{ qty: 1 }] }}
              disabled={busy || !!createdNo}
              style={{ marginTop: 16 }}
            >
              <Form.List name="items">
                {(fields, { add, remove }) => (
                  <>
                    {fields.map(({ key, name }) => (
                      <div className="demo-item-row" key={key}>
                        <Form.Item name={[name, 'skuCode']} rules={[{ required: true, message: '请选择品类' }]}>
                          <Select
                            aria-label={`出库商品 ${name + 1}`}
                            placeholder="选择品类"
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
                          rules={[{ required: true, type: 'integer', min: 1, message: '请输入正整数' }]}
                        >
                          <InputNumber aria-label={`出库件数 ${name + 1}`} min={1} />
                        </Form.Item>
                        <Button disabled={busy || !!createdNo || fields.length === 1} onClick={() => remove(name)}>
                          ×
                        </Button>
                      </div>
                    ))}
                    <Button disabled={busy || !!createdNo} onClick={() => add({ qty: 1 })}>
                      添加商品
                    </Button>
                  </>
                )}
              </Form.List>
            </Form>
          )}
          {createdNo && <Alert type="info" message={`销售单 ${createdNo} 已创建，重试只提交该单据。`} />}
          {manual && (
            <Space style={{ marginTop: 12 }}>
              <Button disabled={busy} onClick={reset}>
                返回
              </Button>
              <Button type="primary" loading={busy} onClick={() => void submit()}>
                {createdNo ? '重试出库' : '创建并出库'}
              </Button>
            </Space>
          )}
          {!manual && (
            <>
              <h4 style={{ marginTop: 16 }}>待出库销售单</h4>
              {pending.isError ? (
                <Alert
                  type="error"
                  message="待出库单加载失败"
                  action={<Button onClick={() => void pending.refetch()}>重试</Button>}
                />
              ) : pending.data?.length ? (
                <div style={{ maxHeight: 240, overflow: 'auto' }}>
                  {pending.data.map((order) => (
                    <Button
                      block
                      key={order.salesNo}
                      disabled={busy}
                      style={{ marginBottom: 8, textAlign: 'left' }}
                      onClick={() => {
                        setPicked({ kind: 'out', order });
                        setError('');
                      }}
                    >
                      {order.salesNo} · {order.items?.map((i) => `${i.skuCode}×${i.qty - (i.outQty ?? 0)}`).join('、')}
                    </Button>
                  ))}
                </div>
              ) : (
                <p className="demo-muted">{pending.isPending ? '正在加载…' : '暂无待出库销售单'}</p>
              )}
            </>
          )}
        </>
      )}
      {notice && <Alert style={{ marginTop: 12 }} type="success" showIcon message={notice} />}
      {error && <Alert style={{ marginTop: 12 }} type="error" showIcon message={error} />}
    </Modal>
  );
}
