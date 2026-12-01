export interface DeviceLight {
  label: string;
  tone: 'online' | 'busy' | 'offline' | 'unknown';
  title: string;
}

function armLight(name: string, arm: DeviceAPI.Arm): DeviceLight {
  const state = arm.alarm ? '报警' : !arm.online ? '离线' : arm.busy ? '执行中' : '空闲';
  const tone = arm.alarm || !arm.online ? 'offline' : arm.busy ? 'busy' : 'online';
  return { label: `${name} ${state}`, tone, title: arm.stateDesc || `${name} ${state}` };
}

export function deviceLights(status?: DeviceAPI.Status, error?: string): DeviceLight[] {
  if (!status)
    return ['PLC', '外臂', '内臂', '飞拍仪'].map((name) => ({
      label: `${name} 未知`,
      tone: 'unknown',
      title: error || '正在查询设备状态',
    }));
  const camera = status.flyCamStatus;
  return [
    {
      label: `PLC ${status.plcConnected ? '已连接' : '未连接'}`,
      tone: status.plcConnected ? 'online' : 'offline',
      title: status.gatewayDesc || 'PLC 连接状态',
    },
    armLight('外臂', status.inbound),
    armLight('内臂', status.outbound),
    {
      label: `飞拍仪 ${camera === 'ONLINE' ? '在线' : camera === 'OFFLINE' ? '离线' : '未知'}`,
      tone: camera === 'ONLINE' ? 'online' : camera === 'OFFLINE' ? 'offline' : 'unknown',
      title: `飞拍仪状态：${camera || 'UNKNOWN'}`,
    },
  ];
}
