declare namespace SkuAPI {
  type Status = 'ENABLED' | 'DISABLED';
  interface FgSkuRespVO {
    boundCount?: number;
    cap?: number;
    cat?: string;
    goods?: string;
    qty?: number;
    skuCode?: string;
    spec?: string;
    status?: Status;
    trayCount?: number;
  }
  interface FgSkuSaveReqVO {
    cap: number;
    cat?: string;
    goods?: string;
    skuCode: string;
    spec?: string;
    trayCount: number;
  }
  interface Result<T> {
    code?: number;
    data?: T;
    msg?: string;
    requestID?: string;
  }
}
