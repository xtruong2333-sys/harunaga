<template>
  <div class="ch-page">
    <!-- 1. Page Header -->
    <div class="ch-header">
      <div>
        <h1 class="ch-title font-display">Kênh Đối Thủ</h1>
        <p class="ch-desc">
          Quản lý ngưỡng quét VPH, so sánh hiệu suất và phân tích khung giờ vàng đăng video của đối thủ.
        </p>
      </div>

      <div class="ch-header-actions">
        <button
          type="button"
          class="ch-btn ch-btn--secondary"
          :disabled="isCollecting || channelStore.loading"
          @click="handleTriggerCollection"
        >
          <svg :class="{ 'em-spin': isCollecting }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>{{ isCollecting ? 'Đang quét...' : 'Quét Dữ Liệu' }}</span>
        </button>

        <button
          type="button"
          class="ch-btn ch-btn--secondary"
          @click="showBulkAddModal = true"
        >
          <span>Thêm Nhiều Kênh</span>
        </button>

        <button
          type="button"
          class="ch-btn ch-btn--primary"
          @click="showAddModal = true"
        >
          <span>+ Thêm Kênh</span>
        </button>
      </div>
    </div>

    <!-- 2. 3 Sub-Tabs Switcher -->
    <div class="ch-subtabs-wrap">
      <div class="ch-subtabs no-scrollbar" role="tablist" aria-label="Phân mục Kênh Đối Thủ">
        <button
          type="button"
          role="tab"
          :aria-selected="activeSubTab === 'list'"
          class="ch-subtab"
          :class="{ 'is-active': activeSubTab === 'list' }"
          @click="setSubTab('list')"
        >
          <span>Danh sách kênh</span>
          <span class="ch-subtab-count tabular-nums">{{ channelStore.totalCount }}</span>
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeSubTab === 'compare'"
          class="ch-subtab"
          :class="{ 'is-active': activeSubTab === 'compare' }"
          @click="setSubTab('compare')"
        >
          <span>So sánh kênh</span>
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeSubTab === 'schedule'"
          class="ch-subtab"
          :class="{ 'is-active': activeSubTab === 'schedule' }"
          @click="setSubTab('schedule')"
        >
          <span>Lịch đăng & Giờ vàng</span>
        </button>
      </div>
    </div>

    <!-- SUBTAB 1: DANH SÁCH KÊNH -->
    <template v-if="activeSubTab === 'list'">
      <!-- Error State -->
      <div v-if="channelStore.error && channelStore.channels.length === 0" class="ch-empty-card">
        <div class="ch-error-title">Không thể tải danh sách kênh</div>
        <div class="ch-empty-desc">{{ channelStore.error }}</div>
        <button type="button" class="ch-btn ch-btn--primary" @click="loadData">Thử lại</button>
      </div>

      <template v-else>
        <!-- 4 KPI Cards -->
        <section class="ch-kpi-grid tabular-nums">
          <div class="ch-kpi-card">
            <div class="ch-kpi-label">Tổng kênh</div>
            <div class="ch-kpi-val font-display">{{ channelStore.totalCount }}</div>
            <div class="ch-kpi-sub">{{ channelStore.pausedCount }} tạm dừng • {{ channelStore.archivedCount }} lưu trữ</div>
          </div>
          <div class="ch-kpi-card">
            <div class="ch-kpi-label">Đang theo dõi</div>
            <div class="ch-kpi-val font-display ch-text-emerald">{{ channelStore.activeCount }}</div>
            <div class="ch-kpi-sub">Tự động quét theo lịch</div>
          </div>
          <div class="ch-kpi-card">
            <div class="ch-kpi-label">Video đang tăng</div>
            <div class="ch-kpi-val font-display">{{ totalRisingVideos.toLocaleString('vi-VN') }}</div>
            <div class="ch-kpi-sub">Có VPH đo được &gt; 0</div>
          </div>
          <div class="ch-kpi-card">
            <div class="ch-kpi-label">Max VPH mạng lưới</div>
            <div class="ch-kpi-val font-display ch-text-rose">
              {{ maxNetworkVph !== null ? formatExact(maxNetworkVph) : '—' }}
            </div>
            <div class="ch-kpi-sub">Đỉnh tăng trưởng hiện tại</div>
          </div>
        </section>

        <!-- Filter & Controls Bar -->
        <section class="ch-filter-bar">
          <div class="ch-filter-top">
            <div class="ch-filter-pills no-scrollbar" role="tablist">
              <button
                type="button"
                class="ch-pill"
                :class="{ 'is-active': currentFilter === 'all' }"
                @click="currentFilter = 'all'"
              >
                Tất cả ({{ channelStore.totalCount }})
              </button>
              <button
                type="button"
                class="ch-pill"
                :class="{ 'is-active': currentFilter === 'active' }"
                @click="currentFilter = 'active'"
              >
                Đang theo dõi ({{ channelStore.activeCount }})
              </button>
              <button
                type="button"
                class="ch-pill"
                :class="{ 'is-active': currentFilter === 'paused' }"
                @click="currentFilter = 'paused'"
              >
                Tạm dừng ({{ channelStore.pausedCount }})
              </button>
              <button
                type="button"
                class="ch-pill"
                :class="{ 'is-active': currentFilter === 'rising' }"
                @click="currentFilter = 'rising'"
              >
                Đang tăng ({{ risingChannelsCount }})
              </button>
              <button
                type="button"
                class="ch-pill"
                :class="{ 'is-active': currentFilter === 'archived' }"
                @click="currentFilter = 'archived'"
              >
                Đã lưu trữ ({{ channelStore.archivedCount }})
              </button>
            </div>

            <div class="ch-mobile-filter-bar">
              <button
                type="button"
                class="ch-mobile-filter-btn"
                :class="{ 'is-open': mobileFiltersOpen || activeFilterCount > 0 }"
                :aria-expanded="mobileFiltersOpen"
                @click="mobileFiltersOpen = !mobileFiltersOpen"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                <span>Bộ lọc</span>
                <span v-if="activeFilterCount > 0" class="ch-mobile-filter-badge tabular-nums">{{ activeFilterCount }}</span>
              </button>

              <div class="ch-view-switch" role="group" aria-label="Chế độ hiển thị nhanh">
                <button
                  type="button"
                  class="ch-view-btn"
                  :class="{ 'is-active': viewMode === 'grid' }"
                  title="Lưới Thẻ"
                  @click="setViewMode('grid')"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="ch-view-btn"
                  :class="{ 'is-active': viewMode === 'table' }"
                  title="Bảng"
                  @click="setViewMode('table')"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          <div class="ch-controls" :class="{ 'is-mobile-open': mobileFiltersOpen }">
            <div class="ch-search-wrap">
              <svg class="ch-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                v-model="searchQuery"
                type="search"
                class="ch-search-input"
                placeholder="Tìm tên kênh, @handle..."
                aria-label="Tìm kiếm kênh"
              />
            </div>

            <select v-model="currentSort" class="ch-select" aria-label="Sắp xếp kênh">
              <option value="newest">Sắp xếp: Mới thêm nhất</option>
              <option value="max_vph">Sắp xếp: Max VPH cao nhất</option>
              <option value="rising_count">Sắp xếp: Nhiều video tăng nhất</option>
              <option value="last_scan">Sắp xếp: Quét gần nhất</option>
              <option value="name">Sắp xếp: Tên (A - Z)</option>
            </select>

            <div class="ch-view-switch ch-desktop-only" role="group" aria-label="Chế độ hiển thị kênh">
              <button
                type="button"
                class="ch-view-btn"
                :class="{ 'is-active': viewMode === 'grid' }"
                title="Lưới Thẻ"
                @click="setViewMode('grid')"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
              </button>
              <button
                type="button"
                class="ch-view-btn"
                :class="{ 'is-active': viewMode === 'table' }"
                title="Bảng"
                @click="setViewMode('table')"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                </svg>
              </button>
            </div>
          </div>
        </section>

        <!-- Loading Skeleton -->
        <section v-if="channelStore.loading && channelStore.channels.length === 0" class="ch-grid">
          <div v-for="n in 6" :key="n" class="ch-skel-card skeleton-shimmer"></div>
        </section>

        <!-- Empty -->
        <section v-else-if="filteredChannels.length === 0" class="ch-empty-card">
          <div class="ch-empty-title">
            {{ channelStore.totalCount === 0 ? 'Chưa có kênh đối thủ nào' : 'Không tìm thấy kênh phù hợp' }}
          </div>
          <div class="ch-empty-desc">
            {{ channelStore.totalCount === 0
              ? 'Thêm kênh YouTube đối thủ đầu tiên để hệ thống bắt đầu quét VPH tự động.'
              : 'Thử thay đổi bộ lọc trạng thái hoặc từ khóa tìm kiếm.' }}
          </div>
          <button
            v-if="channelStore.totalCount === 0"
            type="button"
            class="ch-btn ch-btn--primary"
            @click="showAddModal = true"
          >
            + Thêm Kênh Đầu Tiên
          </button>
          <button
            v-else
            type="button"
            class="ch-btn ch-btn--secondary"
            @click="resetFilters"
          >
            Đặt lại bộ lọc
          </button>
        </section>

        <!-- Card Grid -->
        <section v-else-if="viewMode === 'grid'" class="ch-grid">
          <article
            v-for="ch in filteredChannels"
            :key="ch.id"
            class="ch-card"
          >
            <!-- Top Row: Avatar, Name, Toggle -->
            <div class="ch-card__top">
              <router-link :to="`/kenh-theo-doi/${ch.id}`" class="ch-card__identity">
                <img
                  v-if="ch.avatarUrl"
                  :src="ch.avatarUrl"
                  :alt="ch.name"
                  class="ch-avatar"
                />
                <div v-else class="ch-avatar-fallback">{{ getInitials(ch.name) }}</div>
                <div class="ch-card__names">
                  <div class="ch-card__name">{{ ch.name }}</div>
                  <div class="ch-card__handle">
                    {{ ch.handle || 'YouTube' }}
                    <span>•</span>
                    <span>{{ ch.totalVideos ?? 0 }} video</span>
                  </div>
                </div>
              </router-link>

              <!-- Active/Paused Switch or Restore button -->
              <button
                v-if="ch.status !== 'archived'"
                type="button"
                role="switch"
                :aria-checked="ch.status === 'active'"
                :title="ch.status === 'active' ? 'Tạm dừng theo dõi' : 'Bật lại theo dõi'"
                class="ch-switch"
                :class="{ 'is-on': ch.status === 'active' }"
                @click="ch.status === 'active' ? handlePause(ch.id) : handleResume(ch.id)"
              >
                <span class="ch-switch__thumb"></span>
              </button>
              <button
                v-else
                type="button"
                class="ch-restore-pill"
                @click="handleRestore(ch.id)"
              >
                Khôi phục
              </button>
            </div>

            <!-- 3-Column Metrics Box -->
            <div class="ch-card__stats tabular-nums">
              <div class="ch-stat-cell">
                <div class="ch-stat-label">Max VPH</div>
                <div class="ch-stat-val" :class="isChannelOverThreshold(ch) ? 'ch-text-rose' : ''">
                  {{ ch.maxVph !== null && ch.maxVph !== undefined ? formatExact(ch.maxVph) : '—' }}
                </div>
              </div>
              <div class="ch-stat-cell">
                <div class="ch-stat-label">Ngưỡng VPH</div>
                <div class="ch-stat-val ch-text-emerald">
                  {{ ch.alertVphThreshold !== null ? formatExact(ch.alertVphThreshold) : 'Chưa đặt' }}
                </div>
              </div>
              <div class="ch-stat-cell">
                <div class="ch-stat-label">scan_limit</div>
                <div class="ch-stat-val">{{ ch.scanLimit ?? 15 }}</div>
              </div>
            </div>

            <!-- Sub Meta: Rising + Last Scan -->
            <div class="ch-card__meta tabular-nums">
              <span>Đang tăng: <b>{{ ch.risingVideoCount ?? 0 }}</b> video</span>
              <span>Quét: {{ formatRelativeTime(ch.lastScanAt) }}</span>
            </div>

            <!-- Action Footer -->
            <div class="ch-card__actions">
              <router-link :to="`/kenh-theo-doi/${ch.id}`" class="ch-card-btn">
                Hồ sơ kênh
              </router-link>
              <button type="button" class="ch-card-btn" @click="handleOpenEdit(ch)">
                Sửa cấu hình
              </button>
              <button
                v-if="ch.status !== 'archived'"
                type="button"
                class="ch-card-btn ch-card-btn--icon"
                title="Lưu trữ kênh"
                @click="handleRequestArchive(ch.id)"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                </svg>
              </button>
            </div>
          </article>
        </section>

        <!-- Table View -->
        <section v-else class="ch-table-card">
          <div class="ch-table-scroll">
            <table class="ch-table tabular-nums">
              <thead>
                <tr>
                  <th>Kênh đối thủ</th>
                  <th>Trạng thái</th>
                  <th class="text-right">Video</th>
                  <th class="text-right">Đang tăng</th>
                  <th class="text-right">Max VPH</th>
                  <th class="text-right">Ngưỡng VPH</th>
                  <th class="text-right">scan_limit</th>
                  <th class="text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="ch in filteredChannels" :key="ch.id">
                  <td>
                    <router-link :to="`/kenh-theo-doi/${ch.id}`" class="ch-table-chan">
                      <img v-if="ch.avatarUrl" :src="ch.avatarUrl" :alt="ch.name" class="ch-avatar-sm" />
                      <div v-else class="ch-avatar-fallback-sm">{{ getInitials(ch.name) }}</div>
                      <div>
                        <div class="ch-table-name">{{ ch.name }}</div>
                        <div class="ch-table-handle">{{ ch.handle || '—' }}</div>
                      </div>
                    </router-link>
                  </td>
                  <td>
                    <span class="ch-status-badge" :class="`is-${ch.status}`">
                      {{ statusLabel(ch.status) }}
                    </span>
                  </td>
                  <td class="text-right">{{ ch.totalVideos ?? 0 }}</td>
                  <td class="text-right ch-text-emerald">{{ ch.risingVideoCount ?? 0 }}</td>
                  <td class="text-right" :class="isChannelOverThreshold(ch) ? 'ch-text-rose ch-bold' : ''">
                    {{ ch.maxVph !== null && ch.maxVph !== undefined ? formatExact(ch.maxVph) : '—' }}
                  </td>
                  <td class="text-right">
                    {{ ch.alertVphThreshold !== null ? formatExact(ch.alertVphThreshold) : '—' }}
                  </td>
                  <td class="text-right">{{ ch.scanLimit ?? 15 }}</td>
                  <td class="text-right ch-table-actions">
                    <button type="button" class="ch-tbtn" @click="handleOpenEdit(ch)">Sửa</button>
                    <button
                      v-if="ch.status === 'active'"
                      type="button"
                      class="ch-tbtn"
                      @click="handlePause(ch.id)"
                    >
                      Tạm dừng
                    </button>
                    <button
                      v-else-if="ch.status === 'paused'"
                      type="button"
                      class="ch-tbtn ch-tbtn--emerald"
                      @click="handleResume(ch.id)"
                    >
                      Bật lại
                    </button>
                    <button
                      v-else
                      type="button"
                      class="ch-tbtn ch-tbtn--emerald"
                      @click="handleRestore(ch.id)"
                    >
                      Khôi phục
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </template>
    </template>

    <!-- SUBTAB 2: SO SÁNH KÊNH -->
    <ChannelComparePanel v-else-if="activeSubTab === 'compare'" />

    <!-- SUBTAB 3: LỊCH ĐĂNG & GIỜ VÀNG -->
    <ChannelSchedulePanel v-else />

    <!-- Modals (100% logic gốc) -->
    <AddChannelModal
      v-model="showAddModal"
      :existing-channels="channelStore.channels"
      @added="handleChannelAdded"
      @resumed="handleResume"
      @restored="handleRestore"
      @access-key-required="handleAccessKeyRequired"
    />

    <BulkAddChannelsModal
      v-model="showBulkAddModal"
      :existing-channels="channelStore.channels"
      @bulk-added="handleBulkAdded"
      @access-key-required="handleAccessKeyRequired"
    />

    <EditChannelModal
      v-model="showEditModal"
      :channel="editingChannel"
      @save="handleSaveEdit"
    />

    <AccessKeyPromptModal
      :model-value="showAccessKeyModal"
      :initial-error="accessKeyError"
      @update:model-value="handleAccessModalChange"
      @confirmed="handleAccessKeyConfirmed"
    />

    <ChannelDeleteModal
      v-model="showDeleteModal"
      :channel="channelToDelete"
      @confirm="handleConfirmArchive"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ChannelComparePanel from '@/components/channels/ChannelComparePanel.vue';
