<template>
  <teleport to="body">
    <transition name="em-modal-fade">
      <div
        v-if="isOpen"
        class="em-modal-backdrop"
        @pointerdown="onBackdropPointerDown"
        @pointerup="onBackdropPointerUp"
      >
        <section
          ref="modalRef"
          tabindex="-1"
          class="em-drawer em-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="em-video-modal-title"
          @pointerdown.stop
          @pointerup.stop
        >
          <!-- Sticky Top Header + Tabs + Action Toolbar -->
          <div class="em-drawer__sticky-top">
            <div class="em-drawer__header">
              <div class="em-drawer__header-meta">
                <div class="em-drawer__subline">
                  <span class="em-drawer__channel">{{ channelName }}</span>
                  <span>•</span>
                  <span>{{ publishedRelative }}</span>
                  <span>•</span>
                  <a
                    v-if="youtubeUrl"
                    :href="youtubeUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="em-drawer__yt-link"
                  >
                    Mở YouTube gốc
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                  <span
                    v-if="currentAiMeta?.updatedAt"
                    class="em-ai-saved-badge tabular-nums"
                    :title="`Model: ${currentAiMeta.modelName}`"
                  >
                    AI đã lưu · {{ formatVnDateTime(currentAiMeta.updatedAt) }}
                  </span>
                  <span
                    v-if="analysisMeta?.vision_used"
                    class="em-ai-source-badge em-ai-source-badge--vision"
                    title="AI đã phân tích trực tiếp ảnh Thumbnail gốc đối thủ"
                  >
                    👁️ Đã soi ảnh
                  </span>
                  <span
                    v-if="analysisMeta"
                    class="em-ai-source-badge em-ai-source-badge--comments tabular-nums"
                    :title="`Đã trích xuất ${analysisMeta.comments_analyzed} bình luận từ YouTube`"
                  >
                    {{ analysisMeta.comments_analyzed > 0 ? `💬 ${analysisMeta.comments_analyzed} bình luận` : '💬 Video tắt/ít bình luận' }}
                  </span>
                </div>
                <h1 id="em-video-modal-title" class="em-drawer__title font-display">
                  {{ modalTitle }}
                </h1>
              </div>

              <button
                type="button"
                class="em-drawer__close"
                title="Đóng (Esc)"
                aria-label="Đóng bảng chi tiết (Esc)"
                aria-keyshortcuts="Escape"
                @click="handleClose"
              >
                <kbd class="em-esc-kbd" aria-hidden="true">ESC</kbd>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div class="em-drawer__toolbar-bar">
              <div class="em-drawer__tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  :aria-selected="activeTab === 'vph'"
                  class="em-drawer__tab"
                  :class="{ 'is-active-vph': activeTab === 'vph' }"
                  @click="activeTab = 'vph'"
                >
                  Đà Tăng VPH & Snapshot
                </button>
                <button
                  type="button"
                  role="tab"
                  :aria-selected="activeTab === 'ai'"
                  class="em-drawer__tab em-drawer__tab--ai"
                  :class="{ 'is-active-ai': activeTab === 'ai' }"
                  @click="activeTab = 'ai'"
                >
                  <svg class="em-ai-sparkle" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                  </svg>
                  <span>Trợ Lý AI (Bóc Tách Ý Tưởng)</span>
                </button>
              </div>

              <div class="em-sticky-actions">
                <template v-if="currentAnalysis">
                  <button
                    type="button"
                    class="em-btn em-btn--secondary-sm"
                    @click="copyFullAnalysis"
                    title="Sao chép toàn bộ bản phân tích"
                  >
                    Sao chép toàn bộ
                  </button>
                  <button
                    type="button"
                    class="em-btn em-btn--studio"
                    @click="copyStudioPackage"
                  >
                    Copy Trọn Gói (Cho Notepad)
                  </button>
                  <button
                    type="button"
                    class="em-btn em-btn--ghost-sm"
                    :disabled="aiLoading"
                    @click="runAiAnalysis()"
                    title="Gọi lại AI để phân tích mới và ghi đè bản lưu"
                  >
                    {{ aiLoading ? 'Đang phân tích...' : 'Phân tích lại' }}
                  </button>
                </template>

                <button
                  type="button"
                  class="em-btn em-btn--prod"
                  :class="{ 'is-saved': isInProduction }"
                  :disabled="pushingToProduction || isInProduction"
                  @click="handlePushAiToProduction()"
                >
                  <svg v-if="!isInProduction && !pushingToProduction" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
                  </svg>
                  <span v-if="isInProduction">✓ Đã trong Sản Xuất</span>
                  <span v-else-if="pushingToProduction">Đang đẩy...</span>
                  <span v-else>Đẩy sang Tiến Độ Sản Xuất</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Modal Body (Desktop 2-column independent scroll / Mobile single column) -->
          <div class="em-drawer__body">
            <!-- TAB 1: VPH & SNAPSHOT -->
            <template v-if="activeTab === 'vph'">
              <!-- Loading State -->
              <div v-if="loadingDetail && !detail" class="em-grid-12">
                <div class="em-col-7 em-col-scroll">
                  <div class="em-skel em-skel--media skeleton-shimmer"></div>
                  <div class="em-drawer__kpis">
                    <div v-for="n in 4" :key="n" class="em-skel em-skel--kpi skeleton-shimmer"></div>
                  </div>
                  <div class="em-skel em-skel--chart skeleton-shimmer"></div>
                </div>
                <div class="em-col-5 em-col-scroll">
                  <div class="em-skel em-skel--table skeleton-shimmer"></div>
                </div>
              </div>

              <!-- Error State -->
              <div v-else-if="detailError && !detail" class="em-centered-state">
                <div class="em-drawer__error">
                  <div class="em-drawer__error-title">Không thể tải chi tiết video</div>
                  <div class="em-drawer__error-desc">{{ detailError }}</div>
                  <button type="button" class="em-btn em-btn--secondary" @click="loadDetail">Thử lại</button>
                </div>
              </div>

              <!-- VPH 2-Column Content -->
              <div v-else-if="detail" class="em-grid-12">
                <!-- Left Column (7/12): Media Info + 4 KPIs + VPH Chart -->
                <div class="em-col-7 em-col-scroll">
                  <!-- Compact Horizontal 16:9 Thumbnail Card -->
                  <div class="em-drawer__media-card">
                    <div class="em-drawer__thumb-box">
                      <img
                        v-if="resolvedThumbUrl"
                        :src="resolvedThumbUrl"
                        :alt="modalTitle"
                        class="em-drawer__thumb-img"
                      />
                      <div v-else class="em-drawer__thumb-fallback">Không có thumbnail</div>
                    </div>

                    <div class="em-drawer__media-info">
                      <div class="em-drawer__media-badges tabular-nums">
                        <span class="em-drawer__vph-pill" :class="{ 'is-hot': isOverThreshold }">
                          <template v-if="isOverThreshold && thresholdPct !== null">
                            +{{ thresholdPct }}% ngưỡng • {{ formatVphLabel(detail.latestMeasuredVph) }}
                          </template>
                          <template v-else>
                            {{ formatVphLabel(detail.latestMeasuredVph) }}
                          </template>
                        </span>
                        <span class="em-alert-chip" :class="`is-${detail.alert?.status || 'none'}`">
                          {{ alertStatusShort }}
                        </span>
                      </div>
                      <div class="em-drawer__media-stats tabular-nums">
                        <span>Đã đo <b>{{ detail.snapshots.length }}</b> snapshot</span>
                        <span v-if="detail.latestSnapshot?.checkedAt">
                          • Cập nhật: {{ formatVnDateTime(detail.latestSnapshot.checkedAt) }}
                        </span>
                      </div>
                    </div>
                  </div>

                  <!-- 4 KPI Cards -->
                  <div class="em-drawer__kpis tabular-nums">
                    <div class="em-drawer__kpi">
                      <div class="em-drawer__kpi-label">VPH hiện tại</div>
                      <div
                        class="em-drawer__kpi-val font-display"
                        :class="isOverThreshold ? 'em-text-rose' : ''"
                      >
                        {{ detail.latestMeasuredVph !== null ? formatExact(detail.latestMeasuredVph) : 'Chờ đo' }}
                      </div>
                    </div>
                    <div class="em-drawer__kpi">
                      <div class="em-drawer__kpi-label">Ngưỡng kênh</div>
                      <div class="em-drawer__kpi-val font-display">
                        {{ detail.channel.alertVphThreshold !== null ? formatExact(detail.channel.alertVphThreshold) : 'Chưa đặt' }}
                      </div>
                    </div>
                    <div class="em-drawer__kpi">
                      <div class="em-drawer__kpi-label">% Ngưỡng</div>
                      <div
                        class="em-drawer__kpi-val font-display"
                        :class="isOverThreshold ? 'em-text-emerald' : ''"
                      >
                        {{ thresholdPct !== null ? `${thresholdPct}%` : '—' }}
                      </div>
                    </div>
                    <div class="em-drawer__kpi">
                      <div class="em-drawer__kpi-label">Tổng lượt xem</div>
                      <div class="em-drawer__kpi-val font-display">
                        {{ detail.latestViewCount !== null ? formatCompact(detail.latestViewCount) : '—' }}
                      </div>
                    </div>
                  </div>

                  <!-- Smooth VPH Line Chart with Range Switcher & Hover Tooltip -->
                  <div class="em-drawer__card">
                    <div class="em-chart-head">
                      <div>
                        <div class="em-drawer__card-title">Đà tăng VPH so với ngưỡng kênh</div>
                        <div v-if="chartData.rawCount > 0" class="em-chart-sub tabular-nums">
                          {{ chartData.rawCount }} mốc đo
                          <template v-if="chartData.rawCount > chartData.points.length">
                            (hiển thị {{ chartData.points.length }} điểm đại diện)
                          </template>
                        </div>
                      </div>

                      <div class="em-chart-ranges" role="group" aria-label="Phạm vi biểu đồ">
                        <button
                          type="button"
                          class="em-range-btn"
                          :class="{ 'is-active': chartRange === '24h' }"
                          @click="chartRange = '24h'"
                        >
                          24h
                        </button>
                        <button
                          type="button"
                          class="em-range-btn"
                          :class="{ 'is-active': chartRange === '7d' }"
                          @click="chartRange = '7d'"
                        >
                          7 ngày
                        </button>
                        <button
                          type="button"
                          class="em-range-btn"
                          :class="{ 'is-active': chartRange === 'all' }"
                          @click="chartRange = 'all'"
                        >
                          Tất cả
                        </button>
                      </div>
                    </div>

                    <div
                      v-if="chartData.points.length >= 2"
                      ref="chartWrapRef"
                      class="em-chart-wrap"
                      @pointermove="onChartPointerMove"
                      @pointerleave="hoverIdx = null"
                    >
                      <svg :viewBox="`0 0 ${chartW} ${chartH}`" class="em-chart-svg">
                        <defs>
                          <linearGradient id="emVphAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stop-color="#F43F5E" stop-opacity="0.30" />
                            <stop offset="100%" stop-color="#F43F5E" stop-opacity="0" />
                          </linearGradient>
                        </defs>

                        <!-- Subtle Horizontal Guide & Baseline -->
                        <line
                          :x1="chartPadX"
                          :y1="chartPadY"
                          :x2="chartW - chartPadRight"
                          :y2="chartPadY"
                          class="em-chart-gridline"
                        />
                        <line
                          :x1="chartPadX"
                          :y1="chartH - chartPadY"
                          :x2="chartW - chartPadRight"
                          :y2="chartH - chartPadY"
                          class="em-chart-baseline"
                        />

                        <!-- Y-axis max label -->
                        <text
                          :x="chartPadX - 6"
                          :y="chartPadY + 4"
                          text-anchor="end"
                          class="em-chart-axis-label tabular-nums"
                        >
                          {{ formatCompact(chartData.maxY) }}
                        </text>
                        <text
                          :x="chartPadX - 6"
                          :y="chartH - chartPadY + 3"
                          text-anchor="end"
                          class="em-chart-axis-label tabular-nums"
                        >
                          0
                        </text>

                        <!-- Dashed Channel Threshold Line -->
                        <template v-if="chartData.thresholdY !== null && detail.channel.alertVphThreshold">
                          <line
                            :x1="chartPadX"
                            :y1="chartData.thresholdY"
                            :x2="chartW - chartPadRight"
                            :y2="chartData.thresholdY"
                            stroke="#10B981"
                            stroke-width="1.5"
                            stroke-dasharray="5 4"
                          />
                          <text
                            :x="chartW - chartPadRight"
                            :y="Math.max(12, chartData.thresholdY - 6)"
                            text-anchor="end"
                            class="em-chart-threshold-label tabular-nums"
                          >
                            Ngưỡng: {{ formatExact(detail.channel.alertVphThreshold) }} VPH
                          </text>
                        </template>

                        <!-- Smooth Curve & Area -->
                        <path :d="chartData.areaPath" fill="url(#emVphAreaGrad)" />
                        <path
                          :d="chartData.linePath"
                          fill="none"
                          stroke="#F43F5E"
                          stroke-width="2.4"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />

                        <!-- Clean X-Axis Sparse Tick Labels (Start / Mid / End) -->
                        <g v-for="tick in chartData.xTicks" :key="tick.label + tick.x">
                          <text
                            :x="tick.x"
                            :y="chartH - 5"
                            :text-anchor="tick.anchor"
                            class="em-chart-axis-label tabular-nums"
                          >
                            {{ tick.label }}
                          </text>
                        </g>

                        <!-- Hover Crosshair & Single Active Dot -->
                        <g v-if="hoveredPoint">
                          <line
                            :x1="hoveredPoint.x"
                            :y1="chartPadY"
                            :x2="hoveredPoint.x"
                            :y2="chartH - chartPadY"
                            class="em-chart-crosshair"
                          />
                          <circle
                            :cx="hoveredPoint.x"
                            :cy="hoveredPoint.y"
                            r="5.5"
                            fill="#F43F5E"
                            stroke="var(--em-drawer-bg)"
                            stroke-width="2.5"
                          />
                        </g>
                      </svg>

                      <!-- Floating Tooltip -->
                      <div
                        v-if="hoveredPoint"
                        class="em-chart-tooltip tabular-nums"
                        :style="tooltipStyle"
                      >
                        <div class="em-chart-tooltip__time">{{ formatVnDateTime(hoveredPoint.checkedAt) }}</div>
                        <div class="em-chart-tooltip__row">
                          <span>VPH:</span>
                          <b class="em-text-rose">{{ formatExact(hoveredPoint.vph) }}</b>
                        </div>
                        <div class="em-chart-tooltip__row">
                          <span>Lượt xem:</span>
                          <b>{{ formatExact(hoveredPoint.viewCount) }}</b>
                        </div>
                        <div v-if="hoveredPoint.viewDelta !== null" class="em-chart-tooltip__row">
                          <span>Tăng:</span>
                          <b class="em-text-emerald">
                            {{ hoveredPoint.viewDelta >= 0 ? `+${formatExact(hoveredPoint.viewDelta)}` : formatExact(hoveredPoint.viewDelta) }}
                          </b>
                        </div>
                      </div>
                    </div>

                    <div v-else class="em-chart-empty">
                      <template v-if="chartData.points.length === 1">
                        Trong phạm vi này mới có 1 mốc đo ({{ formatExact(chartData.points[0].vph) }} VPH). Chọn phạm vi rộng hơn hoặc chờ lần quét tiếp theo.
                      </template>
                      <template v-else>
                        Chưa đủ 2 snapshot trong phạm vi này để vẽ biểu đồ xu hướng.
                      </template>
                    </div>
                  </div>
                </div>

                <!-- Right Column (5/12): Snapshot History Table & Switch CTA -->
                <div class="em-col-5 em-col-scroll">
                  <div class="em-drawer__table-card em-drawer__table-card--desktop">
                    <div class="em-drawer__table-head">
                      <span>Lịch sử Snapshot từng giờ</span>
                      <span class="em-drawer__table-count tabular-nums">{{ detail.snapshots.length }} mốc</span>
                    </div>

                    <div v-if="detail.snapshots.length === 0" class="em-chart-empty">
                      Chưa có bản ghi snapshot nào cho video này.
                    </div>
                    <div v-else class="em-table-scroll em-table-scroll--tall">
                      <table class="em-snap-table tabular-nums">
                        <thead>
                          <tr>
                            <th>Thời điểm đo</th>
                            <th class="text-right">Tổng view</th>
                            <th class="text-right">Tăng</th>
                            <th class="text-right">VPH</th>
                            <th class="text-right">% Ngưỡng</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr v-for="snap in visibleSnapshots" :key="snap.id">
                            <td>
                              <div class="em-snap-time">{{ formatVnDateTime(snap.checkedAt) }}</div>
                            </td>
                            <td class="text-right">{{ formatExact(snap.viewCount) }}</td>
                            <td class="text-right">
                              <span v-if="snap.viewDelta !== null" class="em-text-emerald">
                                {{ snap.viewDelta >= 0 ? `+${formatExact(snap.viewDelta)}` : formatExact(snap.viewDelta) }}
                              </span>
                              <span v-else class="em-text-muted">—</span>
                            </td>
                            <td class="text-right">
                              <span
                                v-if="snap.measuredVph !== null"
                                class="em-font-bold"
                                :class="isSnapOverThreshold(snap.measuredVph) ? 'em-text-rose' : ''"
                              >
                                {{ formatExact(snap.measuredVph) }}
                              </span>
                              <span v-else class="em-text-muted">Mốc đầu</span>
                            </td>
                            <td class="text-right">
                              <span
                                v-if="getSnapRatio(snap.measuredVph) !== null"
                                class="em-pill-pct"
                                :class="isSnapOverThreshold(snap.measuredVph) ? 'is-over' : ''"
                              >
                                {{ getSnapRatio(snap.measuredVph) }}%
                              </span>
                              <span v-else class="em-text-muted">—</span>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div v-if="detail.snapshots.length > snapshotLimit" class="em-table-more">
                      <button type="button" class="em-btn em-btn--ghost-sm" @click="snapshotLimit += 50">
                        Xem thêm ({{ detail.snapshots.length - snapshotLimit }} mốc cũ hơn)
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    class="em-drawer__ai-cta"
                    @click="activeTab = 'ai'"
                  >
                    <svg class="em-ai-sparkle-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                    </svg>
                    <span>{{ currentAnalysis ? 'Xem kết quả Trợ Lý AI' : 'Mở Trợ Lý AI Bóc Tách Video Này' }}</span>
                  </button>
                </div>
              </div>
            </template>

            <!-- TAB 2: AI ASSISTANT -->
            <template v-else>
              <!-- Checking Saved Analysis -->
              <div v-if="aiCheckingSaved && !currentAnalysis && !aiLoading" class="em-centered-state">
                <div class="em-drawer__ai-loading">
                  <div class="em-drawer__ai-loading-head">
                    <svg class="em-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    <span>Đang kiểm tra bản phân tích đã lưu...</span>
                  </div>
                  <div class="em-skel em-skel--block skeleton-shimmer"></div>
                </div>
              </div>

              <!-- Analyzing Skeleton -->
              <div v-else-if="aiLoading" class="em-centered-state">
                <div class="em-drawer__ai-loading">
                  <div class="em-drawer__ai-loading-head">
                    <svg class="em-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    <span>AI đang bóc tách góc tiếp cận, đề xuất tiêu đề, prompt Whisk & gói YouTube Studio...</span>
                  </div>
                  <div class="em-skel em-skel--block skeleton-shimmer"></div>
                  <div class="em-skel em-skel--chart skeleton-shimmer"></div>
                  <div class="em-skel em-skel--block skeleton-shimmer"></div>
                </div>
              </div>

              <!-- AI Error -->
              <div v-else-if="aiError && !currentAnalysis" class="em-centered-state">
                <div class="em-drawer__error">
                  <div class="em-drawer__error-title">Không thể phân tích AI</div>
                  <div class="em-drawer__error-desc">{{ aiError }}</div>
                  <button type="button" class="em-btn em-btn--violet" @click="runAiAnalysis()">
                    Thử phân tích lại
                  </button>
                </div>
              </div>

              <!-- Ready to Analyze -->
              <div v-else-if="!currentAnalysis" class="em-centered-state">
                <div class="em-drawer__ai-ready">
                  <div class="em-drawer__ai-icon-box">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                    </svg>
                  </div>
                  <h2 class="em-drawer__ai-ready-title font-display">Sẵn sàng bóc tách video đối thủ</h2>
                  <p class="em-drawer__ai-ready-desc">
                    Gọi Trợ Lý AI phân tích dữ liệu thật của video này để rút ra góc tiếp cận, lý do thu hút, 5 tiêu đề EN/VI, concept Thumbnail kèm prompt Whisk và gói YouTube Studio.
                  </p>
                  <button type="button" class="em-btn em-btn--violet-lg" @click="runAiAnalysis()">
                    Bắt đầu phân tích AI
                  </button>
                </div>
              </div>

              <!-- AI Results: 2-Column Parallel Desktop Layout (lg:col-span-5 + lg:col-span-7) -->
              <div v-else class="em-grid-12">
                <!-- Left Column (5/12): Summary, Attractions, English Titles, Vietnamese Titles, Hooks -->
                <div class="em-col-5 em-col-scroll">
                  <!-- Summary & Angle + Attraction Factors -->
                  <div class="em-drawer__card em-drawer__stack-sm">
                    <div>
                      <div class="em-ai-kicker em-text-violet">Tóm tắt & Góc tiếp cận</div>
                      <p class="em-ai-para">{{ currentAnalysis.summary }}</p>
                      <p class="em-ai-para em-ai-para--muted">{{ currentAnalysis.content_angle }}</p>
                    </div>
                    <div
                      v-if="currentAnalysis.why_it_may_attract_attention?.length"
                      class="em-ai-divider"
                    >
                      <div class="em-ai-kicker em-text-emerald">Yếu tố thu hút người xem</div>
                      <ul class="em-ai-list">
                        <li v-for="(reason, idx) in currentAnalysis.why_it_may_attract_attention" :key="idx">
                          {{ reason }}
                        </li>
                      </ul>
                    </div>
                  </div>

                  <!-- Comment Mining Insights -->
                  <div
                    v-if="hasCommentInsights"
                    class="em-drawer__card em-drawer__stack-sm"
                  >
                    <div class="em-ai-kicker-row">
                      <span class="em-ai-kicker em-text-amber">Mỏ Vàng Từ Bình Luận Đối Thủ</span>
                      <span v-if="analysisMeta" class="em-ai-lang-pill tabular-nums">
                        {{ analysisMeta.comments_analyzed > 0 ? `${analysisMeta.comments_analyzed} cmt` : 'Suy luận chủ đề' }}
                      </span>
                    </div>

                    <div v-if="commentPainPoints.length">
                      <div class="em-ai-sublabel">Khán giả đang chê / thắc mắc gì</div>
                      <ul class="em-ai-list">
                        <li v-for="(pain, idx) in commentPainPoints" :key="`pain-${idx}`">
                          {{ pain }}
                        </li>
                      </ul>
                    </div>

                    <div
                      v-if="commentUpgrades.length"
                      :class="{ 'em-ai-divider': commentPainPoints.length > 0 }"
                    >
                      <div class="em-ai-sublabel em-text-emerald">Góc cải tiến để vượt đối thủ</div>
                      <ul class="em-ai-list">
                        <li v-for="(idea, idx) in commentUpgrades" :key="`upg-${idx}`">
                          {{ idea }}
                        </li>
                      </ul>
                    </div>

                    <div
                      v-if="pinnedCommentEn"
                      class="em-ai-studio-block"
                    >
                      <div class="em-ai-studio-head">
                        <span>Gợi ý Pinned Comment (EN)</span>
                        <button
                          type="button"
                          class="em-copy-btn"
                          @click="copySnippet(pinnedCommentEn, 'Đã sao chép Pinned Comment (EN)!')"
                        >
                          Copy
                        </button>
                      </div>
                      <p class="em-ai-studio-text em-italic">"{{ pinnedCommentEn }}"</p>
                    </div>
                  </div>

                  <!-- English Titles (5) & Vietnamese Titles (5) -->
                  <div
                    v-if="englishTitles.length || vietnameseTitles.length"
                    class="em-drawer__card em-drawer__stack-sm"
                  >
                    <template v-if="englishTitles.length">
                      <div class="em-ai-kicker-row">
                        <span class="em-ai-kicker em-text-emerald">Tiêu đề Tiếng Anh ({{ englishTitles.length }})</span>
                        <span class="em-ai-lang-pill em-ai-lang-pill--en">EN · CTR</span>
                      </div>
                      <div
                        v-for="(title, idx) in englishTitles"
                        :key="`en-title-${idx}`"
                        class="em-ai-item-row"
                      >
                        <span class="em-ai-item-text">
                          <b class="em-text-emerald">#{{ idx + 1 }}</b> {{ title }}
                        </span>
                        <button
                          type="button"
                          class="em-copy-btn"
                          @click="copySnippet(title, `Đã sao chép tiêu đề EN #${idx + 1}`)"
                        >
                          Copy
                        </button>
                      </div>
                    </template>

                    <div
                      v-if="vietnameseTitles.length"
                      :class="{ 'em-ai-divider': englishTitles.length > 0 }"
                      class="em-drawer__stack-sm"
                    >
                      <div class="em-ai-kicker-row">
                        <span class="em-ai-kicker">Tiêu đề Tiếng Việt ({{ vietnameseTitles.length }})</span>
                        <span class="em-ai-lang-pill">VI</span>
                      </div>
                      <div
                        v-for="(title, idx) in vietnameseTitles"
                        :key="`vi-title-${idx}`"
                        class="em-ai-item-row"
                      >
                        <span class="em-ai-item-text">
                          <b class="em-text-violet">#{{ idx + 1 }}</b> {{ title }}
                        </span>
                        <button
                          type="button"
                          class="em-copy-btn"
                          @click="copySnippet(title, `Đã sao chép tiêu đề #${idx + 1}`)"
                        >
                          Copy
                        </button>
                      </div>
                    </div>
                  </div>

                  <!-- Hooks 0-5s -->
                  <div
                    v-if="currentAnalysis.hook_ideas?.length"
                    class="em-drawer__card em-drawer__card--violet em-drawer__stack-sm"
                  >
                    <div class="em-ai-kicker em-text-violet">Hook mở đầu (0–5 giây đầu)</div>
                    <div
                      v-for="(hook, idx) in currentAnalysis.hook_ideas"
                      :key="idx"
                      class="em-ai-item-row"
                    >
                      <span class="em-ai-item-text em-italic">"{{ hook }}"</span>
                      <button
                        type="button"
                        class="em-copy-btn"
                        @click="copySnippet(hook, `Đã sao chép Hook #${idx + 1}`)"
                      >
                        Copy
                      </button>
                    </div>
                  </div>

                  <!-- Originality Note -->
                  <div v-if="currentAnalysis.originality_note" class="em-drawer__card em-ai-note">
                    <div class="em-ai-kicker">Lưu ý tính nguyên bản</div>
                    <p class="em-ai-para">{{ currentAnalysis.originality_note }}</p>
                  </div>
                </div>

                <!-- Right Column (7/12): Visual Audit + Thumbnail Concepts & Whisk Prompts + Studio Package + VI Thumbnails -->
                <div class="em-col-7 em-col-scroll">
                  <!-- Thumbnail Visual Audit (Vision) -->
                  <div
                    v-if="thumbnailVisualAudit"
                    class="em-drawer__card em-drawer__stack-sm"
                  >
                    <div class="em-ai-kicker-row">
                      <span class="em-ai-kicker em-text-violet">Soi Thị Giác Ảnh Bìa Gốc</span>
                      <span
                        class="em-ai-lang-pill"
                        :class="{ 'em-ai-lang-pill--en': analysisMeta?.vision_used }"
                      >
                        {{ analysisMeta?.vision_used ? 'Vision AI' : 'Từ tiêu đề' }}
                      </span>
                    </div>

                    <div class="em-visual-audit-grid">
                      <div v-if="resolvedThumbUrl" class="em-visual-audit-thumb">
                        <img :src="resolvedThumbUrl" :alt="modalTitle" />
                      </div>
                      <div class="em-visual-audit-meta">
                        <div v-if="thumbnailVisualAudit.visual_elements_vi" class="em-visual-audit-row">
                          <b>Những gì xuất hiện trên ảnh:</b>
                          <p>{{ thumbnailVisualAudit.visual_elements_vi }}</p>
                        </div>
                        <div v-if="thumbnailVisualAudit.why_it_clicks_vi" class="em-visual-audit-row">
                          <b>Lý do hút click:</b>
                          <p>{{ thumbnailVisualAudit.why_it_clicks_vi }}</p>
                        </div>
                        <div v-if="thumbnailVisualAudit.how_to_beat_it_vi" class="em-visual-audit-row em-visual-audit-row--beat">
                          <b>Cách làm nổi bật hơn đối thủ:</b>
                          <p>{{ thumbnailVisualAudit.how_to_beat_it_vi }}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Thumbnail Concepts (EN Whisk + VI) -->
                  <div
                    v-if="englishThumbnails.length || vietnameseThumbnails.length"
                    class="em-drawer__card em-drawer__stack-sm"
                  >
                    <div class="em-ai-kicker em-text-amber">Concept Thumbnail 16:9 & Prompt Whisk (EN)</div>

                    <template v-if="englishThumbnails.length">
                      <div
                        v-for="(thumb, idx) in englishThumbnails"
                        :key="`en-thumb-${idx}`"
                        class="em-ai-thumb-box"
                      >
                        <div class="em-ai-thumb-head">
                          <span class="em-ai-thumb-idx em-text-emerald">Concept EN #{{ idx + 1 }}</span>
                          <button
                            type="button"
                            class="em-copy-btn"
                            @click="copySnippet(`${thumb.title_en} | Overlay: ${thumb.overlay_text_en} | Prompt: ${thumb.image_prompt_en}`, `Đã sao chép Concept EN #${idx + 1}`)"
                          >
                            Copy
                          </button>
                        </div>
                        <p class="em-ai-para em-font-bold">{{ thumb.title_en }}</p>
                        <div class="em-ai-overlay-en">
                          <span class="em-ai-overlay-label">Chữ overlay (EN):</span>
                          <span class="em-ai-overlay-chip">"{{ thumb.overlay_text_en }}"</span>
                        </div>
                        <div class="em-ai-prompt-box">
                          <div class="em-ai-prompt-head">
                            <span>Prompt tạo ảnh Whisk (EN)</span>
                            <button
                              type="button"
                              class="em-copy-btn em-copy-btn--prompt"
                              @click="copySnippet(thumb.image_prompt_en, `Đã sao chép Prompt tạo ảnh #${idx + 1}`)"
                            >
                              Copy Prompt
                            </button>
                          </div>
                          <p class="em-ai-prompt-text">{{ thumb.image_prompt_en }}</p>
                        </div>
                      </div>
                    </template>

                    <div
                      v-if="vietnameseThumbnails.length"
                      :class="{ 'em-ai-divider': englishThumbnails.length > 0 }"
                      class="em-drawer__stack-sm"
                    >
                      <div class="em-ai-sublabel">Gợi ý Tiếng Việt ({{ vietnameseThumbnails.length }})</div>
                      <div
                        v-for="(thumb, idx) in vietnameseThumbnails"
                        :key="`vi-thumb-${idx}`"
                        class="em-ai-thumb-box"
                      >
                        <div class="em-ai-thumb-head">
                          <span class="em-ai-thumb-idx">Concept #{{ idx + 1 }}</span>
                          <button
                            type="button"
                            class="em-copy-btn"
                            @click="copySnippet(`${thumb.concept} | Hình ảnh: ${thumb.visual_focus} | Chữ: ${thumb.text_overlay}`, `Đã sao chép Concept #${idx + 1}`)"
                          >
                            Copy
                          </button>
                        </div>
                        <p class="em-ai-para">{{ thumb.concept }}</p>
                        <div class="em-ai-thumb-meta">
                          <span><b>Trọng tâm:</b> {{ thumb.visual_focus }}</span>
                          <span><b>Chữ overlay:</b> "{{ thumb.text_overlay }}"</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- YouTube Studio Package & Intro Script (EN) -->
                  <div
                    v-if="hasStudioPackage"
                    class="em-drawer__card em-drawer__stack-sm"
                  >
                    <div class="em-ai-kicker-row">
                      <span class="em-ai-kicker em-text-emerald">Gói YouTube Studio & Kịch Bản Mở Đầu</span>
                      <span class="em-ai-lang-pill em-ai-lang-pill--en">SEO · WHISK</span>
                    </div>

                    <div v-if="seoDescriptionEn" class="em-ai-studio-block">
                      <div class="em-ai-studio-head">
                        <span>Mô tả chuẩn SEO (EN)</span>
                        <button
                          type="button"
                          class="em-copy-btn"
                          @click="copySnippet(seoDescriptionEn, 'Đã sao chép Mô tả SEO tiếng Anh!')"
                        >
                          Copy
                        </button>
                      </div>
                      <p class="em-ai-studio-text">{{ seoDescriptionEn }}</p>
                    </div>

                    <div v-if="seoTagsEn" class="em-ai-studio-block">
                      <div class="em-ai-studio-head">
                        <div class="em-ai-tags-meta">
                          <span>Tags YouTube Studio (EN)</span>
                          <span
                            class="em-ai-char-counter tabular-nums"
                            :class="seoTagsEn.length > 480 ? 'is-over' : 'is-ok'"
                          >
                            {{ seoTagsEn.length }}/480 ký tự
                          </span>
                        </div>
                        <button
                          type="button"
                          class="em-copy-btn"
                          @click="copySnippet(seoTagsEn, 'Đã sao chép chuỗi Tags YouTube Studio!')"
                        >
                          Copy
                        </button>
                      </div>
                      <p class="em-ai-studio-text em-ai-tags-text">{{ seoTagsEn }}</p>
                    </div>

                    <div v-if="introScriptEn" class="em-ai-studio-block">
                      <div class="em-ai-studio-head">
                        <span>Kịch bản mở đầu (Intro Script EN)</span>
                        <button
                          type="button"
                          class="em-copy-btn"
                          @click="copySnippet(introScriptEn, 'Đã sao chép Kịch bản mở đầu!')"
                        >
                          Copy
                        </button>
                      </div>
                      <p class="em-ai-studio-text em-italic">{{ introScriptEn }}</p>
                    </div>

                    <div v-if="srtTemplateEn" class="em-ai-studio-block">
                      <div class="em-ai-studio-head">
                        <span>Khung phụ đề (.SRT EN)</span>
                        <div class="em-ai-head-actions">
                          <button
                            type="button"
                            class="em-copy-btn"
                            @click="copySnippet(srtTemplateEn, 'Đã sao chép nội dung phụ đề .SRT!')"
                          >
                            Copy
                          </button>
                          <button
                            type="button"
                            class="em-copy-btn em-copy-btn--srt"
                            @click="downloadSrtFile"
                          >
                            Tải .SRT
                          </button>
                        </div>
                      </div>
                      <pre class="em-ai-srt-preview">{{ srtTemplateEn }}</pre>
                    </div>

                    <div v-if="communityPollEn?.question" class="em-ai-studio-block">
                      <div class="em-ai-studio-head">
                        <span>Community Poll (EN)</span>
                        <button
                          type="button"
                          class="em-copy-btn"
                          @click="copySnippet(communityPollText, 'Đã sao chép Community Poll (EN)!')"
                        >
                          Copy Poll
                        </button>
                      </div>
                      <p class="em-ai-studio-text em-font-bold">{{ communityPollEn.question }}</p>
                      <ul v-if="communityPollEn.options.length" class="em-ai-poll-options">
                        <li v-for="(opt, idx) in communityPollEn.options" :key="`poll-opt-${idx}`">
                          <span class="em-ai-poll-idx tabular-nums">{{ idx + 1 }}</span>
                          <span>{{ opt }}</span>
                        </li>
                      </ul>
                    </div>
                  </div>

                  <!-- Test Thumbnail Giả Lập Trang Chủ YouTube -->
                  <div class="em-drawer__card em-yt-sim-card">
                    <button
                      type="button"
                      class="em-yt-sim-toggle"
                      :aria-expanded="ytSimExpanded"
                      @click="ytSimExpanded = !ytSimExpanded"
                    >
                      <div class="em-yt-sim-toggle-left">
                        <span class="em-ai-kicker em-text-rose">Test Thumbnail Giả Lập Trang Chủ YouTube</span>
                        <span v-if="simCustomThumbUrl" class="em-ai-lang-pill em-ai-lang-pill--en">Đã nạp ảnh</span>
                        <span v-else class="em-ai-lang-pill">Ctrl + V · Whisk</span>
                      </div>
                      <svg
                        class="em-yt-sim-chevron"
                        :class="{ 'is-open': ytSimExpanded }"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        aria-hidden="true"
                      >
                        <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    <div v-if="ytSimExpanded" class="em-yt-sim-body">
                      <!-- Paste / Upload & View Controls -->
                      <div class="em-yt-sim-controls">
                        <div
                          class="em-yt-dropzone"
                          :class="{ 'is-dragover': ytSimDragOver, 'has-image': Boolean(simCustomThumbUrl) }"
                          tabindex="0"
                          @paste.stop="onSimPaste"
                          @dragover.prevent="ytSimDragOver = true"
                          @dragleave.prevent="ytSimDragOver = false"
                          @drop.prevent="onSimDrop"
                        >
                          <div class="em-yt-dropzone-text">
                            <b>{{ simCustomThumbUrl ? 'Đã nạp ảnh thử nghiệm' : 'Dán trực tiếp ảnh từ Whisk (Ctrl + V)' }}</b>
                            <span>Chỉ xử lý trên trình duyệt, không lưu lên server.</span>
                          </div>
                          <div class="em-yt-dropzone-actions">
                            <label class="em-copy-btn em-yt-file-btn">
                              Chọn file ảnh
                              <input
                                ref="ytSimFileInputRef"
                                type="file"
                                accept="image/*"
                                class="em-sr-only"
                                @change="onSimFileChange"
                              />
                            </label>
                            <button
                              v-if="simCustomThumbUrl"
                              type="button"
                              class="em-copy-btn"
                              @click="clearSimThumbnail"
                            >
                              Xóa ảnh
                            </button>
                          </div>
                        </div>

                        <div class="em-yt-sim-toolbar">
                          <div class="em-yt-sim-title-picker">
                            <div class="em-yt-sim-picker-head">
                              <span>Tiêu đề EN đang test</span>
                              <div v-if="englishTitles.length" class="em-yt-title-pills">
                                <button
                                  v-for="(t, idx) in englishTitles"
                                  :key="`sim-title-pill-${idx}`"
                                  type="button"
                                  class="em-yt-title-pill"
                                  :class="{ 'is-active': simSelectedTitleIdx === idx }"
                                  :title="t"
                                  @click="selectSimTitle(idx)"
                                >
                                  #{{ idx + 1 }}
                                </button>
                              </div>
                            </div>
                            <input
                              v-model="simCustomTitle"
                              type="text"
                              class="em-yt-title-input"
                              placeholder="Chọn 1 trong 5 tiêu đề EN hoặc tự gõ tiêu đề test..."
                            />
                          </div>

                          <div class="em-yt-sim-switches">
                            <div class="em-yt-switch-group" role="group" aria-label="Chế độ thiết bị">
                              <button
                                type="button"
                                class="em-yt-switch-btn"
                                :class="{ 'is-active': simDevice === 'desktop' }"
                                @click="simDevice = 'desktop'"
                              >
                                Desktop
                              </button>
                              <button
                                type="button"
                                class="em-yt-switch-btn"
                                :class="{ 'is-active': simDevice === 'mobile' }"
                                @click="simDevice = 'mobile'"
                              >
                                Mobile
                              </button>
                            </div>
                            <div class="em-yt-switch-group" role="group" aria-label="Giao diện YouTube">
                              <button
                                type="button"
                                class="em-yt-switch-btn"
                                :class="{ 'is-active': simTheme === 'dark' }"
                                @click="simTheme = 'dark'"
                              >
                                Dark
                              </button>
                              <button
                                type="button"
                                class="em-yt-switch-btn"
                                :class="{ 'is-active': simTheme === 'light' }"
                                @click="simTheme = 'light'"
                              >
                                Light
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>

                      <!-- Simulated YouTube Home Feed -->
                      <div
                        class="em-yt-feed-stage"
                        :class="[`is-${simTheme}`, `is-${simDevice}`]"
                      >
                        <div class="em-yt-feed-grid" :class="`is-${simDevice}`">
                          <article
                            v-for="card in simFeedCards"
                            :key="card.key"
                            class="em-yt-card"
                            :class="{ 'is-yours': card.isYours }"
                          >
                            <div class="em-yt-thumb-wrap">
                              <img
                                v-if="card.thumbnailUrl"
                                :src="card.thumbnailUrl"
                                :alt="card.title"
                                class="em-yt-thumb-img"
                              />
                              <div v-else class="em-yt-thumb-empty">
                                <span>Dán ảnh (Ctrl + V)</span>
                                <small>hoặc bấm Chọn file ảnh</small>
                              </div>
                              <span
                                v-if="card.roleBadge"
                                class="em-yt-role-badge"
                                :class="card.isYours ? 'is-yours' : 'is-competitor'"
                              >
                                {{ card.roleBadge }}
                              </span>
                              <span class="em-yt-duration tabular-nums">{{ card.duration }}</span>
                            </div>

                            <div class="em-yt-card-body">
                              <div
                                class="em-yt-avatar"
                                :style="{ backgroundColor: card.avatarColor }"
                                aria-hidden="true"
                              >
                                {{ card.avatarInitial }}
                              </div>
                              <div class="em-yt-card-meta">
                                <h4 class="em-yt-card-title">{{ card.title }}</h4>
                                <p class="em-yt-card-sub">
                                  {{ card.channelName }}
                                  <span v-if="simDevice === 'mobile'"> · {{ card.metaLine }}</span>
                                </p>
                                <p v-if="simDevice === 'desktop'" class="em-yt-card-sub">
                                  {{ card.metaLine }}
                                </p>
                              </div>
                            </div>
                          </article>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </section>
      </div>
    </transition>

    <AccessKeyPromptModal
      v-model="showAccessKeyModal"
      :initial-error="accessKeyError"
      @confirmed="onAccessKeyConfirmed"
    />
  </teleport>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue';
