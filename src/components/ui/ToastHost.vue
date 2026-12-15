<template>
  <teleport to="body">
    <div class="em-toast-container" aria-live="polite" aria-atomic="true">
      <transition-group name="em-toast">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="em-toast"
          role="status"
          @click="dismissToast(toast.id)"
        >
          <span class="em-toast__icon" :class="`em-toast__icon--${toast.type}`" aria-hidden="true">
            <svg v-if="toast.type === 'success'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
            </svg>
            <svg v-else-if="toast.type === 'warning'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v4m0 4h.01" />
            </svg>
            <svg v-else-if="toast.type === 'error'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </span>
          <span class="em-toast__msg">{{ toast.message }}</span>
        </div>
      </transition-group>
    </div>
  </teleport>
</template>

<script setup lang="ts">
import { useToast } from '@/composables/useToast';

const { toasts, dismissToast } = useToast();
</script>

<style scoped>
.em-toast-container {
  position: fixed;
  bottom: 20px;
  right: 20px;
  z-index: 80;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 380px;
  width: calc(100vw - 32px);
  pointer-events: none;
}

.em-toast {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 12px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  box-shadow: var(--em-shadow-lg);
  color: var(--em-text);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.em-toast__icon {
  width: 20px;
  height: 20px;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.em-toast__icon svg {
  width: 13px;
  height: 13px;
}

.em-toast__icon--success {
  background: rgba(16, 185, 129, 0.15);
  color: #10B981;
}

.em-toast__icon--info {
  background: rgba(59, 130, 246, 0.15);
  color: #3B82F6;
}

.em-toast__icon--warning {
  background: rgba(245, 158, 11, 0.15);
  color: #F59E0B;
}

.em-toast__icon--error {
  background: rgba(244, 63, 94, 0.15);
  color: #F43F5E;
}

.em-toast__msg {
  line-height: 1.4;
}

.em-toast-enter-active,
.em-toast-leave-active {
  transition: opacity 220ms ease, transform 220ms var(--ease-out-expo, cubic-bezier(0.16, 1, 0.3, 1));
}

.em-toast-enter-from,
.em-toast-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