import ChannelSchedulePanel from '@/components/channels/ChannelSchedulePanel.vue';
import ChannelDeleteModal from '@/components/channels/ChannelDeleteModal.vue';
import AddChannelModal from '@/features/channels/components/AddChannelModal.vue';
import BulkAddChannelsModal from '@/features/channels/components/BulkAddChannelsModal.vue';
import EditChannelModal from '@/features/channels/components/EditChannelModal.vue';
import AccessKeyPromptModal from '@/components/ui/AccessKeyPromptModal.vue';
import { useToast } from '@/composables/useToast';
import { useWorkspaceBadges } from '@/composables/useWorkspaceBadges';
import { AccessKeyRequiredError } from '@/services/channel-service';
import { collectorService } from '@/services/collector-service';
import { useChannelStore } from '@/stores/channel-store';
import { Channel, ChannelStatus } from '@/types/channel';
import { getSupabase, isSupabaseConfigured } from '@/services/supabase';

type ChannelSubTab = 'list' | 'compare' | 'schedule';
type ChannelViewMode = 'grid' | 'table';

const VIEW_MODE_KEY = 'bbdt_channels_em_view_mode';

const route = useRoute();
const router = useRouter();
const channelStore = useChannelStore();
const { showToast } = useToast();
const { scanRevision, refreshWorkspaceBadges, bumpScanRevision } = useWorkspaceBadges();