import AccessKeyPromptModal from '@/components/ui/AccessKeyPromptModal.vue';
import { useToast } from '@/composables/useToast';
import { useWorkspaceBadges } from '@/composables/useWorkspaceBadges';
import { videoService } from '@/services/video-service';
import {
  aiContentService,
  buildSrtFilename,
  deriveThumbnailUrl,
  formatCommunityPollText,
  getStoredAccessKey,
} from '@/services/ai-content-service';
import { productionService, AccessKeyRequiredError } from '@/services/production-service';
import { decodeHtmlEntities } from '@/utils/html-entities';
import type { VideoDetail, VideoListItem } from '@/types/video';
import type { AiContentAnalysis } from '@/types/ai-content';

type ChartRange = '24h' | '7d' | 'all';

const props = defineProps<{
  videoId: string | null;
  initialTab?: 'vph' | 'ai';
  autoAnalyzeWhenMissing?: boolean;
  previewVideo?: VideoListItem | null;
  inProductionIds?: Set<string>;
  referenceVideos?: VideoListItem[];
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'added-to-production', videoId: string): void;
  (e: 'ai-analyzed', videoId: string): void;
}>();

const { showToast } = useToast();
const { incrementProductionBadgeCount } = useWorkspaceBadges();

const activeTab = ref<'vph' | 'ai'>('vph');
const detail = ref<VideoDetail | null>(null);
const loadingDetail = ref(false);
const detailError = ref<string | null>(null);

