<template>
  <AppModal
    :model-value="modelValue"
    title="Chỉnh Sửa Mục Sản Xuất"
    description="Cập nhật tiêu đề dự kiến, mức ưu tiên, ghi chú hoặc liên kết bài đăng."
    max-width="540px"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <!-- Modal Error Banner (Non-auth validation errors) -->
    <div v-if="modalError" class="modal-error-banner" role="alert">
      <AppIcon name="alert" :size="16" />
      <span>{{ modalError }}</span>
    </div>

    <form v-if="item" class="edit-form" @submit.prevent="handleSubmit">
      <!-- Source Video Info Card (Read-only reference) -->
      <div v-if="item.sourceVideo" class="source-ref-card">
        <span class="source-ref-badge">Video nguồn đối thủ</span>
        <div class="source-ref-title">{{ item.sourceVideo.title }}</div>
        <div class="source-ref-channel">{{ item.sourceVideo.channelName }}</div>
      </div>

      <!-- Working Title -->
      <div class="form-group">
        <label for="edit-working-title" class="form-label">Tiêu đề dự kiến</label>
        <input
          id="edit-working-title"
          v-model="formWorkingTitle"
          type="text"
          class="form-input"
          maxlength="200"
          placeholder="Nhập tiêu đề triển khai cho video của bạn..."
          :disabled="isSaving"
        />
      </div>

      <!-- Priority -->
      <div class="form-group">
        <label for="edit-priority" class="form-label">Mức độ ưu tiên</label>
        <select
          id="edit-priority"
          v-model="formPriority"
          class="form-select"
          :disabled="isSaving"
        >
          <option value="high">Cao — Cần triển khai sớm</option>
          <option value="normal">Bình thường — Theo kế hoạch</option>
          <option value="low">Thấp — Ý tưởng dự phòng</option>
        </select>
      </div>

      <!-- Published URL -->
      <div class="form-group">
        <label for="edit-published-url" class="form-label">
          Link video YouTube của bạn
          <span class="label-hint">(Hỗ trợ watch?v=, youtu.be/, /shorts/)</span>
        </label>
        <input
          id="edit-published-url"
          ref="publishedUrlInputRef"
          v-model="formPublishedUrl"
          type="url"
          class="form-input"
          placeholder="https://www.youtube.com/watch?v=... hoặc https://youtu.be/..."
          :disabled="isSaving"
        />
        <div v-if="detectedYoutubeId" class="yt-id-hint yt-id-hint--ok tabular-nums">
          ✓ Đã nhận diện Video ID: <code>{{ detectedYoutubeId }}</code>
        </div>
        <div v-else-if="formPublishedUrl.trim().length > 0" class="yt-id-hint yt-id-hint--warn">
          Chưa tách được Video ID YouTube chuẩn (watch?v=, youtu.be/, /shorts/).
        </div>
      </div>

      <!-- Current Published Metrics Summary (if synced) -->
      <div
        v-if="item.publishedViews !== null && item.publishedViews !== undefined"
        class="published-metrics-box tabular-nums"
      >
        <div class="published-metrics-head">
          <span>Chỉ số thực tế video của bạn</span>
          <a
            v-if="item.publishedUrl"
            :href="item.publishedUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="published-metrics-link"
          >
            Mở YouTube ↗
          </a>
        </div>
        <div v-if="item.publishedTitle" class="published-metrics-title">
          {{ item.publishedTitle }}
        </div>
        <div class="published-metrics-stats">
          <span><b>{{ item.publishedViews.toLocaleString('vi-VN') }}</b> lượt xem</span>
          <span v-if="item.publishedVph !== null && item.publishedVph !== undefined">
            • <b>{{ Math.round(item.publishedVph).toLocaleString('vi-VN') }}</b> VPH trung bình
          </span>
        </div>
      </div>

      <!-- Notes -->
      <div class="form-group">
        <div class="notes-label-row">
          <label for="edit-notes" class="form-label">Ghi chú kịch bản / gói YouTube Studio</label>
          <button
            v-if="formNotes.trim()"
            type="button"
            class="copy-notes-btn"
            @click="copyNotes"
          >
            {{ copiedNotes ? 'Đã chép' : 'Copy ghi chú' }}
          </button>
        </div>
        <textarea
          id="edit-notes"
          v-model="formNotes"
          class="form-textarea"
          rows="7"
          maxlength="5000"
          placeholder="Ghi lại góc nhìn khác biệt, dàn ý nội dung, mô tả/tags YouTube Studio, prompt Whisk..."
          :disabled="isSaving"
        ></textarea>
      </div>
    </form>

    <template #footer>
      <div class="modal-footer-actions">
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          :disabled="isSaving"
          @click="$emit('update:modelValue', false)"
        >
          Hủy
        </button>
        <button
          type="button"
          class="btn btn-primary btn-sm"
          :disabled="isSaving"
          @click="handleSubmit"
        >
          <AppIcon v-if="isSaving" name="refresh" :size="14" class="spin-anim" />
          <span>{{ isSaving ? 'Đang lưu...' : 'Lưu Thay Đổi' }}</span>
        </button>
      </div>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue';