const activeSubTab = ref<ChannelSubTab>('list');
const viewMode = ref<ChannelViewMode>(loadViewMode());
const searchQuery = ref('');
const currentFilter = ref<'all' | ChannelStatus | 'rising'>('all');
const currentSort = ref<'newest' | 'name' | 'last_scan' | 'max_vph' | 'rising_count'>('newest');
const mobileFiltersOpen = ref(false);

const activeFilterCount = computed(() => {
  let count = 0;
  if (searchQuery.value.trim()) count++;
  if (currentSort.value !== 'newest') count++;
  return count;
});

const showAddModal = ref(false);
const showBulkAddModal = ref(false);
const showEditModal = ref(false);
const showDeleteModal = ref(false);
const editingChannel = ref<Channel | null>(null);
const channelToDelete = ref<Channel | null>(null);

const showAccessKeyModal = ref(false);
const accessKeyError = ref<string | null>(null);
const isCollecting = ref(false);
let pendingAction: (() => Promise<any>) | null = null;
const accessActionRunning = ref(false);

const channelStatsMap = ref<Record<string, { totalVideos: number; risingCount: number; maxVph: number | null }>>({});

function loadViewMode(): ChannelViewMode {
  if (typeof window === 'undefined') return 'grid';
  try {
    const saved = window.localStorage.getItem(VIEW_MODE_KEY);
    if (saved === 'grid' || saved === 'table') return saved;
  } catch {}
  return 'grid';
}

