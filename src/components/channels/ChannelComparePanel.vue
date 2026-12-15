<template>
  <div class="cc-panel">
    <!-- Channel Selector + Time Window Bar -->
    <div class="cc-toolbar">
      <div class="cc-slots">
        <div
          v-for="ch in selectedChannels"
          :key="ch.id"
          class="cc-slot-chip"
        >
          <img v-if="ch.avatarUrl" :src="ch.avatarUrl" :alt="ch.name" class="cc-slot-avatar" />
          <div v-else class="cc-slot-fallback">{{ getInitials(ch.name) }}</div>
          <span class="cc-slot-name">{{ ch.name }}</span>
          <button
            type="button"
            class="cc-slot-remove"
            :aria-label="`Bỏ ${ch.name}`"
            @click="removeChannel(ch.id)"
          >
            ✕
          </button>
        </div>

        <select
          v-if="selectedChannelIds.length < 4 && remainingChannels.length > 0"
          v-model="pickerSelection"
          class="cc-select"
          aria-label="Chọn thêm kênh để so sánh"
          @change="onPickChannel"
        >
          <option value="">+ Chọn kênh ({{ selectedChannelIds.length }}/4)</option>
          <option v-for="opt in remainingChannels" :key="opt.id" :value="opt.id">
            {{ opt.name }}{{ opt.handle ? ` (${opt.handle})` : '' }}
          </option>
        </select>
      </div>

      <div class="cc-actions">
        <div class="cc-window-group" role="group" aria-label="Khoảng thời gian">
          <button
            v-for="win in timeWindows"
            :key="win.id"
            type="button"
            class="cc-win-btn"
            :class="{ 'is-active': timeWindow === win.id }"
            @click="setTimeWindow(win.id)"
          >
            {{ win.label }}
          </button>
        </div>

        <button
          type="button"
          class="cc-refresh-btn"
          :disabled="loading"
          title="Tải lại dữ liệu so sánh"
          @click="loadComparisonData"
        >
          <svg :class="{ 'em-spin': loading }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
      </div>
    </div>

    <!-- Error -->
    <div v-if="error" class="cc-empty-card">
      <div class="cc-error-title">Không thể tải dữ liệu so sánh</div>
      <div class="cc-empty-desc">{{ error }}</div>
      <button type="button" class="cc-btn" @click="loadComparisonData">Thử lại</button>
    </div>

    <!-- Skeleton -->
    <div v-else-if="loading && !comparisonData" class="cc-stack">
      <div class="cc-kpi-grid">
        <div v-for="n in 4" :key="n" class="cc-skel cc-skel--kpi skeleton-shimmer"></div>
      </div>
      <div class="cc-skel cc-skel--panel skeleton-shimmer"></div>
    </div>

    <!-- Empty (< 2 channels) -->
    <div v-else-if="selectedChannelIds.length < 2" class="cc-empty-card">
      <div class="cc-empty-title">
        {{ selectedChannelIds.length === 0 ? 'Chọn ít nhất 2 kênh để bắt đầu so sánh' : 'Chọn thêm 1 kênh nữa để đối chiếu trực tiếp' }}
      </div>
      <div class="cc-empty-desc">
        Đặt dữ liệu thực tế của 2–4 kênh cạnh nhau để đối chiếu Max VPH, VPH trung bình, nhịp đăng bài và video nổi bật.
      </div>
      <button
        v-if="allComparableChannels.length >= 2 && selectedChannelIds.length === 0"
        type="button"
        class="cc-btn"
        @click="quickSelectTopChannels"
      >
        Chọn nhanh {{ Math.min(3, allComparableChannels.length) }} kênh đầu tiên
      </button>
    </div>

    <!-- Active Comparison -->
    <div v-else-if="comparisonData" class="cc-stack">
      <!-- 4 KPI Cards -->
      <div class="cc-kpi-grid tabular-nums">
        <div class="cc-kpi-card">
          <div class="cc-kpi-label">Kênh đối chiếu</div>
          <div class="cc-kpi-val font-display">{{ comparisonData.channels.length }}</div>
          <div class="cc-kpi-sub">Tối đa 4 kênh</div>
        </div>
        <div class="cc-kpi-card">
          <div class="cc-kpi-label">Video trong cửa sổ</div>
          <div class="cc-kpi-val font-display">{{ totalVideosInWindow.toLocaleString('vi-VN') }}</div>
          <div class="cc-kpi-sub">Phạm vi {{ TIME_WINDOW_LABELS[timeWindow] }}</div>
        </div>
        <div class="cc-kpi-card">
          <div class="cc-kpi-label">Max VPH toàn nhóm</div>
          <div class="cc-kpi-val font-display cc-text-rose">
            {{ groupMaxVph !== null ? `${groupMaxVph.toLocaleString('vi-VN')}` : '—' }}
          </div>
          <div class="cc-kpi-sub">Video tăng trưởng mạnh nhất</div>
        </div>
        <div class="cc-kpi-card">
          <div class="cc-kpi-label">Video đang tăng</div>
          <div class="cc-kpi-val font-display cc-text-emerald">{{ totalRisingInGroup }}</div>
          <div class="cc-kpi-sub">VPH đo được &gt; 0</div>
        </div>
      </div>

      <!-- Horizontal VPH Bars -->
      <div class="cc-card">
        <div class="cc-card-head">
          <div>
            <h3 class="cc-card-title font-display">So Sánh Hiệu Suất VPH Đỉnh & Trung Bình</h3>
            <p class="cc-card-sub">Đối chiếu tốc độ tăng trưởng thực tế giữa các kênh đã chọn.</p>
          </div>
        </div>
        <div class="cc-bars-list">
          <div v-for="ch in sortedByMaxVph" :key="ch.id" class="cc-bar-row">
            <div class="cc-bar-meta tabular-nums">
              <div class="cc-bar-name">
                <span class="cc-color-dot" :style="{ background: ch.color }"></span>
                <router-link :to="`/kenh-theo-doi/${ch.id}`" class="cc-chan-link">{{ ch.name }}</router-link>
                <span class="cc-bar-slot">
                  ({{ ch.publishing.mostCommonWeekday || '—' }} • {{ ch.publishing.commonHourWindow || '—' }})
                </span>
              </div>
              <div class="cc-bar-nums">
                <span class="cc-text-rose">Max: <b>{{ formatNum(ch.metrics.maxVph) }}</b> VPH</span>
                <span class="cc-muted">• TB: {{ formatNum(ch.metrics.avgMeasuredVph) }}</span>
              </div>
            </div>
            <div class="cc-bar-track">
              <div
                class="cc-bar-fill"
                :style="{ width: `${getMaxVphPct(ch.metrics.maxVph)}%`, background: ch.color }"
              ></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Detailed Comparison Table -->
      <div class="cc-table-card">
        <div class="cc-table-head">Bảng Đối Chiếu Chi Tiết</div>
        <div class="cc-table-scroll">
          <table class="cc-table tabular-nums">
            <thead>
              <tr>
                <th>Kênh</th>
                <th class="text-right">Video</th>
                <th class="text-right">Đang tăng</th>
                <th class="text-right">Max VPH</th>
                <th class="text-right">VPH TB</th>
                <th class="text-right">Bài 7d / 30d</th>
                <th class="text-right">Nhịp đăng</th>
                <th>Khung giờ</th>
                <th class="text-right">Quét gần nhất</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="ch in comparisonData.channels" :key="ch.id">
                <td>
                  <router-link :to="`/kenh-theo-doi/${ch.id}`" class="cc-table-chan">
                    <span class="cc-color-dot" :style="{ background: ch.color }"></span>
                    <div>
                      <div class="cc-table-chan-name">{{ ch.name }}</div>
                      <div class="cc-table-chan-handle">{{ ch.handle || ch.statusLabel }}</div>
                    </div>
                  </router-link>
                </td>
                <td class="text-right">{{ ch.metrics.videoCount }}</td>
                <td class="text-right cc-text-emerald">{{ ch.metrics.risingVideoCount }}</td>
                <td class="text-right cc-text-rose cc-bold">{{ formatNum(ch.metrics.maxVph) }}</td>
                <td class="text-right">{{ formatNum(ch.metrics.avgMeasuredVph) }}</td>
                <td class="text-right">{{ ch.publishing.publishedLast7d }} / {{ ch.publishing.publishedLast30d }}</td>
                <td class="text-right">
                  {{ ch.publishing.avgDaysBetweenPosts !== null ? `${ch.publishing.avgDaysBetweenPosts} ngày/bài` : '—' }}
                </td>
                <td>
                  {{ ch.publishing.mostCommonWeekday || '—' }} • {{ ch.publishing.commonHourWindow || '—' }}
                </td>
                <td class="text-right cc-muted">{{ ch.relativeScanTime }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Top Video Signals Per Channel -->
      <div class="cc-signals-grid">
        <div v-for="ch in comparisonData.channels" :key="ch.id" class="cc-card">
          <div class="cc-sig-head">
            <div class="cc-bar-name">
              <span class="cc-color-dot" :style="{ background: ch.color }"></span>
              <span class="cc-sig-chan">{{ ch.name }}</span>
            </div>
            <span class="cc-muted tabular-nums">Top {{ ch.topVideos.length }} video</span>
          </div>
          <div v-if="ch.topVideos.length === 0" class="cc-sig-empty">
            Chưa có video trong khoảng thời gian này.
          </div>
          <div v-else class="cc-sig-list">
            <router-link
              v-for="v in ch.topVideos.slice(0, 3)"
              :key="v.id"
              :to="{ path: '/san-video', query: { video: v.id, drawer: 'vph' } }"
              class="cc-sig-item"
            >
              <div class="cc-sig-title">{{ v.title }}</div>
              <div class="cc-sig-meta tabular-nums">
                <span class="cc-text-rose">{{ v.latestMeasuredVph !== null ? `${formatNum(v.latestMeasuredVph)} VPH` : 'Chờ đo' }}</span>
                <span>• {{ v.relativePublishedAt }}</span>
              </div>
            </router-link>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { channelComparisonService } from '@/services/channel-comparison-service';
import {
  TIME_WINDOW_LABELS,
  type ComparisonTimeWindow,
  type ComparableChannelOption,
  type ChannelComparisonData,
} from '@/types/channel-comparison';

const STORAGE_CHANNELS_KEY = 'bbdt_compare_channel_ids';
const STORAGE_TIME_WINDOW_KEY = 'bbdt_compare_time_window';

const timeWindows: Array<{ id: ComparisonTimeWindow; label: string }> = [
  { id: '24h', label: '24h' },
  { id: '3d', label: '3 ngày' },
  { id: '7d', label: '7 ngày' },
  { id: '30d', label: '30 ngày' },
  { id: 'all', label: 'Tất cả' },
];

const loading = ref(false);
const error = ref<string | null>(null);
const allComparableChannels = ref<ComparableChannelOption[]>([]);
const selectedChannelIds = ref<string[]>([]);
const timeWindow = ref<ComparisonTimeWindow>('7d');
const comparisonData = ref<ChannelComparisonData | null>(null);
const pickerSelection = ref('');

const selectedChannels = computed(() =>
  selectedChannelIds.value
    .map((id) => allComparableChannels.value.find((c) => c.id === id))
    .filter((c): c is ComparableChannelOption => Boolean(c))
);

const remainingChannels = computed(() =>
  allComparableChannels.value.filter((c) => !selectedChannelIds.value.includes(c.id))
);

const totalVideosInWindow = computed(() => {
  if (!comparisonData.value) return 0;
  return comparisonData.value.channels.reduce((sum, ch) => sum + ch.metrics.videoCount, 0);
});

const groupMaxVph = computed(() => {
  if (!comparisonData.value) return null;
  const vphs = comparisonData.value.channels
    .map((ch) => ch.metrics.maxVph)
    .filter((v): v is number => v !== null && v > 0);
  return vphs.length > 0 ? Math.max(...vphs) : null;
});

const totalRisingInGroup = computed(() => {
  if (!comparisonData.value) return 0;
  return comparisonData.value.channels.reduce((sum, ch) => sum + ch.metrics.risingVideoCount, 0);
});

const sortedByMaxVph = computed(() => {
  if (!comparisonData.value) return [];
  return [...comparisonData.value.channels].sort(
    (a, b) => (b.metrics.maxVph ?? -1) - (a.metrics.maxVph ?? -1)
  );
});

function getMaxVphPct(vph: number | null): number {
  if (!vph || !groupMaxVph.value || groupMaxVph.value <= 0) return 0;
  return Math.max(4, Math.round((vph / groupMaxVph.value) * 100));
}

function onPickChannel() {
  if (!pickerSelection.value) return;
  addChannel(pickerSelection.value);
  pickerSelection.value = '';
}

function addChannel(id: string) {
  if (selectedChannelIds.value.length >= 4 || selectedChannelIds.value.includes(id)) return;
  selectedChannelIds.value.push(id);
  persistState();
  if (selectedChannelIds.value.length >= 2) loadComparisonData();
}

function removeChannel(id: string) {
  selectedChannelIds.value = selectedChannelIds.value.filter((cid) => cid !== id);
  persistState();
  if (selectedChannelIds.value.length >= 2) loadComparisonData();
  else comparisonData.value = null;
}

function setTimeWindow(win: ComparisonTimeWindow) {
  timeWindow.value = win;
  persistState();
  if (selectedChannelIds.value.length >= 2) loadComparisonData();
}

function quickSelectTopChannels() {
  selectedChannelIds.value = allComparableChannels.value.slice(0, 3).map((c) => c.id);
  persistState();
  loadComparisonData();
}

function persistState() {
  try {
    localStorage.setItem(STORAGE_CHANNELS_KEY, JSON.stringify(selectedChannelIds.value));
    localStorage.setItem(STORAGE_TIME_WINDOW_KEY, timeWindow.value);
  } catch {
    // Ignore
  }
}

async function loadComparisonData() {
  if (selectedChannelIds.value.length < 2) {
    comparisonData.value = null;
    return;
  }
  loading.value = true;
  error.value = null;
  try {
    comparisonData.value = await channelComparisonService.fetchChannelComparison(
      selectedChannelIds.value,
      timeWindow.value
    );
  } catch (err: any) {
    error.value = err?.message || 'Không thể tải dữ liệu So Sánh Kênh.';
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  try {
    const savedWin = localStorage.getItem(STORAGE_TIME_WINDOW_KEY);
    if (savedWin && ['24h', '3d', '7d', '30d', 'all'].includes(savedWin)) {
      timeWindow.value = savedWin as ComparisonTimeWindow;
    }
  } catch {}

  loading.value = true;
  try {
    allComparableChannels.value = await channelComparisonService.fetchComparableChannels();
    try {
      const savedIds = JSON.parse(localStorage.getItem(STORAGE_CHANNELS_KEY) || '[]');
      if (Array.isArray(savedIds)) {
        const validIds = savedIds.filter((id) =>
          allComparableChannels.value.some((c) => c.id === id)
        );
        selectedChannelIds.value = validIds.slice(0, 4);
      }
    } catch {}

    if (selectedChannelIds.value.length === 0 && allComparableChannels.value.length >= 2) {
      selectedChannelIds.value = allComparableChannels.value.slice(0, 3).map((c) => c.id);
    }

    if (selectedChannelIds.value.length >= 2) {
      await loadComparisonData();
    }
  } catch (err: any) {
    error.value = err?.message || 'Không thể tải danh sách kênh so sánh.';
  } finally {
    loading.value = false;
  }
});

function formatNum(val: number | null): string {
  if (val === null || val === undefined) return '—';
  return Math.round(val).toLocaleString('vi-VN');
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
</script>

<style scoped>
.cc-panel {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.cc-stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.cc-toolbar {
  padding: 14px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (min-width: 1024px) {
  .cc-toolbar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.cc-slots {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.cc-slot-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px 5px 6px;
  border-radius: 9999px;
  background: var(--em-surface-elevated);
  border: 1px solid var(--em-border);
  font-size: 12px;
  font-weight: 600;
}

.cc-slot-avatar,
.cc-slot-fallback {
  width: 22px;
  height: 22px;
  border-radius: 9999px;
  flex-shrink: 0;
}

.cc-slot-avatar {
  object-fit: cover;
}

.cc-slot-fallback {
  background: linear-gradient(135deg, #F43F5E, #F97316);
  color: #FFFFFF;
  font-size: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cc-slot-name {
  max-width: 150px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cc-slot-remove {
  border: none;
  background: transparent;
  color: var(--em-text-muted);
  cursor: pointer;
  font-size: 11px;
  padding: 2px;
}

.cc-slot-remove:hover {
  color: var(--em-accent-rose);
}

.cc-select {
  padding: 6px 10px;
  border-radius: 10px;
  border: 1px solid var(--em-border);
  background: var(--em-bg);
  color: var(--em-text);
  font-size: 12px;
  font-weight: 500;
}

.cc-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cc-window-group {
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
}

.cc-win-btn {
  padding: 5px 10px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--em-text-muted);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.cc-win-btn.is-active {
  background: var(--em-surface-elevated);
  color: var(--em-text);
}

.cc-refresh-btn {
  padding: 7px;
  border-radius: 10px;
  border: 1px solid var(--em-border);
  background: var(--em-bg);
  color: var(--em-text-muted);
  cursor: pointer;
  display: inline-flex;
}

.cc-refresh-btn svg {
  width: 15px;
  height: 15px;
}

.cc-kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}

@media (min-width: 1024px) {
  .cc-kpi-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}

.cc-kpi-card {
  padding: 16px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
}

.cc-kpi-label {
  font-size: 12px;
  color: var(--em-text-muted);
}

.cc-kpi-val {
  margin-top: 6px;
  font-size: 26px;
  font-weight: 700;
}

.cc-kpi-sub {
  margin-top: 4px;
  font-size: 11px;
  color: var(--em-text-muted);
}

.cc-card {
  padding: 18px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
}

.cc-card-title {
  font-size: 15px;
  font-weight: 700;
}

.cc-card-sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--em-text-muted);
}

.cc-bars-list {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.cc-bar-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cc-bar-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}

.cc-bar-name {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cc-color-dot {
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  flex-shrink: 0;
}

.cc-chan-link {
  font-weight: 600;
  color: var(--em-text);
  text-decoration: none;
}

.cc-chan-link:hover {
  color: var(--em-accent-rose);
}

.cc-bar-slot {
  color: var(--em-text-muted);
}

.cc-bar-nums {
  display: flex;
  gap: 6px;
}

.cc-bar-track {
  width: 100%;
  height: 9px;
  border-radius: 9999px;
  background: var(--em-surface-elevated);
  overflow: hidden;
}

.cc-bar-fill {
  height: 100%;
  border-radius: 9999px;
  transition: width 320ms ease;
}

.cc-table-card {
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  overflow: hidden;
}

.cc-table-head {
  padding: 12px 16px;
  font-size: 13px;
  font-weight: 700;
  border-bottom: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
}

.cc-table-scroll {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.cc-table {
  width: 100%;
  min-width: 680px;
  border-collapse: collapse;
  font-size: 12px;
  text-align: left;
}

.cc-table th {
  padding: 10px 12px;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.cc-table td {
  padding: 11px 12px;
}

.cc-table-chan {
  display: flex;
  align-items: center;
  gap: 8px;
  text-decoration: none;
  color: inherit;
}

.cc-table-chan-name {
  font-weight: 600;
}

.cc-table-chan-handle {
  font-size: 11px;
  color: var(--em-text-muted);
}

.cc-signals-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
}

@media (min-width: 768px) {
  .cc-signals-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

.cc-sig-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  font-size: 13px;
}

.cc-sig-chan {
  font-weight: 700;
}

.cc-sig-empty {
  font-size: 12px;
  color: var(--em-text-muted);
}

.cc-sig-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cc-sig-item {
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
  text-decoration: none;
  color: inherit;
  transition: border-color 150ms ease;
}

.cc-sig-item:hover {
  border-color: var(--em-border-strong);
}

.cc-sig-title {
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.cc-sig-meta {
  margin-top: 4px;
  font-size: 11px;
  color: var(--em-text-muted);
  display: flex;
  gap: 6px;
}

.cc-empty-card {
  padding: 48px 20px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px dashed var(--em-border-strong);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.cc-empty-title,
.cc-error-title {
  font-size: 15px;
  font-weight: 700;
}

.cc-error-title {
  color: var(--em-accent-rose);
}

.cc-empty-desc {
  font-size: 12px;
  color: var(--em-text-muted);
  max-width: 440px;
}

.cc-btn {
  margin-top: 8px;
  padding: 8px 16px;
  border-radius: 10px;
  border: none;
  background: var(--em-cta-bg);
  color: var(--em-cta-text);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.cc-skel {
  border-radius: 16px;
}

.cc-skel--kpi {
  height: 92px;
}

.cc-skel--panel {
  height: 260px;
}

.cc-text-rose {
  color: var(--em-accent-rose);
}

.cc-text-emerald {
  color: var(--em-accent-emerald);
}

.cc-muted {
  color: var(--em-text-muted);
}

.cc-bold {
  font-weight: 700;
}

.text-right {
  text-align: right;
}

.em-spin {
  animation: em-spin-kf 0.9s linear infinite;
}

@keyframes em-spin-kf {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
