import { ref } from 'vue';
import { getSupabase, isSupabaseConfigured } from '@/services/supabase';
import { fetchAllBatches } from '@/services/query-pagination';

const overThresholdCount = ref<number | null>(null);
const productionCount = ref<number | null>(null);
const scanRevision = ref(0);

/**
 * Tải và đồng bộ badge số lượng cho Navbar:
 * - Tab Săn Video: số video vượt ngưỡng VPH của kênh (Tiềm năng / Nổi bật)
 * - Tab Sản Xuất: số mục đang xử lý (khác archived)
 */
export async function refreshWorkspaceBadges(): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = getSupabase();
  if (!supabase) return;

  try {
    const [hotVideos, prodRes] = await Promise.all([
      fetchAllBatches<any>(
        (from, to) =>
          supabase
            .from('videos')
            .select('latest_measured_vph, channels(alert_vph_threshold)')
            .gt('latest_measured_vph', 0)
            .order('id', { ascending: true })
            .range(from, to)
      ),
      supabase
        .from('production_items')
        .select('*', { count: 'exact', head: true })
        .neq('status', 'archived'),
    ]);

    let hot = 0;
    for (const row of hotVideos || []) {
      const vph = row.latest_measured_vph !== null ? Number(row.latest_measured_vph) : 0;
      const ch = Array.isArray(row.channels) ? row.channels[0] : row.channels;
      const thresholdRaw = ch?.alert_vph_threshold;
      const threshold = thresholdRaw !== null && thresholdRaw !== undefined ? Number(thresholdRaw) : 0;
      if (threshold > 0 && vph >= threshold) {
        hot++;
      }
    }
    overThresholdCount.value = hot;

    if (!prodRes.error && typeof prodRes.count === 'number') {
      productionCount.value = prodRes.count;
    }
  } catch {
    // Silent badge refresh failure
  }
}

export function setOverThresholdBadgeCount(count: number) {
  overThresholdCount.value = count;
}

export function incrementProductionBadgeCount() {
  if (productionCount.value !== null) {
    productionCount.value += 1;
  } else {
    refreshWorkspaceBadges();
  }
}

export function bumpScanRevision() {
  scanRevision.value += 1;
}

export function useWorkspaceBadges() {
  return {
    overThresholdCount,
    productionCount,
    scanRevision,
    refreshWorkspaceBadges,
    setOverThresholdBadgeCount,
    incrementProductionBadgeCount,
    bumpScanRevision,
  };
}
