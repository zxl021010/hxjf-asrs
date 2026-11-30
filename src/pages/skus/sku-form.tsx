import { saveSku, SKU_QUERY_KEY } from '@/services/sku/skuAPI';
import { useMutation, useQueryClient } from '@umijs/max';
import { Alert, App, Form, Input, InputNumber, Modal } from 'antd';
import { useRef, useState } from 'react';
export default function SkuForm({ product, onClose }: { product?: SkuAPI.FgSkuRespVO; onClose: () => void }) {
  const [form] = Form.useForm<SkuAPI.FgSkuSaveReqVO>();
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const mutation = useMutation({ mutationFn: saveSku });
  const submitting = useRef(false);
  const [error, setError] = useState('');
  return (
    <Modal
      open
      title={product ? '编辑产品' : '新增产品'}
      okText="保存"
      cancelText="取消"
      confirmLoading={mutation.isPending}
      cancelButtonProps={{ disabled: mutation.isPending }}
      maskClosable={false}
      onCancel={() => {
        if (!submitting.current) onClose();
      }}
      onOk={async () => {
        if (submitting.current) return;
        submitting.current = true;
        setError('');
        try {
          const values = await form.validateFields();
          await mutation.mutateAsync(values);
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: SKU_QUERY_KEY }),
            queryClient.invalidateQueries({ queryKey: ['inventory', 'slots'] }),
          ]);
          message.success('保存成功');
          onClose();
        } catch (e) {
          if (e instanceof Error) setError(e.message);
        } finally {
          submitting.current = false;
        }
      }}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={product || { cap: 20, trayCount: 0, cat: '投资金' }}
        onValuesChange={() => setError('')}
      >
        {[
          { name: 'goods', label: '商品', placeholder: '如：金条' },
          { name: 'cat', label: '品类', placeholder: '如：投资金' },
          { name: 'spec', label: '规格', placeholder: '如：100g' },
          { name: 'skuCode', label: '产品编码', placeholder: '如：AU-100G' },
        ].map((f) => (
          <Form.Item
            key={f.name}
            name={f.name}
            label={f.label}
            rules={f.name === 'skuCode' ? [{ required: true, whitespace: true, message: `请输入${f.label}` }] : []}
          >
            <Input placeholder={f.placeholder} maxLength={80} disabled={f.name === 'skuCode' && !!product} />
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
