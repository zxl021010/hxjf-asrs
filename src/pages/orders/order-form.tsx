import { createOrder, submitOrder } from '@/services/order/orderAPI';
import { getSkuList, SKU_QUERY_KEY } from '@/services/sku/skuAPI';
import { UserModule } from '@/store/modules/user';
import { history, useQuery } from '@umijs/max';
import { Alert, App, Button, Form, Input, InputNumber, Modal, Select } from 'antd';
import { useRef, useState } from 'react';
import { useOrderRefresh } from './order-view';
import './style.css';

export default function OrderForm({ kind, onClose }: { kind: OrderAPI.Kind; onClose: () => void }) {
  const [form] = Form.useForm<OrderAPI.CreateRequest>();
  const { message } = App.useApp();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const createdNo = useRef<string>();
  const [savedNo, setSavedNo] = useState<string>();
  const [done, setDone] = useState<{ no: string; tasks: string[] }>();
  const refresh = useOrderRefresh();
  const skus = useQuery({ queryKey: SKU_QUERY_KEY, queryFn: ({ signal }) => getSkuList({ signal }), retry: false });
  const close = () => {
    if (!submitting.current) onClose();
  };
  const finish = () => {
    onClose();
    history.push('/warehouse');
  };
  const confirm = async () => {
    if (submitting.current) return;
    submitting.current = true;
    setError('');
    const session = UserModule.token;
    try {
      const values = createdNo.current ? undefined : await form.validateFields();
      if (session !== UserModule.token) return;
      setBusy(true);
      if (!createdNo.current && values) {
        const no = await createOrder(kind, values);
        if (session !== UserModule.token) return;
        createdNo.current = no;
        setSavedNo(no);
        void refresh();
      }
      const no = createdNo.current!;
      if (kind === 'in') {
        const tasks = await submitOrder(kind, no);
        if (session !== UserModule.token) return;
        setDone({ no, tasks });
        await refresh();
      } else {
        message.success(`销售单 ${no} 已创建（待出库）`);
        await refresh();
        onClose();
      }
    } catch (e) {
      if (e instanceof Error) setError(e.message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      className="order-create"
      title={kind === 'in' ? '入库' : '新建销售单'}
      width={520}
      centered
      maskClosable={false}
      closable={!busy}
      onCancel={close}
      footer={
        done ? (
          <Button type="primary" onClick={finish}>
            完成
          </Button>
        ) : (
          <>
            <Button disabled={busy} onClick={close}>
              取消
            </Button>
            <Button
              type="primary"
              loading={busy}
              disabled={!savedNo && (skus.isPending || skus.isError)}
              onClick={() => void confirm()}
            >
              {savedNo ? '重试入库' : kind === 'in' ? '确认' : '确认创建'}
            </Button>
          </>
        )
      }
    >
      {done ? (
        <div className="order-create-result">
          <p>
            入库单 <b>{done.no}</b> 已创建
          </p>
          <p>
            {done.tasks.length
              ? `已分配 ${done.tasks.length} 个格位任务排队：${done.tasks.join('、')}`
              : '当前无可用格位，单据已保留，可在订单管理中继续入库'}
          </p>
        </div>
      ) : (
        <>
          {kind === 'in' ? (
            <div className="order-create-hero">
              <span aria-hidden>📥</span>创建订单
            </div>
          ) : (
            <p className="wms-muted">销售单自带商品与件数，创建后为待出库，出库时自动选盘。</p>
          )}
          {skus.isError && (
            <Alert
              type="error"
              message="品类加载失败"
              action={<Button onClick={() => void skus.refetch()}>重试</Button>}
            />
          )}
          {savedNo && <Alert type="info" message={`入库单 ${savedNo} 已创建，重试将继续提交该单据。`} />}
          <Form
            form={form}
            layout="vertical"
            initialValues={{ items: [{ qty: 1 }] }}
            disabled={busy || !!savedNo}
            onValuesChange={() => setError('')}
          >
            {kind === 'in' && (
              <Form.Item name="orderNo" label="订单编码">
                <Input placeholder="请输入订单编码，留空自动生成" maxLength={80} />
              </Form.Item>
            )}
            <Form.List name="items">
              {(fields, { add, remove }) => (
                <>
                  {fields.map(({ key, name, ...field }) => (
                    <div key={key} className="wms-form-row">
                      <Form.Item
                        {...field}
                        name={[name, 'skuCode']}
                        rules={[{ required: true, message: '请选择商品 SKU' }]}
                      >
                        <Select
                          aria-label={`订单商品 ${name + 1}`}
                          placeholder="选择商品 SKU"
                          loading={skus.isFetching}
                          showSearch
                          optionFilterProp="label"
                          options={(skus.data ?? [])
                            .filter((s) => s.skuCode)
                            .map((s) => ({
                              value: s.skuCode,
                              label: `${s.goods || s.skuCode}（${s.skuCode}）`,
                              disabled: s.status === 'DISABLED',
                            }))}
                        />
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[name, 'qty']}
                        rules={[{ required: true, type: 'integer', min: 1, message: '件数必须为正整数' }]}
                      >
                        <InputNumber aria-label={`件数 ${name + 1}`} min={1} placeholder="件数" />
                      </Form.Item>
                      <Button
                        aria-label={`移除商品 ${name + 1}`}
                        disabled={fields.length <= 1 || busy || !!savedNo}
                        type="text"
                        onClick={() => remove(name)}
                      >
                        ✕
                      </Button>
                    </div>
                  ))}
                  <Button block type="dashed" onClick={() => add({ qty: 1 })}>
                    ＋ 添加商品
                  </Button>
                </>
              )}
            </Form.List>
          </Form>
          {error && <Alert style={{ marginTop: 12 }} type="error" showIcon message={error} />}
        </>
      )}
    </Modal>
  );
}
