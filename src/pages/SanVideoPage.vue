<template>
  <div class="sv-page">
    <!-- Loading Error State -->
    <div v-if="error && allVideos.length === 0" class="sv-error-card">
      <div class="sv-error-title">Không thể tải dữ liệu Săn Video</div>
      <div class="sv-error-desc">{{ error }}</div>
      <button type="button" class="sv-btn sv-btn--primary" @click="loadData()">Thử lại</button>
    </div>

    <template v-else>
      <!-- 1. 4 Minimalist KPI Cards -->
      <section class="sv-kpi-grid" aria-label="Chỉ số tổng quan">
        <div class="sv-kpi-card">
          <div class="sv-kpi-head">
            <span>Video Bùng Nổ</span>
            <span class="sv-kpi-badge sv-kpi-badge--hot">HOT</span>
          </div>
          <div v-if="loading && allVideos.length === 0" class="sv-kpi-skel skeleton-shimmer"></div>
          <div v-else class="sv-kpi-value font-display tabular-nums sv-text-rose">
            {{ formatExact(allHotVideos.length) }}
          </div>
          <div class="sv-kpi-sub tabular-nums">
            {{ hot24hCount }} video vượt ngưỡng trong 24h qua
          </div>
        </div>

        <div class="sv-kpi-card">
          <div class="sv-kpi-head">
            <span>VPH Cao Nhất</span>
            <span class="sv-kpi-tag sv-text-emerald">Đỉnh tốc độ</span>
          </div>
          <div v-if="loading && allVideos.length === 0" class="sv-kpi-skel skeleton-shimmer"></div>
          <div v-else class="sv-kpi-value font-display tabular-nums">
            {{ maxVph !== null ? formatExact(maxVph) : '—' }}
          </div>
          <div class="sv-kpi-sub">Lượt xem / giờ hiện tại</div>
        </div>

        <div class="sv-kpi-card">
          <div class="sv-kpi-head">
            <span>Mức Vượt Ngưỡng TB</span>
            <span class="sv-kpi-tag sv-text-violet">Tín hiệu</span>
          </div>
          <div v-if="loading && allVideos.length === 0" class="sv-kpi-skel skeleton-shimmer"></div>
          <div v-else class="sv-kpi-value font-display tabular-nums sv-text-emerald">
            {{ avgThresholdPct !== null ? `${avgThresholdPct}%` : '—' }}
          </div>
          <div class="sv-kpi-sub">So với ngưỡng VPH kênh gốc</div>
        </div>

        <router-link to="/kenh-theo-doi" class="sv-kpi-card sv-kpi-card--link">
          <div class="sv-kpi-head">
            <span>Kênh Theo Dõi</span>
            <span class="sv-kpi-manage">Quản lý →</span>
          </div>
          <div v-if="loading && channelStore.channels.length === 0" class="sv-kpi-skel skeleton-shimmer"></div>
          <div v-else class="sv-kpi-value font-display tabular-nums">
            {{ channelStore.activeCount }}<span class="sv-kpi-denom">/{{ channelStore.totalCount }}</span>
          </div>
          <div class="sv-kpi-sub">Kênh đối thủ đang quét dữ liệu</div>
        </router-link>
      </section>

      <!-- 2. Unified Filter Bar -->
      <section class="sv-filter-bar" aria-label="Bộ lọc video">
        <div class="sv-filter-row">
          <!-- 3 Sub-tabs (Horizontal Swipe on Mobile) -->
          <div class="sv-subtabs-header">
            <div class="sv-subtabs no-scrollbar" role="tablist" aria-label="Phân loại video">
              <button
                type="button"
                role="tab"
                :aria-selected="activeTab === 'potential'"
                class="sv-subtab"
                :class="{ 'is-active': activeTab === 'potential' }"
                @click="setSubTab('potential')"
              >
                <span>Tiềm Năng</span>
                <span class="sv-subtab-count sv-subtab-count--rose tabular-nums">{{ hotVideos.length }}</span>
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="activeTab === 'velocity'"
                class="sv-subtab"
                :class="{ 'is-active': activeTab === 'velocity' }"
                @click="setSubTab('velocity')"
              >
                <span>Đang Tăng Tốc</span>
                <span class="sv-subtab-count tabular-nums">{{ risingVideos.length }}</span>
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="activeTab === 'newest'"
                class="sv-subtab"
                :class="{ 'is-active': activeTab === 'newest' }"
                @click="setSubTab('newest')"
              >
                <span>Mới Đăng</span>
                <span class="sv-subtab-count tabular-nums">{{ baseVideos.length }}</span>
              </button>
            </div>

            <!-- Mobile Filter Collapsible Toggle Row (< 768px) -->
            <div class="sv-mobile-bar">
              <button
                type="button"
                class="sv-mobile-filter-btn"
                :class="{ 'is-open': mobileFiltersOpen || activeFilterCount > 0 }"
                :aria-expanded="mobileFiltersOpen"
                @click="mobileFiltersOpen = !mobileFiltersOpen"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                <span>Bộ lọc</span>
                <span v-if="activeFilterCount > 0" class="sv-mobile-filter-badge tabular-nums">{{ activeFilterCount }}</span>
              </button>

              <div class="sv-mobile-bar__right">
                <div class="sv-view-switch" role="group" aria-label="Chế độ hiển thị nhanh">
                  <button
                    type="button"
                    class="sv-view-btn"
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
                    class="sv-view-btn"
                    :class="{ 'is-active': viewMode === 'table' }"
                    title="Bảng Dữ Liệu"
                    @click="setViewMode('table')"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                    </svg>
                  </button>
                </div>
                <button
                  type="button"
                  class="sv-refresh-btn"
                  :disabled="loading || backgroundRefreshing"
                  title="Tải lại dữ liệu"
                  @click="loadData({ forceRefresh: true })"
                >
                  <svg :class="{ 'em-spin': loading || backgroundRefreshing }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          <!-- Filter Controls (Always visible on >= 768px; collapsible on mobile) -->
          <div class="sv-controls" :class="{ 'is-mobile-open': mobileFiltersOpen }">
            <div class="sv-search-wrap">
              <svg class="sv-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                v-model="searchQuery"
                type="search"
                class="sv-search-input"
                placeholder="Lọc tiêu đề, tên kênh..."
                aria-label="Lọc tiêu đề hoặc tên kênh"
              />
            </div>

            <select v-model="selectedChannelId" class="sv-select" aria-label="Lọc theo kênh">
              <option value="all">Tất cả kênh ({{ channelOptions.length }})</option>
              <option v-for="ch in channelOptions" :key="ch.id" :value="ch.id">
                {{ decodeHtmlEntities(ch.name) }}
              </option>
            </select>

            <select v-model="timeWindow" class="sv-select" aria-label="Khoảng thời gian">
              <option value="all">Mọi thời gian</option>
              <option value="24h">24 giờ qua</option>
              <option value="3d">3 ngày qua</option>
              <option value="7d">7 ngày qua</option>
              <option value="30d">30 ngày qua</option>
            </select>

            <select v-model="sortBy" class="sv-select" aria-label="Sắp xếp">
              <option value="threshold">Sắp xếp: % Vượt ngưỡng</option>
              <option value="vph">Sắp xếp: VPH cao nhất</option>
              <option value="delta">Sắp xếp: Tăng nhiều nhất</option>
              <option value="views">Sắp xếp: Lượt xem cao nhất</option>
              <option value="newest">Sắp xếp: Mới đăng nhất</option>
            </select>

            <button
              type="button"
              class="sv-young-toggle"
              :class="{ 'is-active': youngOnly }"
              :aria-pressed="youngOnly"
              title="Lọc nhanh video đăng trong 14 ngày gần nhất đạt ngưỡng tăng trưởng"
              @click="toggleYoungOnly"
            >
              <span class="sv-young-dot" aria-hidden="true"></span>
              <span>Kèo trẻ (&lt; 14 ngày)</span>
              <span class="sv-young-count tabular-nums">{{ youngHotCount }}</span>
            </button>

            <!-- View Mode Switcher (Desktop/Tablet) -->
            <div class="sv-view-switch sv-desktop-only" role="group" aria-label="Chế độ hiển thị">
              <button
                type="button"
                class="sv-view-btn"
                :class="{ 'is-active': viewMode === 'grid' }"
                title="Lưới Thẻ"
                aria-label="Hiển thị dạng lưới thẻ"
                @click="setViewMode('grid')"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
              </button>
              <button
                type="button"
                class="sv-view-btn"
                :class="{ 'is-active': viewMode === 'table' }"
                title="Bảng Dữ Liệu"
                aria-label="Hiển thị dạng bảng"
                @click="setViewMode('table')"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                </svg>
              </button>
            </div>

            <button
              type="button"
              class="sv-refresh-btn sv-desktop-only"
              :disabled="loading || backgroundRefreshing"
              title="Tải lại dữ liệu từ Supabase"
              @click="loadData({ forceRefresh: true })"
            >
              <svg :class="{ 'em-spin': loading || backgroundRefreshing }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          </div>
        </div>

        <!-- Secondary Visibility Strip: Result Summary + Toggle Hidden / Saved -->
        <div class="sv-filter-meta-row">
          <div class="sv-filter-meta-left tabular-nums">
            <span>Hiển thị <b>{{ formatExact(filteredVideos.length) }}</b> video</span>
            <span
              v-if="!showHiddenAndSaved && hiddenOrSavedTotalCount > 0"
              class="sv-filter-meta-hint"
            >
              · Đang ẩn {{ formatExact(hiddenOrSavedTotalCount) }} kèo đã bỏ qua / đã thêm Sản Xuất
            </span>
          </div>

          <div class="sv-filter-meta-right">
            <button
              v-if="showHiddenAndSaved && hiddenVideoIds.size > 0"
              type="button"
              class="sv-unhide-all-btn"
              @click="handleUnhideAll()"
            >
              Bỏ ẩn tất cả ({{ hiddenVideoIds.size }})
            </button>

            <button
              type="button"
              role="switch"
              :aria-checked="showHiddenAndSaved"
              class="sv-visibility-switch"
              :class="{ 'is-on': showHiddenAndSaved }"
              :title="`Đã ẩn: ${hiddenInLoadedCount} · Đã thêm Sản Xuất: ${savedInLoadedCount}`"
              @click="showHiddenAndSaved = !showHiddenAndSaved"
            >
              <span class="sv-switch-track" aria-hidden="true">
                <span class="sv-switch-thumb"></span>
              </span>
              <span class="sv-switch-label">Hiện đã ẩn / đã lưu</span>
              <span class="sv-switch-count tabular-nums">{{ hiddenOrSavedTotalCount }}</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 3. Loading Skeleton -->
      <section v-if="loading && allVideos.length === 0" class="sv-grid">
        <div v-for="n in 6" :key="n" class="sv-card-skel">
          <div class="sv-card-skel__thumb skeleton-shimmer"></div>
          <div class="sv-card-skel__body">
            <div class="sv-card-skel__line skeleton-shimmer"></div>
            <div class="sv-card-skel__line sv-card-skel__line--short skeleton-shimmer"></div>
          </div>
        </div>
      </section>

      <!-- 4. Empty State -->
      <section v-else-if="filteredVideos.length === 0" class="sv-empty-card">
        <div class="sv-empty-title">
          {{ activeTab === 'potential' && allHotVideos.length === 0
            ? 'Hiện chưa có video nào vượt ngưỡng VPH của kênh'
            : 'Không có video nào khớp bộ lọc hiện tại' }}
        </div>
        <div class="sv-empty-desc">
          {{ activeTab === 'potential' && allHotVideos.length === 0
            ? 'Bạn có thể chuyển sang tab Đang Tăng Tốc hoặc Mới Đăng để theo dõi các video đang lên view.'
            : !showHiddenAndSaved && hiddenOrSavedTotalCount > 0
              ? 'Một số video phù hợp có thể đã được ẩn hoặc đã thêm vào Tiến Độ Sản Xuất.'
              : 'Thử mở rộng khoảng thời gian, đổi kênh hoặc xóa từ khóa tìm kiếm.' }}
        </div>
        <div class="sv-empty-actions">
          <button
            v-if="!showHiddenAndSaved && hiddenOrSavedTotalCount > 0"
            type="button"
            class="sv-btn sv-btn--primary"
            @click="showHiddenAndSaved = true"
          >
            Hiện lại video đã ẩn / đã lưu ({{ hiddenOrSavedTotalCount }})
          </button>
          <button
            v-if="activeTab === 'potential'"
            type="button"
            class="sv-btn sv-btn--secondary"
            @click="setSubTab('velocity')"
          >
            Xem video Đang Tăng Tốc ({{ risingVideos.length }})
          </button>
          <button
            v-if="hasActiveFilters"
            type="button"
            class="sv-btn sv-btn--secondary"
            @click="resetFilters"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      </section>

      <!-- 5A. Video Card Grid -->
      <section v-else-if="viewMode === 'grid'" class="sv-grid">
        <article
          v-for="v in visibleVideos"
          :key="v.id"
          class="sv-card"
          :class="{ 'is-hidden-card': hiddenVideoIds.has(v.id) }"
        >
          <div class="sv-card__thumb-wrap" @click="openDrawer(v, 'vph')">
            <img
              v-if="getThumb(v)"
              :src="getThumb(v)!"
              :alt="v.title"
              loading="lazy"
              class="sv-card__thumb"
            />
            <div v-else class="sv-card__thumb-fallback">Không có thumbnail</div>

            <!-- VPH / Threshold Badge -->
            <div class="sv-thumb-badge tabular-nums" :class="{ 'is-hot': v.isOverThreshold }">
              <template v-if="v.isOverThreshold && v.thresholdRatio !== null">
                <span class="sv-text-rose">+{{ v.thresholdRatio }}% ngưỡng</span>
                <span class="sv-sep">•</span>
                <span>{{ formatCompact(v.latestMeasuredVph!) }} VPH</span>
              </template>
              <template v-else-if="v.latestMeasuredVph !== null && v.latestMeasuredVph > 0">
                <span>{{ formatCompact(v.latestMeasuredVph) }} VPH</span>
                <template v-if="v.thresholdRatio !== null">
                  <span class="sv-sep">•</span>
                  <span class="sv-muted-light">{{ v.thresholdRatio }}%</span>
                </template>
              </template>
              <template v-else>
                <span>Chờ đo VPH</span>
              </template>
            </div>

            <!-- Alerted chip if sent -->
            <div
              v-if="v.alert?.status === 'sent'"
              class="sv-alert-pill is-sent"
              title="Đã gửi cảnh báo Discord"
            >
              Đã cảnh báo
            </div>
            <div
              v-else-if="v.alert?.status === 'pending' || v.alert?.status === 'sending'"
              class="sv-alert-pill is-pending"
            >
              Chờ gửi
            </div>

            <div
              v-if="hiddenVideoIds.has(v.id)"
              class="sv-hidden-chip"
              title="Video đã được đánh dấu ẩn / bỏ qua"
            >
              Đã ẩn
            </div>

            <div
              v-if="aiAnalyzedIds.has(v.id)"
              class="sv-ai-chip"
              title="Đã có bản phân tích AI lưu trên hệ thống"
            >
              Đã phân tích AI
            </div>
          </div>

          <div class="sv-card__body">
            <div>
              <h3 class="sv-card__title" @click="openDrawer(v, 'vph')">
                {{ v.title }}
              </h3>

              <div class="sv-card__channel-row">
                <div class="sv-card__channel">
                  <img
                    v-if="v.channel.avatarUrl"
                    :src="v.channel.avatarUrl"
                    :alt="v.channel.name"
                    class="sv-avatar"
                  />
                  <div v-else class="sv-avatar-fallback">
                    {{ getInitials(v.channel.name) }}
                  </div>
                  <span class="sv-card__channel-name">{{ v.channel.name }}</span>
                </div>
                <span class="sv-card__age">{{ formatRelativeAge(v.publishedAt) }}</span>
              </div>

              <div class="sv-card__metrics tabular-nums">
                <span>
                  Lượt xem:
                  <b>{{ v.latestViewCount !== null ? formatCompact(v.latestViewCount) : '—' }}</b>
                </span>
                <span>
                  VPH:
                  <b :class="v.isOverThreshold ? 'sv-text-rose' : ''">
                    {{ v.latestMeasuredVph !== null ? formatExact(v.latestMeasuredVph) : '—' }}
                  </b>
                  <span v-if="v.channel.alertVphThreshold" class="sv-thr-hint">
                    (Ngưỡng {{ formatCompact(v.channel.alertVphThreshold) }})
                  </span>
                </span>
              </div>
            </div>

            <!-- Quick Action Buttons -->
            <div class="sv-card__actions">
              <button
                type="button"
                class="sv-action-ai"
                :class="{ 'is-analyzed': aiAnalyzedIds.has(v.id) }"
                :title="aiAnalyzedIds.has(v.id) ? 'Xem bản phân tích AI đã lưu' : 'Phân tích video bằng Trợ Lý AI'"
                @click="openDrawer(v, 'ai')"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                </svg>
                <span>{{ aiAnalyzedIds.has(v.id) ? 'Xem AI' : 'Phân tích AI' }}</span>
              </button>

              <button
                type="button"
                class="sv-action-prod"
                :class="{ 'is-saved': inProductionIds.has(v.id) }"
                :disabled="addingProdId === v.id"
                @click="handleQuickAddToProduction(v)"
              >
                <template v-if="inProductionIds.has(v.id)">✓ Đã thêm</template>
                <template v-else-if="addingProdId === v.id">Đang thêm...</template>
                <template v-else>+ Sản xuất</template>
              </button>

              <button
                type="button"
                class="sv-action-hide"
                :class="{ 'is-hidden': hiddenVideoIds.has(v.id) }"
                :title="hiddenVideoIds.has(v.id) ? 'Bỏ ẩn / Hiện lại kèo này' : 'Ẩn / Bỏ qua kèo này'"
                :aria-label="hiddenVideoIds.has(v.id) ? 'Bỏ ẩn video này' : 'Ẩn video này'"
                @click="handleToggleHideVideo(v)"
              >
                <svg v-if="hiddenVideoIds.has(v.id)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                </svg>
              </button>
            </div>
          </div>
        </article>
      </section>

      <!-- 5B. Data Table View -->
      <section v-else class="sv-table-card">
        <div class="sv-table-scroll">
          <table class="sv-table tabular-nums">
            <thead>
              <tr>
                <th>Video đối thủ</th>
                <th class="text-right">VPH</th>
                <th class="text-right">So với ngưỡng</th>
                <th class="text-right">Lượt xem</th>
                <th class="text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="v in visibleVideos"
                :key="v.id"
                :class="{ 'is-hidden-row': hiddenVideoIds.has(v.id) }"
              >
                <td class="sv-table-video-cell">
                  <div class="sv-table-video-wrap" @click="openDrawer(v, 'vph')">
                    <div class="sv-table-thumb-box">
                      <img
                        v-if="getThumb(v)"
                        :src="getThumb(v)!"
                        :alt="v.title"
                        loading="lazy"
                        class="sv-table-thumb"
                      />
                    </div>
                    <div class="sv-table-video-meta">
                      <div class="sv-table-video-title">
                        <span v-if="hiddenVideoIds.has(v.id)" class="sv-table-hidden-tag">Đã ẩn</span>
                        {{ v.title }}
                      </div>
                      <div class="sv-table-video-sub">
                        {{ v.channel.name }} • {{ formatRelativeAge(v.publishedAt) }}
                      </div>
                    </div>
                  </div>
                </td>
                <td class="text-right">
                  <span class="sv-table-vph" :class="{ 'sv-text-rose': v.isOverThreshold }">
                    {{ v.latestMeasuredVph !== null ? formatExact(v.latestMeasuredVph) : '—' }}
                  </span>
                </td>
                <td class="text-right">
                  <span
                    v-if="v.thresholdRatio !== null"
                    class="sv-ratio-pill"
                    :class="{ 'is-over': v.isOverThreshold }"
                  >
                    {{ v.isOverThreshold ? `+${v.thresholdRatio}%` : `${v.thresholdRatio}%` }}
                  </span>
                  <span v-else class="sv-text-muted">—</span>
                </td>
                <td class="text-right sv-text-secondary">
                  {{ v.latestViewCount !== null ? formatExact(v.latestViewCount) : '—' }}
                </td>
                <td class="text-right sv-table-actions">
                  <button
                    type="button"
                    class="sv-tbtn sv-tbtn--ai"
                    :title="aiAnalyzedIds.has(v.id) ? 'Xem bản phân tích AI đã lưu' : 'Phân tích video bằng Trợ Lý AI'"
                    @click="openDrawer(v, 'ai')"
                  >
                    {{ aiAnalyzedIds.has(v.id) ? 'Xem AI' : 'Phân tích AI' }}
                  </button>
                  <button
                    type="button"
                    class="sv-tbtn sv-tbtn--prod"
                    :class="{ 'is-saved': inProductionIds.has(v.id) }"
                    :disabled="addingProdId === v.id"
                    @click="handleQuickAddToProduction(v)"
                  >
                    {{ inProductionIds.has(v.id) ? '✓ Đã thêm' : '+ Sản xuất' }}
                  </button>
                  <button
                    type="button"
                    class="sv-tbtn sv-tbtn--hide"
                    :class="{ 'is-hidden': hiddenVideoIds.has(v.id) }"
                    :title="hiddenVideoIds.has(v.id) ? 'Bỏ ẩn video này' : 'Ẩn / Bỏ qua kèo này'"
                    :aria-label="hiddenVideoIds.has(v.id) ? 'Bỏ ẩn video này' : 'Ẩn video này'"
                    @click="handleToggleHideVideo(v)"
                  >
                    {{ hiddenVideoIds.has(v.id) ? 'Hiện lại' : 'Ẩn' }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- 6. Load More Pagination & Full History Trigger -->
      <div v-if="hasMoreVisible || hasMoreFromServer" class="sv-load-more">
        <span v-if="hasMoreVisible" class="sv-load-more-count tabular-nums">
          Đang hiển thị {{ visibleVideos.length }} / {{ filteredVideos.length }} video
        </span>
        <div class="sv-load-more-actions">
          <button
            v-if="hasMoreVisible"
            type="button"
            class="sv-btn sv-btn--secondary"
            @click="visibleLimit += 36"
          >
            Xem thêm 36 video
          </button>
          <button
            v-if="hasMoreFromServer"
            type="button"
            class="sv-btn sv-btn--ghost"
            :disabled="loadingFullHistory"
            @click="loadAllVideos"
          >
            {{
              loadingFullHistory
                ? 'Đang tải toàn bộ...'
                : `Tải toàn bộ lịch sử (${formatExact(totalDbCount)} video)`
            }}
          </button>
        </div>
      </div>
    </template>

    <!-- Slide-over Drawer (VPH & Snapshot + AI Studio) -->
    <VideoDetailDrawer
      :video-id="drawerVideoId"
      :initial-tab="drawerTab"
      :auto-analyze-when-missing="drawerAutoAnalyze"
      :preview-video="drawerPreviewVideo"
      :in-production-ids="inProductionIds"
      :reference-videos="notableReferenceVideos"
      @close="closeDrawer"
      @added-to-production="onAddedToProduction"
      @ai-analyzed="onAiAnalyzed"
    />

    <!-- Access Key Prompt Modal for Quick Add to Production -->
    <AccessKeyPromptModal
      v-model="showAccessKeyModal"
      :initial-error="accessKeyError"
      @confirmed="onAccessKeyConfirmed"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import VideoDetailDrawer from '@/components/videos/VideoDetailDrawer.vue';
import AccessKeyPromptModal from '@/components/ui/AccessKeyPromptModal.vue';
import { useToast } from '@/composables/useToast';
import { useWorkspaceBadges } from '@/composables/useWorkspaceBadges';
import { useChannelStore } from '@/stores/channel-store';
import { videoService } from '@/services/video-service';
import { aiContentService, deriveThumbnailUrl } from '@/services/ai-content-service';
import { productionService, AccessKeyRequiredError } from '@/services/production-service';
import { getSupabase, isSupabaseConfigured } from '@/services/supabase';
import { decodeHtmlEntities } from '@/utils/html-entities';
import {
  loadHiddenVideoIds,
  toggleHiddenVideoId,
  clearHiddenVideoIds,
  fetchHiddenVideoIdsFromSupabase,
  syncHiddenVideoAction,
} from '@/utils/hidden-videos';
import type { VideoListItem } from '@/types/video';

type SubTabKey = 'potential' | 'velocity' | 'newest';
type TimeWindowKey = 'all' | '24h' | '3d' | '7d' | '30d';
type SortKey = 'threshold' | 'vph' | 'delta' | 'views' | 'newest';
type ViewModeKey = 'grid' | 'table';

interface EnrichedVideo extends VideoListItem {
  thresholdRatio: number | null;
}

const VIEW_MODE_KEY = 'bbdt_san_video_view_mode';
const SAN_VIDEO_CACHE_KEY = 'bbdt_san_video_cache_v1';
const FOURTEEN_DAYS_MS = 14 * 24 * 3600 * 1000;

interface SanVideoSnapshotCache {
  videos: EnrichedVideo[];
  totalCount: number;
  hasMore: boolean;
  savedAt: number;
}

let memorySnapshotCache: SanVideoSnapshotCache | null = null;

function readSessionCache(): SanVideoSnapshotCache | null {
  if (memorySnapshotCache) return memorySnapshotCache;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SAN_VIDEO_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SanVideoSnapshotCache;
    if (!Array.isArray(parsed?.videos) || parsed.videos.length === 0) return null;
    const normalized: SanVideoSnapshotCache = {
      ...parsed,
      videos: parsed.videos.map((v) => ({
        ...v,
        title: decodeHtmlEntities(v.title),
        channel: {
          ...v.channel,
          name: decodeHtmlEntities(v.channel.name),
        },
      })),
    };
    memorySnapshotCache = normalized;
    return normalized;
  } catch {
    return null;
  }
}