const chartRange = ref<ChartRange>('24h');
const snapshotLimit = ref(30);
const chartWrapRef = ref<HTMLElement | null>(null);
const modalRef = ref<HTMLElement | null>(null);
const hoverIdx = ref<number | null>(null);
let previouslyFocusedEl: HTMLElement | null = null;

const aiCache = ref<Record<string, AiContentAnalysis>>({});
const aiMetaCache = ref<Record<string, { updatedAt: string; modelName: string }>>({});
const aiCheckingSaved = ref(false);
const aiLoading = ref(false);
const aiError = ref<string | null>(null);

const pushingToProduction = ref(false);
const localAddedIds = ref<Set<string>>(new Set());

const showAccessKeyModal = ref(false);
const accessKeyError = ref<string | null>(null);
const pendingAction = ref<'ai' | 'production' | null>(null);

// YouTube Home Feed Thumbnail Simulator state (local browser-only preview)
const ytSimExpanded = ref(false);
const ytSimDragOver = ref(false);
const ytSimFileInputRef = ref<HTMLInputElement | null>(null);
const simCustomThumbUrl = ref<string | null>(null);
const simSelectedTitleIdx = ref<number>(0);
const simCustomTitle = ref<string>('');
const simDevice = ref<'desktop' | 'mobile'>('desktop');
const simTheme = ref<'dark' | 'light'>('dark');

