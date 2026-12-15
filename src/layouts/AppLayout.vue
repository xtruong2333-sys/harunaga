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

      <!-- Mobile Navigation Strip -->
      <nav class="em-mobile-nav" aria-label="Điều hướng di động">
        <router-link
          v-for="tab in navTabs"
          :key="`m-${tab.key}`"
          :to="tab.to"
          class="em-nav-pill"
          :class="{ 'is-active': activeNavTab === tab.key }"
        >
          <span>{{ tab.label }}</span>
          <span
            v-if="tab.key === 'videos' && overThresholdCount !== null"
            class="em-nav-badge em-nav-badge--rose tabular-nums"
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
    </header>

    <!-- Main Workspace -->
    <main class="em-main">
      <div class="em-main__inner">
        <slot />
      </div>
    </main>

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
  display: flex;
  flex-direction: column;
  background: var(--em-bg);
  color: var(--em-text);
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
  padding: 0 24px;
  height: var(--em-nav-height);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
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
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--em-text);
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
  gap: 8px;
  padding: 6px 14px;
  border-radius: 9999px;
  font-size: 12px;
  font-weight: 500;
  color: var(--em-text-muted);
  border: 1px solid transparent;
  text-decoration: none;
  transition: all 150ms ease;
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
  display: inline-flex;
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

.em-search-btn:hover {
  background: var(--em-surface-hover);
  color: var(--em-text);
}

.em-search-btn__label,
.em-kbd {
  display: none;
}

@media (min-width: 640px) {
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
  padding: 7px 14px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
  background: var(--em-cta-bg);
  color: var(--em-cta-text);
  border: 1px solid transparent;
  cursor: pointer;
  box-shadow: var(--em-shadow-xs);
  transition: background-color 150ms ease, opacity 150ms ease;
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

/* Mobile Strip */
.em-mobile-nav {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 16px 10px;
  overflow-x: auto;
}

@media (min-width: 768px) {
  .em-mobile-nav {
    display: none;
  }
}

/* Main Workspace */
.em-main {
  flex: 1;
  width: 100%;
  max-width: var(--em-container-max);
  margin: 0 auto;
  padding: 24px 16px;
}

@media (min-width: 640px) {
  .em-main {
    padding: 24px;
  }
}

.em-main__inner {
  width: 100%;
}
</style>
