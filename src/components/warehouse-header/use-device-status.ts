import { getDeviceStatus } from '@/services/device/deviceAPI';
import { UserModule, type UserToken } from '@/store/modules/user';
import { useEffect, useState } from 'react';

export function useDeviceStatus() {
  const session = UserModule.token;
  const [result, setResult] = useState<{ session: UserToken; status?: DeviceAPI.Status; error?: string }>();
  useEffect(() => {
    if (!session) return;
    let disposed = false;
    let inFlight = false;
    let controller: AbortController | undefined;
    const load = async () => {
      if (disposed || inFlight || session !== UserModule.token) return;
      inFlight = true;
      controller = new AbortController();
      try {
        const status = await getDeviceStatus({ signal: controller.signal });
        if (!disposed && session === UserModule.token) setResult({ session, status });
      } catch (error) {
        if (!disposed && session === UserModule.token)
          setResult({ session, error: error instanceof Error ? error.message : '设备状态查询失败' });
      } finally {
        inFlight = false;
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 10000);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      controller?.abort();
    };
  }, [session]);
  return result?.session === session ? result : undefined;
}
