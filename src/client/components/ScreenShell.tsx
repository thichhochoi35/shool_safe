import React from 'react';
import { AlertTriangle, Lock, ShieldAlert, WifiOff } from 'lucide-react';
import type { FeatureStatus, PrivacyMaskRect } from '../../shared/types.ts';
import { getFeatureStatusBadgeText } from '../utils.ts';

interface BannerProps {
  screenId: string;
  featureCodes: string[];
  hasShadowSignals: boolean;
  sseDisconnected: boolean;
  getFeatureState: (code: string) => { status: FeatureStatus; phase: string; usable: boolean; useMock: boolean; note: string };
}

export const FeatureScreenBanner: React.FC<BannerProps> = ({
  screenId,
  featureCodes,
  hasShadowSignals,
  sseDisconnected,
  getFeatureState,
}) => {
  const states = featureCodes
    .filter((c) => c !== 'feature-status')
    .map((c) => ({ code: c, ...getFeatureState(c) }));

  const hasDeveloping = states.some((s) => s.status === 'DEVELOPING');
  const hasLocked = states.some((s) => s.status === 'LOCKED');
  const hasReadyForTest = states.some((s) => s.status === 'READY_FOR_TEST');
  const isSafetyScreen = ['SCR-02', 'SCR-03', 'SCR-04', 'SCR-05', 'SCR-14', 'SCR-15', 'SCR-17', 'SCR-18'].includes(screenId);
  const alertNotLive = isSafetyScreen && states.some((s) => (s.code.startsWith('ALT-') || s.code.startsWith('DASH-')) && s.status !== 'LIVE');
  const showShadowBanner = hasShadowSignals && ['SCR-02', 'SCR-03', 'SCR-17', 'SCR-18', 'SCR-23'].includes(screenId);

  return (
    <div className="space-y-2 mb-4">
      {sseDisconnected && (
        <div role="alert" className="flex items-center gap-3 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-4 py-2.5 text-sm text-red-800 dark:text-red-200">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span className="font-medium">Mất kết nối thời gian thực (quá 30 giây không có nhịp tim). Mọi trạng thái trực tiếp được coi là Không rõ.</span>
        </div>
      )}

      {alertNotLive && (
        <div role="alert" className="flex items-center gap-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-4 py-2.5 text-sm text-amber-900 dark:text-amber-200">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span className="font-medium">Chức năng cảnh báo chưa hoạt động: hệ thống chưa bảo vệ khu vực này.</span>
        </div>
      )}

      {showShadowBanner && (
        <div className="flex items-center gap-3 rounded-lg border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-4 py-2.5 text-sm text-sky-900 dark:text-sky-200">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Chế độ thử nghiệm: loại tín hiệu này chưa gửi cảnh báo thật.</span>
        </div>
      )}

      {hasDeveloping && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 px-4 py-2 text-xs text-slate-700 dark:text-slate-200">
          <span className="font-semibold">
            DỮ LIỆU MẪU · Màn hình có chức năng đang ở trạng thái Đang phát triển ({states.filter((s) => s.status === 'DEVELOPING').map((s) => `${s.code} [${s.phase}]`).slice(0, 4).join(', ')}).
          </span>
          <span>Trạng thái hệ thống: Chưa kết nối</span>
        </div>
      )}

      {hasReadyForTest && !hasDeveloping && (
        <div className="flex items-center gap-2 rounded-lg border border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 px-4 py-2 text-xs text-indigo-800 dark:text-indigo-200">
          <span className="font-semibold">Thử nghiệm · Chức năng đang chạy kiểm thử tích hợp trên môi trường TEST/STAGING.</span>
        </div>
      )}

      {hasLocked && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-4 py-2 text-xs text-rose-800 dark:text-rose-200">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span className="font-semibold">
            Tạm khóa: {states.filter((s) => s.status === 'LOCKED').map((s) => `${s.code}${s.note ? ` (${s.note})` : ''}`).join(', ')}
          </span>
        </div>
      )}
    </div>
  );
};

export const FeatureActionGuard: React.FC<{
  featureCode: string;
  getFeatureState: (code: string) => { status: FeatureStatus; phase: string; usable: boolean; useMock: boolean; note: string };
  children: (opts: { disabled: boolean; statusText: string | null }) => React.ReactNode;
}> = ({ featureCode, getFeatureState, children }) => {
  const st = getFeatureState(featureCode);
  const disabled = !st.usable;
  const statusText = st.status === 'LIVE' || st.status === 'ACCEPTED' ? null : getFeatureStatusBadgeText(st.status, st.phase);
  return <>{children({ disabled, statusText })}</>;
};

export const DynamicWatermarkFrame: React.FC<{
  imageSrc: string;
  alt: string;
  watermarkText: string;
  privacyMasks?: PrivacyMaskRect[];
  isMock?: boolean;
}> = ({ imageSrc, alt, watermarkText, privacyMasks = [], isMock = false }) => {
  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 aspect-video">
      <img
        src={imageSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
      {/* Privacy mask overlays applied at Ingest (ZONE-05) */}
      {privacyMasks.map((mask) => (
        <div
          key={mask.id}
          style={{
            left: `${mask.x}%`,
            top: `${mask.y}%`,
            width: `${mask.w}%`,
            height: `${mask.h}%`,
          }}
          className="absolute bg-slate-950/90 border border-slate-600/60 flex items-center justify-center text-[10px] font-mono text-slate-300 select-none"
        >
          <span>Che riêng tư: {mask.label}</span>
        </div>
      ))}
      {/* Scrim & Dynamic Watermark (Rule 5.10: viewer name + timestamp) */}
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/75 via-transparent to-black/35 flex flex-col justify-between p-3">
        <div className="flex items-center justify-between text-[11px] font-mono text-white/90">
          <span>{isMock ? 'DỮ LIỆU MẪU' : 'LUỒNG ĐÃ CHE TẠI INGEST'}</span>
          <span className="tabular-nums">{watermarkText}</span>
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono text-white/80">
          <span>{watermarkText}</span>
          <span>Không lưu luồng gốc</span>
        </div>
      </div>
    </div>
  );
};
