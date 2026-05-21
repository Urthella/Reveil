/** Lightweight global toast queue. Used by the axios interceptor to surface
 * server-side hints (429 throttle, 503 maintenance) and by screens that want
 * to confirm a non-blocking action (copy to clipboard, etc.). */

export type ToastTone = 'info' | 'warning' | 'success';

export interface ToastEvent {
    id: number;
    message: string;
    tone: ToastTone;
}

let nextId = 1;
const listeners = new Set<(evt: ToastEvent) => void>();

export function showToast(message: string, tone: ToastTone = 'info'): void {
    const evt: ToastEvent = { id: nextId++, message, tone };
    listeners.forEach((cb) => cb(evt));
}

export function subscribeToasts(cb: (evt: ToastEvent) => void): () => void {
    listeners.add(cb);
    return () => { listeners.delete(cb); };
}
