declare namespace FgTaskAPI {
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

  interface PageQuery {
    page: number;
    size: number;
    types?: string;
    active?: boolean;
    beginDate?: string;
    endDate?: string;
    orderNo?: string;
    salesNo?: string;
  }
}
