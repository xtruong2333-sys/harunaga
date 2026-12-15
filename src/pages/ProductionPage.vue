<template>
  <div class="pr-page">
    <!-- 1. Page Header -->
    <div class="pr-header">
      <div>
        <h1 class="pr-title font-display">Tiến Độ Sản Xuất</h1>
        <p class="pr-desc">
          Theo dõi ý tưởng từ video đối thủ qua từng giai đoạn đến khi xuất bản hoàn chỉnh.
        </p>
      </div>

      <div class="pr-header-actions">
        <button
          v-if="hasPublishedYoutubeLinks"
          type="button"
          class="pr-btn pr-btn--emerald"
          title="Cập nhật lượt xem & VPH mới nhất cho các video đã đăng"
          :disabled="interactionsLocked || syncingAllPublished"
          @click="handleSyncPublished()"
        >
          <svg :class="{ 'em-spin': syncingAllPublished }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>{{ syncingAllPublished ? 'Đang đồng bộ...' : 'Cập nhật chỉ số đã đăng' }}</span>
        </button>

        <button
          type="button"
          class="pr-btn pr-btn--secondary"
          title="Tải lại danh sách tiến độ"
          :disabled="interactionsLocked"
          @click="loadItems"
        >
          <svg :class="{ 'em-spin': loading }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>{{ loading ? 'Đang tải...' : 'Làm mới' }}</span>
        </button>
      </div>
    </div>

    <!-- 2. 4 KPI Cards -->
    <section class="pr-kpi-grid tabular-nums">
      <div class="pr-kpi-card">
        <div class="pr-kpi-label">Đang triển khai</div>
        <div class="pr-kpi-val font-display">{{ stats.activeCount }}</div>
        <div class="pr-kpi-sub">Từ Ý tưởng đến Đang chỉnh sửa</div>
      </div>
      <div class="pr-kpi-card">
        <div class="pr-kpi-label">Ý tưởng mới</div>
        <div class="pr-kpi-val font-display pr-text-blue">{{ stats.ideaCount }}</div>
        <div class="pr-kpi-sub">Chờ nghiên cứu & kịch bản</div>
      </div>
      <div class="pr-kpi-card">
        <div class="pr-kpi-label">Đang sản xuất / dựng</div>
        <div class="pr-kpi-val font-display pr-text-amber">{{ stats.inProductionCount }}</div>
        <div class="pr-kpi-sub">Quay phim & hậu kỳ</div>
      </div>
      <div class="pr-kpi-card">
        <div class="pr-kpi-label">Đã xuất bản</div>
        <div class="pr-kpi-val font-display pr-text-emerald">{{ stats.publishedCount }}</div>
        <div class="pr-kpi-sub">Tổng đang hoạt động: {{ nonArchivedCount }}</div>
      </div>
    </section>

    <!-- 3. Filter & View Mode Toolbar -->
    <section class="pr-toolbar">
      <div class="pr-toolbar-left">
        <div class="pr-search-wrap">
          <svg class="pr-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            v-model="filterState.searchQuery"
            type="search"
            class="pr-search-input"
            placeholder="Tìm tiêu đề, kênh nguồn, ghi chú..."
            aria-label="Tìm mục sản xuất"
          />
        </div>

        <select v-model="filterState.status" class="pr-select" aria-label="Lọc trạng thái">
          <option value="all">Trạng thái: Đang hoạt động ({{ nonArchivedCount }})</option>
          <option v-for="st in ALL_STATUS_OPTIONS" :key="st" :value="st">
            {{ STATUS_LABELS[st] }} ({{ statusCounts[st] }})
          </option>
        </select>

        <select v-model="filterState.priority" class="pr-select" aria-label="Lọc ưu tiên">
          <option value="all">Ưu tiên: Tất cả</option>
          <option value="high">Cao</option>
          <option value="normal">Bình thường</option>
          <option value="low">Thấp</option>
        </select>

        <select v-model="filterState.sortBy" class="pr-select" aria-label="Sắp xếp">
          <option value="updated_desc">Sắp xếp: Cập nhật gần nhất</option>
          <option value="created_desc">Sắp xếp: Mới tạo nhất</option>
          <option value="priority_desc">Sắp xếp: Ưu tiên cao nhất</option>
        </select>

        <button
          v-if="hasActiveFilters"
          type="button"
          class="pr-clear-btn"
          @click="resetFilters"
        >
          Đặt lại
        </button>
      </div>

      <div class="pr-view-switch" role="group" aria-label="Chế độ hiển thị">
        <button
          type="button"
          class="pr-view-btn"
          :class="{ 'is-active': viewMode === 'board' }"
          title="Bảng quy trình (Kanban)"
          @click="setViewMode('board')"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
          </svg>
          <span>Kanban</span>
        </button>
        <button
          type="button"
          class="pr-view-btn"
          :class="{ 'is-active': viewMode === 'list' }"
          title="Danh sách (Bảng)"
          @click="setViewMode('list')"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
          </svg>
          <span>Danh sách</span>
        </button>
      </div>
    </section>

    <!-- 4. Main Content -->
    <section class="pr-stage" aria-label="Nội dung Tiến Độ Sản Xuất">
      <!-- Skeleton -->
      <div v-if="loading && items.length === 0" class="pr-kanban-scroll">
        <div class="pr-kanban-track">
          <div v-for="n in 4" :key="n" class="pr-skel-col skeleton-shimmer"></div>
        </div>
      </div>

      <!-- Error -->
      <div v-else-if="error && items.length === 0" class="pr-empty-card">
        <div class="pr-error-title">Không thể tải Tiến Độ Sản Xuất</div>
        <div class="pr-empty-desc">{{ error }}</div>
        <button type="button" class="pr-btn pr-btn--primary" @click="loadItems">Thử lại</button>
      </div>

      <!-- Empty Dataset -->
      <div v-else-if="items.length === 0" class="pr-empty-card">
        <div class="pr-empty-title">Chưa có nội dung nào trong Tiến Độ Sản Xuất</div>
        <div class="pr-empty-desc">
          Bấm nút "+ Sản xuất" trên thẻ video ở trang Săn Video hoặc đẩy trực tiếp từ Trợ Lý AI để bắt đầu quy trình.
        </div>
        <router-link to="/san-video" class="pr-btn pr-btn--primary">
          Đi tới Săn Video
        </router-link>
      </div>

      <!-- Filter Mismatch -->
      <div v-else-if="filteredItems.length === 0" class="pr-empty-card">
        <div class="pr-empty-title">Không tìm thấy mục phù hợp với bộ lọc</div>
        <div class="pr-empty-desc">Thử xóa từ khóa tìm kiếm hoặc đặt lại trạng thái lọc.</div>
        <button type="button" class="pr-btn pr-btn--secondary" @click="resetFilters">
          Đặt lại bộ lọc
        </button>
      </div>

      <!-- VIEW 1: KANBAN BOARD (Smooth horizontal scroll + Drag & Drop) -->
      <div v-else-if="viewMode === 'board'" class="pr-kanban-scroll">
        <div class="pr-kanban-track">
          <section
            v-for="col in visibleColumns"
            :key="col.status"
            class="pr-col"
            :class="{ 'is-drag-over': dragOverStatus === col.status }"
            @dragover.prevent="onDragOverCol(col.status)"
            @dragleave="onDragLeaveCol(col.status)"
            @drop.prevent="onDropOnCol(col.status)"
          >
            <header class="pr-col__head">
              <div class="pr-col__title-wrap">
                <span class="pr-col__dot" :style="{ background: col.dot }"></span>
                <h2 class="pr-col__title">{{ STATUS_LABELS[col.status] }}</h2>
              </div>
              <span class="pr-col__count tabular-nums">{{ groupedByStatus[col.status].length }}</span>
            </header>

            <div class="pr-col__body">
              <div
                v-if="groupedByStatus[col.status].length === 0"
                class="pr-col__empty"
              >
                Chưa có thẻ nào
              </div>

              <article
                v-for="card in groupedByStatus[col.status]"
                :key="card.id"
                class="pr-card"
                :class="{ 'is-busy': busyItemIds.has(card.id) }"
                :draggable="!interactionsLocked"
                @dragstart="onDragStart($event, card)"
                @dragend="onDragEnd"
              >
                <!-- Optional 16:9 Source Thumbnail -->
                <div
                  v-if="card.sourceVideo?.thumbnailUrl"
                  class="pr-card__thumb-wrap"
                  @click="openSourceVideo(card)"
                >
                  <img
                    :src="card.sourceVideo.thumbnailUrl"
                    :alt="getDisplayTitle(card)"
                    loading="lazy"
                    class="pr-card__thumb"
                  />
                </div>

                <!-- Priority & Source Channel -->
                <div class="pr-card__top">
                  <span class="pr-prio-badge" :class="`is-${card.priority}`">
                    {{ PRIORITY_LABELS[card.priority] }}
                  </span>
                  <span class="pr-card__source">
                    {{ card.sourceVideo?.channelName || (card.sourceVideoId ? 'Video nguồn không còn trong hệ thống.' : 'Ý tưởng tự lên') }}
                  </span>
                </div>

                <!-- Title & Notes -->
                <h3 class="pr-card__title pr-card__clickable" title="Bấm để xem & chỉnh sửa chi tiết" @click="openEditModal(card)">
                  {{ getDisplayTitle(card) }}
                </h3>
                <p
                  v-if="card.notes"
                  class="pr-card__notes pr-card__clickable"
                  title="Bấm để xem đầy đủ gói nội dung & ghi chú"
                  @click="openEditModal(card)"
                >
                  {{ card.notes }}
                </p>

                <!-- Published Performance Comparison Card (only in Published column) -->
                <div v-if="card.status === 'published'" class="pr-compare-box tabular-nums">
                  <div class="pr-compare-head">
                    <span class="pr-compare-kicker">Đối chiếu hiệu quả</span>
                    <a
                      v-if="card.publishedUrl"
                      :href="card.publishedUrl"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="pr-compare-link"
                      @click.stop
                    >
                      Mở video ↗
                    </a>
                  </div>

                  <div class="pr-compare-grid">
                    <div class="pr-compare-col pr-compare-col--yours">
                      <div class="pr-compare-label">Video của bạn</div>
                      <template v-if="card.publishedUrl">
                        <div class="pr-compare-views">
                          {{ card.publishedViews !== null && card.publishedViews !== undefined ? formatCompact(card.publishedViews) : 'Chờ đo' }}
                          <span class="pr-compare-unit">view</span>
                        </div>
                        <div
                          class="pr-compare-vph"
                          :class="isBeatingCompetitor(card) ? 'pr-text-emerald' : ''"
                        >
                          {{ card.publishedVph !== null && card.publishedVph !== undefined ? `${formatExact(card.publishedVph)} VPH` : '—' }}
                        </div>
                      </template>
                      <template v-else>
                        <div class="pr-compare-missing">Chưa gắn link</div>
                      </template>
                    </div>

                    <div class="pr-compare-col">
                      <div class="pr-compare-label">Đối thủ gốc</div>
                      <div class="pr-compare-views">
                        {{ card.sourceVideo?.latestViewCount !== null && card.sourceVideo?.latestViewCount !== undefined ? formatCompact(card.sourceVideo.latestViewCount) : '—' }}
                        <span v-if="card.sourceVideo?.latestViewCount !== null && card.sourceVideo?.latestViewCount !== undefined" class="pr-compare-unit">view</span>
                      </div>
                      <div class="pr-compare-vph">
                        {{ card.sourceVideo?.latestMeasuredVph !== null && card.sourceVideo?.latestMeasuredVph !== undefined ? `${formatExact(card.sourceVideo.latestMeasuredVph)} VPH` : '—' }}
                      </div>
                    </div>
                  </div>

                  <div v-if="card.publishedTitle" class="pr-compare-yt-title" :title="card.publishedTitle">
                    {{ card.publishedTitle }}
                  </div>

                  <div class="pr-compare-actions">
                    <button
                      v-if="card.publishedYoutubeId"
                      type="button"
                      class="pr-sync-btn"
                      :disabled="interactionsLocked || syncingItemIds.has(card.id)"
                      @click.stop="handleSyncPublished(card.id)"
                    >
                      <svg :class="{ 'em-spin': syncingItemIds.has(card.id) }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      <span>{{ syncingItemIds.has(card.id) ? 'Đang cập nhật...' : 'Cập nhật chỉ số' }}</span>
                    </button>
                    <button
                      v-else
                      type="button"
                      class="pr-sync-btn pr-sync-btn--attach"
                      :disabled="interactionsLocked"
                      @click.stop="openEditModal(card, true)"
                    >
                      {{ card.publishedUrl ? 'Sửa link YouTube' : '+ Gắn link video YouTube của bạn' }}
                    </button>
                    <span v-if="card.publishedSyncedAt" class="pr-compare-synced">
                      {{ formatRelativeTime(card.publishedSyncedAt) }}
                    </span>
                  </div>
                </div>

                <!-- Stage Switcher Select -->
                <div class="pr-card__stage-row">
                  <select
                    :value="card.status"
                    class="pr-stage-select"
                    :disabled="interactionsLocked"
                    aria-label="Đổi giai đoạn"
                    @change="onSelectStatus(card.id, $event)"
                  >
                    <option v-for="st in ACTIVE_WORKFLOW_STATUSES" :key="st" :value="st">
                      {{ STATUS_LABELS[st] }}
                    </option>
                    <option v-if="card.status === 'archived'" value="archived">
                      {{ STATUS_LABELS.archived }}
                    </option>
                  </select>
                </div>

                <!-- Quick Actions -->
                <div class="pr-card__footer">
                  <span class="pr-card__time tabular-nums">{{ formatRelativeTime(card.updatedAt) }}</span>
                  <div class="pr-card__actions">
                    <button
                      type="button"
                      class="pr-icon-btn"
                      title="Chỉnh sửa"
                      :disabled="interactionsLocked"
                      @click="openEditModal(card)"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>

                    <button
                      v-if="card.sourceVideo?.id"
                      type="button"
                      class="pr-icon-btn"
                      title="Xem video nguồn"
                      @click="openSourceVideo(card)"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    </button>

                    <button
                      v-if="card.status !== 'archived'"
                      type="button"
                      class="pr-icon-btn"
                      title="Lưu trữ"
                      :disabled="interactionsLocked"
                      @click="handleArchive(card.id)"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                      </svg>
                    </button>
                    <button
                      v-else
                      type="button"
                      class="pr-icon-btn pr-icon-btn--emerald"
                      title="Khôi phục về Ý tưởng"
                      :disabled="interactionsLocked"
                      @click="handleRestore(card.id)"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      class="pr-icon-btn pr-icon-btn--danger"
                      title="Xóa"
                      :disabled="interactionsLocked"
                      @click="openDeleteModal(card)"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              </article>
            </div>
          </section>
        </div>
      </div>

      <!-- VIEW 2: LIST TABLE -->
      <div v-else class="pr-table-card">
        <div class="pr-table-scroll">
          <table class="pr-table tabular-nums">
            <thead>
              <tr>
                <th>Nội dung & Kênh nguồn</th>
                <th>Giai đoạn</th>
                <th>Ưu tiên</th>
                <th class="text-right">Cập nhật</th>
                <th class="text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in filteredItems" :key="item.id">
                <td class="pr-table-main-cell">
                  <div class="pr-table-item-wrap">
                    <img
                      v-if="item.sourceVideo?.thumbnailUrl"
                      :src="item.sourceVideo.thumbnailUrl"
                      :alt="getDisplayTitle(item)"
                      class="pr-table-thumb"
                      @click="openSourceVideo(item)"
                    />
                    <div class="pr-table-meta">
                      <div class="pr-table-title">{{ getDisplayTitle(item) }}</div>
                      <div class="pr-table-sub">
                        {{ item.sourceVideo?.channelName || (item.sourceVideoId ? 'Video nguồn không còn trong hệ thống.' : 'Ý tưởng tự lên') }}
                        <template v-if="item.notes"> • {{ item.notes.slice(0, 75) }}{{ item.notes.length > 75 ? '...' : '' }}</template>
                      </div>
                      <div v-if="item.status === 'published'" class="pr-table-compare tabular-nums">
                        <template v-if="item.publishedUrl">
                          <a
                            :href="item.publishedUrl"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="pr-compare-link"
                          >
                            Video của bạn ↗
                          </a>
                          <span>
                            {{ item.publishedViews !== null && item.publishedViews !== undefined ? `${formatCompact(item.publishedViews)} view` : 'Chờ đo' }}
                            <template v-if="item.publishedVph !== null && item.publishedVph !== undefined">
                              • {{ formatExact(item.publishedVph) }} VPH
                            </template>
                          </span>
                          <span v-if="item.sourceVideo?.latestMeasuredVph" class="pr-muted">
                            (Đối thủ: {{ formatCompact(item.sourceVideo.latestViewCount || 0) }} view • {{ formatExact(item.sourceVideo.latestMeasuredVph) }} VPH)
                          </span>
                        </template>
                        <button
                          v-else
                          type="button"
                          class="pr-tbtn pr-tbtn--emerald"
                          style="margin-left: 0;"
                          @click="openEditModal(item, true)"
                        >
                          + Gắn link video YouTube của bạn
                        </button>
                      </div>
                    </div>
                  </div>
                </td>
                <td>
                  <select
                    :value="item.status"
                    class="pr-stage-select pr-stage-select--sm"
                    :disabled="interactionsLocked"
                    @change="onSelectStatus(item.id, $event)"
                  >
                    <option v-for="st in ACTIVE_WORKFLOW_STATUSES" :key="st" :value="st">
                      {{ STATUS_LABELS[st] }}
                    </option>
                    <option v-if="item.status === 'archived'" value="archived">
                      {{ STATUS_LABELS.archived }}
                    </option>
                  </select>
                </td>
                <td>
                  <span class="pr-prio-badge" :class="`is-${item.priority}`">
                    {{ PRIORITY_LABELS[item.priority] }}
                  </span>
                </td>
                <td class="text-right pr-muted">{{ formatRelativeTime(item.updatedAt) }}</td>
                <td class="text-right pr-table-actions">
                  <button
                    v-if="item.status === 'published' && item.publishedYoutubeId"
                    type="button"
                    class="pr-tbtn pr-tbtn--emerald"
                    :disabled="interactionsLocked || syncingItemIds.has(item.id)"
                    @click="handleSyncPublished(item.id)"
                  >
                    {{ syncingItemIds.has(item.id) ? 'Đang đo...' : 'Cập nhật chỉ số' }}
                  </button>
                  <button type="button" class="pr-tbtn" :disabled="interactionsLocked" @click="openEditModal(item)">
                    Sửa
                  </button>
                  <button
                    v-if="item.status !== 'archived'"
                    type="button"
                    class="pr-tbtn"
                    :disabled="interactionsLocked"
                    @click="handleArchive(item.id)"
                  >
                    Lưu trữ
                  </button>
                  <button
                    v-else
                    type="button"
                    class="pr-tbtn pr-tbtn--emerald"
                    :disabled="interactionsLocked"
                    @click="handleRestore(item.id)"
                  >
                    Khôi phục
                  </button>
                  <button
                    type="button"
                    class="pr-tbtn pr-tbtn--danger"
                    :disabled="interactionsLocked"
                    @click="openDeleteModal(item)"
                  >
                    Xóa
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- Modals (100% logic gốc) -->
    <ProductionEditModal
      v-model="showEditModal"
      :item="editingItem"
      :is-saving="isSavingEdit || editingItemBusy"
      :modal-error="editModalError"
      :focus-published-url="focusPublishedUrlInModal"
      @save="handleSaveEdit"
    />

    <ProductionDeleteModal
      v-model="showDeleteModal"
      :item="deletingItem"
      :is-deleting="isDeleting || deletingItemBusy"
      @confirm="handleConfirmDelete"
    />

    <AccessKeyPromptModal
      :model-value="showAccessKeyModal"
      :initial-error="accessKeyError"
      @update:model-value="handleAccessModalChange"
      @confirmed="onAccessKeyConfirmed"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import AccessKeyPromptModal from '@/components/ui/AccessKeyPromptModal.vue';