function setViewMode(mode: ChannelViewMode) {
  viewMode.value = mode;
  try {
    window.localStorage.setItem(VIEW_MODE_KEY, mode);
  } catch {}
}

function setSubTab(tab: ChannelSubTab) {
  activeSubTab.value = tab;
  const nextQuery = { ...route.query };
  if (tab === 'list') delete nextQuery.subtab;
  else nextQuery.subtab = tab;
  router.replace({ query: nextQuery });
}

watch(
  () => route.query.subtab,
  (val) => {
    if (val === 'compare' || val === 'schedule' || val === 'list') {
      activeSubTab.value = val;
    } else {
      activeSubTab.value = 'list';
    }
  },
  { immediate: true }
);

async function loadChannelTelemetry() {
  if (!isSupabaseConfigured()) return;
  const supabase = getSupabase();
  if (!supabase) return;
  try {
    const { data, error } = await supabase
      .from('channel_video_current_stats')
      .select('channel_id, total_videos, rising_video_count, max_vph');

    if (!error && data) {
      const statsObj: Record<string, { totalVideos: number; risingCount: number; maxVph: number | null }> = {};
      for (const row of data) {
        statsObj[row.channel_id] = {
          totalVideos: Number(row.total_videos) || 0,
          risingCount: Number(row.rising_video_count) || 0,
          maxVph: row.max_vph !== null && row.max_vph !== undefined ? Number(row.max_vph) : null,
        };
      }
      channelStatsMap.value = statsObj;
    }
  } catch {
    // Fail-open
  }
}

