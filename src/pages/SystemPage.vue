<template>
  <div class="sys-page">
    <!-- 1. Page Header -->
    <div class="sys-header">
      <div>
        <h1 class="sys-title font-display">Hệ Thống & Tự Động Hóa</h1>
        <p class="sys-desc">
          Giám sát sức khỏe dữ liệu, nhật ký quét tự động (scan_runs) và lịch sử cảnh báo Discord.
        </p>
      </div>

      <div class="sys-header-actions">
        <button
          type="button"
          class="sys-btn sys-btn--secondary"
          :disabled="!hasStoredKey"
          :title="hasStoredKey ? 'Xóa Mã truy cập quản trị đang lưu trên trình duyệt' : 'Chưa có Mã truy cập được lưu'"
          @click="handleClearAccessKey"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
          </svg>
          <span>{{ hasStoredKey ? 'Xóa mã truy cập' : 'Chưa lưu mã' }}</span>
        </button>

        <button
          type="button"
          class="sys-btn sys-btn--secondary"
          :disabled="activeTab === 'health' ? healthLoading : alertsLoading"
          @click="activeTab === 'health' ? loadHealth() : loadAlerts()"
        >
          <svg :class="{ 'em-spin': activeTab === 'health' ? healthLoading : alertsLoading }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>Làm mới</span>
        </button>
      </div>
    </div>

    <!-- 2. 2 Sub-tabs Switcher -->
    <div class="sys-subtabs-wrap">
      <div class="sys-subtabs no-scrollbar" role="tablist" aria-label="Phân mục Hệ Thống">
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'health'"
          class="sys-subtab"
          :class="{ 'is-active': activeTab === 'health' }"
          @click="setSubTab('health')"
        >
          <span>Tình trạng dữ liệu & Quét tự động</span>
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'alerts'"
          class="sys-subtab"
          :class="{ 'is-active': activeTab === 'alerts' }"
          @click="setSubTab('alerts')"
        >
          <span>Lịch sử cảnh báo Discord</span>
          <span
            v-if="failedAlertsBadge > 0"
            class="sys-subtab-badge sys-subtab-badge--rose tabular-nums"
          >
            {{ failedAlertsBadge }} lỗi
          </span>
        </button>
      </div>
    </div>

    <!-- SUBTAB 1: DATA HEALTH & SCAN RUNS -->
    <template v-if="activeTab === 'health'">
      <div v-if="healthError && !healthSummary" class="sys-empty-card">
        <div class="sys-error-title">Không thể kết nối dữ liệu hệ thống</div>
        <div class="sys-empty-desc">{{ healthError }}</div>
        <button type="button" class="sys-btn sys-btn--primary" @click="loadHealth">Thử lại</button>
      </div>

      <div v-else-if="healthLoading && !healthSummary" class="sys-stack">
        <div class="sys-skel-banner skeleton-shimmer"></div>
        <div class="sys-kpi-grid">
          <div v-for="n in 4" :key="n" class="sys-skel-kpi skeleton-shimmer"></div>
        </div>
        <div class="sys-skel-table skeleton-shimmer"></div>
      </div>

      <div v-else-if="healthSummary" class="sys-stack">
        <!-- Status Banner -->
        <div class="sys-status-banner" :class="`is-${healthSummary.systemStatus.tone}`">
          <div class="sys-status-left">
            <span class="sys-status-dot animate-pulse-dot" :class="`is-${healthSummary.systemStatus.tone}`"></span>
            <div>
              <div class="sys-status-title">{{ healthSummary.systemStatus.label }}</div>
              <div class="sys-status-desc">{{ healthSummary.systemStatus.description }}</div>
            </div>
          </div>
          <span class="sys-status-time tabular-nums">Cập nhật: {{ healthSummary.lastFetchedAt }}</span>
        </div>

        <!-- 4 KPI Cards -->
        <section class="sys-kpi-grid tabular-nums">
          <div class="sys-kpi-card">
            <div class="sys-kpi-label">Lần quét gần nhất</div>
            <div class="sys-kpi-val font-display">
              {{ healthSummary.latestScan ? healthSummary.latestScan.relativeTime : 'Chưa có' }}
            </div>
            <div class="sys-kpi-sub">
              {{ healthSummary.latestScan
                ? `${healthSummary.latestScan.triggerLabel} • ${healthSummary.latestScan.statusLabel}`
                : 'Chờ phiên quét đầu tiên' }}
            </div>
          </div>

          <div class="sys-kpi-card">
            <div class="sys-kpi-label">Kênh cần chú ý</div>
            <div
              class="sys-kpi-val font-display"
              :class="healthSummary.channelsNeedAttentionCount > 0 ? 'sys-text-amber' : 'sys-text-emerald'"
            >
              {{ healthSummary.channelsNeedAttentionCount }}
            </div>
            <div class="sys-kpi-sub">Trên tổng {{ healthSummary.channels.length }} kênh đang theo dõi</div>
          </div>

          <div class="sys-kpi-card">
            <div class="sys-kpi-label">Video chậm cập nhật</div>
            <div class="sys-kpi-val font-display">
              {{ healthSummary.staleVideosCount }}
            </div>
            <div class="sys-kpi-sub">Trong {{ healthSummary.activeVideosCount }} video đang theo dõi</div>
          </div>

          <button
            type="button"
            class="sys-kpi-card sys-kpi-card--btn"
            @click="openFailedAlertsFromHealth"
          >
            <div class="sys-kpi-label">Cảnh báo Discord lỗi</div>
            <div
              class="sys-kpi-val font-display"
              :class="healthSummary.failedAlertsCount > 0 ? 'sys-text-rose' : 'sys-text-emerald'"
            >
              {{ healthSummary.failedAlertsCount }}
            </div>
            <div class="sys-kpi-sub">
              {{ healthSummary.failedAlertsCount > 0 ? 'Bấm để xem danh sách lỗi →' : 'Hàng đợi gửi ổn định' }}
            </div>
          </button>
        </section>

        <!-- Scan Runs Table -->
        <div class="sys-table-card">
          <div class="sys-table-head">
            <span>Nhật Ký Quét Dữ Liệu (scan_runs)</span>
            <span class="sys-muted tabular-nums">{{ healthSummary.recentScans.length }} lần gần nhất</span>
          </div>

          <div v-if="healthSummary.recentScans.length === 0" class="sys-table-empty">
            Chưa ghi nhận phiên quét nào.
          </div>
          <div v-else class="sys-table-scroll">
            <table class="sys-table tabular-nums">
              <thead>
                <tr>
                  <th>Thời điểm chạy</th>
                  <th>Nguồn</th>
                  <th>Trạng thái</th>
                  <th class="text-right">Kênh (OK/Tổng)</th>
                  <th class="text-right">Video</th>
                  <th class="text-right">Snapshot</th>
                  <th class="text-right">Discord</th>
                  <th class="text-right">Thời lượng</th>
                  <th class="text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="scan in healthSummary.recentScans" :key="scan.id">
                  <td>
                    <div class="sys-bold">{{ formatDateTime(scan.startedAt) }}</div>
                    <div class="sys-sub-cell">{{ scan.relativeTime }}</div>
                  </td>
                  <td>
                    <span class="sys-chip">{{ scan.triggerLabel }}</span>
                  </td>
                  <td>
                    <span class="sys-status-chip" :class="`is-${scan.status}`">
                      {{ scan.statusLabel }}
                    </span>
                  </td>
                  <td class="text-right">{{ scan.channelsSuccess }} / {{ scan.channelsTotal }}</td>
                  <td class="text-right">{{ scan.videosFound }}</td>
                  <td class="text-right sys-text-emerald">{{ scan.snapshotsCreated }}</td>
                  <td class="text-right">
                    <span>{{ scan.alertsSent }} gửi</span>
                    <span v-if="scan.alertsFailed > 0" class="sys-text-rose"> • {{ scan.alertsFailed }} lỗi</span>
                  </td>
                  <td class="text-right sys-muted">{{ scan.durationText }}</td>
                  <td class="text-right">
                    <button
                      v-if="scan.sanitizedError"
                      type="button"
                      class="sys-tbtn sys-tbtn--rose"
                      @click="selectedErrorScan = scan"
                    >
                      Xem lỗi
                    </button>
                    <span v-else class="sys-muted">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Monitored Channels Freshness -->
        <div class="sys-table-card">
          <div class="sys-table-head">
            <span>Độ Mới Dữ Liệu Theo Kênh</span>
            <span class="sys-muted tabular-nums">{{ healthSummary.channels.length }} kênh đang theo dõi</span>
          </div>
          <div class="sys-table-scroll">
            <table class="sys-table tabular-nums">
              <thead>
                <tr>
                  <th>Kênh</th>
                  <th>Trạng thái cập nhật</th>
                  <th>Quét gần nhất</th>
                  <th class="text-right">scan_limit</th>
                  <th class="text-right">Ngưỡng VPH</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="ch in healthSummary.channels" :key="ch.id">
                  <td>
                    <router-link :to="`/kenh-theo-doi/${ch.id}`" class="sys-chan-link">
                      {{ ch.name }}
                    </router-link>
                    <div class="sys-sub-cell">{{ ch.handle || '—' }}</div>
                  </td>
                  <td>
                    <span class="sys-fresh-chip" :class="`is-${ch.freshnessCategory}`">
                      {{ ch.freshnessLabel }}
                    </span>
                  </td>
                  <td class="sys-muted">{{ ch.relativeScanTime }}</td>
                  <td class="text-right">{{ ch.scanLimit ?? '—' }}</td>
                  <td class="text-right">
                    {{ ch.alertVphThreshold !== null ? ch.alertVphThreshold.toLocaleString('vi-VN') : '—' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </template>

    <!-- SUBTAB 2: DISCORD ALERT HISTORY -->
    <template v-else>
      <div v-if="alertsError && allAlerts.length === 0" class="sys-empty-card">
        <div class="sys-error-title">Không thể tải lịch sử cảnh báo Discord</div>
        <div class="sys-empty-desc">{{ alertsError }}</div>
        <button type="button" class="sys-btn sys-btn--primary" @click="loadAlerts">Thử lại</button>
      </div>

      <div v-else class="sys-stack">
        <!-- 4 Summary KPI Cards -->
        <section class="sys-kpi-grid tabular-nums">
          <div class="sys-kpi-card">
            <div class="sys-kpi-label">Tổng cảnh báo (trong lọc)</div>
            <div class="sys-kpi-val font-display">{{ alertSummary.total }}</div>
            <div class="sys-kpi-sub">Từ tổng {{ allAlerts.length }} bản ghi</div>
          </div>
          <div class="sys-kpi-card">
            <div class="sys-kpi-label">Đã gửi Discord</div>
            <div class="sys-kpi-val font-display sys-text-emerald">{{ alertSummary.sent }}</div>
            <div class="sys-kpi-sub">Webhook xác nhận thành công</div>
          </div>
          <div class="sys-kpi-card">
            <div class="sys-kpi-label">Đang chờ / đang gửi</div>
            <div class="sys-kpi-val font-display sys-text-amber">{{ alertSummary.waiting }}</div>
            <div class="sys-kpi-sub">Pending & Sending</div>
          </div>
          <div class="sys-kpi-card">
            <div class="sys-kpi-label">Gửi lỗi</div>
            <div class="sys-kpi-val font-display sys-text-rose">{{ alertSummary.failed }}</div>
            <div class="sys-kpi-sub">
              {{ stuckAlertCount > 0 ? `Có ${stuckAlertCount} cảnh báo bị kẹt` : 'Bấm dòng để xem chi tiết' }}
            </div>
          </div>
        </section>

        <!-- Filter Bar -->
        <section class="sys-filter-bar">
          <div class="sys-status-pills no-scrollbar" role="tablist">
            <button
              type="button"
              class="sys-pill"
              :class="{ 'is-active': alertFilter.status === 'all' }"
              @click="setAlertStatus('all')"
            >
              Tất cả ({{ alertStatusCounts.all }})
            </button>
            <button
              type="button"
              class="sys-pill"
              :class="{ 'is-active': alertFilter.status === 'sent' }"
              @click="setAlertStatus('sent')"
            >
              Đã gửi ({{ alertStatusCounts.sent }})
            </button>
            <button
              type="button"
              class="sys-pill"
              :class="{ 'is-active': alertFilter.status === 'pending' }"
              @click="setAlertStatus('pending')"
            >
              Chờ gửi ({{ alertStatusCounts.pending }})
            </button>
            <button
              type="button"
              class="sys-pill"
              :class="{ 'is-active': alertFilter.status === 'sending' }"
              @click="setAlertStatus('sending')"
            >
              Đang gửi ({{ alertStatusCounts.sending }})
            </button>
            <button
              type="button"
              class="sys-pill"
              :class="{ 'is-active': alertFilter.status === 'failed' }"
              @click="setAlertStatus('failed')"
            >
              Lỗi ({{ alertStatusCounts.failed }})
            </button>
          </div>

          <div class="sys-filter-controls">
            <input
              v-model="alertFilter.search"
              type="search"
              class="sys-search-input"
              placeholder="Tìm video, kênh..."
              aria-label="Tìm cảnh báo"
            />

            <select v-model="alertFilter.channelId" class="sys-select" aria-label="Lọc theo kênh">
              <option :value="null">Tất cả kênh ({{ alertChannels.length }})</option>
              <option v-for="ch in alertChannels" :key="ch.id" :value="ch.id">
                {{ ch.name }}
              </option>
            </select>

            <select v-model="alertFilter.range" class="sys-select" aria-label="Khoảng thời gian">
              <option value="24h">24 giờ qua</option>
              <option value="7d">7 ngày qua</option>
              <option value="30d">30 ngày qua</option>
              <option value="all">Tất cả</option>
            </select>

            <select v-model="alertSort" class="sys-select" aria-label="Sắp xếp">
              <option value="newest">Mới nhất</option>
              <option value="vph_desc">VPH cao nhất</option>
              <option value="views_desc">View cao nhất</option>
              <option value="attempts_desc">Số lần thử</option>
            </select>
          </div>
        </section>

        <!-- Alerts Skeleton / Empty / Table -->
        <div v-if="alertsLoading && allAlerts.length === 0" class="sys-skel-table skeleton-shimmer"></div>

        <div v-else-if="displayedAlerts.length === 0" class="sys-empty-card">
          <div class="sys-empty-title">Không có cảnh báo phù hợp</div>
          <div class="sys-empty-desc">Thử đổi trạng thái lọc hoặc mở rộng khoảng thời gian.</div>
          <button type="button" class="sys-btn sys-btn--secondary" @click="resetAlertFilters">
            Đặt lại bộ lọc
          </button>
        </div>

        <div v-else class="sys-table-card">
          <div class="sys-table-head">
            <span>Lịch Sử Cảnh Báo Discord</span>
            <span class="sys-muted tabular-nums">
              Hiển thị {{ displayedAlerts.length }} / {{ filteredAlerts.length }}
            </span>
          </div>
          <div class="sys-table-scroll">
            <table class="sys-table tabular-nums">
              <thead>
                <tr>
                  <th>Video vượt ngưỡng</th>
                  <th class="text-right">VPH đo được</th>
                  <th class="text-right">Ngưỡng kênh</th>
                  <th>Thời gian</th>
                  <th>Trạng thái</th>
                  <th class="text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in displayedAlerts" :key="item.id">
                  <td class="sys-alert-video-cell">
                    <div class="sys-bold sys-line-clamp">{{ item.videoTitle }}</div>
                    <div class="sys-sub-cell">
                      {{ item.channelName }}
                      <template v-if="item.sanitizedLastError"> • {{ item.sanitizedLastError }}</template>
                    </div>
                  </td>
                  <td class="text-right sys-text-rose sys-bold">
                    {{ item.measuredVph.toLocaleString('vi-VN') }}
                    <span v-if="item.thresholdRatio" class="sys-muted">({{ item.thresholdRatio }}%)</span>
                  </td>
                  <td class="text-right">{{ item.thresholdVph.toLocaleString('vi-VN') }}</td>
                  <td class="sys-muted">{{ formatVnDateTime(item.sentAt || item.createdAt) }}</td>
                  <td>
                    <span class="sys-alert-status" :class="`is-${item.status}`">
                      {{ alertStatusLabel(item.status) }}
                    </span>
                  </td>
                  <td class="text-right">
                    <button type="button" class="sys-tbtn" @click="selectedAlertDetail = item">
                      Chi tiết
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div v-if="filteredAlerts.length > alertLimit" class="sys-table-more">
            <button type="button" class="sys-btn sys-btn--secondary" @click="alertLimit += 50">
              Xem thêm ({{ filteredAlerts.length - alertLimit }} cảnh báo)
            </button>
          </div>
        </div>
      </div>
    </template>

    <!-- Modal Chi Tiết Lỗi Scan -->
    <AppModal
      :model-value="!!selectedErrorScan"
      title="Chi Tiết Lỗi Lần Quét"
      max-width="560px"
      @update:model-value="(val: boolean) => { if (!val) selectedErrorScan = null; }"
    >
      <div v-if="selectedErrorScan" class="sys-modal-stack">
        <div class="sys-modal-grid tabular-nums">
          <div><span class="sys-muted">Bắt đầu:</span> <b>{{ formatDateTime(selectedErrorScan.startedAt) }}</b></div>
          <div><span class="sys-muted">Nguồn:</span> <b>{{ selectedErrorScan.triggerLabel }}</b></div>
          <div><span class="sys-muted">Trạng thái:</span> <b>{{ selectedErrorScan.statusLabel }}</b></div>
        </div>
        <pre class="sys-error-pre">{{ selectedErrorScan.sanitizedError || 'Không có chi tiết lỗi.' }}</pre>
      </div>
      <template #footer>
        <button type="button" class="btn btn-secondary" @click="selectedErrorScan = null">Đóng</button>
      </template>
    </AppModal>

    <!-- Modal Chi Tiết Cảnh Báo Discord -->
    <AppModal
      :model-value="!!selectedAlertDetail"
      title="Chi Tiết Cảnh Báo Discord"
      max-width="580px"
      @update:model-value="(val: boolean) => { if (!val) selectedAlertDetail = null; }"
    >
      <div v-if="selectedAlertDetail" class="sys-modal-stack">
        <div class="sys-modal-grid tabular-nums">
          <div><span class="sys-muted">Video:</span> <b>{{ selectedAlertDetail.videoTitle }}</b></div>
          <div><span class="sys-muted">Kênh:</span> <b>{{ selectedAlertDetail.channelName }}</b></div>
          <div><span class="sys-muted">VPH đo được:</span> <b class="sys-text-rose">{{ selectedAlertDetail.measuredVph.toLocaleString('vi-VN') }} VPH</b></div>
          <div><span class="sys-muted">Ngưỡng kênh:</span> <b>{{ selectedAlertDetail.thresholdVph.toLocaleString('vi-VN') }} VPH</b></div>
          <div><span class="sys-muted">View tại lúc báo:</span> <b>{{ selectedAlertDetail.viewCountAtAlert.toLocaleString('vi-VN') }}</b></div>
          <div><span class="sys-muted">Số lần thử:</span> <b>{{ selectedAlertDetail.attempts }}</b></div>
          <div><span class="sys-muted">Trạng thái:</span> <b>{{ alertStatusLabel(selectedAlertDetail.status) }}</b></div>
          <div><span class="sys-muted">Thời gian:</span> <b>{{ formatVnDateTime(selectedAlertDetail.sentAt || selectedAlertDetail.createdAt) }}</b></div>
        </div>
        <div v-if="selectedAlertDetail.sanitizedLastError">
          <div class="sys-error-label">Thông báo lỗi (đã ẩn thông tin bảo mật):</div>
          <pre class="sys-error-pre">{{ selectedAlertDetail.sanitizedLastError }}</pre>
        </div>
      </div>
      <template #footer>
        <button type="button" class="btn btn-secondary" @click="selectedAlertDetail = null">Đóng</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppModal from '@/components/ui/AppModal.vue';
import { useToast } from '@/composables/useToast';
import { useWorkspaceBadges } from '@/composables/useWorkspaceBadges';
import { getStoredAccessKey, clearStoredAccessKey } from '@/services/channel-service';
import { dataHealthService, formatDateTime } from '@/services/data-health-service';
import { alertHistoryService } from '@/services/alert-history-service';
import type { DataHealthSummary, DataHealthScan } from '@/types/data-health';
import type {
  AlertHistoryItem,
  AlertHistoryFilter,
  AlertHistorySort,
  AlertStatus,
} from '@/types/alert-history';

type SystemTab = 'health' | 'alerts';

const route = useRoute();
const router = useRouter();
const { showToast } = useToast();
const { scanRevision } = useWorkspaceBadges();

const hasStoredKey = ref(Boolean(getStoredAccessKey()));

function syncStoredKeyStatus() {
  hasStoredKey.value = Boolean(getStoredAccessKey());
}

function handleClearAccessKey() {
  clearStoredAccessKey();
  syncStoredKeyStatus();
  showToast('Đã xóa Mã truy cập khỏi trình duyệt.', 'info');
}

const activeTab = ref<SystemTab>('health');

// Health state
const healthLoading = ref(false);
const healthError = ref<string | null>(null);
const healthSummary = ref<DataHealthSummary | null>(null);
const selectedErrorScan = ref<DataHealthScan | null>(null);

// Alerts state
const alertsLoading = ref(false);
const alertsError = ref<string | null>(null);
const allAlerts = ref<AlertHistoryItem[]>([]);
const alertLimit = ref(50);
const alertSort = ref<AlertHistorySort>('newest');
const selectedAlertDetail = ref<AlertHistoryItem | null>(null);
const alertFilter = ref<AlertHistoryFilter>({
  status: 'all',
  range: '30d',
  channelId: null,
  search: '',
  videoId: null,
  stuckOnly: false,
});

const failedAlertsBadge = computed(() => {
  if (healthSummary.value) return healthSummary.value.failedAlertsCount;
  return allAlerts.value.filter((a) => a.status === 'failed').length;
});

const alertChannels = computed(() => {
  const map = new Map<string, { id: string; name: string }>();
  for (const item of allAlerts.value) {
    if (item.channelId && item.channelName && !map.has(item.channelId)) {
      map.set(item.channelId, { id: item.channelId, name: item.channelName });
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
});

const stuckAlertCount = computed(() => allAlerts.value.filter((a) => a.isSendingStuck).length);

const alertStatusCounts = computed(() => {
  let sent = 0;
  let pending = 0;
  let sending = 0;
  let failed = 0;
  for (const item of allAlerts.value) {
    if (item.status === 'sent') sent++;
    else if (item.status === 'pending') pending++;
    else if (item.status === 'sending') sending++;
    else if (item.status === 'failed') failed++;
  }
  return { all: allAlerts.value.length, sent, pending, sending, failed };
});

const filteredAlerts = computed(() =>
  alertHistoryService.filterAndSortAlerts(allAlerts.value, alertFilter.value, alertSort.value)
);

const displayedAlerts = computed(() => filteredAlerts.value.slice(0, alertLimit.value));
const alertSummary = computed(() => alertHistoryService.computeAlertSummary(filteredAlerts.value));

function setSubTab(tab: SystemTab) {
  activeTab.value = tab;
  const nextQuery = { ...route.query };
  if (tab === 'health') delete nextQuery.subtab;
  else nextQuery.subtab = 'alerts';
  router.replace({ query: nextQuery });

  if (tab === 'alerts' && allAlerts.value.length === 0 && !alertsLoading.value) {
    loadAlerts();
  }
}

function setAlertStatus(st: AlertStatus | 'all') {
  alertFilter.value.status = st;
  alertLimit.value = 50;
}

function resetAlertFilters() {
  alertFilter.value = {
    status: 'all',
    range: '30d',
    channelId: null,
    search: '',
    videoId: null,
    stuckOnly: false,
  };
  alertLimit.value = 50;
}

function openFailedAlertsFromHealth() {
  alertFilter.value.status = 'failed';
  setSubTab('alerts');
}

async function loadHealth() {
  healthLoading.value = true;
  healthError.value = null;
  try {
    healthSummary.value = await dataHealthService.fetchDataHealthSummary();
  } catch (err: any) {
    healthError.value = err?.message || 'Không thể tải dữ liệu tình trạng hệ thống.';
  } finally {
    healthLoading.value = false;
  }
}

async function loadAlerts() {
  alertsLoading.value = true;
  alertsError.value = null;
  alertLimit.value = 50;
  try {
    allAlerts.value = await alertHistoryService.fetchAllAlertHistory(1000);
  } catch (err: any) {
    alertsError.value = err?.message || 'Không thể tải lịch sử cảnh báo Discord.';
  } finally {
    alertsLoading.value = false;
  }
}

watch(
  () => route.query.subtab,
  (val) => {
    if (val === 'alerts') {
      activeTab.value = 'alerts';
      if (allAlerts.value.length === 0 && !alertsLoading.value) loadAlerts();
    } else {
      activeTab.value = 'health';
    }
  },
  { immediate: true }
);

watch(scanRevision, () => {
  loadHealth();
  if (activeTab.value === 'alerts' || allAlerts.value.length > 0) loadAlerts();
});

onMounted(() => {
  syncStoredKeyStatus();
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', syncStoredKeyStatus);
    window.addEventListener('storage', syncStoredKeyStatus);
  }
  loadHealth();
  if (activeTab.value === 'alerts') loadAlerts();
});

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('focus', syncStoredKeyStatus);
    window.removeEventListener('storage', syncStoredKeyStatus);
  }
});