import ProductionEditModal from '@/components/production/ProductionEditModal.vue';
import ProductionDeleteModal from '@/components/production/ProductionDeleteModal.vue';
import { useToast } from '@/composables/useToast';
import { useWorkspaceBadges } from '@/composables/useWorkspaceBadges';
import {
  productionService,
  getStoredAccessKey,
  setStoredAccessKey,
  AccessKeyRequiredError,
} from '@/services/production-service';
import type {
  ProductionItem,
  ProductionFilterState,
  ProductionStatus,
  ProductionViewMode,
  ProductionUpdateInput,
} from '@/types/production';
import {
  ACTIVE_WORKFLOW_STATUSES,
  STATUS_LABELS,
  PRIORITY_LABELS,
  PRODUCTION_VIEW_MODE_STORAGE_KEY,
} from '@/types/production';

const ALL_STATUS_OPTIONS: ProductionStatus[] = [...ACTIVE_WORKFLOW_STATUSES, 'archived'];

const KANBAN_COLUMN_DEFS: Array<{ status: ProductionStatus; dot: string }> = [
  { status: 'idea', dot: '#3B82F6' },
  { status: 'research', dot: '#06B6D4' },
  { status: 'script', dot: '#8B5CF6' },
  { status: 'thumbnail', dot: '#EC4899' },
  { status: 'production', dot: '#F59E0B' },
  { status: 'editing', dot: '#F97316' },
  { status: 'published', dot: '#10B981' },
  { status: 'archived', dot: '#71717A' },
];

