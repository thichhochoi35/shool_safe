import type {
  AlertLevel,
  AlertState,
  CameraState,
  CaseState,
  FeatureStatus,
  SignalMode,
  ZoneState,
} from '../shared/types.ts';

export function formatDateTimeVN(isoOrDate?: string | Date | null): string {
  if (!isoOrDate) return '—';
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '—';
  // Format strictly as dd/MM/yyyy HH:mm:ss (+07:00)
  const utcMs = d.getTime() + d.getTimezoneOffset() * 60000;
  const vn = new Date(utcMs + 7 * 3600000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(vn.getDate())}/${pad(vn.getMonth() + 1)}/${vn.getFullYear()} ${pad(vn.getHours())}:${pad(vn.getMinutes())}:${pad(vn.getSeconds())} (+07:00)`;
}

export function formatCountdownSec(deadlineIso: string, nowMs: number): string {
  const diffSec = Math.floor((new Date(deadlineIso).getTime() - nowMs) / 1000);
  if (Number.isNaN(diffSec)) return '00:00';
  const abs = Math.abs(diffSec);
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  const str = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return diffSec < 0 ? `Quá hạn ${str}` : `Còn ${str}`;
}

// Strict compliance with Rule 5.1 (Never output generic "An toàn" or "Bình thường")
export function getZoneStateLabel(state: ZoneState | string): string {
  switch (state) {
    case 'MONITORED':
      return 'Đang giám sát';
    case 'PARTIAL':
      return 'Giám sát suy giảm';
    case 'DEGRADED':
      return 'Giám sát suy giảm';
    case 'NOT_MONITORED':
      return 'Mất khả năng giám sát';
    case 'MAINTENANCE':
      return 'Đang bảo trì';
    default:
      return 'Chưa có dữ liệu';
  }
}

export function getCameraStateLabel(state: CameraState | string): string {
  switch (state) {
    case 'ONLINE':
      return 'Đang giám sát';
    case 'RECONNECTING':
      return 'Giám sát suy giảm';
    case 'DEGRADED':
      return 'Giám sát suy giảm';
    case 'OFFLINE':
      return 'Mất khả năng giám sát';
    case 'MAINTENANCE':
      return 'Đang bảo trì';
    default:
      return 'Chưa kết nối';
  }
}

export function getAlertLevelMeta(level: AlertLevel): {
  label: string;
  shortLabel: string;
  colorClass: string;
  surfaceClass: string;
} {
  switch (level) {
    case 1:
      return {
        label: 'Mức 1 · Khẩn cấp',
        shortLabel: 'Mức 1',
        colorClass: 'text-red-700 dark:text-red-400',
        surfaceClass: 'bg-red-50 dark:bg-red-950/60 border-red-300 dark:border-red-800',
      };
    case 2:
      return {
        label: 'Mức 2 · Cảnh báo cao',
        shortLabel: 'Mức 2',
        colorClass: 'text-amber-700 dark:text-amber-400',
        surfaceClass: 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800',
      };
    case 3:
      return {
        label: 'Mức 3 · Cần kiểm tra',
        shortLabel: 'Mức 3',
        colorClass: 'text-sky-700 dark:text-sky-400',
        surfaceClass: 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800',
      };
    case 4:
      return {
        label: 'Mức 4 · Tham khảo',
        shortLabel: 'Mức 4',
        colorClass: 'text-slate-700 dark:text-slate-300',
        surfaceClass: 'bg-slate-100 dark:bg-slate-800/70 border-slate-300 dark:border-slate-700',
      };
  }
}

export function getAlertStateLabel(state: AlertState): string {
  const map: Record<AlertState, string> = {
    NEW: 'Mới phát hiện',
    NOTIFIED: 'Đã gửi thông báo',
    ESCALATED: 'Đang leo thang',
    ESCALATION_EXHAUSTED: 'Hết danh sách trực (Cảnh báo lặp)',
    SNOOZED: 'Đang tạm hoãn',
    ACKNOWLEDGED: 'Đã tiếp nhận',
    VERIFYING: 'Đang xác minh',
    VERIFIED: 'Đã xác minh',
    CASE_LINKED: 'Đã lập vụ việc',
    CLOSED: 'Đã đóng',
  };
  return map[state] ?? state;
}

export function getCaseStateLabel(state: CaseState): string {
  const map: Record<CaseState, string> = {
    OPEN: 'Mới mở',
    IN_PROGRESS: 'Đang xử lý',
    WAITING: 'Chờ bổ sung',
    CLOSED: 'Đã đóng',
    REOPENED: 'Mở lại',
    CANCELLED: 'Đã hủy',
  };
  return map[state] ?? state;
}

export function getSignalModeLabel(mode: SignalMode): string {
  switch (mode) {
    case 'OFF':
      return 'OFF (Tắt)';
    case 'SHADOW':
      return 'SHADOW (Thử nghiệm ngầm)';
    case 'ALERT_LOW':
      return 'ALERT_LOW (Cảnh báo hạn chế)';
    case 'ALERT_FULL':
      return 'ALERT_FULL (Cảnh báo đầy đủ)';
  }
}

export function getFeatureStatusBadgeText(status: FeatureStatus, phase?: string): string {
  switch (status) {
    case 'DEVELOPING':
      return phase ? `Đang phát triển (${phase})` : 'Đang phát triển';
    case 'READY_FOR_TEST':
      return 'Thử nghiệm';
    case 'ACCEPTED':
      return 'Đã nghiệm thu';
    case 'LIVE':
      return 'Đang vận hành';
    case 'LOCKED':
      return 'Tạm khóa';
  }
}

// Synthesized in-app Web Audio alarm tones distinguishing Alert Levels 1–4 (Rule 5.4, 7)
export function playAlertTone(level: AlertLevel): void {
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const freqs = level === 1 ? [880, 660, 880, 660] : level === 2 ? [740, 587] : level === 3 ? [523] : [440];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = level === 1 ? 'square' : 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.14);
    });
    setTimeout(() => ctx.close().catch(() => {}), 1000);
  } catch {
    // Ignore autoplay blocks until duty check-in grants audio permission
  }
}