import type { ProductionItem, ProductionPriority, ProductionUpdateInput } from '@/types/production';
import { extractYoutubeVideoId } from '@/services/production-service';
import AppModal from '@/components/ui/AppModal.vue';
import AppIcon from '@/components/ui/AppIcon.vue';

const props = defineProps<{
  modelValue: boolean;
  item: ProductionItem | null;
  isSaving: boolean;
  modalError: string | null;
  focusPublishedUrl?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void;
  (e: 'save', payload: ProductionUpdateInput): void;
}>();

const formWorkingTitle = ref('');
const formPriority = ref<ProductionPriority>('normal');
const formPublishedUrl = ref('');
const formNotes = ref('');
const copiedNotes = ref(false);
const publishedUrlInputRef = ref<HTMLInputElement | null>(null);

const detectedYoutubeId = computed(() => extractYoutubeVideoId(formPublishedUrl.value));

async function copyNotes() {
  if (!formNotes.value.trim()) return;
  try {
    await navigator.clipboard.writeText(formNotes.value);
    copiedNotes.value = true;
    setTimeout(() => {
      copiedNotes.value = false;
    }, 1800);
  } catch {
    // Ignore clipboard error
  }
}

watch(
  () => props.item,
  (newItem) => {
    if (newItem) {
      formWorkingTitle.value = newItem.workingTitle || '';
      formPriority.value = newItem.priority || 'normal';
      formPublishedUrl.value = newItem.publishedUrl || '';
      formNotes.value = newItem.notes || '';
    }
  },
  { immediate: true }
);

watch(
  () => [props.modelValue, props.focusPublishedUrl] as const,
  async ([isOpen, shouldFocus]) => {
    if (isOpen && shouldFocus) {
      await nextTick();
      publishedUrlInputRef.value?.focus();
    }
  }
);

function handleSubmit() {
  if (!props.item) return;

  // Snapshot payload BEFORE sending to parent / pending action
  const updateInput: ProductionUpdateInput = {
    id: props.item.id,
    workingTitle: formWorkingTitle.value.trim(),
    priority: formPriority.value,
    notes: formNotes.value.trim(),
    publishedUrl: formPublishedUrl.value.trim(),
  };

  emit('save', updateInput);
}
</script>

<style scoped>
.modal-error-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(239, 68, 68, 0.08);
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 0.8125rem;
  color: #dc2626;
  margin-bottom: 16px;
}

.edit-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.source-ref-card {
  background: var(--em-inset, var(--bg-inset, #f8fafc));
  border: 1px solid var(--em-border, var(--border, #e2e8f0));
  border-radius: 10px;
  padding: 10px 12px;
}

.source-ref-badge {
  font-size: 0.6875rem;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--em-accent-blue, #2563eb);
  letter-spacing: 0.03em;
  display: block;
  margin-bottom: 4px;
}

.source-ref-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--em-text, var(--text-primary, #0f1f35));
  line-height: 1.3;
}

.source-ref-channel {
  font-size: 0.75rem;
  color: var(--em-text-secondary, var(--text-secondary, #64748b));
  margin-top: 2px;
}

.yt-id-hint {
  font-size: 12px;
  line-height: 1.4;
}

.yt-id-hint--ok {
  color: var(--em-accent-emerald, #10b981);
}

.yt-id-hint--ok code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--em-accent-emerald-soft, rgba(16, 185, 129, 0.14));
}

.yt-id-hint--warn {
  color: var(--em-accent-amber, #f59e0b);
}

.published-metrics-box {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--em-accent-emerald-soft, rgba(16, 185, 129, 0.12));
  border: 1px solid rgba(16, 185, 129, 0.3);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.published-metrics-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--em-accent-emerald, #10b981);
}

.published-metrics-link {
  color: var(--em-accent-emerald, #10b981);
  text-decoration: none;
  text-transform: none;
}

.published-metrics-link:hover {
  text-decoration: underline;
}

.published-metrics-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--em-text, var(--text-primary, #0f1f35));
}

.published-metrics-stats {
  font-size: 12px;
  color: var(--em-text-secondary, var(--text-secondary, #64748b));
}

.published-metrics-stats b {
  color: var(--em-text, var(--text-primary, #0f1f35));
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-label {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-primary, #0f1f35);
}

.label-hint {
  font-weight: 400;
  color: var(--text-tertiary, #94a3b8);
}

.form-input,
.form-select,
.form-textarea {
  width: 100%;
  padding: 9px 12px;
  font-size: 0.875rem;
  color: var(--text-primary, #0f1f35);
  background: var(--surface, #ffffff);
  border: 1px solid var(--border, #cbd5e1);
  border-radius: 8px;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.form-input:focus,
.form-select:focus,
.form-textarea:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}

.form-textarea {
  resize: vertical;
  min-height: 150px;
  line-height: 1.5;
}

.notes-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.copy-notes-btn {
  padding: 3px 9px;
  border-radius: 7px;
  border: 1px solid var(--em-border, #27272A);
  background: var(--em-surface-elevated, #18181C);
  color: var(--em-text-secondary, #A1A1AA);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.copy-notes-btn:hover {
  color: var(--em-text, #F4F4F5);
  border-color: var(--em-border-strong, #3F3F46);
}

.modal-footer-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}
</style>
