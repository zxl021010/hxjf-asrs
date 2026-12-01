import { getExceptionCounts } from '@/services/exception/exception-summary';
import { EXCEPTION_QUERY_KEY } from '@/services/exception/exceptionAPI';
import { UserModule } from '@/store/modules/user';
import { useQuery } from '@umijs/max';
import { Badge } from 'antd';
import React from 'react';

const ExceptionBadge: React.FC = () => {
  const query = useQuery({
    queryKey: [...EXCEPTION_QUERY_KEY, 'counts'],
    queryFn: ({ signal }) => getExceptionCounts(signal),
    enabled: !!UserModule.token,
    retry: false,
    refetchInterval: 15000,
  });
  return !query.isError && (query.data?.open ?? 0) > 0 ? (
    <Badge className="exception-menu-badge" status="error" style={{ marginLeft: 2 }} />
  ) : null;
};
export default ExceptionBadge;
