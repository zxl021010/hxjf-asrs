declare namespace StocktakeAPI {
  type Scope = 'ALL' | 'C1' | 'C2' | 'C3';
  type Mode = 'AUTO' | 'MANUAL';
  interface Item {
    id: number;
    slotCode: string;
    skuCode: string | null;
    sysQty: number | null;
    actualQty: number | null;
    result: string | null;
    itemStatus: string;
    takeTaskNo: string | null;
  }
  interface Round {
    roundNo: string;
    mode: string;
    scope: string;
    status: string;
    totalCount: number | null;
    checkedCount: number | null;
    diffCount: number | null;
    operator: string | null;
    startTime: string | null;
    endTime: string | null;
    items?: Item[];
  }
  interface PageQuery {
    page: number;
    size: number;
    status?: string;
    beginDate?: string;
    endDate?: string;
  }
}