const isOpen = computed(() => Boolean(props.videoId));

const currentAnalysis = computed<AiContentAnalysis | null>(() => {
  if (!props.videoId) return null;
  return aiCache.value[props.videoId] || null;
});

const currentAiMeta = computed(() => {
  if (!props.videoId) return null;
  return aiMetaCache.value[props.videoId] || null;
});

const englishTitles = computed(() => currentAnalysis.value?.english_titles ?? []);
const vietnameseTitles = computed(() => currentAnalysis.value?.title_ideas ?? []);
const englishThumbnails = computed(() => currentAnalysis.value?.english_thumbnail_concepts ?? []);
const vietnameseThumbnails = computed(() => currentAnalysis.value?.thumbnail_concepts ?? []);
const analysisMeta = computed(() => currentAnalysis.value?.analysis_meta || null);
const thumbnailVisualAudit = computed(() => {
  const audit = currentAnalysis.value?.thumbnail_visual_audit;
  if (!audit) return null;
  if (!audit.visual_elements_vi && !audit.why_it_clicks_vi && !audit.how_to_beat_it_vi) return null;
  return audit;
});
const commentPainPoints = computed(() => currentAnalysis.value?.comment_insights?.viewer_pain_points_vi ?? []);
const commentUpgrades = computed(() => currentAnalysis.value?.comment_insights?.golden_upgrade_ideas_vi ?? []);
const pinnedCommentEn = computed(() => currentAnalysis.value?.comment_insights?.pinned_comment_en?.trim() || '');
const hasCommentInsights = computed(
  () => Boolean(commentPainPoints.value.length || commentUpgrades.value.length || pinnedCommentEn.value)
);
const seoDescriptionEn = computed(() => currentAnalysis.value?.seo_description_en?.trim() || '');
const seoTagsEn = computed(() => currentAnalysis.value?.seo_tags_en?.trim() || '');
const introScriptEn = computed(() => currentAnalysis.value?.intro_script_en?.trim() || '');
const srtTemplateEn = computed(() => currentAnalysis.value?.srt_template_en?.trim() || '');
const communityPollEn = computed(() => currentAnalysis.value?.community_poll_en || null);
const communityPollText = computed(() => formatCommunityPollText(communityPollEn.value));
const hasStudioPackage = computed(
  () =>
    Boolean(
      seoDescriptionEn.value ||
        seoTagsEn.value ||
        introScriptEn.value ||
        srtTemplateEn.value ||
        communityPollEn.value?.question
    )
);

const isInProduction = computed(() => {
  if (!props.videoId) return false;
  return Boolean(props.inProductionIds?.has(props.videoId) || localAddedIds.value.has(props.videoId));
});

const channelName = computed(() => {
  const raw = detail.value?.channel.name || props.previewVideo?.channel.name;
  return raw ? decodeHtmlEntities(raw) : 'Kênh đối thủ';
});

const modalTitle = computed(() => {
  const raw = detail.value?.title || props.previewVideo?.title;
  return raw ? decodeHtmlEntities(raw) : 'Đang tải video...';
});

const youtubeUrl = computed(() => {
  if (detail.value?.url) return detail.value.url;
  if (props.previewVideo?.url) return props.previewVideo.url;
  const ytId = detail.value?.youtubeVideoId || props.previewVideo?.youtubeVideoId;
  return ytId ? `https://www.youtube.com/watch?v=${ytId}` : null;
});

const resolvedThumbUrl = computed(() => {
  return deriveThumbnailUrl(
    detail.value?.thumbnailUrl || props.previewVideo?.thumbnailUrl,
    detail.value?.youtubeVideoId || props.previewVideo?.youtubeVideoId
  );
});

const publishedRelative = computed(() => {
  const iso = detail.value?.publishedAt || props.previewVideo?.publishedAt;
  if (!iso) return 'Chưa rõ';
  const diff = Date.now() - new Date(iso).getTime();
  if (isNaN(diff) || diff < 0) return 'Vừa đăng';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${Math.max(1, mins)} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
});

const thresholdPct = computed<number | null>(() => {
  const vph = detail.value?.latestMeasuredVph;
  const thr = detail.value?.channel.alertVphThreshold;
  if (vph === null || vph === undefined || !thr || thr <= 0) return null;
  return Math.round((vph / thr) * 100);
});

const isOverThreshold = computed(() => {
  const vph = detail.value?.latestMeasuredVph;
  const thr = detail.value?.channel.alertVphThreshold;
  return Boolean(vph !== null && vph !== undefined && thr && thr > 0 && vph >= thr);
});

const alertStatusShort = computed(() => {
  switch (detail.value?.alert?.status) {
    case 'sent':
      return 'Discord: Đã gửi';
    case 'pending':
      return 'Discord: Chờ gửi';
    case 'sending':
      return 'Discord: Đang gửi';
    case 'failed':
      return 'Discord: Lỗi gửi';
    default:
      return 'Chưa cảnh báo';
  }
});

const visibleSnapshots = computed(() => {
  const snaps = detail.value?.snapshots || [];
  return snaps.slice(0, snapshotLimit.value);
});

// Chart geometry (wider for Centered Modal 7-col layout)
const chartW = 620;
const chartH = 220;
const chartPadX = 46;
const chartPadRight = 14;
const chartPadY = 26;

function buildSmoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  if (pts.length === 2) return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function downsampleMeasured<T extends { measuredVph: number | null }>(list: T[], maxPts = 36): T[] {
  if (list.length <= maxPts) return list;
  const result: T[] = [list[0]];
  const bucketCount = maxPts - 2;
  const inner = list.slice(1, list.length - 1);
  const bucketSize = inner.length / bucketCount;

  for (let b = 0; b < bucketCount; b++) {
    const start = Math.floor(b * bucketSize);
    const end = Math.max(start + 1, Math.floor((b + 1) * bucketSize));
    let best = inner[start];
    for (let i = start + 1; i < end && i < inner.length; i++) {
      if ((inner[i].measuredVph ?? 0) > (best.measuredVph ?? 0)) {
        best = inner[i];
      }
    }
    if (best) result.push(best);
  }
  result.push(list[list.length - 1]);
  return result;
}