async function loadData() {
  await channelStore.fetchChannels();
  await loadChannelTelemetry();
}

watch(scanRevision, () => {
  loadData();
});

onMounted(() => {
  loadData();
});

const enrichedChannels = computed<Channel[]>(() =>
  channelStore.channels.map((ch) => {
    const stats = channelStatsMap.value[ch.id];
    return stats
      ? {
          ...ch,
          totalVideos: stats.totalVideos,
          risingVideoCount: stats.risingCount,
          maxVph: stats.maxVph,
        }
      : ch;
  })
);

const risingChannelsCount = computed(() =>
  enrichedChannels.value.filter((c) => (c.risingVideoCount || 0) > 0).length
);

function isChannelOverThreshold(ch: Channel): boolean {
  return (
    ch.maxVph !== null &&
    ch.maxVph !== undefined &&
    ch.alertVphThreshold !== null &&
    ch.alertVphThreshold !== undefined &&
    ch.maxVph >= ch.alertVphThreshold
  );
}

const totalRisingVideos = computed(() =>
  enrichedChannels.value.reduce((acc, ch) => acc + (ch.risingVideoCount || 0), 0)
);

const maxNetworkVph = computed(() => {
  let max: number | null = null;
  for (const ch of enrichedChannels.value) {
    if (ch.maxVph !== null && ch.maxVph !== undefined) {
      if (max === null || ch.maxVph > max) max = ch.maxVph;
    }
  }
  return max;
});

const filteredChannels = computed(() => {
  let result = [...enrichedChannels.value];

  if (currentFilter.value === 'rising') {
    result = result.filter((c) => (c.risingVideoCount || 0) > 0);
  } else if (currentFilter.value !== 'all') {
    result = result.filter((c) => c.status === currentFilter.value);
  }

  const q = searchQuery.value.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (c) => c.name.toLowerCase().includes(q) || (c.handle && c.handle.toLowerCase().includes(q))
    );
  }

  if (currentSort.value === 'newest') {
    result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } else if (currentSort.value === 'name') {
    result.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  } else if (currentSort.value === 'last_scan') {
    result.sort((a, b) => {
      const timeA = a.lastScanAt ? new Date(a.lastScanAt).getTime() : 0;
      const timeB = b.lastScanAt ? new Date(b.lastScanAt).getTime() : 0;
      return timeB - timeA;
    });
  } else if (currentSort.value === 'max_vph') {
    result.sort((a, b) => (b.maxVph || 0) - (a.maxVph || 0));
  } else if (currentSort.value === 'rising_count') {
    result.sort((a, b) => (b.risingVideoCount || 0) - (a.risingVideoCount || 0));
  }

  return result;
});

function resetFilters() {
  searchQuery.value = '';
  currentFilter.value = 'all';
  currentSort.value = 'newest';
}

function handleOpenEdit(channel: Channel) {
  editingChannel.value = channel;
  showEditModal.value = true;
}

function handleRequestArchive(id: string) {
  const ch = channelStore.channels.find((c) => c.id === id);
  channelToDelete.value = ch || null;
  showDeleteModal.value = true;
}

async function handleConfirmArchive(id: string) {
  await handleArchive(id);
}

function handleAccessModalChange(isOpen: boolean) {
  showAccessKeyModal.value = isOpen;
  if (!isOpen) {
    pendingAction = null;
    accessKeyError.value = null;
  }
}

