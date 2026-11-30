import { Alert, Button, Form, Input, InputNumber, Modal, Select } from 'antd';
import React, { useRef, useState } from 'react';
import type { InventorySlot } from '../slot-model';

interface OrderItem {
  sku: string;
  qty: number;
}

export interface OrderIntent {
  kind: 'inbound' | 'outbound';
  target?: InventorySlot;
  replenish?: boolean;
}
interface Props {
  intent: OrderIntent;
  skus: SkuAPI.FgSkuRespVO[];
  onClose: () => void;
  onSubmit: (orderNo: string, items: OrderItem[]) => void;
}
const InventoryOrderModal: React.FC<Props> = ({ intent, skus, onClose, onSubmit }) => {
  const { kind, target, replenish } = intent;
  const inbound = kind === 'inbound';
  const title = replenish ? '补货' : inbound ? '入库' : target ? '触发出库' : '出库';
  const emptyOutbound = (!inbound && target?.qty === 0) || (!!target && !target.sku);
  const product = skus.find((sku) => sku.skuCode === target?.sku);
  const availableCapacity =
    product?.cap !== undefined && target?.qty !== undefined ? Math.max(0, product.cap - target.qty) : undefined;
  const maxQuantity = target ? (inbound ? availableCapacity : target.qty) : undefined;
  const productLabel = (sku: SkuAPI.FgSkuRespVO) => [sku.goods, sku.spec].filter(Boolean).join(' ') || sku.skuCode;
  const [form] = Form.useForm();
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const items: OrderItem[] = Form.useWatch('items', form) ?? [];

  const submit = async () => {
    if (submitting.current) return;
    submitting.current = true;
    setError('');
    try {
      const values = await form.validateFields();
      onSubmit(values.orderNo?.trim() || '', emptyOutbound ? [{ sku: target!.sku, qty: 0 }] : values.items);
    } catch (failure) {
      if (failure instanceof Error) setError(failure.message);
    } finally {
      submitting.current = false;
    }
  };

  return (
    <Modal
      open
      title={target ? `${title} · ${target.code}` : title}
      onCancel={onClose}
      centered
      width={560}
      maskClosable={false}
      className="warehouse-demo-modal"
      footer={
        <div className="demo-modal-actions">
          <Button size="large" onClick={onClose}>
            取 消
          </Button>
          <Button size="large" type="primary" danger={!inbound} onClick={submit}>
            确 认
          </Button>
        </div>
      }
    >
      {!target && (
        <div className="demo-operation-heading">
          <span>{inbound ? '📥' : '📤'}</span>
          <h2>{title}</h2>
        </div>
      )}
      {target && (
        <div className="demo-target-summary">
          <div>
            <span>绑定品类</span>
            <b>{product ? productLabel(product) : target.sku || '未绑定'}</b>
          </div>
          <div>
            <span>在库件数</span>
            <b>{target.qty ?? '—'} 件</b>
          </div>
          <div>
            <span>{inbound ? '可放入件数' : '出库类型'}</span>
            <b>
              {inbound
                ? availableCapacity === undefined
                  ? '—'
                  : `${availableCapacity} 件`
                : emptyOutbound
                ? '空盘出库'
                : '按件出库'}
            </b>
          </div>
        </div>
      )}
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          items: [
            {
              sku: target?.sku,
              qty: target ? (inbound ? (target.state === 'offline' ? 0 : 1) : target.qty) : undefined,
            },
          ],
        }}
        onValuesChange={() => setError('')}
        onFinish={submit}
      >
        {!emptyOutbound && (
          <Form.Item
            name="orderNo"
            label={target ? (inbound ? '入库单号' : '出库单号') : '订单编号'}
            rules={target ? [] : [{ required: true, whitespace: true, message: '请输入订单编号' }]}
          >
            <Input size="large" placeholder={target ? '请输入订单编号（选填）' : '请输入订单编号'} maxLength={80} />
          </Form.Item>
        )}
        {!emptyOutbound && (
          <>
            <div className="demo-items-label">{target ? (inbound ? '入库商品' : '出库商品') : '订单商品'}</div>
            <Form.List name="items">
              {(fields, { add, remove }) => (
                <>
                  {fields.map(({ key, name, ...field }) => (
                    <div className="demo-item-row" key={key}>
                      <Form.Item
                        {...field}
                        name={[name, 'sku']}
                        rules={[{ required: true, message: '请选择商品规格' }]}
                      >
                        <Select
                          size="large"
                          aria-label={`商品规格 ${name + 1}`}
                          placeholder="请选择商品规格"
                          disabled={!!target}
                          options={skus
                            .filter((sku) => sku.skuCode)
                            .map((sku) => ({
                              label: productLabel(sku),
                              value: sku.skuCode,
                              disabled: sku.status === 'DISABLED',
                            }))}
                        />
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[name, 'qty']}
                        rules={[
                          { required: true, message: '请输入件数' },
                          {
                            validator: (_, value) =>
                              Number.isInteger(value) &&
                              value >= (target?.state === 'offline' && inbound ? 0 : 1) &&
                              (maxQuantity === undefined || value <= maxQuantity)
                                ? Promise.resolve()
                                : Promise.reject(
                                    new Error(
                                      maxQuantity === undefined
                                        ? '请输入有效整数件数'
                                        : `请输入允许范围内的整数件数，上限 ${maxQuantity} 件`,
                                    ),
                                  ),
                          },
                        ]}
                      >
                        <InputNumber
                          size="large"
                          aria-label={`商品件数 ${name + 1}`}
                          placeholder="件数"
                          min={target?.state === 'offline' && inbound ? 0 : 1}
                          max={maxQuantity}
                          addonAfter="件"
                        />
                      </Form.Item>
                      {!target && fields.length > 1 && (
                        <Button type="text" danger aria-label={`删除商品 ${name + 1}`} onClick={() => remove(name)}>
                          ×
                        </Button>
                      )}
                    </div>
                  ))}
                  {!target && (
                    <Button className="demo-add-item" type="dashed" onClick={() => add({})}>
                      ＋ 添加商品
                    </Button>
                  )}
                </>
              )}
            </Form.List>
            <div className="demo-order-total">
              合计 <b>{items.reduce((sum, item) => sum + (Number(item?.qty) || 0), 0)}</b> 件
            </div>
          </>
        )}
        {target?.state === 'offline' && inbound && <p className="demo-muted">填写 0 件可将空盘重新入库。</p>}
        {emptyOutbound && (
          <p className="demo-muted">
            {inbound ? '此货盘未绑定产品，本次仅将空盘回库，不增加库存。' : '货盘送到出库端后，确认离架或选择回库。'}
          </p>
        )}
        {error && <Alert type="error" showIcon message={error} />}
      </Form>
    </Modal>
  );
};
export default InventoryOrderModal;