const chartData = computed(() => {
  const snaps = detail.value?.snapshots || [];
  const chronological = [...snaps]
    .filter((s) => s.measuredVph !== null && s.measuredVph !== undefined)
    .sort((a, b) => new Date(a.checkedAt).getTime() - new Date(b.checkedAt).getTime());

  if (chronological.length === 0) {
    return { points: [], linePath: '', areaPath: '', thresholdY: null, maxY: 0, rawCount: 0, xTicks: [] };
  }

  const latestMs = new Date(chronological[chronological.length - 1].checkedAt).getTime();
  let scoped = chronological;
  if (chartRange.value === '24h') {
    scoped = chronological.filter((s) => new Date(s.checkedAt).getTime() >= latestMs - 24 * 3600 * 1000);
  } else if (chartRange.value === '7d') {
    scoped = chronological.filter((s) => new Date(s.checkedAt).getTime() >= latestMs - 7 * 24 * 3600 * 1000);
  }

  const rawCount = scoped.length;
  const sampled = downsampleMeasured(scoped, 36);
  const thr = detail.value?.channel.alertVphThreshold ?? null;
  const maxY = Math.max(...sampled.map((s) => s.measuredVph || 0), thr || 0, 1) * 1.15;
  const usableH = chartH - chartPadY * 2;
  const usableW = chartW - chartPadX - chartPadRight;

  const points = sampled.map((s, i) => {
    const vph = s.measuredVph || 0;
    const x = sampled.length === 1 ? chartPadX + usableW / 2 : chartPadX + (i / (sampled.length - 1)) * usableW;
    const y = chartH - chartPadY - (vph / maxY) * usableH;
    return {
      id: s.id,
      x,
      y,
      vph,
      checkedAt: s.checkedAt,
      viewCount: s.viewCount,
      viewDelta: s.viewDelta,
    };
  });

  const linePath = buildSmoothPath(points);
  const areaPath =
    points.length >= 2
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${chartH - chartPadY} L ${points[0].x.toFixed(1)} ${chartH - chartPadY} Z`
      : '';
  const thresholdY = thr && thr > 0 ? chartH - chartPadY - (thr / maxY) * usableH : null;

  // Sparse 3 X-axis labels (start, mid, end)
  const xTicks: Array<{ x: number; label: string; anchor: 'start' | 'middle' | 'end' }> = [];
  if (points.length >= 2) {
    const formatTick = (iso: string) => {
      const d = new Date(iso);
      return chartRange.value === '24h'
        ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
        : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    };
    const midIdx = Math.floor((points.length - 1) / 2);
    xTicks.push({ x: points[0].x, label: formatTick(points[0].checkedAt), anchor: 'start' });
    if (points.length >= 4) {
      xTicks.push({ x: points[midIdx].x, label: formatTick(points[midIdx].checkedAt), anchor: 'middle' });
    }
    xTicks.push({
      x: points[points.length - 1].x,
      label: formatTick(points[points.length - 1].checkedAt),
      anchor: 'end',
    });
  }

  return { points, linePath, areaPath, thresholdY, maxY, rawCount, xTicks };
});

const hoveredPoint = computed(() => {
  if (hoverIdx.value === null) return null;
  return chartData.value.points[hoverIdx.value] || null;
});

const tooltipStyle = computed(() => {
  const pt = hoveredPoint.value;
  if (!pt) return {};
  const pctLeft = Math.min(72, Math.max(8, (pt.x / chartW) * 100));
  return { left: `${pctLeft}%` };
});

function onChartPointerMove(e: PointerEvent) {
  const wrap = chartWrapRef.value;
  const pts = chartData.value.points;
  if (!wrap || pts.length < 2) return;

  const rect = wrap.getBoundingClientRect();
  const relX = ((e.clientX - rect.left) / rect.width) * chartW;
  let nearestIdx = 0;
  let minDist = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const dist = Math.abs(pts[i].x - relX);
    if (dist < minDist) {
      minDist = dist;
      nearestIdx = i;
    }
  }
  hoverIdx.value = nearestIdx;
}

async function loadDetail() {
  const id = props.videoId;
  if (!id) return;

  loadingDetail.value = true;
  detailError.value = null;
  try {
    const data = await videoService.fetchVideoDetail(id);
    if (props.videoId === id) {
      detail.value = data;
      // Pick best initial chart range: prefer 24h, fall back to 7d / all if < 2 points in 24h
      const measured = data.snapshots
        .filter((s) => s.measuredVph !== null)
        .sort((a, b) => new Date(a.checkedAt).getTime() - new Date(b.checkedAt).getTime());
      if (measured.length >= 2) {
        const latestMs = new Date(measured[measured.length - 1].checkedAt).getTime();
        const count24h = measured.filter((s) => new Date(s.checkedAt).getTime() >= latestMs - 24 * 3600 * 1000).length;
        const count7d = measured.filter((s) => new Date(s.checkedAt).getTime() >= latestMs - 7 * 24 * 3600 * 1000).length;
        if (count24h >= 2) chartRange.value = '24h';
        else if (count7d >= 2) chartRange.value = '7d';
        else chartRange.value = 'all';
      } else {
        chartRange.value = '24h';
      }
    }
    const existingProdId = await productionService.checkVideoInProduction(id);
    if (existingProdId) {
      localAddedIds.value.add(id);
    }
  } catch (err: any) {
    if (props.videoId === id) {
      detailError.value = err?.message || 'Không thể tải dữ liệu chi tiết video.';
    }
  } finally {
    if (props.videoId === id) {
      loadingDetail.value = false;
    }
  }
}

async function loadSavedAiAnalysis(id: string) {
  if (!id) return;

  if (!aiCache.value[id]) {
    const localSaved = aiContentService.getCachedAiAnalysisFromLocalStorage(id);
    if (localSaved && props.videoId === id) {
      aiCache.value = { ...aiCache.value, [id]: localSaved.analysis_data };
      aiMetaCache.value = {
        ...aiMetaCache.value,
        [id]: { updatedAt: localSaved.updated_at, modelName: localSaved.model_name },
      };
    }
  }

  aiCheckingSaved.value = !aiCache.value[id];
  try {
    const dbRecord = await aiContentService.fetchSavedVideoAnalysis(id);
    if (dbRecord && props.videoId === id) {
      aiCache.value = { ...aiCache.value, [id]: dbRecord.analysis_data };
      aiMetaCache.value = {
        ...aiMetaCache.value,
        [id]: { updatedAt: dbRecord.updated_at, modelName: dbRecord.model_name },
      };
      emit('ai-analyzed', id);
      return;
    }

    if (
      !aiCache.value[id] &&
      props.videoId === id &&
      props.autoAnalyzeWhenMissing &&
      activeTab.value === 'ai' &&
      getStoredAccessKey()
    ) {
      aiCheckingSaved.value = false;
      await runAiAnalysis();
    }
  } catch {
    // Non-fatal: fallback gracefully to ready state or local cache
  } finally {
    if (props.videoId === id) {
      aiCheckingSaved.value = false;
    }
  }
}

async function runAiAnalysis(explicitKey?: string) {
  const id = props.videoId;
  if (!id || aiLoading.value) return;

  aiLoading.value = true;
  aiError.value = null;
  accessKeyError.value = null;

  try {
    const result = await aiContentService.analyzeVideoContent(id, explicitKey);
    const localSaved = aiContentService.getCachedAiAnalysisFromLocalStorage(id);
    aiCache.value = { ...aiCache.value, [id]: result };
    aiMetaCache.value = {
      ...aiMetaCache.value,
      [id]: {
        updatedAt: localSaved?.updated_at || new Date().toISOString(),
        modelName: localSaved?.model_name || 'openai/gpt-oss-120b',
      },
    };
    emit('ai-analyzed', id);
    showToast('AI đã phân tích xong & lưu vĩnh viễn!', 'success');
  } catch (err: any) {
    if (err instanceof AccessKeyRequiredError) {
      pendingAction.value = 'ai';
      accessKeyError.value = err.message;
      showAccessKeyModal.value = true;
    } else {
      aiError.value = err?.message || 'Không thể phân tích video lúc này.';
    }
  } finally {
    aiLoading.value = false;
  }
}

async function handlePushAiToProduction(explicitKey?: string) {
  const id = props.videoId;
  const analysis = currentAnalysis.value;
  if (!id || pushingToProduction.value || isInProduction.value) return;

  pushingToProduction.value = true;
  accessKeyError.value = null;
  try {
    const enTitle = analysis?.english_titles?.[0];
    const viTitle = analysis?.title_ideas?.[0];
    const title = viTitle || enTitle || (detail.value?.title ? decodeHtmlEntities(detail.value.title) : '') || (props.previewVideo?.title ? decodeHtmlEntities(props.previewVideo.title) : '') || 'Ý tưởng video mới';

    let notes = '';
    if (analysis) {
      const enThumb = analysis.english_thumbnail_concepts?.[0];
      const viThumb = analysis.thumbnail_concepts?.[0];
      const notesParts = [
        `Góc tiếp cận: ${analysis.content_angle}`,
        analysis.thumbnail_visual_audit?.how_to_beat_it_vi
          ? `Cách làm ảnh bìa vượt đối thủ:\n${analysis.thumbnail_visual_audit.how_to_beat_it_vi}`
          : '',
        analysis.comment_insights?.golden_upgrade_ideas_vi?.length
          ? `Góc cải tiến từ bình luận:\n- ${analysis.comment_insights.golden_upgrade_ideas_vi.join('\n- ')}`
          : '',
        analysis.comment_insights?.viewer_pain_points_vi?.length
          ? `Vấn đề khán giả hay hỏi:\n- ${analysis.comment_insights.viewer_pain_points_vi.slice(0, 3).join('\n- ')}`
          : '',
        analysis.comment_insights?.pinned_comment_en
          ? `Pinned Comment (EN): "${analysis.comment_insights.pinned_comment_en}"`
          : '',
        enTitle ? `Tiêu đề EN gợi ý: ${enTitle}` : '',
        viTitle && enTitle ? `Tiêu đề VN gợi ý: ${viTitle}` : '',
        analysis.seo_description_en ? `Mô tả YouTube SEO (EN):\n${analysis.seo_description_en}` : '',
        analysis.seo_tags_en ? `Tags YouTube Studio (${analysis.seo_tags_en.length}/480):\n${analysis.seo_tags_en}` : '',
        analysis.intro_script_en ? `Kịch bản mở đầu (Intro EN):\n${analysis.intro_script_en}` : '',
        analysis.hook_ideas?.[0] ? `Hook 0-5s (VN): "${analysis.hook_ideas[0]}"` : '',
        enThumb
          ? `Thumbnail EN (${enThumb.title_en}) | Overlay: "${enThumb.overlay_text_en}"\nPrompt Whisk (EN): ${enThumb.image_prompt_en}`
          : '',
        viThumb
          ? `Thumbnail VN: ${viThumb.concept} (Chữ: "${viThumb.text_overlay}")`
          : '',
      ].filter(Boolean);
      notes = notesParts.join('\n\n').slice(0, 4950);
    } else {
      const vph = detail.value?.latestMeasuredVph ?? props.previewVideo?.latestMeasuredVph;
      notes = `Kênh đối thủ: ${channelName.value}${vph ? ` | VPH đo được: ${formatExact(vph)}` : ''}`;
    }

    await productionService.createProductionItem(
      {
        sourceVideoId: id,
        workingTitle: title,
        priority: 'high',
        notes,
      },
      explicitKey
    );

    localAddedIds.value.add(id);
    incrementProductionBadgeCount();
    emit('added-to-production', id);
    showToast('Đã đẩy ý tưởng vào Tiến Độ Sản Xuất!', 'success');
  } catch (err: any) {
    if (err instanceof AccessKeyRequiredError) {
      pendingAction.value = 'production';
      accessKeyError.value = err.message;
      showAccessKeyModal.value = true;
    } else {
      showToast(err?.message || 'Không thể thêm vào Tiến Độ Sản Xuất.', 'error');
    }
  } finally {
    pushingToProduction.value = false;
  }
}

function onAccessKeyConfirmed(key: string) {
  showAccessKeyModal.value = false;
  const action = pendingAction.value;
  pendingAction.value = null;
  if (action === 'ai') {
    runAiAnalysis(key);
  } else if (action === 'production') {
    handlePushAiToProduction(key);
  }
}

async function copySnippet(text: string, msg: string) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(msg, 'success');
  } catch {
    showToast('Không thể sao chép vào clipboard.', 'error');
  }
}

async function copyFullAnalysis() {
  if (!currentAnalysis.value) return;
  const formatted = aiContentService.formatAnalysisToPlainText(
    currentAnalysis.value,
    modalTitle.value,
    channelName.value
  );
  await copySnippet(formatted, 'Đã sao chép toàn bộ bản phân tích AI!');
}

async function copyStudioPackage() {
  if (!currentAnalysis.value) return;
  const formatted = aiContentService.formatStudioPackageToPlainText(
    currentAnalysis.value,
    modalTitle.value,
    channelName.value
  );
  await copySnippet(formatted, 'Đã sao chép Trọn Gói YouTube Studio & Whisk (dán vào Notepad)!');
}

function downloadSrtFile() {
  if (!srtTemplateEn.value || typeof document === 'undefined') return;
  const preferredTitle =
    englishTitles.value[0] || detail.value?.title || props.previewVideo?.title || 'subtitles';
  const filename = buildSrtFilename(decodeHtmlEntities(preferredTitle));
  const blob = new Blob([`${srtTemplateEn.value}\n`], { type: 'application/x-subrip;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`Đã tải file phụ đề ${filename}`, 'success');
}

let backdropPressedOutside = false;

function onBackdropPointerDown(e: PointerEvent) {
  backdropPressedOutside = e.target === e.currentTarget;
}

function onBackdropPointerUp(e: PointerEvent) {
  if (backdropPressedOutside && e.target === e.currentTarget) {
    handleClose();
  }
  backdropPressedOutside = false;
}

function handleClose() {
  emit('close');
}

function formatYoutubeMeta(views: number | null | undefined, publishedIsoOrRel?: string | null): string {
  const viewText = views !== null && views !== undefined ? `${formatCompact(views)} views` : 'New video';
  if (!publishedIsoOrRel) return viewText;
  if (publishedIsoOrRel.includes('trước') || publishedIsoOrRel.includes('ago')) {
    const enRel = publishedIsoOrRel
      .replace('phút trước', 'minutes ago')
      .replace('giờ trước', 'hours ago')
      .replace('ngày trước', 'days ago')
      .replace('Vừa đăng', 'Just now');
    return `${viewText} · ${enRel}`;
  }
  const diff = Date.now() - new Date(publishedIsoOrRel).getTime();
  if (isNaN(diff) || diff < 0) return `${viewText} · Recently`;
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return `${viewText} · Just now`;
  if (hours < 24) return `${viewText} · ${hours} hours ago`;
  const days = Math.floor(hours / 24);
  return `${viewText} · ${days} days ago`;
}

function getAvatarInitial(name: string): string {
  const clean = decodeHtmlEntities(name || '').trim();
  return clean ? clean.charAt(0).toUpperCase() : 'C';
}

const SIM_AVATAR_PALETTE = ['#3B82F6', '#8B5CF6', '#F59E0B', '#06B6D4'];
const SIM_DURATIONS = ['09:24', '14:08', '11:32'];

interface SimFeedCard {
  key: string;
  isYours: boolean;
  roleBadge: string;
  thumbnailUrl: string | null;
  duration: string;
  title: string;
  channelName: string;
  metaLine: string;
  avatarInitial: string;
  avatarColor: string;
}

const simFeedCards = computed<SimFeedCard[]>(() => {
  const yourTitle = simCustomTitle.value.trim() || englishTitles.value[0] || modalTitle.value;
  const competitorViews = detail.value?.latestViewCount ?? props.previewVideo?.latestViewCount;

  const cards: SimFeedCard[] = [
    {
      key: 'yours',
      isYours: true,
      roleBadge: 'VIDEO CỦA BẠN',
      thumbnailUrl: simCustomThumbUrl.value,
      duration: '08:42',
      title: yourTitle,
      channelName: 'Your Channel',
      metaLine: '124K views · 2 hours ago',
      avatarInitial: 'Y',
      avatarColor: '#10B981',
    },
    {
      key: `competitor-${props.videoId || 'current'}`,
      isYours: false,
      roleBadge: 'ĐỐI THỦ',
      thumbnailUrl: resolvedThumbUrl.value,
      duration: '10:15',
      title: modalTitle.value,
      channelName: channelName.value,
      metaLine: formatYoutubeMeta(competitorViews, publishedRelative.value),
      avatarInitial: getAvatarInitial(channelName.value),
      avatarColor: '#F43F5E',
    },
  ];

  const peerCandidates = (props.referenceVideos || []).filter((v) => {
    if (!v || v.id === props.videoId) return false;
    return Boolean(deriveThumbnailUrl(v.thumbnailUrl, v.youtubeVideoId));
  });

  peerCandidates.slice(0, 2).forEach((peer, idx) => {
    const peerChannel = decodeHtmlEntities(peer.channel?.name || 'DIY Channel');
    cards.push({
      key: `peer-${peer.id}`,
      isYours: false,
      roleBadge: '',
      thumbnailUrl: deriveThumbnailUrl(peer.thumbnailUrl, peer.youtubeVideoId),
      duration: SIM_DURATIONS[idx % SIM_DURATIONS.length],
      title: decodeHtmlEntities(peer.title || 'Trending Video'),
      channelName: peerChannel,
      metaLine: formatYoutubeMeta(peer.latestViewCount, peer.publishedAt),
      avatarInitial: getAvatarInitial(peerChannel),
      avatarColor: SIM_AVATAR_PALETTE[idx % SIM_AVATAR_PALETTE.length],
    });
  });

  const fallbackSamples: SimFeedCard[] = [
    {
      key: 'sample-peer-1',
      isYours: false,
      roleBadge: '',
      thumbnailUrl: resolvedThumbUrl.value,
      duration: '12:04',
      title: 'Why Most People Fix This Wrong — Smart 2-Minute Garage Method',
      channelName: 'Smart Workshop Pro',
      metaLine: '482K views · 5 days ago',
      avatarInitial: 'S',
      avatarColor: '#3B82F6',
    },
    {
      key: 'sample-peer-2',
      isYours: false,
      roleBadge: '',
      thumbnailUrl: resolvedThumbUrl.value,
      duration: '07:51',
      title: 'I Tested 5 Everyday Tool Hacks So You Don’t Have To',
      channelName: 'Practical Craft Lab',
      metaLine: '219K views · 3 days ago',
      avatarInitial: 'P',
      avatarColor: '#F59E0B',
    },
  ];

  while (cards.length < 4) {
    const sample = fallbackSamples[cards.length - 2];
    if (!sample) break;
    cards.push(sample);
  }

  return cards;
});

function revokeSimThumbUrl(url: string | null) {
  if (url && url.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore revoke errors
    }
  }
}

function applySimImageFile(file: File | null | undefined) {
  if (!file || !file.type.startsWith('image/')) {
    showToast('Vui lòng chọn hoặc dán đúng định dạng file ảnh.', 'error');
    return;
  }
  revokeSimThumbUrl(simCustomThumbUrl.value);
  simCustomThumbUrl.value = URL.createObjectURL(file);
  ytSimExpanded.value = true;
  showToast('Đã nạp ảnh thumbnail vào trình giả lập!', 'success');
}

function clearSimThumbnail() {
  revokeSimThumbUrl(simCustomThumbUrl.value);
  simCustomThumbUrl.value = null;
  if (ytSimFileInputRef.value) {
    ytSimFileInputRef.value.value = '';
  }
}

function selectSimTitle(idx: number) {
  simSelectedTitleIdx.value = idx;
  if (englishTitles.value[idx]) {
    simCustomTitle.value = englishTitles.value[idx];
  }
}

function extractImageFileFromDataTransfer(dt: DataTransfer | null): File | null {
  if (!dt) return null;
  if (dt.items) {
    for (let i = 0; i < dt.items.length; i++) {
      const item = dt.items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) return file;
      }
    }
  }
  if (dt.files) {
    for (let i = 0; i < dt.files.length; i++) {
      if (dt.files[i].type.startsWith('image/')) return dt.files[i];
    }
  }
  return null;
}

function onSimPaste(e: ClipboardEvent) {
  const imgFile = extractImageFileFromDataTransfer(e.clipboardData);
  if (!imgFile) return;
  e.preventDefault();
  applySimImageFile(imgFile);
}

function onSimDrop(e: DragEvent) {
  ytSimDragOver.value = false;
  const imgFile = extractImageFileFromDataTransfer(e.dataTransfer);
  if (imgFile) {
    applySimImageFile(imgFile);
  }
}

function onSimFileChange(e: Event) {
  const input = e.target as HTMLInputElement | null;
  const file = input?.files?.[0];
  if (file) {
    applySimImageFile(file);
  }
}

function handleWindowPaste(e: ClipboardEvent) {
  if (!isOpen.value || activeTab.value !== 'ai' || !ytSimExpanded.value) return;
  const imgFile = extractImageFileFromDataTransfer(e.clipboardData);
  if (!imgFile) return;
  e.preventDefault();
  applySimImageFile(imgFile);
}

function handleEsc(e: KeyboardEvent) {
  if (e.key !== 'Escape' && e.key !== 'Esc') return;
  if (e.isComposing || e.defaultPrevented) return;
  if (!isOpen.value || showAccessKeyModal.value) return;
  if (typeof document !== 'undefined' && document.querySelector('dialog[open]')) return;
  e.preventDefault();
  handleClose();
}

watch(
  () => props.videoId,
  async (newId, oldId) => {
    if (newId) {
      if (!oldId && typeof document !== 'undefined') {
        previouslyFocusedEl = document.activeElement as HTMLElement | null;
      }
      detail.value = null;
      detailError.value = null;
      aiError.value = null;
      hoverIdx.value = null;
      snapshotLimit.value = 30;
      activeTab.value = props.initialTab || 'vph';
      clearSimThumbnail();
      simSelectedTitleIdx.value = 0;
      simCustomTitle.value = '';
      loadDetail();
      loadSavedAiAnalysis(newId);
      await nextTick();
      modalRef.value?.focus({ preventScroll: true });
    } else if (oldId && previouslyFocusedEl) {
      previouslyFocusedEl.focus?.({ preventScroll: true });
      previouslyFocusedEl = null;
    }
  },
  { immediate: true }
);

watch(
  () => props.initialTab,
  (tab) => {
    if (tab && props.videoId) {
      activeTab.value = tab;
    }
  }
);

watch(activeTab, (tab) => {
  if (tab === 'ai' && props.videoId && !aiCache.value[props.videoId] && !aiLoading.value) {
    loadSavedAiAnalysis(props.videoId);
  }
});

watch(chartRange, () => {
  hoverIdx.value = null;
});

watch(
  englishTitles,
  (titles) => {
    if (titles.length > 0 && !simCustomTitle.value.trim()) {
      simSelectedTitleIdx.value = 0;
      simCustomTitle.value = titles[0];
    }
  },
  { immediate: true }
);

onMounted(() => {
  window.addEventListener('keydown', handleEsc);
  window.addEventListener('paste', handleWindowPaste);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleEsc);
  window.removeEventListener('paste', handleWindowPaste);
  revokeSimThumbUrl(simCustomThumbUrl.value);
});

function formatExact(val: number): string {
  return Math.round(val).toLocaleString('vi-VN');
}

function formatCompact(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace('.0', '')}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1).replace('.0', '')}K`;
  return String(Math.round(val));
}

function formatVphLabel(vph: number | null | undefined): string {
  if (vph === null || vph === undefined) return 'Chưa đủ dữ liệu';
  return `${formatCompact(vph)} VPH`;
}

function formatVnDateTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isSnapOverThreshold(vph: number | null): boolean {
  const thr = detail.value?.channel.alertVphThreshold;
  return Boolean(vph !== null && thr && thr > 0 && vph >= thr);
}

function getSnapRatio(vph: number | null): number | null {
  const thr = detail.value?.channel.alertVphThreshold;
  if (vph === null || !thr || thr <= 0) return null;
  return Math.round((vph / thr) * 100);
}
</script>

<style scoped>
.em-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 55;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.68);
  backdrop-filter: blur(4px);
  overflow: hidden;
  overscroll-behavior: contain;
}

