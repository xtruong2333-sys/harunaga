<template>
  <div class="em-app-shell">
    <!-- Sticky Top Glass Navbar -->
    <header class="em-navbar">
      <div class="em-navbar__inner">
        <!-- Left: Minimalist Brand Logo -->
        <router-link to="/san-video" class="em-brand">
          <div class="em-brand__mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div class="em-brand__text">
            <span class="em-brand__title font-display">Bắt Bài Đối Thủ</span>
            <span class="em-brand__tag">THEO DÕI ĐỐI THỦ</span>
          </div>
        </router-link>

        <!-- Center: 4 Pill Navigation Tabs (Desktop) -->
        <nav class="em-nav-pills" aria-label="Điều hướng chính">
          <router-link
            v-for="tab in navTabs"
            :key="tab.key"
            :to="tab.to"
            class="em-nav-pill"
            :class="{ 'is-active': activeNavTab === tab.key }"
          >
            <span>{{ tab.label }}</span>
            <span
              v-if="tab.key === 'videos' && overThresholdCount !== null"
              class="em-nav-badge em-nav-badge--rose tabular-nums"
              title="Video Tiềm năng / Vượt ngưỡng"
            >
              {{ overThresholdCount }}
            </span>
            <span
              v-else-if="tab.key === 'production' && productionCount !== null"
              class="em-nav-badge em-nav-badge--emerald tabular-nums"
            >
              {{ productionCount }}
            </span>
            <span
              v-else-if="tab.key === 'system'"
              class="em-nav-dot animate-pulse-dot"
              aria-hidden="true"
            ></span>
          </router-link>
        </nav>

        <!-- Right: Quick Search (Ctrl+K), Scan Now, Theme Toggle -->
        <div class="em-nav-actions">
          <button
            type="button"
            class="em-search-btn"
            title="Tìm nhanh (Ctrl+K)"
            @click="cmdOpen = true"
          >
            <svg class="em-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <span class="em-search-btn__label">Tìm nhanh...</span>
            <kbd class="em-kbd">Ctrl K</kbd>
          </button>

          <button
            type="button"
            class="em-scan-btn"
            :disabled="isScanning"
            title="Quét dữ liệu mới nhất từ YouTube"
            @click="handleGlobalScan()"
          >
            <svg
              class="em-action-icon"
              :class="{ 'em-spin': isScanning }"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.3"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>{{ isScanning ? 'Đang quét...' : 'Quét Ngay' }}</span>
          </button>

          <ThemeToggle size="sm" />
        </div>
      </div>
    </header>

    <!-- Main Workspace -->
    <main class="em-main">
      <div class="em-main__inner">
        <slot />
      </div>
    </main>

    <!-- Mobile Fixed Bottom Navigation Bar (< 768px) -->
    <nav class="em-bottom-nav" aria-label="Điều hướng di động">
      <router-link
        v-for="tab in navTabs"
        :key="`m-${tab.key}`"
        :to="tab.to"
        class="em-bottom-nav__item"
        :class="{ 'is-active': activeNavTab === tab.key }"
      >
        <span class="em-bottom-nav__icon-wrap">
          <svg v-if="tab.key === 'videos'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          <svg v-else-if="tab.key === 'channels'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <svg v-else-if="tab.key === 'production'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>

          <span
            v-if="tab.key === 'videos' && overThresholdCount !== null"
            class="em-bottom-nav__badge em-bottom-nav__badge--rose tabular-nums"
          >
            {{ overThresholdCount > 99 ? '99+' : overThresholdCount }}
          </span>
          <span
            v-else-if="tab.key === 'production' && productionCount !== null"
            class="em-bottom-nav__badge em-bottom-nav__badge--emerald tabular-nums"
          >
            {{ productionCount > 99 ? '99+' : productionCount }}
          </span>
          <span
            v-else-if="tab.key === 'system'"
            class="em-bottom-nav__dot animate-pulse-dot"
            aria-hidden="true"
          ></span>
        </span>
        <span class="em-bottom-nav__label">{{ tab.label }}</span>
      </router-link>
    </nav>

    <!-- Quick Search Command Palette (Ctrl+K) -->
    <CommandPaletteModal v-model="cmdOpen" />

    <!-- Access Key Prompt for Global Scan -->
    <AccessKeyPromptModal
      v-model="showAccessKeyModal"
      :initial-error="accessKeyError"
      @confirmed="onAccessKeyConfirmed"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute } from 'vue-router';
import ThemeToggle from '@/components/ui/ThemeToggle.vue';
import CommandPaletteModal from '@/components/ui/CommandPaletteModal.vue';
import AccessKeyPromptModal from '@/components/ui/AccessKeyPromptModal.vue';
import { useToast } from '@/composables/useToast';
import { useWorkspaceBadges } from '@/composables/useWorkspaceBadges';
import { collectorService } from '@/services/collector-service';
import { AccessKeyRequiredError } from '@/services/channel-service';

