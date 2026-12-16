<template>
  <dialog
    ref="dialogRef"
    class="cmd-dialog"
    closedby="any"
    aria-labelledby="cmd-dialog-label"
    @close="onNativeClose"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
  >
    <div class="cmd-panel">
      <div class="cmd-header">
        <svg class="cmd-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <label id="cmd-dialog-label" class="sr-only" for="cmd-quick-search-input">
          Tìm nhanh video đối thủ hoặc kênh
        </label>
        <input
          id="cmd-quick-search-input"
          ref="inputRef"
          v-model="query"
          type="text"
          class="cmd-input"
          placeholder="Tìm nhanh video đối thủ, kênh hoặc từ khóa..."
          autocomplete="off"
        />
        <button type="button" class="cmd-esc-btn" @click="close">ESC</button>
      </div>

      <div class="cmd-results">
        <div v-if="loading && videos.length === 0 && channels.length === 0" class="cmd-empty">
          Đang tải dữ liệu tìm kiếm từ Supabase...
        </div>

        <div v-else-if="matchedVideos.length === 0 && matchedChannels.length === 0" class="cmd-empty">
          Không tìm thấy kết quả{{ query.trim() ? ` cho "${query.trim()}"` : '' }}
        </div>

        <template v-else>
          <div v-if="matchedVideos.length > 0" class="cmd-group">
            <div class="cmd-group-title">Video đối thủ</div>
            <button
              v-for="v in matchedVideos"
              :key="v.id"
              type="button"
              class="cmd-item"
              @click="selectVideo(v.id)"
            >
              <div class="cmd-item-main">
                <div class="cmd-item-title">{{ v.title }}</div>
                <div class="cmd-item-sub">
                  {{ v.channelName }} • {{ formatRelativeTime(v.publishedAt) }}
                </div>
              </div>
              <span class="cmd-item-vph tabular-nums">
                {{ v.latestMeasuredVph !== null ? `${formatVph(v.latestMeasuredVph)} VPH` : 'Chờ đo' }}
              </span>
            </button>
          </div>

          <div v-if="matchedChannels.length > 0" class="cmd-group">
            <div class="cmd-group-title">Kênh đối thủ</div>
            <button
              v-for="c in matchedChannels"
              :key="c.id"
              type="button"
              class="cmd-item"
              @click="selectChannel(c.id)"
            >
              <div class="cmd-channel-left">
                <img
                  v-if="c.avatarUrl"
                  :src="c.avatarUrl"
                  :alt="c.name"
                  class="cmd-channel-avatar"
                />
                <div v-else class="cmd-channel-fallback">
                  {{ getInitials(c.name) }}
                </div>
                <div class="cmd-item-main">
                  <div class="cmd-item-title">{{ c.name }}</div>
                  <div class="cmd-item-sub">{{ c.handle || 'YouTube Channel' }}</div>
                </div>
              </div>
              <span class="cmd-item-action">Xem kênh →</span>
            </button>
          </div>
        </template>
      </div>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { getSupabase, isSupabaseConfigured } from '@/services/supabase';
import { decodeHtmlEntities } from '@/utils/html-entities';

interface SearchVideoItem {
  id: string;
  title: string;
  channelName: string;
  publishedAt: string | null;
  latestMeasuredVph: number | null;
}

interface SearchChannelItem {
  id: string;
  name: string;
  handle: string | null;
  avatarUrl: string | null;
}

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
}>();

const router = useRouter();
const dialogRef = ref<HTMLDialogElement | null>(null);
const inputRef = ref<HTMLInputElement | null>(null);
const query = ref('');
const loading = ref(false);
const videos = ref<SearchVideoItem[]>([]);
const channels = ref<SearchChannelItem[]>([]);
let lastLoadedAt = 0;
let pressedOutside = false;

const matchedVideos = computed(() => {
  const q = query.value.trim().toLowerCase();
  const list = q
    ? videos.value.filter(
        (v) => v.title.toLowerCase().includes(q) || v.channelName.toLowerCase().includes(q)
      )
    : videos.value;
  return list.slice(0, 6);
});

const matchedChannels = computed(() => {
  const q = query.value.trim().toLowerCase();
  const list = q
    ? channels.value.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.handle && c.handle.toLowerCase().includes(q))
      )
    : channels.value;
  return list.slice(0, 4);
});

