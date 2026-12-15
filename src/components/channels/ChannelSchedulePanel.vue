<template>
  <div class="cs-panel">
    <!-- Filter Bar -->
    <div class="cs-toolbar">
      <div class="cs-filters">
        <div class="cs-range-group" role="group" aria-label="Phạm vi lịch đăng">
          <button
            v-for="r in ranges"
            :key="r.id"
            type="button"
            class="cs-range-btn"
            :class="{ 'is-active': filter.range === r.id }"
            @click="onRangeChange(r.id)"
          >
            {{ r.label }}
          </button>
        </div>

        <select
          v-model="filter.channelId"
          class="cs-select"
          aria-label="Lọc theo kênh"
        >
          <option :value="null">Tất cả kênh ({{ channelOptions.length }})</option>
          <option v-for="ch in channelOptions" :key="ch.id" :value="ch.id">
            {{ ch.name }}
          </option>
        </select>

        <button
          v-if="filter.weekday !== null"
          type="button"
          class="cs-weekday-chip"
          @click="filter.weekday = null"
        >
          Lọc: {{ WEEKDAY_NAMES[filter.weekday] }} ✕
        </button>
      </div>

      <div class="cs-actions">
        <span class="cs-tz-badge">Giờ Việt Nam • UTC+7</span>
        <button
          type="button"
          class="cs-refresh-btn"
          :disabled="loading"
          title="Tải lại lịch đăng"
          @click="loadData"
        >
          <svg :class="{ 'em-spin': loading }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
      </div>
    </div>

    <!-- Error -->
    <div v-if="error" class="cs-empty-card">
      <div class="cs-error-title">Không thể tải dữ liệu lịch đăng</div>
      <div class="cs-empty-desc">{{ error }}</div>
      <button type="button" class="cs-btn" @click="loadData">Thử lại</button>
    </div>

    <!-- Skeleton -->
    <div v-else-if="loading && allVideos.length === 0" class="cs-stack">
      <div class="cs-kpi-grid">
        <div v-for="n in 4" :key="n" class="cs-skel cs-skel--kpi skeleton-shimmer"></div>
      </div>
      <div class="cs-skel cs-skel--heatmap skeleton-shimmer"></div>
    </div>

    <!-- Empty -->
    <div v-else-if="filteredVideos.length === 0" class="cs-empty-card">
      <div class="cs-empty-title">Chưa có dữ liệu lịch đăng trong phạm vi này</div>
      <div class="cs-empty-desc">Thử mở rộng sang 90 ngày hoặc Tất cả để xem toàn bộ lịch sử xuất bản.</div>
      <button type="button" class="cs-btn" @click="resetFilters">Xem 90 ngày / Tất cả kênh</button>
    </div>

    <!-- Active Content -->
    <div v-else class="cs-stack">
      <!-- 4 KPI Cards -->
      <div class="cs-kpi-grid tabular-nums">
        <div class="cs-kpi-card">
          <div class="cs-kpi-label">Video xuất bản</div>
          <div class="cs-kpi-val font-display">{{ summary.totalVideos.toLocaleString('vi-VN') }}</div>
          <div class="cs-kpi-sub">Trong {{ currentRangeLabel }}</div>
        </div>
        <div class="cs-kpi-card">
          <div class="cs-kpi-label">Kênh có bài mới</div>
          <div class="cs-kpi-val font-display">{{ summary.totalChannels }}</div>
          <div class="cs-kpi-sub">Trung bình {{ summary.avgVideosPerDay !== null ? `${summary.avgVideosPerDay} bài/ngày` : '—' }}</div>
        </div>
        <div class="cs-kpi-card">
          <div class="cs-kpi-label">Ngày cao điểm</div>
          <div class="cs-kpi-val font-display cs-text-rose">{{ peakWeekdayInfo.name }}</div>
          <div class="cs-kpi-sub">{{ peakWeekdayInfo.count }} video ({{ peakWeekdayInfo.pct }}%)</div>
        </div>
        <div class="cs-kpi-card">
          <div class="cs-kpi-label">Khung giờ vàng</div>
          <div class="cs-kpi-val font-display cs-text-emerald">{{ peakHourLabel }}</div>
          <div class="cs-kpi-sub">Giờ xuất bản nhiều nhất (UTC+7)</div>
        </div>
      </div>

      <!-- Week Pattern Strip -->
      <div class="cs-week-strip">
        <button
          v-for="day in weekPatternDays"
          :key="day.weekday"
          type="button"
          class="cs-day-card"
          :class="{ 'is-selected': filter.weekday === day.weekday, 'is-max': day.isMax }"
          @click="toggleWeekday(day.weekday)"
        >
          <div class="cs-day-head">
            <span class="cs-day-name">{{ day.weekdayName }}</span>
            <span v-if="day.isMax" class="cs-day-peak">Đỉnh</span>
          </div>
          <div class="cs-day-count font-display tabular-nums">{{ day.count }}</div>
          <div class="cs-day-sub tabular-nums">{{ day.percentage }}% • Đỉnh {{ day.peakHour }}</div>
        </button>
      </div>

      <!-- 7x24 Heatmap -->
      <div class="cs-card">
        <div class="cs-hm-head">
          <div>
            <h3 class="cs-card-title font-display">Heatmap Lịch Đăng Đối Thủ 7×24 (UTC+7)</h3>
            <p class="cs-card-sub">
              Phân bố số video xuất bản theo từng thứ và từng khung giờ trong ngày.
            </p>
          </div>
          <div class="cs-hm-legend">
            <span>Ít</span>
            <span class="cs-hm-swatch lv-0"></span>
            <span class="cs-hm-swatch lv-1"></span>
            <span class="cs-hm-swatch lv-2"></span>
            <span class="cs-hm-swatch lv-3"></span>
            <span class="cs-hm-swatch lv-4"></span>
            <span>Dày</span>
          </div>
        </div>

        <div class="cs-hm-scroll">
          <div class="cs-hm-grid">
            <!-- Header hours 0..23 -->
            <div class="cs-hm-row cs-hm-hours">
              <div class="cs-hm-day-label"></div>
              <div v-for="h in 24" :key="h - 1" class="cs-hm-hour-label tabular-nums">
                {{ String(h - 1).padStart(2, '0') }}
              </div>
            </div>

            <!-- 7 Weekday Rows -->
            <div v-for="(dayName, wIdx) in WEEKDAY_NAMES" :key="dayName" class="cs-hm-row">
              <div class="cs-hm-day-label">{{ shortWeekday(wIdx) }}</div>
              <div
                v-for="h in 24"
                :key="`${wIdx}-${h - 1}`"
                class="cs-hm-cell tabular-nums"
                :class="`lv-${getHeatLevel(getCellCount(wIdx, h - 1))}`"
                :title="`${dayName} lúc ${String(h - 1).padStart(2, '0')}:00 — ${getCellCount(wIdx, h - 1)} video`"
              >
                {{ getCellCount(wIdx, h - 1) > 0 ? getCellCount(wIdx, h - 1) : '' }}
              </div>
            </div>
          </div>
        </div>

        <div class="cs-hm-callout">
          Gợi ý dữ liệu thực tế: Đối thủ đăng tập trung nhất vào <b>{{ peakWeekdayInfo.name }}</b> quanh khung <b>{{ peakHourLabel }}</b> (UTC+7).
        </div>
      </div>

      <!-- Channel Publishing Rhythm Table -->
      <div class="cs-table-card">
        <div class="cs-table-head">Nhịp Đăng Chi Tiết Theo Kênh</div>
        <div class="cs-table-scroll">
          <table class="cs-table tabular-nums">
            <thead>
              <tr>
                <th>Kênh</th>
                <th class="text-right">Trong kỳ</th>
                <th class="text-right">7 ngày</th>
                <th class="text-right">30 ngày</th>
                <th class="text-right">Khoảng cách TB</th>
                <th>Thứ hay đăng</th>
                <th>Giờ vàng</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="ch in channelStats" :key="ch.channelId">
                <td>
                  <router-link :to="`/kenh-theo-doi/${ch.channelId}`" class="cs-chan-link">
                    {{ ch.channelName }}
                  </router-link>
                </td>
                <td class="text-right cs-bold">{{ ch.videoCountInRange }}</td>
                <td class="text-right">{{ ch.videoCount7d }}</td>
                <td class="text-right">{{ ch.videoCount30d }}</td>
                <td class="text-right">
                  {{ ch.avgIntervalHours !== null ? `${Math.round(ch.avgIntervalHours)} giờ/bài` : '—' }}
                </td>
                <td>{{ ch.peakWeekday }}</td>
                <td class="cs-text-emerald cs-bold">{{ ch.peakHour }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import {
  publishingScheduleService,
  WEEKDAY_NAMES,
} from '@/services/publishing-schedule-service';
import type {
  PublishingRange,
  PublishingVideo,
  PublishingFilter,
} from '@/types/publishing-schedule';

const ranges: Array<{ id: PublishingRange; label: string }> = [
  { id: '7d', label: '7 ngày' },
  { id: '30d', label: '30 ngày' },
  { id: '90d', label: '90 ngày' },
  { id: 'all', label: 'Tất cả' },
];

const loading = ref(false);
const error = ref<string | null>(null);
const allVideos = ref<PublishingVideo[]>([]);
const rangeVideos = ref<PublishingVideo[]>([]);

const filter = ref<PublishingFilter>({
  range: '30d',
  channelId: null,
  weekday: null,
});

const currentRangeLabel = computed(
  () => ranges.find((r) => r.id === filter.value.range)?.label || '30 ngày'
);

const channelOptions = computed(() => {
  const map = new Map<string, string>();
  for (const v of allVideos.value) {
    if (v.channelId && !map.has(v.channelId)) {
      map.set(v.channelId, v.channelName);
    }
  }
  return Array.from(map.entries())
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
});

const filteredVideos = computed(() => {
  let list = rangeVideos.value;
  if (filter.value.channelId) {
    list = list.filter((v) => v.channelId === filter.value.channelId);
  }
  if (filter.value.weekday !== null) {
    list = list.filter((v) => v.vnWeekday === filter.value.weekday);
  }
  return list;
});

const summary = computed(() =>
  publishingScheduleService.computeScheduleSummary(filteredVideos.value, filter.value.range)
);

const heatmapData = computed(() =>
  publishingScheduleService.buildPublishingHeatmap(filteredVideos.value)
);

const weekPatternDays = computed(() => {
  let list = rangeVideos.value;
  if (filter.value.channelId) {
    list = list.filter((v) => v.channelId === filter.value.channelId);
  }
  return publishingScheduleService.computeWeekPatternStrip(list);
});

const peakWeekdayInfo = computed(() => {
  const best = weekPatternDays.value.find((d) => d.isMax) || weekPatternDays.value[0];
  return best
    ? { name: best.weekdayName, count: best.count, pct: best.percentage }
    : { name: '—', count: 0, pct: 0 };
});

const peakHourLabel = computed(() => {
  const dist = publishingScheduleService.computeHourlyDistribution(filteredVideos.value);
  if (dist.length === 0) return '—';
  const sorted = [...dist].sort((a, b) => b.count - a.count);
  return sorted[0]?.count > 0 ? sorted[0].label : '—';
});

const channelStats = computed(() => {
  let allCh = allVideos.value;
  let rangeCh = filteredVideos.value;
  if (filter.value.channelId) {
    allCh = allCh.filter((v) => v.channelId === filter.value.channelId);
  }
  return publishingScheduleService.computeChannelPublishingStats(allCh, rangeCh);
});

function getCellCount(weekday: number, hour: number): number {
  return heatmapData.value.cells[weekday]?.[hour]?.count || 0;
}

function getHeatLevel(count: number): number {
  const max = heatmapData.value.maxCount;
  if (count <= 0 || max <= 0) return 0;
  const ratio = count / max;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

function shortWeekday(idx: number): string {
  return ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'][idx] || '';
}

function toggleWeekday(day: number) {
  filter.value.weekday = filter.value.weekday === day ? null : day;
}

function onRangeChange(r: PublishingRange) {
  if (filter.value.range === r) return;
  filter.value.range = r;
  loadData();
}

function resetFilters() {
  filter.value.channelId = null;
  filter.value.weekday = null;
  if (filter.value.range !== '90d') {
    filter.value.range = '90d';
    loadData();
  }
}

async function loadData() {
  loading.value = true;
  error.value = null;
  try {
    const res = await publishingScheduleService.fetchPublishingSchedule(filter.value.range, null);
    allVideos.value = res.allVideos;
    rangeVideos.value = res.rangeVideos;
  } catch (err: any) {
    error.value = err?.message || 'Không thể tải dữ liệu lịch đăng.';
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<style scoped>
.cs-panel,
.cs-stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.cs-toolbar {
  padding: 14px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (min-width: 1024px) {
  .cs-toolbar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.cs-filters,
.cs-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.cs-range-group {
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
}

.cs-range-btn {
  padding: 5px 10px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--em-text-muted);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.cs-range-btn.is-active {
  background: var(--em-surface-elevated);
  color: var(--em-text);
}

.cs-select {
  padding: 6px 10px;
  border-radius: 10px;
  border: 1px solid var(--em-border);
  background: var(--em-bg);
  color: var(--em-text);
  font-size: 12px;
}

.cs-weekday-chip {
  padding: 5px 10px;
  border-radius: 9999px;
  border: 1px solid rgba(244, 63, 94, 0.35);
  background: var(--em-accent-rose-soft);
  color: var(--em-accent-rose);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.cs-tz-badge {
  padding: 5px 10px;
  border-radius: 9px;
  background: var(--em-surface-elevated);
  border: 1px solid var(--em-border);
  font-size: 11px;
  font-weight: 600;
  color: var(--em-text-muted);
}

.cs-refresh-btn {
  padding: 7px;
  border-radius: 10px;
  border: 1px solid var(--em-border);
  background: var(--em-bg);
  color: var(--em-text-muted);
  cursor: pointer;
  display: inline-flex;
}

.cs-refresh-btn svg {
  width: 15px;
  height: 15px;
}

.cs-kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}

@media (min-width: 1024px) {
  .cs-kpi-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}

.cs-kpi-card {
  padding: 16px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
}

.cs-kpi-label {
  font-size: 12px;
  color: var(--em-text-muted);
}

.cs-kpi-val {
  margin-top: 6px;
  font-size: 24px;
  font-weight: 700;
}

.cs-kpi-sub {
  margin-top: 4px;
  font-size: 11px;
  color: var(--em-text-muted);
}

.cs-week-strip {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

@media (min-width: 768px) {
  .cs-week-strip {
    grid-template-columns: repeat(7, 1fr);
  }
}

.cs-day-card {
  padding: 12px;
  border-radius: 14px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  text-align: left;
  color: var(--em-text);
  cursor: pointer;
  transition: border-color 150ms ease;
}

.cs-day-card:hover {
  border-color: var(--em-border-strong);
}

.cs-day-card.is-selected {
  border-color: var(--em-accent-rose);
  background: var(--em-accent-rose-soft);
}

.cs-day-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: var(--em-text-muted);
}

.cs-day-name {
  font-weight: 600;
}

.cs-day-peak {
  padding: 1px 6px;
  border-radius: 9999px;
  font-size: 9px;
  font-weight: 700;
  background: var(--em-accent-rose-soft);
  color: var(--em-accent-rose);
}

.cs-day-count {
  margin-top: 6px;
  font-size: 20px;
  font-weight: 700;
}

.cs-day-sub {
  margin-top: 2px;
  font-size: 10px;
  color: var(--em-text-muted);
}

/* Heatmap */
.cs-card {
  padding: 18px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.cs-hm-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.cs-card-title {
  font-size: 15px;
  font-weight: 700;
}

.cs-card-sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--em-text-muted);
}

.cs-hm-legend {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  color: var(--em-text-muted);
}

.cs-hm-swatch {
  width: 12px;
  height: 12px;
  border-radius: 3px;
}

.cs-hm-scroll {
  overflow-x: auto;
}

.cs-hm-grid {
  min-width: 720px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cs-hm-row {
  display: grid;
  grid-template-columns: 34px repeat(24, minmax(22px, 1fr));
  gap: 4px;
  align-items: center;
}

.cs-hm-day-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--em-text-muted);
}

.cs-hm-hour-label {
  font-size: 10px;
  font-weight: 600;
  color: var(--em-text-muted);
  text-align: center;
}

.cs-hm-cell {
  height: 28px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 700;
}

.lv-0 {
  background: var(--em-surface-elevated);
  color: var(--em-text-muted);
}

.lv-1 {
  background: rgba(244, 63, 94, 0.22);
  color: var(--em-text);
}

.lv-2 {
  background: rgba(244, 63, 94, 0.44);
  color: var(--em-text);
}

.lv-3 {
  background: rgba(244, 63, 94, 0.72);
  color: #FFFFFF;
}

.lv-4 {
  background: #F43F5E;
  color: #FFFFFF;
}

.cs-hm-callout {
  padding: 11px 14px;
  border-radius: 12px;
  background: rgba(245, 158, 11, 0.1);
  border: 1px solid rgba(245, 158, 11, 0.25);
  font-size: 12px;
  color: var(--em-text-secondary);
}

.cs-hm-callout b {
  color: var(--em-text);
}

.cs-table-card {
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  overflow: hidden;
}

.cs-table-head {
  padding: 12px 16px;
  font-size: 13px;
  font-weight: 700;
  border-bottom: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
}

.cs-table-scroll {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.cs-table {
  width: 100%;
  min-width: 640px;
  border-collapse: collapse;
  font-size: 12px;
  text-align: left;
}

.cs-table th {
  padding: 10px 12px;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.cs-table td {
  padding: 11px 12px;
}

.cs-chan-link {
  font-weight: 600;
  color: var(--em-text);
  text-decoration: none;
}

.cs-chan-link:hover {
  color: var(--em-accent-rose);
}

.cs-empty-card {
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

.cs-empty-title,
.cs-error-title {
  font-size: 15px;
  font-weight: 700;
}

.cs-error-title {
  color: var(--em-accent-rose);
}

.cs-empty-desc {
  font-size: 12px;
  color: var(--em-text-muted);
}

.cs-btn {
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

.cs-skel {
  border-radius: 16px;
}

.cs-skel--kpi {
  height: 90px;
}

.cs-skel--heatmap {
  height: 290px;
}

.cs-text-rose {
  color: var(--em-accent-rose);
}

.cs-text-emerald {
  color: var(--em-accent-emerald);
}

.cs-bold {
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