function handleAccessKeyRequired(action: () => Promise<any>, errorMsg?: string) {
  pendingAction = action;
  accessKeyError.value = errorMsg || 'Vui lòng nhập Mã truy cập để thực hiện thao tác.';
  showAccessKeyModal.value = true;
}

async function executeWithAccessKey(action: () => Promise<any>) {
  try {
    await action();
  } catch (err: any) {
    if (err instanceof AccessKeyRequiredError || err.name === 'AccessKeyRequiredError') {
      handleAccessKeyRequired(action, err.message);
    } else {
      showToast(err.message || 'Thao tác không thành công.', 'error');
    }
  }
}

async function handleAccessKeyConfirmed() {
  if (!pendingAction || accessActionRunning.value) return;
  const action = pendingAction;
  accessActionRunning.value = true;
  try {
    accessKeyError.value = null;
    await action();
    pendingAction = null;
    showAccessKeyModal.value = false;
    accessKeyError.value = null;
  } catch (err: any) {
    if (err instanceof AccessKeyRequiredError || err.name === 'AccessKeyRequiredError') {
      pendingAction = action;
      accessKeyError.value = err?.message || 'Mã truy cập không chính xác. Vui lòng nhập lại.';
      showAccessKeyModal.value = true;
    } else {
      pendingAction = null;
      showAccessKeyModal.value = false;
      showToast(err.message || 'Thao tác không thành công.', 'error');
    }
  } finally {
    accessActionRunning.value = false;
  }
}

async function handlePause(id: string) {
  if (showAccessKeyModal.value || pendingAction !== null || accessActionRunning.value) return;
  await executeWithAccessKey(async () => {
    const ch = await channelStore.pauseChannel(id);
    showToast(`Đã tạm dừng theo dõi ${ch.name}`, 'info');
  });
}

async function handleResume(id: string) {
  if (showAccessKeyModal.value || pendingAction !== null || accessActionRunning.value) return;
  await executeWithAccessKey(async () => {
    const ch = await channelStore.resumeChannel(id);
    showToast(`Đã bật lại theo dõi ${ch.name}`, 'success');
  });
}

async function handleArchive(id: string) {
  if (showAccessKeyModal.value || pendingAction !== null || accessActionRunning.value) return;
  await executeWithAccessKey(async () => {
    const ch = await channelStore.archiveChannel(id);
    showToast(`Đã lưu trữ kênh ${ch.name}`, 'info');
  });
}

async function handleRestore(id: string) {
  if (showAccessKeyModal.value || pendingAction !== null || accessActionRunning.value) return;
  await executeWithAccessKey(async () => {
    const ch = await channelStore.restoreChannel(id);
    showToast(`Đã khôi phục kênh ${ch.name}`, 'success');
  });
}

async function handleSaveEdit(payload: {
  id: string;
  scanLimit: number | null;
  alertThreshold: number | null;
  notes: string;
}) {
  if (showAccessKeyModal.value || pendingAction !== null || accessActionRunning.value) return;
  await executeWithAccessKey(async () => {
    const ch = await channelStore.updateChannel(payload.id, {
      scanLimit: payload.scanLimit,
      alertVphThreshold: payload.alertThreshold,
      notes: payload.notes,
    });
    showToast(`Đã lưu cấu hình cho ${ch.name}`, 'success');
    await refreshWorkspaceBadges();
  });
}

function handleChannelAdded() {
  showToast('Đã thêm kênh đối thủ mới!', 'success');
  loadData();
}

function handleBulkAdded() {
  showToast('Đã thêm danh sách kênh đối thủ!', 'success');
  loadData();
}

async function handleTriggerCollection() {
  if (isCollecting.value || showAccessKeyModal.value || pendingAction !== null || accessActionRunning.value) return;
  await executeWithAccessKey(async () => {
    isCollecting.value = true;
    try {
      showToast('Đang quét dữ liệu kênh đối thủ...', 'info');
      const res = await collectorService.triggerCollection();
      if (res.skipped) {
        showToast(res.reason || 'Đang có phiên kiểm tra khác hoạt động.', 'warning');
      } else if (res.success && res.run) {
        showToast(
          `Đã quét ${res.run.channelsSuccess}/${res.run.channelsTotal} kênh • ${res.run.videosFound} video`,
          'success',
          4200
        );
        await loadData();
        await refreshWorkspaceBadges();
        bumpScanRevision();
      }
    } finally {
      isCollecting.value = false;
    }
  });
}

function statusLabel(status: ChannelStatus): string {
  if (status === 'active') return 'Đang theo dõi';
  if (status === 'paused') return 'Tạm dừng';
  return 'Đã lưu trữ';
}