function alertStatusLabel(status: AlertStatus): string {
  switch (status) {
    case 'sent':
      return 'Đã gửi';
    case 'pending':
      return 'Chờ gửi';
    case 'sending':
      return 'Đang gửi';
    case 'failed':
      return 'Gửi lỗi';
    default:
      return 'Không rõ';
  }
}

function formatVnDateTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
</script>

<style scoped>
.sys-page,
.sys-stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.sys-header {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (min-width: 768px) {
  .sys-header {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.sys-title {
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.sys-desc {
  margin-top: 2px;
  font-size: 13px;
  color: var(--em-text-muted);
}

.sys-header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.sys-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.sys-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid var(--em-border);
  cursor: pointer;
}

.sys-btn svg {
  width: 14px;
  height: 14px;
}

.sys-btn--primary {
  background: var(--em-cta-bg);
  color: var(--em-cta-text);
  border-color: transparent;
}

.sys-btn--secondary {
  background: var(--em-surface);
  color: var(--em-text);
}

.sys-btn--secondary:hover:not(:disabled) {
  background: var(--em-surface-elevated);
}

/* Subtabs */
.sys-subtabs-wrap {
  display: flex;
}

.sys-subtabs {
  display: inline-flex;
  padding: 4px;
  border-radius: 12px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  overflow-x: auto;
  max-width: 100%;
}

.sys-subtab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 14px;
  border-radius: 9px;
  border: none;
  background: transparent;
  color: var(--em-text-muted);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.sys-subtab.is-active {
  background: var(--em-surface-elevated);
  color: var(--em-text);
  box-shadow: var(--em-shadow-xs);
}

.sys-subtab-badge--rose {
  padding: 1px 7px;
  border-radius: 9999px;
  font-size: 10px;
  font-weight: 700;
  background: var(--em-accent-rose-soft);
  color: var(--em-accent-rose);
}

/* Status Banner */
.sys-status-banner {
  padding: 14px 18px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.sys-status-banner.is-success {
  border-color: rgba(16, 185, 129, 0.35);
}

.sys-status-banner.is-warning {
  border-color: rgba(245, 158, 11, 0.35);
}

.sys-status-banner.is-danger {
  border-color: rgba(244, 63, 94, 0.4);
}

.sys-status-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sys-status-dot {
  width: 10px;
  height: 10px;
  border-radius: 9999px;
  background: var(--em-accent-emerald);
  flex-shrink: 0;
}

.sys-status-dot.is-warning {
  background: var(--em-accent-amber);
}

.sys-status-dot.is-danger {
  background: var(--em-accent-rose);
}

.sys-status-dot.is-info {
  background: var(--em-accent-blue);
}

.sys-status-title {
  font-size: 14px;
  font-weight: 700;
}

.sys-status-desc {
  font-size: 12px;
  color: var(--em-text-muted);
  margin-top: 2px;
}

.sys-status-time {
  font-size: 11px;
  color: var(--em-text-muted);
}

/* KPIs */
.sys-kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

@media (min-width: 640px) {
  .sys-kpi-grid {
    gap: 14px;
  }
}

@media (min-width: 1024px) {
  .sys-kpi-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.sys-kpi-card {
  min-width: 0;
  padding: 13px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  text-align: left;
  color: inherit;
}

@media (min-width: 640px) {
  .sys-kpi-card {
    padding: 16px;
  }
}

.sys-kpi-card--btn {
  cursor: pointer;
  transition: border-color 150ms ease;
}

.sys-kpi-card--btn:hover {
  border-color: var(--em-border-strong);
}

.sys-kpi-label {
  font-size: 12px;
  color: var(--em-text-muted);
}

.sys-kpi-val {
  margin-top: 6px;
  font-size: 20px;
  font-weight: 700;
}

@media (min-width: 640px) {
  .sys-kpi-val {
    font-size: 24px;
  }
}

.sys-kpi-sub {
  margin-top: 4px;
  font-size: 11px;
  color: var(--em-text-muted);
}

/* Filter Bar */
.sys-filter-bar {
  padding: 14px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (min-width: 1200px) {
  .sys-filter-bar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.sys-status-pills {
  display: flex;
  flex-wrap: nowrap;
  overflow-x: auto;
  gap: 6px;
  max-width: 100%;
}

@media (min-width: 768px) {
  .sys-status-pills {
    flex-wrap: wrap;
    overflow-x: visible;
  }
}

.sys-pill {
  flex-shrink: 0;
  white-space: nowrap;
  padding: 6px 12px;
  border-radius: 9999px;
  border: 1px solid var(--em-border);
  background: var(--em-bg);
  color: var(--em-text-muted);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.sys-pill.is-active {
  background: var(--em-cta-bg);
  color: var(--em-cta-text);
  border-color: transparent;
  font-weight: 600;
}

.sys-filter-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.sys-search-input,
.sys-select {
  padding: 7px 10px;
  border-radius: 11px;
  border: 1px solid var(--em-border);
  background: var(--em-bg);
  color: var(--em-text);
  font-size: 12px;
  outline: none;
}

@media (max-width: 767px) {
  .sys-header-actions {
    width: 100%;
  }
  .sys-search-input,
  .sys-select {
    width: 100%;
    min-height: 40px;
  }
}

/* Tables */
.sys-table-card {
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  overflow: hidden;
}

.sys-table-head {
  padding: 12px 16px;
  font-size: 13px;
  font-weight: 700;
  border-bottom: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sys-table-scroll {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.sys-table {
  width: 100%;
  min-width: 660px;
  border-collapse: collapse;
  font-size: 12px;
  text-align: left;
}

.sys-table th {
  padding: 10px;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.sys-table td {
  padding: 10px;
  vertical-align: middle;
}

.sys-table-empty {
  padding: 32px 16px;
  text-align: center;
  font-size: 12px;
  color: var(--em-text-muted);
}

.sys-table-more {
  padding: 12px;
  text-align: center;
  border-top: 1px solid var(--em-border);
}

.sys-sub-cell {
  font-size: 11px;
  color: var(--em-text-muted);
  margin-top: 2px;
}

.sys-alert-video-cell {
  max-width: 380px;
}

.sys-line-clamp {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.sys-chip {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 7px;
  font-size: 11px;
  font-weight: 600;
  background: var(--em-surface-elevated);
  border: 1px solid var(--em-border);
}

.sys-status-chip,
.sys-fresh-chip,
.sys-alert-status {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 600;
}

.sys-status-chip.is-success,
.sys-fresh-chip.is-fresh,
.sys-alert-status.is-sent {
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
}

.sys-status-chip.is-partial,
.sys-fresh-chip.is-warning,
.sys-alert-status.is-pending,
.sys-alert-status.is-sending {
  background: rgba(245, 158, 11, 0.14);
  color: #F59E0B;
}

.sys-status-chip.is-failed,
.sys-fresh-chip.is-stale,
.sys-alert-status.is-failed {
  background: var(--em-accent-rose-soft);
  color: var(--em-accent-rose);
}

.sys-status-chip.is-running {
  background: rgba(59, 130, 246, 0.15);
  color: var(--em-accent-blue);
}

.sys-fresh-chip.is-never {
  background: var(--em-surface-elevated);
  color: var(--em-text-muted);
}

.sys-chan-link {
  font-weight: 600;
  color: var(--em-text);
  text-decoration: none;
}

.sys-chan-link:hover {
  color: var(--em-accent-rose);
}

.sys-tbtn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
  color: var(--em-text);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.sys-tbtn--rose {
  background: var(--em-accent-rose-soft);
  color: var(--em-accent-rose);
  border-color: transparent;
}

/* Modals & Empty */
.sys-modal-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sys-modal-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
  font-size: 12px;
}

@media (min-width: 520px) {
  .sys-modal-grid {
    grid-template-columns: 1fr 1fr;
  }
}

.sys-error-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--em-text-muted);
  margin-bottom: 6px;
}

.sys-error-pre {
  padding: 12px;
  border-radius: 10px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
  font-size: 11px;
  color: var(--em-accent-rose);
  white-space: pre-wrap;
  word-break: break-word;
  margin: 0;
}

.sys-empty-card {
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

.sys-empty-title,
.sys-error-title {
  font-size: 15px;
  font-weight: 700;
}

.sys-error-title {
  color: var(--em-accent-rose);
}

.sys-empty-desc {
  font-size: 12px;
  color: var(--em-text-muted);
}

.sys-skel-banner {
  height: 68px;
  border-radius: 16px;
}

.sys-skel-kpi {
  height: 92px;
  border-radius: 16px;
}

.sys-skel-table {
  height: 260px;
  border-radius: 16px;
}

.sys-text-rose {
  color: var(--em-accent-rose);
}

.sys-text-emerald {
  color: var(--em-accent-emerald);
}

.sys-text-amber {
  color: var(--em-accent-amber);
}

.sys-muted {
  color: var(--em-text-muted);
}

.sys-bold {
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