const router = useRouter();
const { showToast } = useToast();
const { refreshWorkspaceBadges } = useWorkspaceBadges();

const items = ref<ProductionItem[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);
const busyItemIds = ref<Set<string>>(new Set());
const isAnyMutationBusy = computed(() => busyItemIds.value.size > 0);
const syncingItemIds = ref<Set<string>>(new Set());
const syncingAllPublished = ref(false);
const draggingItemId = ref<string | null>(null);
const dragOverStatus = ref<ProductionStatus | null>(null);

const hasPublishedYoutubeLinks = computed(() =>
  items.value.some((i) => i.status !== 'archived' && Boolean(i.publishedYoutubeId))
);

const showAccessKeyModal = ref(false);
const accessKeyError = ref<string | null>(null);
let pendingAction: ((key: string) => Promise<void>) | null = null;
let loadRequestId = 0;

const interactionsLocked = computed(() => {
  return (
    loading.value ||
    isAnyMutationBusy.value ||
    showAccessKeyModal.value ||
    pendingAction !== null
  );
});

function getSafeViewMode(): ProductionViewMode {
  try {
    const saved = localStorage.getItem(PRODUCTION_VIEW_MODE_STORAGE_KEY);
    if (saved === 'board' || saved === 'list') return saved;
  } catch {}
  return 'board';
}