async function ensureSearchData() {
  if (!isSupabaseConfigured()) return;
  if (Date.now() - lastLoadedAt < 60_000 && (videos.value.length > 0 || channels.value.length > 0)) {
    return;
  }

  const supabase = getSupabase();
  if (!supabase) return;

  loading.value = true;
  try {
    const [channelsRes, videosRes] = await Promise.all([
      supabase
        .from('channels')
        .select('id, name, handle, avatar_url')
        .neq('status', 'archived')
        .order('name', { ascending: true })
        .limit(100),
      supabase
        .from('videos')
        .select('id, title, published_at, latest_measured_vph, channels(name)')
        .order('latest_measured_vph', { ascending: false, nullsFirst: false })
        .limit(120),
    ]);

    if (!channelsRes.error && channelsRes.data) {
      channels.value = channelsRes.data.map((c: any) => ({
        id: c.id,
        name: decodeHtmlEntities(c.name) || 'Kênh chưa rõ',
        handle: c.handle || null,
        avatarUrl: c.avatar_url || null,
      }));
    }

    if (!videosRes.error && videosRes.data) {
      videos.value = videosRes.data.map((v: any) => ({
        id: v.id,
        title: decodeHtmlEntities(v.title) || 'Video không tiêu đề',
        channelName: decodeHtmlEntities(v.channels?.name) || 'Kênh đối thủ',
        publishedAt: v.published_at || null,
        latestMeasuredVph:
          v.latest_measured_vph !== null && v.latest_measured_vph !== undefined
            ? Number(v.latest_measured_vph)
            : null,
      }));
    }
    lastLoadedAt = Date.now();
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.modelValue,
  async (open) => {
    const dialog = dialogRef.value;
    if (!dialog) return;

    if (open) {
      query.value = '';
      if (!dialog.open) {
        dialog.showModal();
      }
      ensureSearchData();
      await nextTick();
      inputRef.value?.focus();
    } else if (dialog.open) {
      dialog.close();
    }
  }
);

function close() {
  emit('update:modelValue', false);
}

function onNativeClose() {
  if (props.modelValue) {
    emit('update:modelValue', false);
  }
}

function isOutsideDialog(e: PointerEvent, dialog: HTMLDialogElement): boolean {
  const r = dialog.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}

function onPointerDown(e: PointerEvent) {
  const dialog = dialogRef.value;
  if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
  pressedOutside = isOutsideDialog(e, dialog);
}

function onPointerUp(e: PointerEvent) {
  const dialog = dialogRef.value;
  if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
  if (pressedOutside && isOutsideDialog(e, dialog)) {
    close();
  }
  pressedOutside = false;
}

function selectVideo(id: string) {
  close();
  router.push({ path: '/san-video', query: { video: id, drawer: 'vph' } });
}

function selectChannel(id: string) {
  close();
  router.push(`/kenh-theo-doi/${id}`);
}

function formatVph(vph: number): string {
  if (vph >= 1000000) return `${(vph / 1000000).toFixed(1).replace('.0', '')}M`;
  if (vph >= 1000) return `${(vph / 1000).toFixed(1).replace('.0', '')}K`;
  return String(Math.round(vph));
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Chưa rõ';
  const diffMs = Date.now() - new Date(iso).getTime();
  if (isNaN(diffMs) || diffMs < 0) return 'Vừa đăng';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  return `${days} ngày trước`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
</script>

<style scoped>
.cmd-dialog {
  margin: 12vh auto auto;
  padding: 0;
  border: 1px solid var(--em-border);
  border-radius: 16px;
  background: var(--em-surface);
  color: var(--em-text);
  width: min(580px, calc(100vw - 32px));
  max-width: none;
  box-shadow: var(--em-shadow-lg);
  overflow: hidden;
}

.cmd-dialog::backdrop {
  background: rgba(0, 0, 0, 0.65);
  backdrop-filter: blur(4px);
}

.cmd-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--em-border);
}

.cmd-search-icon {
  width: 16px;
  height: 16px;
  color: var(--em-text-muted);
  flex-shrink: 0;
}

.cmd-input {
  width: 100%;
  background: transparent;
  border: none;
  outline: none;
  color: var(--em-text);
  font-size: 14px;
}

.cmd-input::placeholder {
  color: var(--em-text-muted);
}

.cmd-esc-btn {
  padding: 3px 7px;
  border-radius: 6px;
  border: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
  color: var(--em-text-muted);
  font-size: 10px;
  font-weight: 600;
  cursor: pointer;
}

.cmd-results {
  max-height: 340px;
  overflow-y: auto;
  padding: 8px;
}

.cmd-empty {
  padding: 32px 16px;
  text-align: center;
  font-size: 12px;
  color: var(--em-text-muted);
}

.cmd-group + .cmd-group {
  margin-top: 8px;
}

.cmd-group-title {
  padding: 6px 10px 4px;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--em-text-muted);
}

.cmd-item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 12px;
  border-radius: 12px;
  border: none;
  background: transparent;
  color: var(--em-text);
  text-align: left;
  cursor: pointer;
  transition: background-color 140ms ease;
}

.cmd-item:hover {
  background: var(--em-surface-elevated);
}

.cmd-item-main {
  min-width: 0;
  flex: 1;
}

.cmd-item-title {
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cmd-item-sub {
  font-size: 11px;
  color: var(--em-text-muted);
  margin-top: 2px;
}

.cmd-item-vph {
  font-size: 12px;
  font-weight: 700;
  color: var(--em-accent-rose);
  flex-shrink: 0;
}

.cmd-channel-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}

.cmd-channel-avatar,
.cmd-channel-fallback {
  width: 26px;
  height: 26px;
  border-radius: 9999px;
  flex-shrink: 0;
}

.cmd-channel-avatar {
  object-fit: cover;
}

.cmd-channel-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #F43F5E, #F97316);
  color: #FFFFFF;
  font-size: 10px;
  font-weight: 700;
}

.cmd-item-action {
  font-size: 11px;
  color: var(--em-text-muted);
  flex-shrink: 0;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