.em-drawer.em-modal {
  position: relative;
  width: 95vw;
  max-width: 1180px;
  max-height: 90vh;
  max-height: 90dvh;
  background: var(--em-drawer-bg);
  color: var(--em-text);
  border: 1px solid var(--em-border-strong);
  border-radius: 20px;
  box-shadow: var(--em-shadow-lg);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  overscroll-behavior: contain;
  outline: none;
}

/* Mobile (< 768px): Bottom Sheet near full-screen */
@media (max-width: 767px) {
  .em-modal-backdrop {
    align-items: flex-end;
    padding: 0;
  }
  .em-drawer.em-modal {
    width: 100%;
    max-width: 100%;
    height: 94vh;
    height: 94dvh;
    max-height: 94dvh;
    border-radius: 20px 20px 0 0;
    border-left: none;
    border-right: none;
    border-bottom: none;
  }
  .em-drawer__header {
    padding: 14px 16px 10px;
    gap: 10px;
  }
  .em-drawer__title {
    font-size: 16px;
  }
  .em-drawer__toolbar-bar {
    padding: 6px 16px 0;
    gap: 8px;
  }
  .em-drawer__tabs {
    width: 100%;
    gap: 18px;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .em-drawer__tabs::-webkit-scrollbar {
    display: none;
  }
  .em-sticky-actions {
    width: 100%;
    flex-wrap: nowrap;
    overflow-x: auto;
    padding-bottom: 10px;
    scrollbar-width: none;
  }
  .em-sticky-actions::-webkit-scrollbar {
    display: none;
  }
  .em-sticky-actions > * {
    flex-shrink: 0;
  }
  .em-drawer__body {
    padding: 16px 14px calc(24px + env(safe-area-inset-bottom));
  }
  .em-copy-btn,
  .em-btn,
  .em-btn--studio,
  .em-range-btn,
  .em-drawer__tab {
    min-height: 40px;
  }
  .em-copy-btn {
    padding: 8px 14px;
    font-size: 12.5px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .em-modal-fade-enter-from .em-modal,
  .em-modal-fade-leave-to .em-modal {
    transform: translateY(36px);
  }
}

@media (min-width: 1024px) {
  .em-drawer.em-modal {
    width: 92vw;
    height: 90vh;
    height: 90dvh;
  }
}

.em-drawer__sticky-top {
  position: sticky;
  top: 0;
  z-index: 4;
  flex-shrink: 0;
  background: var(--em-drawer-bg);
  border-bottom: 1px solid var(--em-border);
}

.em-drawer__header {
  padding: 16px 24px 12px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.em-drawer__header-meta {
  min-width: 0;
  flex: 1;
}

.em-drawer__subline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--em-text-muted);
}

.em-drawer__channel {
  font-weight: 600;
  color: var(--em-text);
}

.em-drawer__yt-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--em-accent-rose);
  font-weight: 600;
  text-decoration: none;
}

