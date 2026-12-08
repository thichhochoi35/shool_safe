import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Eye,
  FilePlus2,
  FolderOpen,
  PauseCircle,
  ShieldAlert,
  Siren,
  Volume2,
} from 'lucide-react';
import type {
  AlertRecord,
  CaseRecord,
  EventRecord,
  EvidenceRecord,
  FeatureStatus,
  UserAccount,
  VerifyResult,
} from '../../shared/types.ts';
import { apiClient } from '../apiClient.ts';
import { DynamicWatermarkFrame, FeatureActionGuard } from '../components/ScreenShell.tsx';
import {
  formatCountdownSec,
  formatDateTimeVN,
  getAlertLevelMeta,
  getAlertStateLabel,
  getCaseStateLabel,
  getZoneStateLabel,
  playAlertTone,
} from '../utils.ts';

interface OpsProps {
  currentUser: UserAccount;
  sseDisconnected: boolean;
  dutyRoomMode: boolean;
  onToggleDutyRoom: () => void;
  onNavigate: (screenId: string, contextId?: string) => void;
  selectedId?: string;
  getFeatureState: (code: string) => { status: FeatureStatus; phase: string; usable: boolean; useMock: boolean; note: string };
  onToast: (msg: string, isError?: boolean) => void;
  refreshTrigger: number;
}

