import { handleException } from '@/features/wms-demo/operations';
import { update } from '@/features/wms-demo/store';
import type { Exception } from '@/features/wms-demo/types';
import { Alert, App, Form, Input, Modal, Radio } from 'antd';
export default function HandleModal({ exception, onClose }: { exception?: Exception; onClose: () => void }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  return (
    <Modal
      open={!!exception}
      afterClose={() => form.resetFields()}
      title="处理异常"
      okText="确认处理"
      cancelText="取消"
      onCancel={onClose}
      onOk={async () => {
        if (!exception) return;
        const values = await form.validateFields();
        try {
          update((s) => handleException(s, exception.id, values.action, values.remark || ''));
          message.success('异常已处理');
          onClose();
        } catch (e) {
          message.error((e as Error).message);
        }
      }}
    >
      <Alert type="info" showIcon message="演示操作：解除模拟货盘故障并记录处理结果" style={{ marginBottom: 16 }} />
      <p>{exception?.message}</p>
      <Form form={form} layout="vertical" initialValues={{ action: '解除故障' }}>
        <Form.Item name="action" label="处理方式">
          <Radio.Group options={['解除故障', '检查后恢复']} />
        </Form.Item>
        <Form.Item name="remark" label="处理备注">
          <Input.TextArea rows={3} maxLength={300} showCount placeholder="填写检查结果和处理说明" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
