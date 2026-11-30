import { saveSku } from '@/features/wms-demo/operations';
import { update } from '@/features/wms-demo/store';
import type { Product } from '@/features/wms-demo/types';
import { Alert, Form, Input, InputNumber, Modal } from 'antd';
import { useState } from 'react';
export default function SkuForm({ product, onClose }: { product?: Product; onClose: () => void }) {
  const [form] = Form.useForm();
  const [error, setError] = useState('');
  return (
    <Modal
      open
      title={product ? '编辑产品' : '新增产品'}
      okText="保存"
      cancelText="取消"
      onCancel={onClose}
      onOk={async () => {
        try {
          const values = await form.validateFields();
          update((s) => saveSku(s, values, product?.code));
          onClose();
        } catch (e) {
          if (e instanceof Error) setError(e.message);
        }
      }}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={product || { cap: 20, trayCount: 0, category: '投资金' }}
        onValuesChange={() => setError('')}
      >
        {[
          { name: 'goods', label: '商品', placeholder: '如：金条' },
          { name: 'category', label: '品类', placeholder: '如：投资金' },
          { name: 'spec', label: '规格', placeholder: '如：100g' },
          { name: 'code', label: '产品编码', placeholder: '如：AU-100G' },
        ].map((f) => (
          <Form.Item
            key={f.name}
            name={f.name}
            label={f.label}
            rules={[{ required: true, whitespace: true, message: `请输入${f.label}` }]}
          >
            <Input placeholder={f.placeholder} maxLength={80} disabled={f.name === 'code' && !!product} />
          </Form.Item>
        ))}
        <Form.Item
          name="cap"
          label="件数（每盘）"
          rules={[{ required: true, type: 'integer', min: 1, message: '请输入大于 0 的整数' }]}
        >
          <InputNumber min={1} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="trayCount"
          label="货盘数量"
          rules={[{ required: true, type: 'integer', min: 0, max: 195, message: '请输入 0～195 的整数' }]}
        >
          <InputNumber min={0} max={195} style={{ width: '100%' }} />
        </Form.Item>
        <p className="wms-muted">增加数量时分配未绑定空盘；缩减时仅释放空盘。有库存或正在作业的货盘不能释放。</p>
        {error && <Alert type="error" showIcon message={error} />}
      </Form>
    </Modal>
  );
}
