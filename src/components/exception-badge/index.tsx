import { useWmsDemo } from '@/features/wms-demo/store';
import { Badge } from 'antd';
import React from 'react';

const ExceptionBadge: React.FC = () => {
  const { exceptions } = useWmsDemo();
  const count = exceptions.filter((e) => e.status === '待处理').length;
  return count > 0 ? <Badge status="error" style={{ marginLeft: 2 }} /> : null;
};

export default ExceptionBadge;