.em-drawer__yt-link:hover {
  text-decoration: underline;
}

.em-drawer__yt-link svg {
  width: 12px;
  height: 12px;
}

.em-drawer__title {
  margin: 6px 0 0;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.em-drawer__close {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 12px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--em-text-muted);
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 150ms ease, color 150ms ease, border-color 150ms ease;
}

.em-esc-kbd {
  display: none;
  padding: 2px 6px;
  border-radius: 6px;
  border: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
  color: var(--em-text-muted);
  font-family: inherit;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1.2;
}

@media (min-width: 768px) {
  .em-esc-kbd {
    display: inline-block;
  }
}

.em-drawer__close:hover {
  background: var(--em-surface-elevated);
  border-color: var(--em-border);
  color: var(--em-text);
}

.em-drawer__close:hover .em-esc-kbd {
  color: var(--em-text);
  border-color: var(--em-border-strong);
}

.em-drawer__close svg {
  width: 20px;
  height: 20px;
}

.em-drawer__toolbar-bar {
  padding: 8px 24px 0;
  border-top: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
}

[data-theme="dark"] .em-drawer__toolbar-bar {
  background: rgba(17, 17, 20, 0.78);
}

.em-drawer__tabs {
  display: flex;
  align-items: center;
  gap: 24px;
  flex-wrap: wrap;
}

.em-drawer__tab {
  padding: 6px 0 12px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--em-text-muted);
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: color 150ms ease, border-color 150ms ease;
}

.em-drawer__tab:hover {
  color: var(--em-text);
}

.em-drawer__tab.is-active-vph {
  font-weight: 600;
  color: var(--em-text);
  border-bottom-color: var(--em-text);
}

.em-drawer__tab.is-active-ai {
  font-weight: 600;
  color: var(--em-accent-violet);
  border-bottom-color: var(--em-accent-violet);
}

.em-sticky-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding-bottom: 10px;
}

.em-ai-sparkle,
.em-ai-sparkle-white {
  width: 15px;
  height: 15px;
}

.em-ai-sparkle {
  color: var(--em-accent-violet);
}

.em-drawer__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 20px 24px;
}

@media (min-width: 1024px) {
  .em-drawer__body {
    overflow: hidden;
    display: flex;
    flex-direction: column;
    padding: 20px 24px;
  }
}

.em-grid-12 {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
}

@media (min-width: 1024px) {
  .em-grid-12 {
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: 20px;
    flex: 1;
    min-height: 0;
  }
}

.em-col-5,
.em-col-7 {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

@media (min-width: 1024px) {
  .em-col-5 {
    grid-column: span 5 / span 5;
  }
  .em-col-7 {
    grid-column: span 7 / span 7;
  }
  .em-col-scroll {
    min-height: 0;
    height: 100%;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable;
    padding-right: 4px;
  }
}

.em-centered-state {
  max-width: 640px;
  width: 100%;
  margin: auto;
  padding: 16px 0;
}

.em-drawer__stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.em-drawer__stack-sm {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Compact Horizontal 16:9 Media Card */
.em-drawer__media-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
}

@media (min-width: 520px) {
  .em-drawer__media-card {
    flex-direction: row;
    align-items: center;
    gap: 14px;
  }
}

.em-drawer__thumb-box {
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 10px;
  overflow: hidden;
  background: var(--em-surface-elevated);
  border: 1px solid var(--em-border);
  flex-shrink: 0;
}

@media (min-width: 520px) {
  .em-drawer__thumb-box {
    width: 192px;
  }
}

.em-drawer__thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.em-drawer__thumb-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--em-text-muted);
}

.em-drawer__media-info {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.em-drawer__media-badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.em-drawer__vph-pill {
  padding: 4px 10px;
  border-radius: 8px;
  background: var(--em-surface-elevated);
  border: 1px solid var(--em-border);
  font-size: 11px;
  font-weight: 700;
  color: var(--em-text);
}

.em-drawer__vph-pill.is-hot {
  background: var(--em-accent-rose-soft);
  border-color: rgba(244, 63, 94, 0.35);
  color: var(--em-accent-rose);
}

.em-drawer__media-stats {
  font-size: 12px;
  color: var(--em-text-muted);
  line-height: 1.5;
}

.em-drawer__media-stats b {
  color: var(--em-text);
}

/* KPI Strip */
.em-drawer__kpis {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

@media (min-width: 640px) {
  .em-drawer__kpis {
    grid-template-columns: repeat(4, 1fr);
  }
}

.em-drawer__kpi {
  padding: 12px;
  border-radius: 12px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
}

.em-drawer__kpi-label {
  font-size: 11px;
  color: var(--em-text-muted);
}

.em-drawer__kpi-val {
  margin-top: 4px;
  font-size: 17px;
  font-weight: 700;
}

/* Cards & Chart */
.em-drawer__card {
  padding: 20px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
}

.em-drawer__card--violet {
  background: rgba(139, 92, 246, 0.06);
  border-color: rgba(139, 92, 246, 0.28);
}

.em-chart-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.em-drawer__card-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--em-text-muted);
}

.em-chart-sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--em-text-muted);
}

.em-chart-ranges {
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
}

.em-range-btn {
  padding: 4px 9px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--em-text-muted);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.em-range-btn.is-active {
  background: var(--em-surface-elevated);
  color: var(--em-text);
  box-shadow: var(--em-shadow-xs);
}

.em-chart-wrap {
  position: relative;
  width: 100%;
  cursor: crosshair;
}

.em-chart-svg {
  width: 100%;
  height: 220px;
  overflow: visible;
  display: block;
}

.em-chart-gridline {
  stroke: var(--em-border);
  stroke-width: 1;
  stroke-dasharray: 3 3;
}

.em-chart-baseline {
  stroke: var(--em-border-solid);
  stroke-width: 1;
}

.em-chart-crosshair {
  stroke: var(--em-text-muted);
  stroke-width: 1;
  stroke-dasharray: 3 3;
}

.em-chart-threshold-label {
  fill: #10B981;
  font-size: 10px;
  font-weight: 700;
}

.em-chart-axis-label {
  fill: var(--em-text-muted);
  font-size: 10px;
}

.em-chart-tooltip {
  position: absolute;
  top: 8px;
  transform: translateX(-25%);
  padding: 8px 11px;
  border-radius: 10px;
  background: var(--em-surface-elevated);
  border: 1px solid var(--em-border-strong);
  box-shadow: var(--em-shadow-sm);
  font-size: 11px;
  pointer-events: none;
  z-index: 5;
  min-width: 150px;
}

.em-chart-tooltip__time {
  font-weight: 700;
  color: var(--em-text);
  margin-bottom: 4px;
}

.em-chart-tooltip__row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  color: var(--em-text-muted);
  line-height: 1.5;
}

.em-chart-tooltip__row b {
  color: var(--em-text);
}

.em-chart-empty {
  padding: 20px 12px;
  text-align: center;
  font-size: 12px;
  color: var(--em-text-muted);
}

/* Snapshot Table */
.em-drawer__table-card {
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

@media (min-width: 1024px) {
  .em-drawer__table-card--desktop {
    flex: 1;
    min-height: 280px;
  }
}

.em-drawer__table-head {
  padding: 12px 18px;
  background: var(--em-surface-elevated);
  border-bottom: 1px solid var(--em-border);
  font-size: 13px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
}

.em-drawer__table-count {
  font-size: 12px;
  color: var(--em-text-muted);
}

.em-table-scroll {
  overflow-x: auto;
  overflow-y: auto;
  overscroll-behavior: contain;
  max-height: 320px;
  background: var(--em-surface);
}

@media (min-width: 1024px) {
  .em-table-scroll--tall {
    flex: 1;
    max-height: none;
  }
}

.em-snap-table {
  width: 100%;
  min-width: 500px;
  border-collapse: collapse;
  font-size: 13px;
  text-align: left;
  background: var(--em-surface);
}

.em-snap-table th {
  padding: 9px 12px;
  color: var(--em-text-muted);
  font-weight: 600;
  border-bottom: 1px solid var(--em-border);
  background: var(--em-drawer-bg);
  position: sticky;
  top: 0;
  z-index: 1;
}

.em-snap-table td {
  padding: 9px 12px;
  border-bottom: 1px solid var(--em-border);
}

.em-snap-table tr:last-child td {
  border-bottom: none;
}

.em-table-more {
  padding: 8px 12px;
  border-top: 1px solid var(--em-border);
  text-align: center;
  background: var(--em-surface);
}

.em-snap-time {
  font-weight: 500;
}

.text-right {
  text-align: right;
}

.em-pill-pct {
  display: inline-block;
  padding: 2px 7px;
  border-radius: 9999px;
  font-size: 10px;
  font-weight: 700;
  background: var(--em-surface-elevated);
  color: var(--em-text-muted);
}

.em-pill-pct.is-over {
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
}

.em-alert-chip {
  padding: 3px 9px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 600;
  background: var(--em-surface-elevated);
  color: var(--em-text-muted);
}

.em-alert-chip.is-sent {
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
}

.em-alert-chip.is-pending,
.em-alert-chip.is-sending {
  background: rgba(245, 158, 11, 0.14);
  color: #F59E0B;
}

.em-alert-chip.is-failed {
  background: var(--em-accent-rose-soft);
  color: var(--em-accent-rose);
}

/* Buttons */
.em-drawer__ai-cta {
  width: 100%;
  padding: 12px 16px;
  border-radius: 12px;
  border: none;
  background: #7C3AED;
  color: #FFFFFF;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: background-color 150ms ease;
}

.em-drawer__ai-cta:hover {
  background: #6D28D9;
}

/* AI Tab */
.em-drawer__ai-ready {
  padding: 48px 16px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.em-drawer__ai-icon-box {
  width: 48px;
  height: 48px;
  border-radius: 16px;
  background: var(--em-accent-violet-soft);
  color: var(--em-accent-violet);
  display: flex;
  align-items: center;
  justify-content: center;
}

.em-drawer__ai-icon-box svg {
  width: 24px;
  height: 24px;
}

.em-drawer__ai-ready-title {
  font-size: 18px;
  font-weight: 700;
}

.em-drawer__ai-ready-desc {
  font-size: 14px;
  color: var(--em-text-muted);
  max-width: 480px;
  line-height: 1.6;
}

.em-btn {
  padding: 7px 14px;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 600;
  border: 1px solid var(--em-border);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: background-color 150ms ease, border-color 150ms ease;
}

.em-btn--prod {
  background: #059669;
  border-color: transparent;
  color: #FFFFFF;
}

.em-btn--prod:hover:not(:disabled) {
  background: #10B981;
}

.em-btn--prod svg {
  width: 14px;
  height: 14px;
}

.em-btn--prod.is-saved {
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
  border-color: rgba(16, 185, 129, 0.35);
  cursor: default;
}

.em-btn--secondary,
.em-btn--secondary-sm {
  background: var(--em-surface-elevated);
  color: var(--em-text);
}

.em-btn--ghost-sm {
  background: transparent;
  color: var(--em-text-muted);
}

.em-btn--ghost-sm:hover {
  color: var(--em-text);
  background: var(--em-surface-elevated);
}

.em-btn--violet,
.em-btn--violet-lg {
  background: #7C3AED;
  border-color: transparent;
  color: #FFFFFF;
}

.em-btn--violet-lg {
  padding: 10px 20px;
  font-size: 13px;
}

.em-drawer__ai-loading {
  padding: 20px 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.em-drawer__ai-loading-head {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--em-accent-violet);
  font-size: 13px;
  font-weight: 600;
}

.em-drawer__ai-loading-head svg {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.em-ai-saved-badge {
  padding: 3px 8px;
  border-radius: 7px;
  font-size: 11px;
  font-weight: 600;
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
}

.em-ai-source-badge {
  padding: 3px 8px;
  border-radius: 7px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
  color: var(--em-text-secondary);
}

.em-ai-source-badge--vision {
  background: rgba(139, 92, 246, 0.14);
  border-color: rgba(139, 92, 246, 0.35);
  color: var(--em-accent-violet);
}

.em-ai-source-badge--comments {
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.3);
  color: var(--em-accent-amber);
}

.em-visual-audit-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (min-width: 640px) {
  .em-visual-audit-grid {
    flex-direction: row;
    align-items: flex-start;
  }
}

.em-visual-audit-thumb {
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--em-border);
  background: var(--em-bg);
  flex-shrink: 0;
}

@media (min-width: 640px) {
  .em-visual-audit-thumb {
    width: 185px;
  }
}

.em-visual-audit-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.em-visual-audit-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.em-visual-audit-row {
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--em-text-secondary);
}

