import { Alert, Form, Input, InputNumber, Modal, Select } from 'antd';
import React, { useState } from 'react';
import type { InventorySlot } from '../slot-model';

export const OPERATION_LABELS = {
  inbound: '入库',
  outbound: '出库',
  replenish: '补货',
  fault: '设为故障',
  clearFault: '解除故障',
  confirmReturn: '完成作业并回库',
  cancelTask: '取消任务',
  takeEmpty: '确认空盘离架',
  returnEmpty: '空盘回库',
} as const;
export type InventoryOperation = keyof typeof OPERATION_LABELS;

const InventoryOperationModal: React.FC<{
  operation: InventoryOperation;
  slot?: InventorySlot;
  skus: string[];
  onClose: () => void;
}> = ({ operation, slot, skus, onClose }) => {
  const [form] = Form.useForm();
  const [submitted, setSubmitted] = useState(false);
  const inventoryAction = ['inbound', 'outbound', 'replenish'].includes(operation);
  const submit = async () => {
    try {
      await form.validateFields();
      setSubmitted(true);
    } catch {
      // 表单会定位并显示未通过校验的字段。
    }
  };

  return (
    <Modal
      open
      title={`${OPERATION_LABELS[operation]}${slot ? ` · ${slot.code}` : ''}`}
      onCancel={onClose}
      onOk={submit}
      okText="确认"
      cancelText="取消"
      maskClosable={false}
    >
      <Alert
        showIcon
        type={submitted ? 'warning' : 'info'}
        style={{ marginBottom: 16 }}
        message={submitted ? '操作尚未提交' : '操作接口待接入'}
        description={submitted ? '该操作尚未接入服务，未提交任何变更。' : '可以填写操作信息，接通对应接口后才能提交。'}
      />
      {slot && (
        <p>
          格位：{slot.code} · 在库：{slot.qty ?? '—'} 件{slot.taskNo && ` · 任务：${slot.taskNo}`}
        </p>
      )}
      <Form form={form} layout="vertical" initialValues={{ skuCode: slot?.sku || undefined, qty: 1 }}>
        {inventoryAction && (
          <>
            <Form.Item name="orderNo" label="订单编号">
              <Input placeholder="请输入订单编号" />
            </Form.Item>
            <Form.Item
              name="skuCode"
              label="品类编码"
              rules={[{ required: !slot || Boolean(slot.sku), message: '请选择品类' }]}
            >
              <Select
                showSearch
                allowClear
                placeholder={slot && !slot.sku ? '未绑定品类，可操作空盘' : '请选择品类'}
                options={skus.filter(Boolean).map((sku) => ({ label: sku, value: sku }))}
              />
            </Form.Item>
            <Form.Item name="qty" label="数量" rules={[{ required: true, message: '请输入数量' }]}>
              <InputNumber min={slot && !slot.sku ? 0 : 1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
          </>
        )}
        <Form.Item
          name="remark"
          label={operation === 'fault' ? '故障原因' : '备注'}
          rules={operation === 'fault' ? [{ required: true, message: '请输入故障原因' }] : []}
        >
          <Input.TextArea rows={3} placeholder="请输入说明" />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default InventoryOperationModal;
