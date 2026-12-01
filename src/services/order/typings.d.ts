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

  interface Task {
    taskNo: string;
    taskType: string;
    slotCode: string;
    skuCode: string | null;
    roundNo: string | null;
    plannedQty: number | null;
    actualQty: number | null;
    beforeQty: number | null;
    arm: string | null;
    phase: string;
    operationNo: string | null;
    operator: string | null;
    note: string | null;
    errMsg: string | null;
    createTime: string | null;
    updateTime: string | null;
    orderNos: string[] | null;
    salesNos: string[] | null;
  }

  type Page<T> = import('../api-response').PageResult<T>;

  interface TaskQuery {
    page: number;
    size: number;
    orderNo?: string;
    salesNo?: string;
    active?: boolean;
  }
}