function formatExact(val: number): string {
  return Math.round(val).toLocaleString('vi-VN');
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Chưa quét';
  const diff = Date.now() - new Date(iso).getTime();
  if (isNaN(diff) || diff < 0) return 'Vừa xong';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${Math.max(1, mins)} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
</script>

<style scoped>
.ch-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.ch-header {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (min-width: 768px) {
  .ch-header {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.ch-title {
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.ch-desc {
  margin-top: 2px;
  font-size: 13px;
  color: var(--em-text-muted);
}

.ch-header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ch-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid var(--em-border);
  cursor: pointer;
  transition: background-color 150ms ease;
}

.ch-btn svg {
  width: 14px;
  height: 14px;
}

.ch-btn--primary {
  background: var(--em-cta-bg);
  color: var(--em-cta-text);
  border-color: transparent;
}

.ch-btn--primary:hover:not(:disabled) {
  background: var(--em-cta-hover);
}

.ch-btn--secondary {
  background: var(--em-surface);
  color: var(--em-text);
}

.ch-btn--secondary:hover:not(:disabled) {
  background: var(--em-surface-elevated);
}

/* Subtabs */
.ch-subtabs-wrap {
  display: flex;
}

.ch-subtabs {
  display: inline-flex;
  padding: 4px;
  border-radius: 12px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  overflow-x: auto;
  max-width: 100%;
}

.ch-subtab {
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

.ch-subtab:hover {
  color: var(--em-text);
}

.ch-subtab.is-active {
  background: var(--em-surface-elevated);
  color: var(--em-text);
  box-shadow: var(--em-shadow-xs);
}

.ch-subtab-count {
  padding: 1px 6px;
  border-radius: 9999px;
  font-size: 10px;
  font-weight: 700;
  background: var(--em-bg);
  color: var(--em-text-muted);
}

/* KPIs */
.ch-kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

@media (min-width: 640px) {
  .ch-kpi-grid {
    gap: 14px;
  }
}

@media (min-width: 1024px) {
  .ch-kpi-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.ch-kpi-card {
  min-width: 0;
  padding: 13px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
}

@media (min-width: 640px) {
  .ch-kpi-card {
    padding: 16px;
  }
}

.ch-kpi-label {
  font-size: 12px;
  color: var(--em-text-muted);
}

.ch-kpi-val {
  margin-top: 6px;
  font-size: 22px;
  font-weight: 700;
}

@media (min-width: 640px) {
  .ch-kpi-val {
    font-size: 26px;
  }
}

.ch-kpi-sub {
  margin-top: 4px;
  font-size: 11px;
  color: var(--em-text-muted);
}

/* Filter Bar */
.ch-filter-bar {
  padding: 14px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (min-width: 1200px) {
  .ch-filter-bar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.ch-filter-top {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.ch-filter-pills {
  display: flex;
  flex-wrap: nowrap;
  overflow-x: auto;
  gap: 6px;
  max-width: 100%;
}

@media (min-width: 768px) {
  .ch-filter-pills {
    flex-wrap: wrap;
    overflow-x: visible;
  }
}

.ch-pill {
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

.ch-mobile-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ch-mobile-filter-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 38px;
  padding: 7px 12px;
  border-radius: 11px;
  border: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
  color: var(--em-text);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.ch-mobile-filter-btn svg {
  width: 15px;
  height: 15px;
  color: var(--em-text-muted);
}

.ch-mobile-filter-btn.is-open {
  border-color: var(--em-border-strong);
  background: var(--em-bg);
}

.ch-mobile-filter-badge {
  padding: 1px 6px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 700;
  background: var(--em-accent-rose-soft);
  color: var(--em-accent-rose);
}

@media (min-width: 768px) {
  .ch-mobile-filter-bar {
    display: none;
  }
}

@media (max-width: 767px) {
  .ch-desktop-only {
    display: none !important;
  }
  .ch-controls:not(.is-mobile-open) {
    display: none;
  }
  .ch-header-actions {
    width: 100%;
  }
  .ch-search-wrap,
  .ch-search-input,
  .ch-select {
    width: 100%;
    min-height: 40px;
  }
}

.ch-pill.is-active {
  background: var(--em-cta-bg);
  color: var(--em-cta-text);
  border-color: transparent;
  font-weight: 600;
}

.ch-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.ch-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.ch-search-icon {
  position: absolute;
  left: 10px;
  width: 14px;
  height: 14px;
  color: var(--em-text-muted);
  pointer-events: none;
}

.ch-search-input {
  width: 185px;
  padding: 7px 10px 7px 30px;
  border-radius: 11px;
  border: 1px solid var(--em-border);
  background: var(--em-bg);
  color: var(--em-text);
  font-size: 12px;
  outline: none;
}

.ch-select {
  padding: 7px 10px;
  border-radius: 11px;
  border: 1px solid var(--em-border);
  background: var(--em-bg);
  color: var(--em-text);
  font-size: 12px;
  font-weight: 500;
}

.ch-view-switch {
  display: inline-flex;
  padding: 3px;
  border-radius: 11px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
}

.ch-view-btn {
  padding: 5px 7px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--em-text-muted);
  cursor: pointer;
  display: inline-flex;
}

.ch-view-btn svg {
  width: 15px;
  height: 15px;
}

.ch-view-btn.is-active {
  background: var(--em-surface-elevated);
  color: var(--em-text);
}

/* Channel Grid (grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4) */
.ch-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}

@media (min-width: 768px) {
  .ch-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1280px) {
  .ch-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 1536px) {
  .ch-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.ch-card {
  padding: 16px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
  transition: border-color 150ms ease;
}

.ch-card:hover {
  border-color: var(--em-border-strong);
}

.ch-card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.ch-card__identity {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  text-decoration: none;
  color: inherit;
}

.ch-avatar,
.ch-avatar-fallback {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  flex-shrink: 0;
}

.ch-avatar {
  object-fit: cover;
}

.ch-avatar-fallback {
  background: linear-gradient(135deg, #F43F5E, #F97316);
  color: #FFFFFF;
  font-size: 13px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ch-card__names {
  min-width: 0;
}

.ch-card__name {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ch-card__identity:hover .ch-card__name {
  color: var(--em-accent-rose);
}

.ch-card__handle {
  margin-top: 2px;
  font-size: 11px;
  color: var(--em-text-muted);
  display: flex;
  gap: 5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Switch */
.ch-switch {
  position: relative;
  width: 36px;
  height: 20px;
  border-radius: 9999px;
  border: 2px solid transparent;
  background: var(--em-border-strong);
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 180ms ease;
}

.ch-switch.is-on {
  background: #10B981;
}

.ch-switch__thumb {
  position: absolute;
  top: 0;
  left: 0;
  width: 16px;
  height: 16px;
  border-radius: 9999px;
  background: #FFFFFF;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
  transition: transform 180ms ease;
}

.ch-switch.is-on .ch-switch__thumb {
  transform: translateX(16px);
}

.ch-restore-pill {
  padding: 4px 10px;
  border-radius: 9999px;
  border: 1px solid rgba(16, 185, 129, 0.35);
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.ch-card__stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  padding: 10px;
  border-radius: 12px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
  text-align: center;
}

.ch-stat-label {
  font-size: 10px;
  color: var(--em-text-muted);
}

.ch-stat-val {
  margin-top: 2px;
  font-size: 13px;
  font-weight: 700;
}

.ch-card__meta {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--em-text-muted);
}

.ch-card__meta b {
  color: var(--em-text);
}

.ch-card__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--em-border);
}

.ch-card-btn {
  flex: 1;
  padding: 8px 10px;
  border-radius: 11px;
  background: var(--em-surface-elevated);
  border: 1px solid var(--em-border);
  color: var(--em-text);
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
}

.ch-card-btn:hover {
  background: var(--em-surface-hover);
}

.ch-card-btn--icon {
  flex: 0 0 auto;
  padding: 8px;
  display: inline-flex;
  color: var(--em-text-muted);
}

.ch-card-btn--icon:hover {
  color: var(--em-accent-rose);
}

.ch-card-btn--icon svg {
  width: 15px;
  height: 15px;
}

/* Table View */
.ch-table-card {
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  overflow: hidden;
}

.ch-table-scroll {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.ch-table {
  width: 100%;
  min-width: 720px;
  border-collapse: collapse;
  font-size: 12px;
  text-align: left;
}

.ch-table th {
  padding: 11px 12px;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.ch-table td {
  padding: 11px 12px;
  vertical-align: middle;
}

.ch-table-chan {
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: inherit;
}

.ch-avatar-sm,
.ch-avatar-fallback-sm {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  flex-shrink: 0;
}

.ch-avatar-sm {
  object-fit: cover;
}

.ch-avatar-fallback-sm {
  background: linear-gradient(135deg, #F43F5E, #F97316);
  color: #FFFFFF;
  font-size: 10px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ch-table-name {
  font-weight: 600;
}

.ch-table-handle {
  font-size: 11px;
  color: var(--em-text-muted);
}

.ch-status-badge {
  display: inline-block;
  padding: 3px 8px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 600;
}

.ch-status-badge.is-active {
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
}

.ch-status-badge.is-paused {
  background: rgba(245, 158, 11, 0.14);
  color: #F59E0B;
}

.ch-status-badge.is-archived {
  background: var(--em-surface-elevated);
  color: var(--em-text-muted);
}

.ch-table-actions {
  white-space: nowrap;
}

.ch-tbtn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
  color: var(--em-text);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  margin-left: 6px;
}

.ch-tbtn--emerald {
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
  border-color: transparent;
}

.ch-empty-card {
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

.ch-empty-title,
.ch-error-title {
  font-size: 15px;
  font-weight: 700;
}

.ch-error-title {
  color: var(--em-accent-rose);
}

.ch-empty-desc {
  font-size: 12px;
  color: var(--em-text-muted);
  max-width: 440px;
}

.ch-skel-card {
  height: 196px;
  border-radius: 16px;
}

.ch-text-rose {
  color: var(--em-accent-rose);
}

.ch-text-emerald {
  color: var(--em-accent-emerald);
}

.ch-bold {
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