const viewMode = ref<ProductionViewMode>(getSafeViewMode());

function setViewMode(mode: ProductionViewMode) {
  viewMode.value = mode;
  try {
    localStorage.setItem(PRODUCTION_VIEW_MODE_STORAGE_KEY, mode);
  } catch {}
}

const filterState = ref<ProductionFilterState>({
  status: 'all',
  priority: 'all',
  searchQuery: '',
  sortBy: 'updated_desc',
});

const hasActiveFilters = computed(() => {
  return (
    filterState.value.status !== 'all' ||
    filterState.value.priority !== 'all' ||
    filterState.value.searchQuery.trim().length > 0
  );
});

function resetFilters() {
  filterState.value = {
    status: 'all',
    priority: 'all',
    searchQuery: '',
    sortBy: 'updated_desc',
  };
}

const stats = computed(() => productionService.computeSummaryStats(items.value));
const nonArchivedCount = computed(() => items.value.filter((i) => i.status !== 'archived').length);

const statusCounts = computed(() => {
  const map: Record<ProductionStatus, number> = {
    idea: 0,
    research: 0,
    script: 0,
    thumbnail: 0,
    production: 0,
    editing: 0,
    published: 0,
    archived: 0,
  };
  for (const item of items.value) {
    if (map[item.status] !== undefined) map[item.status]++;
  }
  return map;
});

