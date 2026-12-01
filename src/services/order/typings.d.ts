declare namespace OrderAPI {
  type Kind = 'in' | 'out';

  interface Item {
    skuCode: string;
    qty: number;
    inboundQty?: number;
    outQty?: number;
  }

  interface Order {
    orderNo?: string;
    salesNo?: string;
    status: string;
    createTime: string | null;
    inTime?: string | null;
    outTime?: string | null;
    remark?: string | null;
    outQty?: number | null;
    items?: Item[];
    slots?: string[];
  }

  interface CreateRequest {
    items: Item[];
    orderNo?: string;
    remark?: string;
  }

  interface PageQuery {
    page: number;
    size: number;
    status?: string;
    keyword?: string;
    beginDate?: string;
    endDate?: string;
  }

  type Task = FgTaskAPI.Task;

  type Page<T> = import('../api-response').PageResult<T>;

  type TaskQuery = FgTaskAPI.PageQuery;
}
