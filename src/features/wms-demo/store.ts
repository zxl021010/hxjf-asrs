import { useEffect, useSyncExternalStore } from 'react';
import { createState, tick } from './operations';
import type { State } from './types';
let state = createState();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const getState = () => state;
export function update(reducer: (current: State) => State) {
  const next = reducer(state);
  if (next === state) return;
  state = next;
  listeners.forEach((listener) => listener());
}
export const resetDemo = () => update(createState);
export const useWmsDemo = () => useSyncExternalStore(subscribe, getState, getState);
export function DemoRuntime() {
  useEffect(() => {
    const timer = window.setInterval(() => update(tick), 200);
    return () => window.clearInterval(timer);
  }, []);
  return null;
}
