import { handleException } from '@/services/exception/exceptionAPI';
import { UserModule } from '@/store/modules/user';
import { Alert, Form, Input, Modal, Radio } from 'antd';
import { useRef, useState } from 'react';

export default function HandleModal({
  exception,
  disabled,
  onBusy,
  onClose,
  onSuccess,
}: {
  exception?: ExceptionAPI.Exception;
  disabled: boolean;
  onBusy: (busy: boolean) => void;
  onClose: () => void;
  onSuccess: (message: string) => Promise<void>;
}) {
  const [form] = Form.useForm<{ action: ExceptionAPI.Action; remark?: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const submit = async () => {
    if (lock.current || disabled || exception?.status !== 'OPEN') return;
    lock.current = true;
    setError('');
    const session = UserModule.token;
    try {
      const values = await form.validateFields();
      if (session !== UserModule.token) return;
      setBusy(true);
      onBusy(true);
      await handleException(exception.id, values.action, values.remark);
      if (session !== UserModule.token) return;
      await onSuccess(
        `异常 #${exception.id} 已${values.action === 'RETRY' ? '继续（断点续步）' : '重新下发（解卡后从头执行）'}`,
      );
    } catch (e) {
      if (session === UserModule.token && e instanceof Error) setError(e.message);
    } finally {
      lock.current = false;
      setBusy(false);
      onBusy(false);
    }
  };
  return (
    <Modal
      open
      centered
      width={520}
      title={`处理异常 #${exception?.id ?? ''}`}
      okText="确认处理"
      cancelText="取消"
      closable={!busy}
      maskClosable={false}
      confirmLoading={busy}
      okButtonProps={{ disabled: disabled || exception?.status !== 'OPEN' }}
      cancelButtonProps={{ disabled: busy }}
      onCancel={() => {
        if (!lock.current) onClose();
      }}
      onOk={() => void submit()}
    >
      {!exception || exception.status !== 'OPEN' ? (
        <Alert type="info" message="该异常已更新或已处理，请关闭后查看最新记录。" />
      ) : (
        <>
          <p className="exception-modal-description">
            {exception.taskNo || `#${exception.id}`} · {exception.stage || '—'} · {exception.message || '—'}
          </p>
          <Form form={form} layout="vertical" initialValues={{ action: 'RETRY' }} disabled={busy}>
            <Form.Item name="action" rules={[{ required: true }]}>
              <Radio.Group className="exception-action-options">
                <Radio value="RETRY">继续（现场排障后复位，从断点续步）</Radio>
                <Radio value="RESEND">重新下发（切手动清寄存器解卡，作废旧指令从头执行）</Radio>
              </Radio.Group>
            </Form.Item>
            <Form.Item name="remark" label="备注">
              <Input placeholder="选填" maxLength={500} />
            </Form.Item>
          </Form>
        </>
      )}
      {error && <Alert type="error" showIcon message={error} />}
    </Modal>
  );
}