function writeSessionCache(snapshot: SanVideoSnapshotCache): void {
  memorySnapshotCache = snapshot;
  if (typeof window === 'undefined') return;
  try {
    const trimmed: SanVideoSnapshotCache = {
      ...snapshot,
      videos: snapshot.videos.slice(0, 800),
    };
    window.sessionStorage.setItem(SAN_VIDEO_CACHE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

const route = useRoute();
const router = useRouter();
const channelStore = useChannelStore();
const { showToast } = useToast();
const { scanRevision, setOverThresholdBadgeCount, incrementProductionBadgeCount } = useWorkspaceBadges();

const allVideos = ref<EnrichedVideo[]>([]);
const totalDbCount = ref(0);
const hasMoreFromServer = ref(false);
const loading = ref(true);
const backgroundRefreshing = ref(false);
const loadingFullHistory = ref(false);
const error = ref<string | null>(null);

const activeTab = ref<SubTabKey>('potential');
const searchQuery = ref('');
const selectedChannelId = ref('all');
const timeWindow = ref<TimeWindowKey>('all');
const sortBy = ref<SortKey>('threshold');
const youngOnly = ref(false);
const showHiddenAndSaved = ref(false);
const mobileFiltersOpen = ref(false);
const viewMode = ref<ViewModeKey>(loadSavedViewMode());
const visibleLimit = ref(36);

const hiddenVideoIds = ref<Set<string>>(loadHiddenVideoIds());

const activeFilterCount = computed(() => {
  let count = 0;
  if (searchQuery.value.trim()) count++;
  if (selectedChannelId.value !== 'all') count++;
  if (timeWindow.value !== 'all') count++;
  if (sortBy.value !== 'threshold') count++;
  if (youngOnly.value) count++;
  return count;
});

const inProductionIds = ref<Set<string>>(new Set());
const aiAnalyzedIds = ref<Set<string>>(new Set());
const addingProdId = ref<string | null>(null);
const pendingAuthAction = ref<
  | { type: 'add-prod'; video: EnrichedVideo }
  | { type: 'toggle-hide'; video: EnrichedVideo }
  | { type: 'unhide-all' }
  | null
>(null);
const showAccessKeyModal = ref(false);
const accessKeyError = ref<string | null>(null);

// Drawer state
const drawerVideoId = ref<string | null>(null);
const drawerTab = ref<'vph' | 'ai'>('vph');
const drawerAutoAnalyze = ref(false);

function loadSavedViewMode(): ViewModeKey {
  if (typeof window === 'undefined') return 'grid';
  try {
    const val = window.localStorage.getItem(VIEW_MODE_KEY);
    if (val === 'grid' || val === 'table') return val;
  } catch {
    // Ignore
  }
  return 'grid';
}

function setViewMode(mode: ViewModeKey) {
  viewMode.value = mode;
  try {
    window.localStorage.setItem(VIEW_MODE_KEY, mode);
  } catch {
    // Ignore
  }
}

const allHotVideos = computed(() => allVideos.value.filter((v) => v.isOverThreshold));

const notableReferenceVideos = computed<VideoListItem[]>(() => {
  const combined = [...allHotVideos.value, ...allVideos.value];
  const seen = new Set<string>();
  const picked: VideoListItem[] = [];
  for (const item of combined) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    picked.push(item);
    if (picked.length >= 12) break;
  }
  return picked;
});

const hiddenInLoadedCount = computed(
  () => allVideos.value.filter((v) => hiddenVideoIds.value.has(v.id)).length
);

const savedInLoadedCount = computed(
  () => allVideos.value.filter((v) => inProductionIds.value.has(v.id)).length
);

const hiddenOrSavedTotalCount = computed(
  () =>
    allVideos.value.filter((v) => hiddenVideoIds.value.has(v.id) || inProductionIds.value.has(v.id))
      .length
);

const baseVideos = computed(() => {
  if (showHiddenAndSaved.value) return allVideos.value;
  return allVideos.value.filter(
    (v) => !hiddenVideoIds.value.has(v.id) && !inProductionIds.value.has(v.id)
  );
});

const hotVideos = computed(() => baseVideos.value.filter((v) => v.isOverThreshold));
const risingVideos = computed(() =>
  baseVideos.value.filter((v) => v.latestMeasuredVph !== null && v.latestMeasuredVph > 0)
);

const hot24hCount = computed(() => {
  const cutoff = Date.now() - 24 * 3600 * 1000;
  return allHotVideos.value.filter((v) => new Date(v.publishedAt).getTime() >= cutoff).length;
});

const youngHotCount = computed(() => {
  const cutoff = Date.now() - FOURTEEN_DAYS_MS;
  return hotVideos.value.filter((v) => {
    const pubMs = new Date(v.publishedAt).getTime();
    return !isNaN(pubMs) && pubMs >= cutoff;
  }).length;
});

const maxVph = computed<number | null>(() => {
  let max: number | null = null;
  for (const v of allVideos.value) {
    if (v.latestMeasuredVph !== null && (max === null || v.latestMeasuredVph > max)) {
      max = v.latestMeasuredVph;
    }
  }
  return max;
});

const avgThresholdPct = computed<number | null>(() => {
  const ratios = allHotVideos.value
    .map((v) => v.thresholdRatio)
    .filter((r): r is number => r !== null);
  if (ratios.length === 0) return null;
  const sum = ratios.reduce((acc, r) => acc + r, 0);
  return Math.round(sum / ratios.length);
});

const channelOptions = computed(() => {
  if (channelStore.channels.length > 0) {
    return channelStore.channels.filter((c) => c.status !== 'archived');
  }
  const map = new Map<string, { id: string; name: string }>();
  for (const v of allVideos.value) {
    if (!map.has(v.channelId)) {
      map.set(v.channelId, { id: v.channelId, name: v.channel.name });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
});

const hasActiveFilters = computed(() => {
  return (
    searchQuery.value.trim().length > 0 ||
    selectedChannelId.value !== 'all' ||
    timeWindow.value !== 'all' ||
    youngOnly.value
  );
});

const filteredVideos = computed(() => {
  const nowMs = Date.now();
  let windowMs: number | null = null;
  if (timeWindow.value === '24h') windowMs = 24 * 3600 * 1000;
  else if (timeWindow.value === '3d') windowMs = 3 * 24 * 3600 * 1000;
  else if (timeWindow.value === '7d') windowMs = 7 * 24 * 3600 * 1000;
  else if (timeWindow.value === '30d') windowMs = 30 * 24 * 3600 * 1000;

  const q = searchQuery.value.trim().toLowerCase();

  const filtered = baseVideos.value.filter((v) => {
    if (activeTab.value === 'potential' && !v.isOverThreshold) return false;
    if (activeTab.value === 'velocity' && !(v.latestMeasuredVph !== null && v.latestMeasuredVph > 0)) {
      return false;
    }

    if (youngOnly.value) {
      if (!v.isOverThreshold) return false;
      const pubMs = new Date(v.publishedAt).getTime();
      if (isNaN(pubMs) || pubMs < nowMs - FOURTEEN_DAYS_MS) return false;
    }

    if (selectedChannelId.value !== 'all' && v.channelId !== selectedChannelId.value) {
      return false;
    }

    if (windowMs !== null) {
      const pubMs = new Date(v.publishedAt).getTime();
      if (isNaN(pubMs) || pubMs < nowMs - windowMs) return false;
    }

    if (q) {
      const matchTitle = v.title.toLowerCase().includes(q);
      const matchChan = v.channel.name.toLowerCase().includes(q);
      const matchHandle = v.channel.handle ? v.channel.handle.toLowerCase().includes(q) : false;
      if (!matchTitle && !matchChan && !matchHandle) return false;
    }

    return true;
  });

  return filtered.sort((a, b) => {
    if (sortBy.value === 'threshold') {
      const ra = a.thresholdRatio ?? -1;
      const rb = b.thresholdRatio ?? -1;
      if (rb !== ra) return rb - ra;
      return (b.latestMeasuredVph ?? -1) - (a.latestMeasuredVph ?? -1);
    }
    if (sortBy.value === 'vph') {
      return (b.latestMeasuredVph ?? -1) - (a.latestMeasuredVph ?? -1);
    }
    if (sortBy.value === 'delta') {
      return (b.latestDeltaViews ?? -1) - (a.latestDeltaViews ?? -1);
    }
    if (sortBy.value === 'views') {
      return (b.latestViewCount ?? -1) - (a.latestViewCount ?? -1);
    }
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });
});

const visibleVideos = computed(() => filteredVideos.value.slice(0, visibleLimit.value));
const hasMoreVisible = computed(() => filteredVideos.value.length > visibleLimit.value);

const drawerPreviewVideo = computed(() => {
  if (!drawerVideoId.value) return null;
  return allVideos.value.find((v) => v.id === drawerVideoId.value) || null;
});

function setSubTab(tab: SubTabKey) {
  activeTab.value = tab;
  visibleLimit.value = 36;
  if (tab === 'potential') sortBy.value = 'threshold';
  else if (tab === 'velocity') sortBy.value = 'vph';
  else sortBy.value = 'newest';
}

function toggleYoungOnly() {
  youngOnly.value = !youngOnly.value;
  visibleLimit.value = 36;
  if (youngOnly.value && activeTab.value !== 'potential') {
    activeTab.value = 'potential';
    sortBy.value = 'threshold';
  }
}

function resetFilters() {
  searchQuery.value = '';
  selectedChannelId.value = 'all';
  timeWindow.value = 'all';
  youngOnly.value = false;
  visibleLimit.value = 36;
}

async function loadInProductionSet() {
  if (!isSupabaseConfigured()) return;
  const supabase = getSupabase();
  if (!supabase) return;

  const { data, error: prodErr } = await supabase
    .from('production_items')
    .select('source_video_id')
    .neq('status', 'archived')
    .not('source_video_id', 'is', null);

  if (!prodErr && data) {
    const next = new Set<string>();
    for (const row of data) {
      if (row.source_video_id) next.add(row.source_video_id);
    }
    inProductionIds.value = next;
  }
}

function enrichVideos(videos: VideoListItem[]): EnrichedVideo[] {
  return videos.map((v) => {
    const thr = v.channel.alertVphThreshold;
    const ratio =
      v.latestMeasuredVph !== null && thr !== null && thr > 0
        ? Math.round((v.latestMeasuredVph / thr) * 100)
        : null;
    return {
      ...v,
      title: decodeHtmlEntities(v.title),
      channel: {
        ...v.channel,
        name: decodeHtmlEntities(v.channel.name),
      },
      thresholdRatio: ratio,
    };
  });
}

async function loadData(options: { forceRefresh?: boolean } = {}) {
  const { forceRefresh = false } = options;
  error.value = null;

  const cached = !forceRefresh ? readSessionCache() : null;
  if (cached && cached.videos.length > 0 && allVideos.value.length === 0) {
    allVideos.value = cached.videos;
    totalDbCount.value = cached.totalCount;
    hasMoreFromServer.value = cached.hasMore;
    setOverThresholdBadgeCount(cached.videos.filter((v) => v.isOverThreshold).length);
    loading.value = false;
  }

  const hasVisibleData = allVideos.value.length > 0;
  if (hasVisibleData) {
    backgroundRefreshing.value = true;
  } else {
    loading.value = true;
  }

  try {
    const [batch, analyzedSet, remoteHiddenSet] = await Promise.all([
      videoService.fetchSanVideoInitialBatch(400),
      aiContentService.fetchAnalyzedVideoIds(),
      fetchHiddenVideoIdsFromSupabase(),
      channelStore.channels.length === 0 ? channelStore.fetchChannels() : Promise.resolve(),
      loadInProductionSet(),
    ]);

    if (remoteHiddenSet) {
      hiddenVideoIds.value = remoteHiddenSet;
    }

    const enriched = enrichVideos(batch.videos);
    allVideos.value = enriched;
    aiAnalyzedIds.value = analyzedSet;
    totalDbCount.value = batch.totalCount;
    hasMoreFromServer.value = batch.hasMore;
    setOverThresholdBadgeCount(enriched.filter((v) => v.isOverThreshold).length);

    writeSessionCache({
      videos: enriched,
      totalCount: batch.totalCount,
      hasMore: batch.hasMore,
      savedAt: Date.now(),
    });
  } catch (err: any) {
    if (!hasVisibleData) {
      error.value = err?.message || 'Không thể tải dữ liệu từ Supabase.';
    }
  } finally {
    loading.value = false;
    backgroundRefreshing.value = false;
  }
}

async function loadAllVideos() {
  if (loadingFullHistory.value) return;
  loadingFullHistory.value = true;
  try {
    const { videos } = await videoService.fetchTrendingVideos();
    const enriched = enrichVideos(videos);
    allVideos.value = enriched;
    totalDbCount.value = enriched.length;
    hasMoreFromServer.value = false;
    setOverThresholdBadgeCount(enriched.filter((v) => v.isOverThreshold).length);
    writeSessionCache({
      videos: enriched,
      totalCount: enriched.length,
      hasMore: false,
      savedAt: Date.now(),
    });
    showToast(`Đã tải đầy đủ ${formatExact(enriched.length)} video lịch sử`, 'success');
  } catch (err: any) {
    showToast(err?.message || 'Không thể tải thêm video lịch sử.', 'error');
  } finally {
    loadingFullHistory.value = false;
  }
}

function openDrawer(video: EnrichedVideo, tab: 'vph' | 'ai') {
  drawerAutoAnalyze.value = false;
  drawerVideoId.value = video.id;
  drawerTab.value = tab;
}

function closeDrawer() {
  drawerAutoAnalyze.value = false;
  drawerVideoId.value = null;
  if (route.query.video || route.query.ai || route.query.drawer) {
    const nextQuery = { ...route.query };
    delete nextQuery.video;
    delete nextQuery.ai;
    delete nextQuery.drawer;
    router.replace({ query: nextQuery });
  }
}

function onAddedToProduction(videoId: string) {
  const next = new Set(inProductionIds.value);
  next.add(videoId);
  inProductionIds.value = next;
}

function onAiAnalyzed(videoId: string) {
  if (aiAnalyzedIds.value.has(videoId)) return;
  const next = new Set(aiAnalyzedIds.value);
  next.add(videoId);
  aiAnalyzedIds.value = next;
}

async function handleToggleHideVideo(video: EnrichedVideo, explicitKey?: string) {
  const wasHidden = hiddenVideoIds.value.has(video.id);
  const op = wasHidden ? 'unhide' : 'hide';
  accessKeyError.value = null;

  try {
    await syncHiddenVideoAction(op, video.id, explicitKey);
    const { next, isHidden } = toggleHiddenVideoId(hiddenVideoIds.value, video.id);
    hiddenVideoIds.value = next;
    if (isHidden) {
      showToast('Đã ẩn video & đồng bộ lên hệ thống', 'info', 2600);
    } else {
      showToast('Đã hiện lại video & đồng bộ lên hệ thống', 'success', 2400);
    }
  } catch (err: any) {
    if (err instanceof AccessKeyRequiredError) {
      pendingAuthAction.value = { type: 'toggle-hide', video };
      accessKeyError.value = err.message;
      showAccessKeyModal.value = true;
    } else {
      showToast(err?.message || 'Không thể đồng bộ trạng thái ẩn video.', 'error');
    }
  }
}

async function handleUnhideAll(explicitKey?: string) {
  accessKeyError.value = null;
  try {
    await syncHiddenVideoAction('clear', undefined, explicitKey);
    hiddenVideoIds.value = clearHiddenVideoIds();
    showToast('Đã bỏ ẩn toàn bộ video & đồng bộ lên hệ thống', 'success', 2600);
  } catch (err: any) {
    if (err instanceof AccessKeyRequiredError) {
      pendingAuthAction.value = { type: 'unhide-all' };
      accessKeyError.value = err.message;
      showAccessKeyModal.value = true;
    } else {
      showToast(err?.message || 'Không thể bỏ ẩn toàn bộ video.', 'error');
    }
  }
}

async function handleQuickAddToProduction(video: EnrichedVideo, explicitKey?: string) {
  if (inProductionIds.value.has(video.id)) {
    showToast('Video này đã có trong bảng Tiến Độ Sản Xuất', 'info');
    return;
  }

  addingProdId.value = video.id;
  accessKeyError.value = null;
  try {
    const ratioNote = video.thresholdRatio !== null ? `${video.thresholdRatio}% ngưỡng • ` : '';
    const vphNote =
      video.latestMeasuredVph !== null ? `${formatExact(video.latestMeasuredVph)} VPH` : 'Mới đăng';

    await productionService.createProductionItem(
      {
        sourceVideoId: video.id,
        workingTitle: video.title,
        priority: video.isOverThreshold ? 'high' : 'normal',
        notes: `Tham khảo từ ${video.channel.name} (${ratioNote}${vphNote}).`,
      },
      explicitKey
    );

    onAddedToProduction(video.id);
    incrementProductionBadgeCount();
    showToast('Đã tạo thẻ mới trong Tiến Độ Sản Xuất!', 'success');
  } catch (err: any) {
    if (err instanceof AccessKeyRequiredError) {
      pendingAuthAction.value = { type: 'add-prod', video };
      accessKeyError.value = err.message;
      showAccessKeyModal.value = true;
    } else {
      showToast(err?.message || 'Không thể thêm vào Tiến Độ Sản Xuất.', 'error');
    }
  } finally {
    addingProdId.value = null;
  }
}

function onAccessKeyConfirmed(key: string) {
  showAccessKeyModal.value = false;
  const action = pendingAuthAction.value;
  pendingAuthAction.value = null;
  if (!action) return;
  if (action.type === 'add-prod') {
    handleQuickAddToProduction(action.video, key);
  } else if (action.type === 'toggle-hide') {
    handleToggleHideVideo(action.video, key);
  } else if (action.type === 'unhide-all') {
    handleUnhideAll(key);
  }
}

async function ensureVideoAvailableForDrawer(videoId: string) {
  if (allVideos.value.some((v) => v.id === videoId)) return;
  try {
    const single = await videoService.fetchSingleVideoListItem(videoId);
    if (single && !allVideos.value.some((v) => v.id === single.id)) {
      const enriched = enrichVideos([single])[0];
      allVideos.value = [enriched, ...allVideos.value];
    }
  } catch {
    // Non-fatal: VideoDetailDrawer cũng tự tải chi tiết theo ID
  }
}

async function applyRouteState() {
  const tabParam = route.query.tab as string | undefined;
  if (tabParam === 'potential' || tabParam === 'velocity' || tabParam === 'newest') {
    setSubTab(tabParam);
  }
  const videoParam = route.query.video as string | undefined;
  if (videoParam) {
    const wantAi = route.query.ai === '1' || route.query.drawer === 'ai';
    drawerAutoAnalyze.value = route.query.ai === '1';
    drawerTab.value = wantAi ? 'ai' : 'vph';
    drawerVideoId.value = videoParam;

    const nextQuery = { ...route.query };
    delete nextQuery.video;
    delete nextQuery.ai;
    delete nextQuery.drawer;
    router.replace({ query: nextQuery });

    await ensureVideoAvailableForDrawer(videoParam);
  }
}

watch(
  () => [route.query.tab, route.query.video, route.query.ai, route.query.drawer],
  () => applyRouteState(),
  { immediate: true }
);

watch(scanRevision, () => {
  loadData({ forceRefresh: true });
});

watch([searchQuery, selectedChannelId, timeWindow, sortBy, youngOnly, showHiddenAndSaved], () => {
  visibleLimit.value = 36;
});

onMounted(() => {
  loadData();
});

function getThumb(v: EnrichedVideo): string | null {
  return deriveThumbnailUrl(v.thumbnailUrl, v.youtubeVideoId);
}

function formatExact(val: number): string {
  return Math.round(val).toLocaleString('vi-VN');
}

function formatCompact(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace('.0', '')}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1).replace('.0', '')}K`;
  return String(Math.round(val));
}

function formatRelativeAge(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (isNaN(diff) || diff < 0) return 'Vừa đăng';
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
.sv-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* 4 KPI Cards */
.sv-kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

@media (min-width: 640px) {
  .sv-kpi-grid {
    gap: 14px;
  }
}

@media (min-width: 1024px) {
  .sv-kpi-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.sv-kpi-card {
  min-width: 0;
  padding: 13px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  text-decoration: none;
  color: inherit;
  transition: border-color 150ms ease;
}

@media (min-width: 640px) {
  .sv-kpi-card {
    padding: 16px;
  }
}

.sv-kpi-card--link:hover {
  border-color: var(--em-border-strong);
}

.sv-kpi-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 500;
  color: var(--em-text-muted);
}

.sv-kpi-badge {
  padding: 2px 6px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 700;
}

.sv-kpi-badge--hot {
  background: var(--em-accent-rose-soft);
  color: var(--em-accent-rose);
}

.sv-kpi-tag {
  font-size: 11px;
  font-weight: 600;
}

.sv-kpi-manage {
  font-size: 11px;
  color: var(--em-text-muted);
}

.sv-kpi-value {
  margin-top: 8px;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.15;
}

@media (min-width: 640px) {
  .sv-kpi-value {
    font-size: 30px;
  }
}

.sv-kpi-denom {
  font-size: 16px;
  font-weight: 500;
  color: var(--em-text-muted);
}

.sv-kpi-sub {
  margin-top: 4px;
  font-size: 11px;
  color: var(--em-text-muted);
}

.sv-kpi-skel {
  margin-top: 8px;
  height: 34px;
  width: 90px;
  border-radius: 8px;
}

/* Unified Filter Bar */
.sv-filter-bar {
  padding: 14px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
}

.sv-filter-row {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (min-width: 1200px) {
  .sv-filter-row {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.sv-subtabs-header {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.sv-subtabs {
  display: inline-flex;
  padding: 4px;
  border-radius: 12px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
  align-self: flex-start;
  overflow-x: auto;
  max-width: 100%;
  flex-shrink: 0;
}

.sv-mobile-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sv-mobile-bar__right {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.sv-mobile-filter-btn {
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

.sv-mobile-filter-btn svg {
  width: 15px;
  height: 15px;
  color: var(--em-text-muted);
}

.sv-mobile-filter-btn.is-open {
  border-color: var(--em-border-strong);
  background: var(--em-bg);
}

.sv-mobile-filter-badge {
  padding: 1px 6px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 700;
  background: var(--em-accent-rose-soft);
  color: var(--em-accent-rose);
}

@media (min-width: 768px) {
  .sv-mobile-bar {
    display: none;
  }
}

@media (max-width: 767px) {
  .sv-desktop-only {
    display: none !important;
  }
  .sv-controls:not(.is-mobile-open) {
    display: none;
  }
  .sv-search-wrap {
    max-width: none;
    flex: 1 1 100%;
    width: 100%;
  }
  .sv-select {
    max-width: none;
    flex: 1 1 100%;
    width: 100%;
    min-height: 40px;
  }
  .sv-search-input {
    min-height: 40px;
  }
  .sv-young-toggle {
    width: 100%;
    justify-content: center;
    min-height: 40px;
  }
}

.sv-subtab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 10px;
  border-radius: 9px;
  border: none;
  background: transparent;
  color: var(--em-text-muted);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: all 150ms ease;
}

.sv-subtab:hover {
  color: var(--em-text);
}

.sv-subtab.is-active {
  background: var(--em-surface-elevated);
  color: var(--em-text);
  box-shadow: var(--em-shadow-xs);
}

.sv-subtab-count {
  padding: 1px 6px;
  border-radius: 9999px;
  font-size: 10px;
  font-weight: 700;
  background: var(--em-surface);
  color: var(--em-text-muted);
}

.sv-subtab-count--rose {
  background: var(--em-accent-rose-soft);
  color: var(--em-accent-rose);
}

.sv-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

@media (min-width: 1200px) {
  .sv-controls {
    flex-wrap: nowrap;
    justify-content: flex-end;
    flex: 1;
  }
}

.sv-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
  min-width: 120px;
  flex: 1 1 140px;
  max-width: 185px;
}

.sv-search-icon {
  position: absolute;
  left: 9px;
  width: 13px;
  height: 13px;
  color: var(--em-text-muted);
  pointer-events: none;
}

.sv-search-input {
  width: 100%;
  min-width: 115px;
  padding: 6px 8px 6px 28px;
  border-radius: 10px;
  border: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
  color: var(--em-text);
  font-size: 12px;
  outline: none;
}

.sv-search-input:focus {
  border-color: var(--em-border-strong);
  background: var(--em-surface);
}

.sv-select {
  min-width: 0;
  max-width: 145px;
  padding: 6px 8px;
  border-radius: 10px;
  border: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
  color: var(--em-text);
  font-size: 12px;
  font-weight: 500;
  outline: none;
  cursor: pointer;
  flex: 0 1 auto;
}

.sv-select:focus {
  border-color: var(--em-border-strong);
  background: var(--em-surface);
}

.sv-young-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 9px;
  border-radius: 10px;
  border: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
  color: var(--em-text-secondary);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease;
}

.sv-young-toggle:hover {
  color: var(--em-text);
  border-color: var(--em-border-strong);
}

.sv-young-toggle.is-active {
  background: var(--em-accent-rose-soft);
  border-color: rgba(251, 113, 133, 0.5);
  color: #FB7185;
}

.sv-young-dot {
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background: var(--em-text-muted);
}

.sv-young-toggle.is-active .sv-young-dot {
  background: #FB7185;
}

.sv-young-count {
  padding: 1px 6px;
  border-radius: 9999px;
  font-size: 10px;
  font-weight: 700;
  background: var(--em-surface);
  color: var(--em-text-muted);
}

.sv-young-toggle.is-active .sv-young-count {
  background: rgba(251, 113, 133, 0.2);
  color: #FB7185;
}

.sv-view-switch {
  display: inline-flex;
  padding: 3px;
  border-radius: 11px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
}

.sv-view-btn {
  padding: 5px 7px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--em-text-muted);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.sv-view-btn svg {
  width: 15px;
  height: 15px;
}

.sv-view-btn.is-active {
  background: var(--em-surface-elevated);
  color: var(--em-text);
  box-shadow: var(--em-shadow-xs);
}

.sv-refresh-btn {
  padding: 7px;
  border-radius: 11px;
  border: 1px solid var(--em-border);
  background: var(--em-bg);
  color: var(--em-text-muted);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.sv-refresh-btn:hover:not(:disabled) {
  color: var(--em-text);
  background: var(--em-surface-elevated);
}

.sv-refresh-btn svg {
  width: 15px;
  height: 15px;
}

/* Secondary Visibility Strip */
.sv-filter-meta-row {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--em-border);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}

.sv-filter-meta-left {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--em-text-muted);
}

.sv-filter-meta-left b {
  color: var(--em-text);
  font-weight: 600;
}

.sv-filter-meta-hint {
  color: var(--em-text-muted);
}

.sv-filter-meta-right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.sv-unhide-all-btn {
  padding: 4px 9px;
  border-radius: 8px;
  border: 1px solid var(--em-border);
  background: transparent;
  color: var(--em-text-secondary);
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease, border-color 150ms ease;
}

.sv-unhide-all-btn:hover {
  background: var(--em-surface-elevated);
  border-color: var(--em-border-strong);
  color: var(--em-text);
}

.sv-visibility-switch {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 9px 4px 6px;
  border-radius: 9999px;
  border: 1px solid var(--em-border);
  background: var(--em-bg);
  color: var(--em-text-secondary);
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 150ms ease, background-color 150ms ease, color 150ms ease;
}

.sv-visibility-switch:hover {
  border-color: var(--em-border-strong);
  color: var(--em-text);
}

.sv-visibility-switch.is-on {
  border-color: rgba(139, 92, 246, 0.45);
  background: rgba(139, 92, 246, 0.1);
  color: var(--em-text);
}

.sv-switch-track {
  position: relative;
  width: 28px;
  height: 16px;
  border-radius: 9999px;
  background: var(--em-border-strong);
  flex-shrink: 0;
  transition: background-color 160ms ease;
}

.sv-visibility-switch.is-on .sv-switch-track {
  background: var(--em-accent-violet);
}

.sv-switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 9999px;
  background: #FFFFFF;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
  transition: transform 160ms ease;
}

.sv-visibility-switch.is-on .sv-switch-thumb {
  transform: translateX(12px);
}

.sv-switch-label {
  line-height: 1;
}

.sv-switch-count {
  padding: 1px 6px;
  border-radius: 9999px;
  font-size: 10px;
  font-weight: 700;
  background: var(--em-surface-elevated);
  color: var(--em-text-muted);
}

.sv-visibility-switch.is-on .sv-switch-count {
  background: rgba(139, 92, 246, 0.22);
  color: var(--em-accent-violet);
}

/* Video Grid (grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4) */
.sv-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}

@media (min-width: 768px) {
  .sv-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1280px) {
  .sv-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 1536px) {
  .sv-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.sv-card {
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transition: border-color 150ms ease, opacity 150ms ease;
}

.sv-card.is-hidden-card {
  opacity: 0.72;
  border-style: dashed;
}

.sv-card.is-hidden-card:hover {
  opacity: 0.96;
}

.sv-card:hover {
  border-color: var(--em-border-strong);
}

.sv-card__thumb-wrap {
  position: relative;
  margin: 12px 12px 0;
  aspect-ratio: 16 / 9;
  border-radius: 12px;
  overflow: hidden;
  background: var(--em-surface-elevated);
  cursor: pointer;
}

.sv-card__thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 220ms ease, filter 180ms ease;
}

.sv-card:hover .sv-card__thumb {
  filter: brightness(1.04);
}

.sv-card__thumb-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--em-text-muted);
}

.sv-thumb-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 4px 9px;
  border-radius: 8px;
  background: rgba(9, 9, 11, 0.84);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #F4F4F5;
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.sv-thumb-badge.is-hot {
  border-color: rgba(251, 113, 133, 0.55);
}

.sv-thumb-badge .sv-text-rose {
  color: #FB7185;
}

.sv-sep {
  color: #71717A;
}

.sv-muted-light {
  color: #A1A1AA;
}

.sv-alert-pill {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 3px 8px;
  border-radius: 7px;
  font-size: 10px;
  font-weight: 700;
  backdrop-filter: blur(8px);
}

.sv-alert-pill.is-sent {
  background: rgba(16, 185, 129, 0.88);
  color: #FFFFFF;
}

.sv-alert-pill.is-pending {
  background: rgba(245, 158, 11, 0.9);
  color: #09090B;
}

.sv-hidden-chip {
  position: absolute;
  bottom: 8px;
  left: 8px;
  padding: 3px 8px;
  border-radius: 7px;
  font-size: 10px;
  font-weight: 700;
  background: rgba(24, 24, 27, 0.88);
  color: #D4D4D8;
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(8px);
}

.sv-ai-chip {
  position: absolute;
  bottom: 8px;
  right: 8px;
  padding: 3px 8px;
  border-radius: 7px;
  font-size: 10px;
  font-weight: 700;
  background: rgba(139, 92, 246, 0.9);
  color: #FFFFFF;
  border: 1px solid rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(8px);
}

.sv-card__body {
  padding: 14px 16px 16px;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
}

.sv-card__title {
  font-family: var(--em-font-sans);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: -0.01em;
  cursor: pointer;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  transition: color 150ms ease;
}

.sv-card:hover .sv-card__title {
  color: var(--em-accent-rose);
}

.sv-card__channel-row {
  margin-top: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--em-text-muted);
}

.sv-card__channel {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.sv-avatar,
.sv-avatar-fallback {
  width: 20px;
  height: 20px;
  border-radius: 9999px;
  flex-shrink: 0;
}

.sv-avatar {
  object-fit: cover;
}

.sv-avatar-fallback {
  background: linear-gradient(135deg, #F43F5E, #F97316);
  color: #FFFFFF;
  font-size: 9px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sv-card__channel-name {
  font-weight: 500;
  color: var(--em-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sv-card__age {
  flex-shrink: 0;
  font-size: 11px;
}

.sv-card__metrics {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--em-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--em-text-muted);
}

.sv-card__metrics b {
  color: var(--em-text);
}

.sv-card__metrics b.sv-text-rose {
  color: var(--em-accent-rose);
}

.sv-thr-hint {
  color: var(--em-text-muted);
}

.sv-card__actions {
  display: flex;
  align-items: stretch;
  gap: 7px;
}

.sv-action-ai,
.sv-action-prod {
  flex: 1 1 0;
  min-width: 0;
  min-height: 36px;
  padding: 8px 10px;
  border-radius: 11px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease;
}

.sv-action-ai {
  background: rgba(139, 92, 246, 0.12);
  color: var(--em-accent-violet);
  border: 1px solid rgba(139, 92, 246, 0.25);
}

.sv-action-ai:hover {
  background: rgba(139, 92, 246, 0.2);
}

.sv-action-ai svg {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.sv-action-prod {
  background: var(--em-surface-elevated);
  color: var(--em-text);
  border: 1px solid var(--em-border);
}

.sv-action-prod:hover:not(:disabled) {
  background: var(--em-surface-hover);
}

.sv-action-prod.is-saved {
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
  border-color: rgba(16, 185, 129, 0.3);
}

.sv-action-hide {
  flex: 0 0 36px;
  width: 36px;
  min-height: 36px;
  padding: 0;
  border-radius: 11px;
  border: 1px solid var(--em-border);
  background: var(--em-bg);
  color: var(--em-text-muted);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease;
}

.sv-action-hide svg {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
}

.sv-action-hide:hover {
  background: var(--em-surface-elevated);
  border-color: var(--em-border-strong);
  color: var(--em-text);
}

.sv-action-hide.is-hidden {
  background: rgba(139, 92, 246, 0.12);
  border-color: rgba(139, 92, 246, 0.3);
  color: var(--em-accent-violet);
}

/* Table View */
.sv-table-card {
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  overflow: hidden;
}

.sv-table-scroll {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.sv-table {
  width: 100%;
  min-width: 720px;
  border-collapse: collapse;
  text-align: left;
  font-size: 13px;
}

.sv-table th {
  padding: 12px 14px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--em-text-muted);
  background: var(--em-drawer-bg);
  border-bottom: 1px solid var(--em-border);
}

.sv-table td {
  padding: 12px 14px;
  border-bottom: 1px solid var(--em-border);
  vertical-align: middle;
}

.sv-table tr:last-child td {
  border-bottom: none;
}

.sv-table tbody tr:hover {
  background: var(--em-surface-elevated);
}

.sv-table tbody tr.is-hidden-row {
  opacity: 0.72;
}

.sv-table tbody tr.is-hidden-row:hover {
  opacity: 0.96;
}

.sv-table-hidden-tag {
  display: inline-block;
  margin-right: 6px;
  padding: 1px 6px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 700;
  vertical-align: middle;
  background: var(--em-surface-elevated);
  color: var(--em-text-muted);
  border: 1px solid var(--em-border);
}

.sv-table-video-cell {
  max-width: 440px;
}

.sv-table-video-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
}

.sv-table-thumb-box {
  width: 104px;
  aspect-ratio: 16 / 9;
  border-radius: 8px;
  overflow: hidden;
  background: var(--em-surface-elevated);
  flex-shrink: 0;
}

.sv-table-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sv-table-video-meta {
  min-width: 0;
}

.sv-table-video-title {
  font-weight: 600;
  font-size: 13px;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.sv-table-video-wrap:hover .sv-table-video-title {
  color: var(--em-accent-rose);
}

.sv-table-video-sub {
  font-size: 11px;
  color: var(--em-text-muted);
  margin-top: 3px;
}

.sv-table-vph {
  font-weight: 700;
}

.sv-ratio-pill {
  display: inline-block;
  padding: 3px 8px;
  border-radius: 7px;
  font-size: 11px;
  font-weight: 700;
  background: var(--em-surface-elevated);
  color: var(--em-text-muted);
}

.sv-ratio-pill.is-over {
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
}

.sv-table-actions {
  white-space: nowrap;
}

.sv-tbtn {
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid transparent;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  margin-left: 6px;
}

.sv-tbtn--ai {
  background: rgba(139, 92, 246, 0.12);
  color: var(--em-accent-violet);
}

.sv-tbtn--prod {
  background: var(--em-surface-elevated);
  color: var(--em-text);
  border-color: var(--em-border);
}

.sv-tbtn--prod.is-saved {
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
  border-color: transparent;
}

.sv-tbtn--hide {
  background: transparent;
  color: var(--em-text-muted);
  border-color: var(--em-border);
}

.sv-tbtn--hide:hover {
  background: var(--em-surface-elevated);
  color: var(--em-text);
}

.sv-tbtn--hide.is-hidden {
  background: rgba(139, 92, 246, 0.12);
  color: var(--em-accent-violet);
  border-color: rgba(139, 92, 246, 0.3);
}

/* Pagination / Empty / Error */
.sv-load-more {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 8px 0 16px;
}

.sv-load-more-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.sv-btn--ghost {
  background: transparent;
  color: var(--em-text-secondary);
  border-color: var(--em-border);
}

.sv-btn--ghost:hover:not(:disabled) {
  background: var(--em-surface-elevated);
  color: var(--em-text);
}

.sv-btn--ghost:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.sv-load-more-count {
  font-size: 12px;
  color: var(--em-text-muted);
}

.sv-empty-card,
.sv-error-card {
  padding: 56px 20px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px dashed var(--em-border-strong);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.sv-empty-title,
.sv-error-title {
  font-size: 15px;
  font-weight: 600;
}

.sv-error-title {
  color: var(--em-accent-rose);
}

.sv-empty-desc,
.sv-error-desc {
  font-size: 12px;
  color: var(--em-text-muted);
  max-width: 440px;
}

.sv-empty-actions {
  margin-top: 8px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}

.sv-btn {
  padding: 8px 16px;
  border-radius: 11px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid var(--em-border);
  cursor: pointer;
}

.sv-btn--primary {
  background: var(--em-cta-bg);
  color: var(--em-cta-text);
  border-color: transparent;
}

.sv-btn--secondary {
  background: var(--em-surface-elevated);
  color: var(--em-text);
}

/* Skeletons */
.sv-card-skel {
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  padding: 12px;
}

.sv-card-skel__thumb {
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 12px;
}

.sv-card-skel__body {
  padding: 14px 4px 4px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sv-card-skel__line {
  height: 14px;
  border-radius: 6px;
}

.sv-card-skel__line--short {
  width: 65%;
}

/* Color Helpers */
.sv-text-rose {
  color: var(--em-accent-rose);
}

.sv-text-emerald {
  color: var(--em-accent-emerald);
}

.sv-text-violet {
  color: var(--em-accent-violet);
}

.sv-text-secondary {
  color: var(--em-text-secondary);
}

.sv-text-muted {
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
