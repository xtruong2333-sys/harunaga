import { ref } from 'vue';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

const toasts = ref<ToastItem[]>([]);
let nextToastId = 1;

/**
 * Hiển thị thông báo nhanh ở góc dưới bên phải màn hình.
 */
export function showToast(message: string, type: ToastType = 'info', duration = 3200): void {
  const id = nextToastId++;
  toasts.value.push({ id, message, type });
  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      dismissToast(id);
    }, duration);
  }
}

export function dismissToast(id: number): void {
  toasts.value = toasts.value.filter((t) => t.id !== id);
}

export function useToast() {
  return {
    toasts,
    showToast,
    dismissToast,
  };
}
