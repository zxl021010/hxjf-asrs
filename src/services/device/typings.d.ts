declare namespace DeviceAPI {
  interface Arm {
    online: boolean;
    busy: boolean;
    alarm: boolean;
    stateDesc: string | null;
  }
  interface Status {
    plcConnected: boolean;
    gatewayDesc: string | null;
    inbound: Arm;
    outbound: Arm;
    flyCamStatus: string;
  }
}
