import { createOrder } from '@/features/wms-demo/operations';
import { update, useWmsDemo } from '@/features/wms-demo/store';
import type { JobKind } from '@/pages/warehouse/demo-model';
import { Alert, Button, Form, Input, InputNumber, Modal, Select } from 'antd';
import { useState } from 'react';
export default function OrderForm({ kind, onClose }: { kind: JobKind; onClose: () => void }) {
  const { skus } = useWmsDemo();
  const [form] = Form.useForm();
  const [error, setError] = useState('');
  return (
    <Modal
      open
      title={`新增${kind === 'inbound' ? '入库' : '出库'}单`}
      onCancel={onClose}
      okText="创建订单"
      cancelText="取消"
      onOk={async () => {
        try {
          const values = await form.validateFields();
          update((s) => createOrder(s, kind, values.orderNo || '', values.items));
          onClose();
        } catch (e) {
          if (e instanceof Error) setError(e.message);
        }
      }}
    >
      <Form form={form} layout="vertical" initialValues={{ items: [{ qty: 1 }] }} onValuesChange={() => setError('')}>
        <Form.Item name="orderNo" label="订单编号">
          <Input maxLength={80} placeholder="留空自动生成" />
        </Form.Item>
        <Form.List name="items">
          {(fields, { add, remove }) => (
            <>
              {fields.map(({ key, name, ...field }) => (
                <div key={key} className="wms-form-row">
                  <Form.Item {...field} name={[name, 'sku']} rules={[{ required: true, message: '请选择商品' }]}>
                    <Select placeholder="选择商品规格" options={skus.map((s) => ({ value: s.name, label: s.name }))} />
                  </Form.Item>
                  <Form.Item
                    {...field}
                    name={[name, 'qty']}
                    rules={[
                      { required: true, message: '填写件数' },
                      { type: 'integer', min: 1, message: '请输入正整数' },
                    ]}
                  >
                    <InputNumber min={1} placeholder="件数" />
                  </Form.Item>
                  <Button disabled={fields.length === 1} danger type="text" onClick={() => remove(name)}>
                    删除
                  </Button>
                </div>
              ))}
              <Button type="dashed" block onClick={() => add({ qty: 1 })}>
                ＋ 添加商品
              </Button>
            </>
          )}
        </Form.List>
        <p className="wms-muted" style={{ marginTop: 16 }}>
          创建后进入待处理列表，确认出入库后分配货盘。
        </p>
        {error && <Alert type="error" showIcon message={error} />}
      </Form>
    </Modal>
  );
}