const filteredItems = computed(() =>
  productionService.filterAndSortItems(items.value, filterState.value)
);

const visibleColumns = computed(() => {
  if (filterState.value.status === 'archived') {
    return KANBAN_COLUMN_DEFS.filter((c) => c.status === 'archived');
  }
  if (filterState.value.status !== 'all') {
    return KANBAN_COLUMN_DEFS.filter((c) => c.status === filterState.value.status);
  }
  return KANBAN_COLUMN_DEFS.filter((c) => c.status !== 'archived');
});

const groupedByStatus = computed(() => {
  const groups: Record<ProductionStatus, ProductionItem[]> = {
    idea: [],
    research: [],
    script: [],
    thumbnail: [],
    production: [],
    editing: [],
    published: [],
    archived: [],
  };
  for (const item of filteredItems.value) {
    if (groups[item.status]) groups[item.status].push(item);
  }
  return groups;
});

function handleAccessModalChange(isOpen: boolean) {
  showAccessKeyModal.value = isOpen;
  if (!isOpen) {
    pendingAction = null;
    accessKeyError.value = null;
  }
}

async function executeWithAccessKey(
  action: (key: string) => Promise<void>,
  itemIdsToBusy?: string[],
  onNonAuthError?: (err: Error) => void
) {
  if (
    loading.value ||
    isAnyMutationBusy.value ||
    (showAccessKeyModal.value && pendingAction !== null)
  ) {
    return;
  }

  ++loadRequestId;
  itemIdsToBusy?.forEach((id) => busyItemIds.value.add(id));

  const key = getStoredAccessKey();
  if (!key) {
    pendingAction = async () => {
      await executeWithAccessKey(action, itemIdsToBusy, onNonAuthError);
    };
    accessKeyError.value = null;
    showAccessKeyModal.value = true;
    itemIdsToBusy?.forEach((id) => busyItemIds.value.delete(id));
    return;
  }

  try {
    await action(key);
  } catch (err: any) {
    if (err instanceof AccessKeyRequiredError) {
      accessKeyError.value = err.message;
      pendingAction = async () => {
        await executeWithAccessKey(action, itemIdsToBusy, onNonAuthError);
      };
      showAccessKeyModal.value = true;
    } else if (onNonAuthError) {
      onNonAuthError(err);
    } else {
      showToast(err.message || 'Thao tác không thành công.', 'error');
    }
  } finally {
    itemIdsToBusy?.forEach((id) => busyItemIds.value.delete(id));
  }
}

async function onAccessKeyConfirmed(key: string) {
  setStoredAccessKey(key);
  showAccessKeyModal.value = false;
  accessKeyError.value = null;
  if (pendingAction) {
    const act = pendingAction;
    pendingAction = null;
    await act(key);
  }
}

async function loadItems() {
  if (isAnyMutationBusy.value || showAccessKeyModal.value || pendingAction !== null) return;
  const currentReqId = ++loadRequestId;
  loading.value = true;
  error.value = null;
  try {
    const data = await productionService.fetchProductionItems();
    if (currentReqId !== loadRequestId) return;
    items.value = data;
  } catch (err: any) {
    if (currentReqId !== loadRequestId) return;
    error.value = err.message || 'Không thể tải Tiến Độ Sản Xuất.';
  } finally {
    if (currentReqId === loadRequestId) loading.value = false;
  }
}

function onSelectStatus(id: string, e: Event) {
  const val = (e.target as HTMLSelectElement).value as ProductionStatus;
  handleChangeStatus({ id, status: val });
}

function onDragStart(e: DragEvent, card: ProductionItem) {
  if (interactionsLocked.value) return;
  draggingItemId.value = card.id;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', card.id);
  }
}

function onDragOverCol(status: ProductionStatus) {
  if (draggingItemId.value) {
    dragOverStatus.value = status;
  }
}

function onDragLeaveCol(status: ProductionStatus) {
  if (dragOverStatus.value === status) {
    dragOverStatus.value = null;
  }
}

function onDropOnCol(status: ProductionStatus) {
  const id = draggingItemId.value;
  draggingItemId.value = null;
  dragOverStatus.value = null;
  if (id) {
    handleChangeStatus({ id, status });
  }
}

function onDragEnd() {
  draggingItemId.value = null;
  dragOverStatus.value = null;
}

async function handleChangeStatus({ id, status }: { id: string; status: ProductionStatus }) {
  if (interactionsLocked.value) return;
  const target = items.value.find((i) => i.id === id);
  if (!target || target.status === status) return;

  await executeWithAccessKey(async (key) => {
    const updated = await productionService.changeProductionStatus(id, status, key);
    const idx = items.value.findIndex((i) => i.id === id);
    if (idx !== -1) items.value[idx] = updated;
    showToast(`Đã chuyển sang "${STATUS_LABELS[status]}"`, 'success');
    if (status === 'published' && !updated.publishedUrl) {
      openEditModal(updated, true);
    }
  }, [id]);
}