type NavTabKey = 'videos' | 'channels' | 'production' | 'system';

const route = useRoute();
const { showToast } = useToast();
const {
  overThresholdCount,
  productionCount,
  refreshWorkspaceBadges,
  bumpScanRevision,
} = useWorkspaceBadges();

const cmdOpen = ref(false);
const isScanning = ref(false);
const showAccessKeyModal = ref(false);
const accessKeyError = ref<string | null>(null);

const navTabs: Array<{ key: NavTabKey; label: string; to: string }> = [
  { key: 'videos', label: 'Săn Video', to: '/san-video' },
  { key: 'channels', label: 'Kênh Đối Thủ', to: '/kenh-theo-doi' },
  { key: 'production', label: 'Sản Xuất', to: '/tien-do-san-xuat' },
  { key: 'system', label: 'Hệ Thống', to: '/tinh-trang-du-lieu' },
];

const activeNavTab = computed<NavTabKey>(() => {
  const metaTab = route.meta?.navTab as NavTabKey | undefined;
  if (metaTab) return metaTab;
  return 'videos';
});

async function handleGlobalScan(providedKey?: string) {
  if (isScanning.value) return;
  isScanning.value = true;
  accessKeyError.value = null;

  try {
    if (!providedKey) {
      showToast('Đang đồng bộ dữ liệu VPH mới nhất từ YouTube...', 'info');
    }
    const res = await collectorService.triggerCollection(providedKey, 'manual');
    if (res?.skipped) {
      showToast(res.reason || 'Phiên quét trước đang chạy, đã bỏ qua để tránh trùng lặp.', 'warning', 4200);
    } else if (res?.run) {
      showToast(
        `Quét xong ${res.run.channelsSuccess}/${res.run.channelsTotal} kênh • ${res.run.videosFound} video`,
        'success',
        4200
      );
    } else {
      showToast('Quét hoàn tất! Đã cập nhật chỉ số VPH mới nhất.', 'success', 4200);
    }
    await refreshWorkspaceBadges();
    bumpScanRevision();
  } catch (err: any) {
    if (err instanceof AccessKeyRequiredError) {
      accessKeyError.value = err.message;
      showAccessKeyModal.value = true;
    } else {
      showToast(err?.message || 'Không thể quét dữ liệu lúc này.', 'error', 4200);
    }
  } finally {
    isScanning.value = false;
  }
}

function onAccessKeyConfirmed(key: string) {
  showAccessKeyModal.value = false;
  handleGlobalScan(key);
}

function handleKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    cmdOpen.value = true;
  }
}

