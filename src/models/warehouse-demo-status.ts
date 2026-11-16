import { useState } from 'react';

export default function useWarehouseDemoStatus() {
  const [status, setStatus] = useState({ outerBusy: false, innerBusy: false, cameraBusy: false });
  return { status, setStatus };
}