async function handleArchive(id: string) {
  if (interactionsLocked.value) return;
  await executeWithAccessKey(async (key) => {
    const updated = await productionService.archiveProductionItem(id, key);
    const idx = items.value.findIndex((i) => i.id === id);
    if (idx !== -1) items.value[idx] = updated;
    await refreshWorkspaceBadges();
    showToast('Đã chuyển mục vào lưu trữ.', 'info');
  }, [id]);
}

async function handleRestore(id: string) {
  if (interactionsLocked.value) return;
  await executeWithAccessKey(async (key) => {
    const updated = await productionService.restoreProductionItem(id, key);
    const idx = items.value.findIndex((i) => i.id === id);
    if (idx !== -1) items.value[idx] = updated;
    await refreshWorkspaceBadges();
    showToast('Đã khôi phục về Ý tưởng.', 'success');
  }, [id]);
}

// Edit Modal
const showEditModal = ref(false);
const editingItem = ref<ProductionItem | null>(null);
const isSavingEdit = ref(false);
const editModalError = ref<string | null>(null);
const focusPublishedUrlInModal = ref(false);

const editingItemBusy = computed(
  () => !!editingItem.value && busyItemIds.value.has(editingItem.value.id)
);

function openEditModal(item: ProductionItem, focusPublishedUrl = false) {
  if (interactionsLocked.value) return;
  editingItem.value = item;
  editModalError.value = null;
  focusPublishedUrlInModal.value = focusPublishedUrl;
  showEditModal.value = true;
}

async function handleSyncPublished(itemId?: string) {
  if (interactionsLocked.value) return;
  const busyIds = itemId ? [itemId] : undefined;
  if (itemId) syncingItemIds.value.add(itemId);
  else syncingAllPublished.value = true;

  try {
    await executeWithAccessKey(async (key) => {
      const res = await productionService.syncPublishedMetrics(itemId, key);
      if (res.items.length > 0) {
        for (const syncedItem of res.items) {
          const idx = items.value.findIndex((i) => i.id === syncedItem.id);
          if (idx !== -1) items.value[idx] = syncedItem;
        }
        showToast(`Đã cập nhật chỉ số cho ${res.syncedCount} video đã đăng!`, 'success');
      } else {
        showToast('Chưa tìm thấy video YouTube hợp lệ để đồng bộ chỉ số.', 'info');
      }
    }, busyIds);
  } finally {
    if (itemId) syncingItemIds.value.delete(itemId);
    else syncingAllPublished.value = false;
  }
}

async function handleSaveEdit(updateInput: ProductionUpdateInput) {
  if (loading.value || isAnyMutationBusy.value || (showAccessKeyModal.value && pendingAction !== null)) return;
  editModalError.value = null;
  isSavingEdit.value = true;

  await executeWithAccessKey(
    async (key) => {
      const updated = await productionService.updateProductionItem(updateInput, key);
      const idx = items.value.findIndex((i) => i.id === updateInput.id);
      if (idx !== -1) items.value[idx] = updated;
      showEditModal.value = false;
      editingItem.value = null;
      focusPublishedUrlInModal.value = false;
      showToast('Đã lưu thay đổi mục sản xuất.', 'success');

      if (updated.publishedYoutubeId && updated.publishedViews === null) {
        try {
          syncingItemIds.value.add(updated.id);
          const syncRes = await productionService.syncPublishedMetrics(updated.id, key);
          if (syncRes.items[0]) {
            const sIdx = items.value.findIndex((i) => i.id === updated.id);
            if (sIdx !== -1) items.value[sIdx] = syncRes.items[0];
          }
        } catch {
          // Non-fatal: hourly collector will retry sync
        } finally {
          syncingItemIds.value.delete(updated.id);
        }
      }
    },
    [updateInput.id],
    (err) => {
      editModalError.value = err.message || 'Không thể lưu thay đổi.';
    }
  );
  isSavingEdit.value = false;
}

// Delete Modal
const showDeleteModal = ref(false);
const deletingItem = ref<ProductionItem | null>(null);
const isDeleting = ref(false);

const deletingItemBusy = computed(
  () => !!deletingItem.value && busyItemIds.value.has(deletingItem.value.id)
);

function openDeleteModal(item: ProductionItem) {
  if (interactionsLocked.value) return;
  deletingItem.value = item;
  showDeleteModal.value = true;
}

async function handleConfirmDelete() {
  if (
    !deletingItem.value ||
    loading.value ||
    isAnyMutationBusy.value ||
    (showAccessKeyModal.value && pendingAction !== null)
  ) {
    return;
  }
  const id = deletingItem.value.id;
  isDeleting.value = true;

  await executeWithAccessKey(async (key) => {
    await productionService.deleteProductionItem(id, key);
    items.value = items.value.filter((i) => i.id !== id);
    showDeleteModal.value = false;
    deletingItem.value = null;
    await refreshWorkspaceBadges();
    showToast('Đã xóa mục khỏi Tiến Độ Sản Xuất.', 'info');
  }, [id]);
  isDeleting.value = false;
}

function openSourceVideo(item: ProductionItem) {
  if (item.sourceVideo?.id) {
    router.push({ path: '/san-video', query: { video: item.sourceVideo.id, drawer: 'vph' } });
  }
}

function getDisplayTitle(item: ProductionItem): string {
  return item.workingTitle || item.sourceVideo?.title || 'Ý tưởng chưa đặt tên';
}

function formatExact(val: number): string {
  return Math.round(val).toLocaleString('vi-VN');
}