.em-visual-audit-row b {
  display: block;
  font-size: 12px;
  color: var(--em-text);
  margin-bottom: 2px;
}

.em-visual-audit-row p {
  margin: 0;
}

.em-visual-audit-row--beat {
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid rgba(16, 185, 129, 0.3);
  background: var(--em-accent-emerald-soft);
}

.em-visual-audit-row--beat b {
  color: var(--em-accent-emerald);
}

.em-btn--studio {
  padding: 7px 14px;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 600;
  border: 1px solid rgba(16, 185, 129, 0.35);
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
  cursor: pointer;
}

.em-btn--studio:hover {
  background: rgba(16, 185, 129, 0.22);
}

.em-ai-studio-block {
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.em-ai-studio-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  font-weight: 700;
  color: var(--em-text-secondary);
}

.em-ai-tags-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.em-ai-char-counter {
  padding: 2px 8px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 700;
}

.em-ai-char-counter.is-ok {
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
}

.em-ai-char-counter.is-over {
  background: var(--em-accent-rose-soft);
  color: var(--em-accent-rose);
}

.em-ai-studio-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--em-text);
  white-space: pre-wrap;
  word-break: break-word;
}

.em-ai-tags-text {
  color: var(--em-text-secondary);
  font-size: 13.5px;
}

.em-ai-head-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.em-copy-btn--srt {
  background: var(--em-accent-emerald-soft);
  border-color: rgba(16, 185, 129, 0.35);
  color: var(--em-accent-emerald);
}

.em-copy-btn--srt:hover {
  background: rgba(16, 185, 129, 0.22);
}

.em-ai-srt-preview {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--em-border);
  background: var(--em-surface);
  color: var(--em-text-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
  max-height: 170px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-word;
}

.em-ai-poll-options {
  margin: 2px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.em-ai-poll-options li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 9px;
  border: 1px solid var(--em-border);
  background: var(--em-surface);
  font-size: 13.5px;
  color: var(--em-text);
}

.em-ai-poll-idx {
  width: 20px;
  height: 20px;
  border-radius: 6px;
  background: var(--em-surface-elevated);
  border: 1px solid var(--em-border);
  color: var(--em-text-muted);
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.em-ai-kicker {
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--em-text-muted);
  margin-bottom: 4px;
}

.em-ai-para {
  font-size: 14.5px;
  line-height: 1.65;
  color: var(--em-text);
}

.em-ai-para--muted {
  color: var(--em-text-secondary);
  margin-top: 8px;
}

.em-ai-divider {
  padding-top: 14px;
  border-top: 1px solid var(--em-border);
}

.em-ai-list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
  line-height: 1.6;
  color: var(--em-text-secondary);
}

.em-ai-item-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
}

.em-ai-item-text {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.55;
  min-width: 0;
}

.em-copy-btn {
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
  color: var(--em-text);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}

.em-copy-btn:hover {
  background: var(--em-surface-hover);
}

.em-ai-thumb-box {
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--em-bg);
  border: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.em-ai-thumb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.em-ai-thumb-idx {
  font-size: 12px;
  font-weight: 700;
  color: var(--em-accent-amber);
}

.em-ai-thumb-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--em-text-secondary);
}

.em-ai-kicker-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.em-ai-lang-pill {
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  background: var(--em-surface-elevated);
  border: 1px solid var(--em-border);
  color: var(--em-text-muted);
}

.em-ai-lang-pill--en {
  background: var(--em-accent-emerald-soft);
  border-color: rgba(16, 185, 129, 0.35);
  color: var(--em-accent-emerald);
}

.em-ai-sublabel {
  font-size: 11px;
  font-weight: 600;
  color: var(--em-text-secondary);
}

.em-ai-overlay-en {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
}

.em-ai-overlay-label {
  color: var(--em-text-secondary);
  font-weight: 600;
}

.em-ai-overlay-chip {
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  background: var(--em-accent-amber-soft, rgba(245, 158, 11, 0.14));
  color: var(--em-accent-amber);
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.em-ai-prompt-box {
  margin-top: 4px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--em-surface);
  border: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.em-ai-prompt-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--em-text-muted);
}

.em-copy-btn--prompt {
  text-transform: none;
  letter-spacing: 0;
  background: var(--em-accent-violet-soft);
  border-color: rgba(139, 92, 246, 0.3);
  color: var(--em-accent-violet);
}

.em-copy-btn--prompt:hover {
  background: rgba(139, 92, 246, 0.2);
}

.em-ai-prompt-text {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--em-text-secondary);
  white-space: pre-wrap;
  word-break: break-word;
}

.em-ai-note {
  background: var(--em-surface-elevated);
}

.em-drawer__error {
  padding: 28px 16px;
  border-radius: 16px;
  background: var(--em-surface);
  border: 1px solid rgba(244, 63, 94, 0.35);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.em-drawer__error-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--em-accent-rose);
}

.em-drawer__error-desc {
  font-size: 12px;
  color: var(--em-text-muted);
}

/* Colors & Helpers */
.em-text-rose {
  color: var(--em-accent-rose);
}

.em-text-emerald {
  color: var(--em-accent-emerald);
}

.em-text-violet {
  color: var(--em-accent-violet);
}

.em-text-amber {
  color: var(--em-accent-amber);
}

.em-text-muted {
  color: var(--em-text-muted);
}

.em-font-bold {
  font-weight: 700;
}

.em-italic {
  font-style: italic;
}

/* Skeletons */
.em-skel {
  border-radius: 14px;
}

.em-skel--media {
  height: 128px;
}

.em-skel--kpi {
  height: 68px;
}

.em-skel--chart {
  height: 220px;
}

.em-skel--table {
  height: 440px;
}

.em-skel--block {
  height: 96px;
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

/* Modal Fade & Pop Transitions */
.em-modal-fade-enter-active,
.em-modal-fade-leave-active {
  transition: opacity 200ms ease;
}

.em-modal-fade-enter-active .em-modal,
.em-modal-fade-leave-active .em-modal {
  transition: transform 220ms cubic-bezier(0.16, 1, 0.3, 1), opacity 200ms ease;
}

.em-modal-fade-enter-from,
.em-modal-fade-leave-to {
  opacity: 0;
}

.em-modal-fade-enter-from .em-modal,
.em-modal-fade-leave-to .em-modal {
  opacity: 0;
  transform: scale(0.97) translateY(8px);
}

@media (prefers-reduced-motion: reduce) {
  .em-modal-fade-enter-active,
  .em-modal-fade-leave-active,
  .em-modal-fade-enter-active .em-modal,
  .em-modal-fade-leave-active .em-modal {
    transition: none;
  }
}

/* YouTube Home Feed Thumbnail Simulator */
.em-sr-only {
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

.em-yt-sim-card {
  padding: 0;
  overflow: hidden;
}

.em-yt-sim-toggle {
  width: 100%;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  background: transparent;
  border: none;
  color: var(--em-text);
  cursor: pointer;
  text-align: left;
  transition: background-color 150ms ease;
}

.em-yt-sim-toggle:hover {
  background: var(--em-surface-elevated);
}

.em-yt-sim-toggle-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.em-yt-sim-chevron {
  width: 18px;
  height: 18px;
  color: var(--em-text-muted);
  flex-shrink: 0;
  transition: transform 180ms ease;
}

.em-yt-sim-chevron.is-open {
  transform: rotate(180deg);
}

.em-yt-sim-body {
  padding: 0 16px 16px;
  border-top: 1px solid var(--em-border);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.em-yt-sim-controls {
  padding-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.em-yt-dropzone {
  padding: 12px 14px;
  border-radius: 12px;
  border: 1.5px dashed var(--em-border-strong);
  background: var(--em-surface-elevated);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  outline: none;
  transition: border-color 150ms ease, background-color 150ms ease;
}

.em-yt-dropzone:focus,
.em-yt-dropzone.is-dragover {
  border-color: var(--em-accent-rose);
  background: var(--em-accent-rose-soft);
}

.em-yt-dropzone.has-image {
  border-style: solid;
  border-color: rgba(16, 185, 129, 0.45);
}

.em-yt-dropzone-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.em-yt-dropzone-text b {
  font-size: 13px;
  color: var(--em-text);
}

.em-yt-dropzone-text span {
  font-size: 11.5px;
  color: var(--em-text-muted);
}

.em-yt-dropzone-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.em-yt-file-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  cursor: pointer;
}

.em-yt-sim-toolbar {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

@media (min-width: 640px) {
  .em-yt-sim-toolbar {
    flex-direction: row;
    align-items: flex-end;
    justify-content: space-between;
  }
}

.em-yt-sim-title-picker {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.em-yt-sim-picker-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--em-text-secondary);
}

.em-yt-title-pills {
  display: flex;
  align-items: center;
  gap: 4px;
}

.em-yt-title-pill {
  min-height: 26px;
  padding: 2px 8px;
  border-radius: 6px;
  border: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
  color: var(--em-text-secondary);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: all 140ms ease;
}

.em-yt-title-pill.is-active {
  background: var(--em-accent-emerald-soft);
  border-color: rgba(16, 185, 129, 0.45);
  color: var(--em-accent-emerald);
}

.em-yt-title-input {
  width: 100%;
  min-height: 36px;
  padding: 6px 10px;
  border-radius: 9px;
  border: 1px solid var(--em-border);
  background: var(--em-surface);
  color: var(--em-text);
  font-size: 13px;
  font-family: inherit;
  outline: none;
}

.em-yt-title-input:focus {
  border-color: var(--em-accent-violet);
}

@media (max-width: 767px) {
  .em-yt-title-input {
    font-size: 16px;
    min-height: 40px;
  }
}

.em-yt-sim-switches {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  flex-shrink: 0;
}

.em-yt-switch-group {
  display: inline-flex;
  padding: 2px;
  border-radius: 9px;
  border: 1px solid var(--em-border);
  background: var(--em-surface-elevated);
}

.em-yt-switch-btn {
  min-height: 30px;
  padding: 4px 10px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--em-text-muted);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 140ms ease;
}

.em-yt-switch-btn.is-active {
  background: var(--em-surface);
  color: var(--em-text);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.16);
}

/* YouTube Home Feed Stage */
.em-yt-feed-stage {
  border-radius: 14px;
  padding: 14px;
  border: 1px solid var(--em-border);
  font-family: 'Roboto', 'Inter', system-ui, -apple-system, sans-serif;
  transition: background-color 180ms ease, color 180ms ease;
}

.em-yt-feed-stage.is-dark {
  background: #0f0f0f;
  color: #f1f1f1;
  --yt-card-meta: #aaaaaa;
  --yt-empty-bg: #1c1c1f;
  --yt-empty-border: #303036;
}

.em-yt-feed-stage.is-light {
  background: #ffffff;
  color: #0f0f0f;
  --yt-card-meta: #606060;
  --yt-empty-bg: #f4f4f5;
  --yt-empty-border: #d4d4d8;
}

.em-yt-feed-stage.is-mobile {
  display: flex;
  justify-content: center;
}

.em-yt-feed-grid {
  width: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}

@media (min-width: 600px) {
  .em-yt-feed-grid.is-desktop {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 14px;
  }
}

.em-yt-feed-grid.is-mobile {
  max-width: 348px;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
}

.em-yt-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.em-yt-thumb-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 12px;
  overflow: hidden;
  background: var(--yt-empty-bg);
}

.em-yt-feed-grid.is-mobile .em-yt-thumb-wrap {
  border-radius: 10px;
}

.em-yt-card.is-yours .em-yt-thumb-wrap {
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.7);
}

.em-yt-thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.em-yt-thumb-empty {
  width: 100%;
  height: 100%;
  border: 1.5px dashed var(--yt-empty-border);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 12px;
  text-align: center;
  color: var(--yt-card-meta);
}

.em-yt-thumb-empty span {
  font-size: 12.5px;
  font-weight: 700;
}

.em-yt-thumb-empty small {
  font-size: 11px;
  opacity: 0.85;
}

.em-yt-role-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.03em;
  color: #ffffff;
  backdrop-filter: blur(4px);
}

.em-yt-role-badge.is-yours {
  background: rgba(16, 185, 129, 0.92);
}

.em-yt-role-badge.is-competitor {
  background: rgba(244, 63, 94, 0.9);
}

.em-yt-duration {
  position: absolute;
  right: 6px;
  bottom: 6px;
  padding: 2px 5px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.82);
  color: #ffffff;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
}

.em-yt-card-body {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}

.em-yt-avatar {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
  flex-shrink: 0;
}

.em-yt-card-meta {
  min-width: 0;
  flex: 1;
}

.em-yt-card-title {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}

.em-yt-card-sub {
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  color: var(--yt-card-meta);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