export const DashboardScreen: React.FC<OpsProps> = ({
  sseDisconnected,
  dutyRoomMode,
  onToggleDutyRoom,
  onNavigate,
  getFeatureState,
  refreshTrigger,
}) => {
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);

  useEffect(() => {
    apiClient.callForFeature<Record<string, unknown>>('DASH-01', 'GET', '/dashboard/summary').then(setSummary).catch(() => {});
    apiClient.callForFeature<{ items: AlertRecord[] }>('ALT-01', 'GET', '/alerts').then((r) => setAlerts(r.items || [])).catch(() => {});
  }, [refreshTrigger]);

  const rawStatus = sseDisconnected ? 'UNKNOWN' : String(summary?.monitoring_status ?? 'UNKNOWN');
  const statusLabel = summary?.is_mock ? 'Chưa kết nối (DỮ LIỆU MẪU)' : getZoneStateLabel(rawStatus);
  const openAlerts = alerts.filter((a) => a.state !== 'CLOSED');
  const safetyAlerts = openAlerts.filter((a) => a.kind === 'SAFETY');

  return (
    <div className={`space-y-6 ${dutyRoomMode ? 'text-lg' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className={dutyRoomMode ? 'text-3xl font-bold' : 'text-xl font-bold'}>
            Tổng quan Giám sát Trường học
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Trạng thái hệ thống: <strong className="text-slate-900 dark:text-slate-100">{statusLabel}</strong> · Cập nhật {formatDateTimeVN(new Date())}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleDutyRoom}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {dutyRoomMode ? 'Thoát chế độ Phòng trực (3m)' : 'Chế độ Phòng trực (Chữ lớn 3m)'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('SCR-03')}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold hover:bg-slate-800 whitespace-nowrap"
          >
            Trung tâm cảnh báo ({safetyAlerts.length})
          </button>
        </div>
      </div>

      {/* KPI Strip — Tabular numerals, single elevation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Trạng thái giám sát (DASH-01)</div>
          <div className={`mt-1 font-bold ${dutyRoomMode ? 'text-2xl' : 'text-lg'}`}>{statusLabel}</div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Camera trực tuyến: {sseDisconnected ? 'Không rõ' : `${summary?.cameras_online ?? 0} / ${summary?.cameras_total ?? 0}`}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Cảnh báo cần xử lý (DASH-02)</div>
          <div className={`mt-1 font-bold tabular-nums text-red-600 dark:text-red-400 ${dutyRoomMode ? 'text-3xl' : 'text-2xl'}`}>
            {safetyAlerts.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">Tách riêng sự cố kỹ thuật</div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Sự cố kỹ thuật (DASH-05)</div>
          <div className={`mt-1 font-bold tabular-nums text-amber-600 dark:text-amber-400 ${dutyRoomMode ? 'text-3xl' : 'text-2xl'}`}>
            {Number(summary?.active_technical_incidents ?? 0)}
          </div>
          <button type="button" onClick={() => onNavigate('SCR-29')} className="mt-1 text-xs text-sky-600 dark:text-sky-400 hover:underline">
            Xem chi tiết kỹ thuật →
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Vụ việc đang xử lý (DASH-03)</div>
          <div className={`mt-1 font-bold tabular-nums ${dutyRoomMode ? 'text-3xl' : 'text-2xl'}`}>
            {Number(summary?.open_cases ?? 0)}
          </div>
          <button type="button" onClick={() => onNavigate('SCR-07')} className="mt-1 text-xs text-sky-600 dark:text-sky-400 hover:underline">
            Mở danh sách vụ việc →
          </button>
        </div>
      </div>

      {/* Zones Monitoring Grid (DASH-07) + Active Alerts for Duty Room */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold">Tình trạng khu vực (DASH-07)</h3>
            <button type="button" onClick={() => onNavigate('SCR-15')} className="text-xs text-sky-600 dark:text-sky-400 hover:underline">
              Quản lý khu vực
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {((summary?.zones as Array<{ id: string; name: string; state: string; audio_approved: boolean }>) || []).map((z) => (
              <div key={z.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm">{z.name}</div>
                  <div className="text-xs text-slate-500">
                    {z.audio_approved ? 'Thu âm đã duyệt' : 'Không thu âm (đã cắt tại Ingest)'}
                  </div>
                </div>
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {sseDisconnected ? 'Chưa có dữ liệu' : getZoneStateLabel(z.state)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold">Cảnh báo ưu tiên hiện tại</h3>
            <FeatureActionGuard featureCode="ALT-01" getFeatureState={getFeatureState}>
              {({ disabled }) => (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onNavigate('SCR-03')}
                  className="text-xs text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-50"
                >
                  Mở Trung tâm cảnh báo
                </button>
              )}
            </FeatureActionGuard>
          </div>
          {openAlerts.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Hiện chưa có cảnh báo mở. Hệ thống đang theo dõi theo lịch trực.
            </div>
          ) : (
            <div className="space-y-3">
              {openAlerts.slice(0, 4).map((alt) => {
                const meta = getAlertLevelMeta(alt.level);
                return (
                  <div key={alt.id} className={`rounded-lg border p-3.5 ${meta.surfaceClass}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-bold ${meta.colorClass}`}>
                        {meta.label} · {alt.escalation_state} · {alt.kind === 'TECHNICAL' ? 'Kỹ thuật' : 'Sự cố'}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {getAlertStateLabel(alt.state)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-800 dark:text-slate-100">{alt.explanation_vi}</p>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                      <span className="tabular-nums">{formatDateTimeVN(alt.created_at)}</span>
                      <button
                        type="button"
                        onClick={() => onNavigate('SCR-04', alt.id)}
                        className="font-semibold text-sky-700 dark:text-sky-300 hover:underline min-h-[36px]"
                      >
                        Mở xác minh →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export const AlertCenterScreen: React.FC<OpsProps> = ({
  onNavigate,
  getFeatureState,
  onToast,
  refreshTrigger,
}) => {
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [filterKind, setFilterKind] = useState<'ALL' | 'SAFETY' | 'TECHNICAL'>('ALL');
  const [nowMs, setNowMs] = useState(Date.now());

  const loadAlerts = () => {
    apiClient.callForFeature<{ items: AlertRecord[] }>('ALT-01', 'GET', '/alerts').then((r) => setAlerts(r.items || [])).catch(() => {});
  };

  useEffect(() => {
    loadAlerts();
  }, [refreshTrigger]);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const handleQuickAck = async (alert: AlertRecord) => {
    try {
      await apiClient.callForFeature('ALT-04', 'POST', `/alerts/${alert.id}/ack`, {}, true);
      onToast(`Đã tiếp nhận cảnh báo ${alert.id}`);
      loadAlerts();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  const handleSnooze = async (alert: AlertRecord) => {
    try {
      await apiClient.callForFeature('ALT-09', 'POST', `/alerts/${alert.id}/snooze`, { minutes: 5 }, true);
      onToast(`Đã tạm hoãn cảnh báo ${alert.id} 5 phút`);
      loadAlerts();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  const visible = alerts.filter((a) => (filterKind === 'ALL' ? true : a.kind === filterKind));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Trung tâm Cảnh báo (SCR-03)</h2>
          <p className="text-sm text-slate-500">Tiếp nhận một chạm · Theo dõi hạn SLA và bước leo thang</p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(['ALL', 'SAFETY', 'TECHNICAL'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilterKind(k)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md min-h-[36px] ${
                filterKind === k ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {k === 'ALL' ? 'Tất cả' : k === 'SAFETY' ? 'Cảnh báo sự cố' : 'Sự cố kỹ thuật'}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {visible.map((alert) => {
          const meta = getAlertLevelMeta(alert.level);
          return (
            <div key={alert.id} className={`rounded-xl border p-4 space-y-3 ${meta.surfaceClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm">
                  {alert.level === 1 ? <Siren className="w-4 h-4 text-red-600" /> : <AlertTriangle className="w-4 h-4 text-amber-600" />}
                  <span className={meta.colorClass}>{meta.label}</span>
                  <span>·</span>
                  <span>{alert.escalation_state}</span>
                  <span>·</span>
                  <span className="font-mono text-xs">{alert.rule_id}</span>
                  {alert.is_drill && <span className="font-mono text-xs underline">DIỄN TẬP</span>}
                </div>
                <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {formatCountdownSec(alert.ack_deadline_at, nowMs)}
                  </span>
                  <span>{getAlertStateLabel(alert.state)}</span>
                </div>
              </div>

              <p className="text-sm text-slate-800 dark:text-slate-100">{alert.explanation_vi}</p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {alert.state !== 'ACKNOWLEDGED' && alert.state !== 'VERIFIED' && alert.state !== 'CLOSED' && (
                  <FeatureActionGuard featureCode="ALT-04" getFeatureState={getFeatureState}>
                    {({ disabled }) => (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => handleQuickAck(alert)}
                        className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
                      >
                        Tiếp nhận ngay (1 chạm)
                      </button>
                    )}
                  </FeatureActionGuard>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate('SCR-04', alert.id)}
                  className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Chi tiết & Xác minh
                </button>

                {alert.level !== 1 && alert.state !== 'CLOSED' && (
                  <FeatureActionGuard featureCode="ALT-09" getFeatureState={getFeatureState}>
                    {({ disabled }) => (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSnooze(alert)}
                        className="min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <PauseCircle className="w-4 h-4" />
                        Tạm hoãn 5p
                      </button>
                    )}
                  </FeatureActionGuard>
                )}

                {alert.level === 1 && (
                  <button
                    type="button"
                    onClick={() => onNavigate('SCR-05', alert.id)}
                    className="min-h-[44px] px-3 py-2 rounded-lg border border-red-400 text-red-700 dark:text-red-300 text-xs font-semibold"
                  >
                    Màn hình báo động (SCR-05)
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const AlertDetailVerifyScreen: React.FC<OpsProps> = ({
  currentUser,
  selectedId,
  onNavigate,
  getFeatureState,
  onToast,
  refreshTrigger,
}) => {
  const [alert, setAlert] = useState<AlertRecord | null>(null);
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [evidence, setEvidence] = useState<EvidenceRecord | null>(null);
  const [watermark, setWatermark] = useState<string>('');
  const [verifyResult, setVerifyResult] = useState<VerifyResult>('CONFIRMED');
  const [reasonCode, setReasonCode] = useState('INCIDENT_VERIFIED_CLIP');
  const [actionNote, setActionNote] = useState('');

  const loadData = async () => {
    try {
      const list = await apiClient.callForFeature<{ items: AlertRecord[] }>('ALT-01', 'GET', '/alerts');
      const target = list.items?.find((a) => a.id === selectedId) || list.items?.[0];
      if (!target) return;
      setAlert(target);
      if (target.event_id) {
        const evRes = await apiClient.callForFeature<{ item: EventRecord }>('EVT-02', 'GET', `/events/${target.event_id}`).catch(() => null);
        if (evRes?.item) {
          setEvent(evRes.item);
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedId, refreshTrigger]);

  const handleOpenEvidence = async () => {
    if (!event?.evidence_id) return;
    try {
      const res = await apiClient.callForFeature<{ item: EvidenceRecord; watermark_text: string }>(
        'VER-02',
        'GET',
        `/evidence/${event.evidence_id}/stream`
      );
      setEvidence(res.item);
      setWatermark(res.watermark_text || `${currentUser.full_name} · ${formatDateTimeVN(new Date())}`);
      loadData();
      onToast('Đã mở clip bằng chứng có hình mờ động & ghi nhật ký truy cập');
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  const handleVerify = async () => {
    if (!alert) return;
    try {
      await apiClient.callForFeature(
        'VER-05',
        'POST',
        `/alerts/${alert.id}/verify`,
        { verify_result: verifyResult, reason_code: reasonCode, note: actionNote },
        true
      );
      onToast(`Đã xác minh cảnh báo: ${verifyResult}`);
      loadData();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  const handleCreateCase = async () => {
    if (!alert) return;
    try {
      const res = await apiClient.callForFeature<{ item: CaseRecord }>(
        'CASE-01',
        'POST',
        '/cases',
        {
          title: `Vụ việc từ cảnh báo ${alert.id} (${alert.rule_id})`,
          zone_id: alert.zone_id,
          alert_id: alert.id,
          event_id: alert.event_id,
        }
      );
      onToast(`Đã tạo hồ sơ vụ việc ${res.item.id}`);
      onNavigate('SCR-08', res.item.id);
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  const handleRequestDownload = async () => {
    if (!evidence) return;
    try {
      await apiClient.callForFeature('EVD-05', 'POST', `/evidence/${evidence.id}/download-requests`, {
        reason: 'Lưu hồ sơ xác minh vụ việc',
      });
      onToast('Đã gửi yêu cầu tải clip (Cần người thứ hai duyệt tại SCR-26/SCR-34)');
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  if (!alert) {
    return <div className="p-8 text-sm text-slate-500">Đang tải chi tiết cảnh báo...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold">Chi tiết Cảnh báo & Xác minh (SCR-04)</h2>
          <p className="text-xs text-slate-500 font-mono">
            {alert.id} · {getAlertLevelMeta(alert.level).label} · {getAlertStateLabel(alert.state)} · {formatDateTimeVN(alert.created_at)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('SCR-03')}
          className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
        >
          ← Quay lại Trung tâm cảnh báo
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Evidence player with dynamic watermark */}
        <div className="lg:col-span-7 space-y-4">
          {evidence ? (
            <DynamicWatermarkFrame
              imageSrc={evidence.preview_image}
              alt="Bằng chứng clip 30 giây đã che riêng tư"
              watermarkText={watermark}
              isMock={evidence.is_mock}
            />
          ) : (
            <div className="aspect-video rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 flex flex-col items-center justify-center p-6 text-center space-y-3">
              <Eye className="w-8 h-8 text-slate-400" />
              <div className="text-sm font-medium">Bắt buộc mở xem bằng chứng trước khi xác minh CONFIRMED hoặc FALSE_POSITIVE</div>
              <button
                type="button"
                onClick={handleOpenEvidence}
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold"
              >
                Mở clip bằng chứng (10s trước + 20s sau)
              </button>
            </div>
          )}

          {evidence && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-xs">
              <div className="font-mono text-slate-600 dark:text-slate-300">
                SHA-256: {evidence.sha256_hash.slice(0, 24)}… · {evidence.audio_stripped ? 'Đã cắt audio' : 'Có audio'}
              </div>
              <button
                type="button"
                onClick={handleRequestDownload}
                className="min-h-[36px] px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Yêu cầu tải clip (Cần người thứ hai duyệt)
              </button>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <h3 className="text-sm font-bold">Giải thích từ Risk Engine (Ngôn ngữ trung tính)</h3>
            <p className="text-sm text-slate-700 dark:text-slate-200">{alert.explanation_vi}</p>
            <div className="text-xs text-slate-500 font-mono">
              Quy tắc: {alert.rule_id} · Tín hiệu: {event?.signal_types.join(', ') || '—'} · Mô hình: {event?.model_version || '—'}
            </div>
          </div>
        </div>

        {/* Right: 3-tap verification & actions */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h3 className="text-base font-bold">Xác minh trong tối đa 3 thao tác (VER-05)</h3>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                1. Chọn kết quả xác minh
              </label>
              <select
                value={verifyResult}
                onChange={(e) => setVerifyResult(e.target.value as VerifyResult)}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
              >
                <option value="CONFIRMED">CONFIRMED — Xác nhận có sự việc cần xử lý</option>
                <option value="FALSE_POSITIVE">FALSE_POSITIVE — Báo nhầm</option>
                <option value="INCONCLUSIVE">INCONCLUSIVE — Chưa đủ cơ sở kết luận</option>
                <option value="NEED_ONSITE_CHECK">NEED_ONSITE_CHECK — Cần kiểm tra trực tiếp</option>
                <option value="DUPLICATE">DUPLICATE — Trùng lặp cảnh báo khác</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                2. Mã lý do (VER-06)
              </label>
              <select
                value={reasonCode}
                onChange={(e) => setReasonCode(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
              >
                <option value="INCIDENT_VERIFIED_CLIP">Xác nhận qua clip bằng chứng</option>
                <option value="PLAYFUL_INTERACTION">Tương tác đùa giỡn (Báo nhầm)</option>
                <option value="CROWD_PASSING">Di chuyển thông thường lúc chuyển tiết</option>
                <option value="ONSITE_STAFF_DISPATCHED">Đã cử nhân sự tới kiểm tra trực tiếp</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Ghi nhận hành động (VER-07)
              </label>
              <textarea
                rows={2}
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder="Ghi ngắn hành động đã triển khai tại hiện trường..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-sm"
              />
            </div>

            <FeatureActionGuard featureCode="VER-05" getFeatureState={getFeatureState}>
              {({ disabled }) => (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={handleVerify}
                  className="w-full min-h-[48px] rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-50"
                >
                  3. Xác nhận kết quả xác minh
                </button>
              )}
            </FeatureActionGuard>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCreateCase}
                className="flex-1 min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <FilePlus2 className="w-4 h-4" />
                Lập hồ sơ vụ việc
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <h4 className="text-xs font-bold text-slate-500">Nhật ký thông báo & xử lý (ALT-10)</h4>
            <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
              {alert.actions.map((act) => (
                <div key={act.id} className="border-b border-slate-100 dark:border-slate-800 pb-1.5">
                  <div className="font-semibold">{act.actor_name} · {act.action}</div>
                  <div className="text-slate-500">{act.note} · {formatDateTimeVN(act.created_at)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const FullscreenAlarmScreen: React.FC<OpsProps> = ({ selectedId, onNavigate, onToast, refreshTrigger }) => {
  const [alert, setAlert] = useState<AlertRecord | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    apiClient.callForFeature<{ items: AlertRecord[] }>('ALT-01', 'GET', '/alerts').then((r) => {
      const found = r.items.find((a) => a.id === selectedId) || r.items.find((a) => a.level === 1 || a.state === 'ESCALATION_EXHAUSTED') || r.items[0];
      setAlert(found || null);
    }).catch(() => {});
  }, [selectedId, refreshTrigger]);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!alert || alert.state === 'ACKNOWLEDGED' || alert.state === 'CLOSED') return;
    playAlertTone(1);
    const repeat = setInterval(() => playAlertTone(1), 5000);
    return () => clearInterval(repeat);
  }, [alert?.id, alert?.state]);

  const handleAck = async () => {
    if (!alert) return;
    try {
      await apiClient.callForFeature('ALT-04', 'POST', `/alerts/${alert.id}/ack`, {}, true);
      onToast('Đã tiếp nhận báo động khẩn cấp Mức 1');
      onNavigate('SCR-04', alert.id);
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  if (!alert) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
        <CheckCircle2 className="w-10 h-10 mx-auto text-slate-400" />
        <h2 className="text-lg font-bold">Không có báo động Mức 1 đang chờ tiếp nhận</h2>
        <button type="button" onClick={() => onNavigate('SCR-02')} className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold">
          Về Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border-2 border-red-600 bg-red-950 text-white p-6 md:p-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Siren className="w-10 h-10 text-red-400" />
          <div>
            <div className="text-sm font-mono text-red-300">BÁO ĐỘNG TOÀN MÀN HÌNH (SCR-05)</div>
            <h2 className="text-2xl md:text-4xl font-bold tracking-tight">
              {alert.state === 'ESCALATION_EXHAUSTED' ? 'HẾT DANH SÁCH TRỰC — CẦN TIẾP NHẬN NGAY' : 'CẢNH BÁO MỨC 1 · KHẨN CẤP'}
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={() => playAlertTone(1)}
          className="min-h-[44px] px-4 py-2 rounded-lg bg-red-800 hover:bg-red-700 text-sm font-semibold inline-flex items-center gap-2"
        >
          <Volume2 className="w-4 h-4" />
          Phát lại âm báo
        </button>
      </div>

      <div className="rounded-xl bg-black/30 p-5 space-y-2">
        <div className="text-xl md:text-2xl font-semibold">{alert.explanation_vi}</div>
        <div className="text-sm font-mono text-red-200 tabular-nums">
          Mã: {alert.id} · Leo thang: {alert.escalation_state} · Hạn tiếp nhận: {formatCountdownSec(alert.ack_deadline_at, nowMs)}
        </div>
      </div>

      <div className="flex flex-wrap gap-4">
        <button
          type="button"
          onClick={handleAck}
          className="flex-1 min-h-[56px] px-6 py-3 rounded-xl bg-white text-red-900 text-lg font-bold hover:bg-red-50"
        >
          TIẾP NHẬN NGAY (1 CHẠM)
        </button>
        <button
          type="button"
          onClick={() => onNavigate('SCR-04', alert.id)}
          className="min-h-[56px] px-6 py-3 rounded-xl border border-red-400 text-white text-base font-semibold hover:bg-red-900"
        >
          Mở chi tiết & Bằng chứng
        </button>
      </div>
    </div>
  );
};

export const CasesListScreen: React.FC<OpsProps> = ({ onNavigate, refreshTrigger }) => {
  const [cases, setCases] = useState<CaseRecord[]>([]);

  useEffect(() => {
    apiClient.callForFeature<{ items: CaseRecord[] }>('CASE-02', 'GET', '/cases').then((r) => setCases(r.items || [])).catch(() => {});
  }, [refreshTrigger]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Danh sách Vụ việc (SCR-07)</h2>
          <p className="text-sm text-slate-500">Hồ sơ vụ việc liên kết sự kiện · Nhật ký diễn biến chỉ thêm</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('SCR-09')}
          className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold"
        >
          + Báo sự việc thủ công (SCR-09)
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            <tr>
              <th className="p-3.5">Mã</th>
              <th className="p-3.5">Tiêu đề vụ việc</th>
              <th className="p-3.5">Trạng thái</th>
              <th className="p-3.5">Người phụ trách</th>
              <th className="p-3.5">Cập nhật</th>
              <th className="p-3.5 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {cases.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="p-3.5 font-mono text-xs">{c.id}</td>
                <td className="p-3.5 font-medium">{c.title}</td>
                <td className="p-3.5">{getCaseStateLabel(c.state)}</td>
                <td className="p-3.5 text-slate-600 dark:text-slate-300">{c.assignee_name || 'Chưa phân công'}</td>
                <td className="p-3.5 font-mono text-xs tabular-nums text-slate-500">{formatDateTimeVN(c.updated_at)}</td>
                <td className="p-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => onNavigate('SCR-08', c.id)}
                    className="text-sky-600 dark:text-sky-400 font-semibold hover:underline"
                  >
                    Chi tiết →
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const CaseDetailScreen: React.FC<OpsProps> = ({ selectedId, onNavigate, onToast, refreshTrigger }) => {
  const [item, setItem] = useState<CaseRecord | null>(null);
  const [entryText, setEntryText] = useState('');
  const [finalOutcome, setFinalOutcome] = useState('');

  const loadCase = () => {
    apiClient.callForFeature<{ items: CaseRecord[] }>('CASE-02', 'GET', '/cases').then((r) => {
      const found = r.items.find((x) => x.id === selectedId) || r.items[0];
      setItem(found || null);
    }).catch(() => {});
  };

  useEffect(() => {
    loadCase();
  }, [selectedId, refreshTrigger]);

  const handleAddEntry = async () => {
    if (!item || !entryText.trim()) return;
    try {
      await apiClient.callForFeature('CASE-05', 'POST', `/cases/${item.id}/entries`, { content: entryText });
      setEntryText('');
      onToast('Đã thêm diễn biến (chỉ thêm, không sửa/xóa)');
      loadCase();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  const handleTransition = async (target_state: string) => {
    if (!item) return;
    try {
      await apiClient.callForFeature('CASE-08', 'POST', `/cases/${item.id}/transition`, { target_state, final_outcome: finalOutcome }, true);
      onToast(`Đã chuyển trạng thái vụ việc sang ${target_state}`);
      loadCase();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  if (!item) return <div className="p-6 text-sm text-slate-500">Chưa có hồ sơ vụ việc được chọn.</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <FolderOpen className="w-5 h-5" />
            {item.title}
          </h2>
          <p className="text-xs font-mono text-slate-500">
            {item.id} · Trạng thái: {getCaseStateLabel(item.state)} · Phụ trách: {item.assignee_name || 'Chưa giao'}
          </p>
        </div>
        <button type="button" onClick={() => onNavigate('SCR-07')} className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium">
          ← Danh sách vụ việc
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h3 className="text-base font-bold">Diễn biến xử lý (Bản ghi chỉ thêm · CASE-05)</h3>
          <div className="space-y-3">
            {item.entries.map((ent) => (
              <div key={ent.id} className="rounded-lg border border-slate-100 dark:border-slate-800 p-3 text-sm">
                <div className="text-xs text-slate-500 font-medium">{ent.author_name} · {formatDateTimeVN(ent.created_at)}</div>
                <div className="mt-1">{ent.content}</div>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={entryText}
              onChange={(e) => setEntryText(e.target.value)}
              placeholder="Nhập diễn biến mới..."
              className="flex-1 min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
            />
            <button type="button" onClick={handleAddEntry} className="min-h-[44px] px-4 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold">
              Ghi nhận
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h3 className="text-base font-bold">Đóng / Chuyển trạng thái (CASE-08, 09)</h3>
          <textarea
            rows={2}
            value={finalOutcome}
            onChange={(e) => setFinalOutcome(e.target.value)}
            placeholder="Kết quả xử lý cuối cùng (bắt buộc khi đóng vụ việc)..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => handleTransition('IN_PROGRESS')} className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">
              Đang xử lý
            </button>
            <button type="button" onClick={() => handleTransition('WAITING')} className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">
              Chờ bổ sung
            </button>
            <button type="button" onClick={() => handleTransition('CLOSED')} className="min-h-[40px] px-3 py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-semibold">
              Đóng vụ việc
            </button>
            <button type="button" onClick={() => handleTransition('REOPENED')} className="min-h-[40px] px-3 py-2 rounded-lg border border-amber-400 text-amber-700 dark:text-amber-300 text-xs font-semibold">
              Mở lại vụ việc
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ManualReportScreen: React.FC<OpsProps> = ({ onNavigate, onToast }) => {
  const [title, setTitle] = useState('');
  const [zoneId, setZoneId] = useState('zone-courtyard');
  const [description, setDescription] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiClient.callForFeature<{ item: CaseRecord }>('CASE-12', 'POST', '/manual-reports', {
        title,
        zone_id: zoneId,
        description,
      });
      onToast(`Đã gửi báo cáo sự việc thủ công (${res.item.id})`);
      onNavigate('SCR-08', res.item.id);
    } catch (err) {
      onToast((err as Error).message, true);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
      <h2 className="text-xl font-bold">Báo sự việc thủ công (SCR-09 · CASE-12)</h2>
      <p className="text-sm text-slate-500">Dành cho giáo viên, nhân viên hoặc người trực ghi nhận sự việc không phát sinh từ camera.</p>
      <div>
        <label className="block text-xs font-semibold mb-1">Tiêu đề sự việc</label>
        <input required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" placeholder="Ví dụ: Phát hiện xô xát khu vực cầu thang B" />
      </div>
      <div>
        <label className="block text-xs font-semibold mb-1">Khu vực</label>
        <select value={zoneId} onChange={(e) => setZoneId(e.target.value)} className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
          <option value="zone-courtyard">Sân trường trung tâm</option>
          <option value="zone-corridor-a">Hành lang khu A - Tầng 2</option>
          <option value="zone-gate">Cổng chính & Nhà xe</option>
        </select>
      </div>
      <div>
        <label className="block text-xs font-semibold mb-1">Mô tả khách quan (không nêu định danh nhạy cảm)</label>
        <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm" />
      </div>
      <button type="submit" className="min-h-[44px] px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold">
        Gửi báo cáo & Lập hồ sơ
      </button>
    </form>
  );
};