function formatCompact(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace('.0', '')}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1).replace('.0', '')}K`;
  return String(Math.round(val));
}

function isBeatingCompetitor(card: ProductionItem): boolean {
  const yours = card.publishedVph;
  const rival = card.sourceVideo?.latestMeasuredVph;
  return Boolean(yours !== null && yours !== undefined && rival !== null && rival !== undefined && yours >= rival);
}

function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (isNaN(diff) || diff < 0) return 'Vừa xong';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${Math.max(1, mins)}p trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h trước`;
  return `${Math.floor(hours / 24)}d trước`;
}

onMounted(() => {
  loadItems();
});
</script>

<style scoped>
.pr-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.pr-header {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (min-width: 768px) {
  .pr-header {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.pr-title {
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.pr-desc {
  margin-top: 2px;
  font-size: 13px;
  color: var(--em-text-muted);
}

.pr-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid var(--em-border);
  text-decoration: none;
  cursor: pointer;
}

.pr-btn svg {
  width: 14px;
  height: 14px;
}

.pr-btn--primary {
  background: var(--em-cta-bg);
  color: var(--em-cta-text);
  border-color: transparent;
}

.pr-btn--secondary {
  background: var(--em-surface);
  color: var(--em-text);
}

.pr-btn--secondary:hover:not(:disabled) {
  background: var(--em-surface-elevated);
}

.pr-btn--emerald {
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
  border-color: rgba(16, 185, 129, 0.35);
}

.pr-btn--emerald:hover:not(:disabled) {
  background: rgba(16, 185, 129, 0.2);
}

.pr-header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* KPIs */
.pr-kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

@media (min-width: 640px) {
  .pr-kpi-grid {
    gap: 14px;
  }
}

@media (min-width: 1024px) {
  .pr-kpi-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.pr-kpi-card {
  min-width: 0;
  padding: 13px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
}

@media (min-width: 640px) {
  .pr-kpi-card {
    padding: 16px;
  }
}

.pr-kpi-label {
  font-size: 12px;
  color: var(--em-text-muted);
}

.pr-kpi-val {
  margin-top: 6px;
  font-size: 22px;
  font-weight: 700;
}

@media (min-width: 640px) {
  .pr-kpi-val {
    font-size: 26px;
  }
}

.pr-kpi-sub {
  margin-top: 4px;
  font-size: 11px;
  color: var(--em-text-muted);
}

/* Toolbar */
.pr-toolbar {
  padding: 14px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (min-width: 1200px) {
  .pr-toolbar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.pr-toolbar-left {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.pr-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.pr-search-icon {
  position: absolute;
  left: 10px;
  width: 14px;
  height: 14px;
  color: var(--em-text-muted);
  pointer-events: none;
}

.pr-search-input {
  width: 220px;
  padding: 7px 10px 7px 30px;
  border-radius: 11px;
  border: 1px solid var(--em-border);
  background: var(--em-bg);
  color: var(--em-text);
  font-size: 12px;
  outline: none;
}

.pr-select {
  padding: 7px 10px;
  border-radius: 11px;
  border: 1px solid var(--em-border);
  background: var(--em-bg);
  color: var(--em-text);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

@media (max-width: 767px) {
  .pr-search-wrap,
  .pr-search-input,
  .pr-select {
    width: 100%;
    min-height: 40px;
  }
}

.pr-clear-btn {
  padding: 6px 10px;
  border-radius: 10px;
  border: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
  color: var(--em-text-muted);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.pr-view-switch {
  display: inline-flex;
  padding: 3px;
  border-radius: 11px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
  align-self: flex-start;
}

.pr-view-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--em-text-muted);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.pr-view-btn svg {
  width: 14px;
  height: 14px;
}

.pr-view-btn.is-active {
  background: var(--em-surface-elevated);
  color: var(--em-text);
  box-shadow: var(--em-shadow-xs);
}

/* Kanban Board with smooth horizontal scroll (snap-x snap-mandatory on Mobile) */
.pr-kanban-scroll {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 12px;
  scrollbar-width: thin;
  scrollbar-color: var(--em-scrollbar-thumb) transparent;
}

@media (max-width: 767px) {
  .pr-kanban-scroll {
    scroll-snap-type: x mandatory;
    scroll-padding-inline: 12px;
  }
}

.pr-kanban-scroll::-webkit-scrollbar {
  height: 6px;
}

.pr-kanban-scroll::-webkit-scrollbar-track {
  background: transparent;
}

.pr-kanban-scroll::-webkit-scrollbar-thumb {
  background: var(--em-scrollbar-thumb);
  border-radius: 9999px;
}

.pr-kanban-scroll::-webkit-scrollbar-thumb:hover {
  background: var(--em-scrollbar-hover);
}

.pr-kanban-track {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  min-width: min-content;
}

.pr-col {
  width: 292px;
  min-width: 280px;
  flex-shrink: 0;
  padding: 12px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: border-color 150ms ease, background-color 150ms ease;
}

.pr-col.is-drag-over {
  border-color: var(--em-accent-emerald);
  background: rgba(16, 185, 129, 0.06);
}

@media (max-width: 767px) {
  .pr-col {
    width: 85vw;
    min-width: 85vw;
    scroll-snap-align: center;
  }
}

.pr-col__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2px 4px;
}

.pr-col__title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pr-col__dot {
  width: 8px;
  height: 8px;
  border-radius: 9999px;
}

.pr-col__title {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--em-text);
}

.pr-col__count {
  padding: 1px 8px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 700;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
  color: var(--em-text-muted);
}

.pr-col__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pr-col__empty {
  padding: 32px 12px;
  text-align: center;
  font-size: 12px;
  color: var(--em-text-muted);
  border: 1px dashed var(--em-border);
  border-radius: 12px;
}

.pr-card {
  padding: 12px;
  border-radius: 13px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  gap: 9px;
  transition: border-color 150ms ease, opacity 150ms ease;
}

.pr-card:hover {
  border-color: var(--em-border-strong);
}

.pr-card.is-busy {
  opacity: 0.6;
}

.pr-card__thumb-wrap {
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 9px;
  overflow: hidden;
  background: var(--em-surface-elevated);
  cursor: pointer;
}

.pr-card__thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.pr-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pr-prio-badge {
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 700;
}

.pr-prio-badge.is-high {
  background: var(--em-accent-rose-soft);
  color: var(--em-accent-rose);
}

.pr-prio-badge.is-normal {
  background: rgba(245, 158, 11, 0.14);
  color: #F59E0B;
}

.pr-prio-badge.is-low {
  background: var(--em-surface-elevated);
  color: var(--em-text-muted);
}

.pr-card__source {
  font-size: 10px;
  color: var(--em-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 150px;
}

.pr-card__title {
  font-family: var(--em-font-sans);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.38;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.pr-card__clickable {
  cursor: pointer;
}

.pr-card__clickable:hover {
  color: var(--em-accent-rose);
}

.pr-card__notes {
  font-size: 11px;
  color: var(--em-text-muted);
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* Published vs Competitor Comparison Box */
.pr-compare-box {
  padding: 10px;
  border-radius: 10px;
  background: var(--em-surface-elevated);
  border: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pr-compare-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pr-compare-kicker {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--em-text-muted);
}

.pr-compare-link {
  font-size: 11px;
  font-weight: 600;
  color: var(--em-accent-emerald);
  text-decoration: none;
}

.pr-compare-link:hover {
  text-decoration: underline;
}

.pr-compare-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.pr-compare-col {
  padding: 6px 8px;
  border-radius: 8px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
  min-width: 0;
}

.pr-compare-col--yours {
  border-color: rgba(16, 185, 129, 0.3);
}

.pr-compare-label {
  font-size: 10px;
  font-weight: 600;
  color: var(--em-text-muted);
}

.pr-compare-views {
  margin-top: 2px;
  font-size: 13px;
  font-weight: 700;
  color: var(--em-text);
}

.pr-compare-unit {
  font-size: 10px;
  font-weight: 500;
  color: var(--em-text-muted);
}

.pr-compare-vph {
  margin-top: 1px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--em-text-secondary);
}

.pr-compare-missing {
  margin-top: 4px;
  font-size: 11px;
  color: var(--em-accent-amber);
  font-weight: 600;
}

.pr-compare-yt-title {
  font-size: 11px;
  color: var(--em-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pr-compare-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.pr-sync-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 7px;
  border: 1px solid rgba(16, 185, 129, 0.35);
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
  font-size: 10.5px;
  font-weight: 600;
  cursor: pointer;
}

.pr-sync-btn:hover:not(:disabled) {
  background: rgba(16, 185, 129, 0.22);
}

.pr-sync-btn svg {
  width: 11px;
  height: 11px;
}

.pr-sync-btn--attach {
  width: 100%;
  justify-content: center;
  border-color: var(--em-border);
  background: var(--em-bg);
  color: var(--em-text);
}

.pr-compare-synced {
  font-size: 10px;
  color: var(--em-text-muted);
}

.pr-table-compare {
  margin-top: 5px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--em-text-secondary);
}

.pr-stage-select {
  width: 100%;
  padding: 6px 9px;
  border-radius: 9px;
  border: 1px solid var(--em-border);
  background: var(--em-surface);
  color: var(--em-text);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.pr-stage-select--sm {
  width: auto;
  min-width: 155px;
}

.pr-card__footer {
  padding-top: 8px;
  border-top: 1px solid var(--em-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pr-card__time {
  font-size: 10px;
  color: var(--em-text-muted);
}

.pr-card__actions {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.pr-icon-btn {
  padding: 5px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--em-text-muted);
  cursor: pointer;
  display: inline-flex;
}

.pr-icon-btn svg {
  width: 14px;
  height: 14px;
}

.pr-icon-btn:hover:not(:disabled) {
  background: var(--em-surface-elevated);
  color: var(--em-text);
}

.pr-icon-btn--emerald:hover:not(:disabled) {
  color: var(--em-accent-emerald);
}

.pr-icon-btn--danger:hover:not(:disabled) {
  color: var(--em-accent-rose);
}

/* List Table View */
.pr-table-card {
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  overflow: hidden;
}

.pr-table-scroll {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.pr-table {
  width: 100%;
  min-width: 720px;
  border-collapse: collapse;
  font-size: 12px;
  text-align: left;
}

.pr-table th {
  padding: 11px 12px;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.pr-table td {
  padding: 11px 12px;
  vertical-align: middle;
}

.pr-table-main-cell {
  max-width: 440px;
}

.pr-table-item-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.pr-table-thumb {
  width: 88px;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 7px;
  flex-shrink: 0;
  cursor: pointer;
}

.pr-table-meta {
  min-width: 0;
}

.pr-table-title {
  font-size: 13px;
  font-weight: 600;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.pr-table-sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--em-text-muted);
}

.pr-table-actions {
  white-space: nowrap;
}

.pr-tbtn {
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

.pr-tbtn--emerald {
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
  border-color: transparent;
}

.pr-tbtn--danger {
  color: var(--em-accent-rose);
}

.pr-empty-card {
  padding: 52px 20px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px dashed var(--em-border-strong);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.pr-empty-title,
.pr-error-title {
  font-size: 15px;
  font-weight: 700;
}

.pr-error-title {
  color: var(--em-accent-rose);
}

.pr-empty-desc {
  font-size: 12px;
  color: var(--em-text-muted);
  max-width: 440px;
}

.pr-skel-col {
  width: 292px;
  height: 440px;
  border-radius: 16px;
  flex-shrink: 0;
}

.pr-text-blue {
  color: var(--em-accent-blue);
}

.pr-text-amber {
  color: var(--em-accent-amber);
}

.pr-text-emerald {
  color: var(--em-accent-emerald);
}

.pr-muted {
  color: var(--em-text-muted);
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