onMounted(() => {
  refreshWorkspaceBadges();
  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<style scoped>
.em-app-shell {
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background: var(--em-bg);
  color: var(--em-text);
  overflow-x: clip;
}

/* Sticky Top Glass Navbar */
.em-navbar {
  position: sticky;
  top: 0;
  z-index: 40;
  width: 100%;
  background: var(--em-surface-glass);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-bottom: 1px solid var(--em-border);
}

.em-navbar__inner {
  max-width: var(--em-container-max);
  margin: 0 auto;
  padding: 0 14px;
  height: var(--em-nav-height);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

@media (min-width: 768px) {
  .em-navbar__inner {
    padding: 0 16px;
    gap: 10px;
  }
}

@media (min-width: 1024px) {
  .em-navbar__inner {
    padding: 0 24px;
    gap: 12px;
  }
}

/* Left Brand */
.em-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: var(--em-text);
  flex-shrink: 0;
}

.em-brand__mark {
  width: 32px;
  height: 32px;
  border-radius: 12px;
  background: linear-gradient(135deg, #F43F5E 0%, #E11D48 55%, #F97316 100%);
  color: #FFFFFF;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 1px 3px rgba(244, 63, 94, 0.25);
  transition: transform 160ms ease;
}

.em-brand:hover .em-brand__mark {
  transform: scale(1.05);
}

.em-brand__mark svg {
  width: 16px;
  height: 16px;
}

.em-brand__text {
  display: flex;
  align-items: center;
  gap: 8px;
}

.em-brand__title {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--em-text);
  white-space: nowrap;
}

@media (min-width: 768px) and (max-width: 1023px) {
  .em-brand__title {
    font-size: 13.5px;
  }
}

@media (min-width: 1024px) {
  .em-brand__title {
    font-size: 16px;
  }
}

.em-brand__tag {
  display: none;
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 600;
  background: var(--em-surface-elevated);
  color: var(--em-text-muted);
  border: 1px solid var(--em-border);
}

@media (min-width: 1280px) {
  .em-brand__tag {
    display: inline-block;
  }
}

/* Center Pill Tabs */
.em-nav-pills {
  display: none;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border-radius: 9999px;
  background: var(--em-surface-elevated);
  border: 1px solid var(--em-border);
  min-width: 0;
}

@media (min-width: 768px) {
  .em-nav-pills {
    display: flex;
  }
}

.em-nav-pill {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 8px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 500;
  color: var(--em-text-muted);
  border: 1px solid transparent;
  text-decoration: none;
  white-space: nowrap;
  transition: all 150ms ease;
}

@media (min-width: 1024px) {
  .em-nav-pill {
    gap: 8px;
    padding: 6px 14px;
    font-size: 12px;
  }
}

.em-nav-pill:hover {
  color: var(--em-text);
}

.em-nav-pill.is-active {
  font-weight: 600;
  background: var(--em-surface);
  color: var(--em-text);
  border-color: var(--em-border);
  box-shadow: var(--em-shadow-xs);
}

[data-theme="dark"] .em-nav-pill.is-active {
  background: #1C1C21;
  border-color: #2E2E36;
}

.em-nav-badge {
  padding: 1px 6px;
  border-radius: 9999px;
  font-size: 10px;
  font-weight: 700;
  line-height: 1.4;
}

.em-nav-badge--rose {
  background: var(--em-accent-rose-soft);
  color: var(--em-accent-rose);
}

.em-nav-badge--emerald {
  background: var(--em-accent-emerald-soft);
  color: var(--em-accent-emerald);
}

.em-nav-dot {
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background: var(--em-accent-emerald);
}

/* Right Actions */
.em-nav-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.em-action-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.em-search-btn {
  display: none;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 500;
  background: var(--em-surface-elevated);
  color: var(--em-text-muted);
  border: 1px solid var(--em-border);
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease;
}

@media (min-width: 768px) {
  .em-search-btn {
    display: inline-flex;
  }
}

.em-search-btn:hover {
  background: var(--em-surface-hover);
  color: var(--em-text);
}

.em-search-btn__label,
.em-kbd {
  display: none;
}

@media (min-width: 1024px) {
  .em-search-btn__label {
    display: inline;
  }
  .em-kbd {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 5px;
    font-size: 10px;
    font-weight: 600;
    font-family: var(--em-font-sans);
    background: var(--em-surface);
    color: var(--em-text-muted);
    border: 1px solid var(--em-border);
  }
}

.em-scan-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 11px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
  background: var(--em-cta-bg);
  color: var(--em-cta-text);
  border: 1px solid transparent;
  cursor: pointer;
  box-shadow: var(--em-shadow-xs);
  white-space: nowrap;
  transition: background-color 150ms ease, opacity 150ms ease;
}

@media (min-width: 1024px) {
  .em-scan-btn {
    padding: 7px 14px;
  }
}

.em-scan-btn:hover:not(:disabled) {
  background: var(--em-cta-hover);
}

.em-scan-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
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

/* Mobile Fixed Bottom Navigation Bar (< 768px) */
.em-bottom-nav {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 45;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 2px;
  padding: 6px 8px calc(6px + env(safe-area-inset-bottom));
  background: var(--em-surface-glass);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-top: 1px solid var(--em-border);
}

@media (min-width: 768px) {
  .em-bottom-nav {
    display: none;
  }
}

.em-bottom-nav__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-height: 48px;
  padding: 4px 2px;
  border-radius: 10px;
  text-decoration: none;
  color: var(--em-text-muted);
  transition: color 150ms ease, background-color 150ms ease;
}

.em-bottom-nav__item.is-active {
  color: var(--em-text);
  background: var(--em-surface-elevated);
}

[data-theme="dark"] .em-bottom-nav__item.is-active {
  background: rgba(255, 255, 255, 0.08);
}

.em-bottom-nav__icon-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
}

.em-bottom-nav__icon-wrap svg {
  width: 19px;
  height: 19px;
}

.em-bottom-nav__item.is-active .em-bottom-nav__icon-wrap svg {
  color: var(--em-accent-rose);
}

.em-bottom-nav__label {
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.em-bottom-nav__badge {
  position: absolute;
  top: -5px;
  right: -14px;
  min-width: 18px;
  padding: 1px 4px;
  border-radius: 9999px;
  font-size: 9.5px;
  font-weight: 700;
  line-height: 1.3;
  text-align: center;
}

.em-bottom-nav__badge--rose {
  background: var(--em-accent-rose);
  color: #FFFFFF;
}

.em-bottom-nav__badge--emerald {
  background: var(--em-accent-emerald);
  color: #FFFFFF;
}

.em-bottom-nav__dot {
  position: absolute;
  top: -1px;
  right: -4px;
  width: 7px;
  height: 7px;
  border-radius: 9999px;
  background: var(--em-accent-emerald);
}

/* Main Workspace */
.em-main {
  flex: 1;
  width: 100%;
  max-width: var(--em-container-max);
  margin: 0 auto;
  padding: 16px 12px calc(82px + env(safe-area-inset-bottom));
}

@media (min-width: 768px) {
  .em-main {
    padding: 24px;
  }
}

.em-main__inner {
  width: 100%;
  min-width: 0;
}
</style>
