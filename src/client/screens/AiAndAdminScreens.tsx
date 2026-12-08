import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  BarChart3,
  CheckSquare,
  Database,
  FileCheck2,
  HardDrive,
  Lock,
  Play,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Tags,
  Users,
} from 'lucide-react';
import type {
  ApprovalRequest,
  AuditHashEntry,
  DrillRecord,
  LabelingItem,
  RoleCode,
  RuleConfig,
  SignalMode,
  SignalType,
  SystemComponentStatus,
  TechnicalIncident,
  UserAccount,
} from '../../shared/types.ts';
import { ROLE_LABELS } from '../../shared/types.ts';
import { apiClient } from '../apiClient.ts';
import { formatDateTimeVN } from '../utils.ts';

interface AdminProps {
  currentUser: UserAccount;
  onNavigate: (screenId: string, contextId?: string) => void;
  onToast: (msg: string, isError?: boolean) => void;
  refreshTrigger: number;
}

// SCR-19 & SCR-20: Labeling queue + missed event report
export const LabelingScreens: React.FC<AdminProps & { mode: 'queue' | 'missed' }> = ({ mode, onToast, refreshTrigger }) => {
  const [queue, setQueue] = useState<LabelingItem[]>([]);
  const [missedDesc, setMissedDesc] = useState('');

  const load = () => {
    apiClient.callForFeature<{ items: LabelingItem[] }>('LBL-01', 'GET', '/labeling/queue').then((r) => setQueue(r.items || [])).catch(() => {});
  };
  useEffect(() => { load(); }, [refreshTrigger]);

  const submitLabel = async (id: string, is_incident: boolean) => {
    try {
      await apiClient.callForFeature('LBL-02', 'POST', `/labeling/events/${id}`, { is_incident, signal: 'VID-08', timestamp_sec: 12 });
      onToast('Đã lưu nhãn đánh giá (hỗ trợ gán nhãn kép độc lập LBL-04)');
      load();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  if (mode === 'missed') {
    return (
      <div className="max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h2 className="text-xl font-bold">Báo sự việc AI bỏ sót (SCR-20 · LBL-06)</h2>
        <textarea rows={3} value={missedDesc} onChange={(e) => setMissedDesc(e.target.value)} placeholder="Mô tả thời điểm và khu vực xảy ra sự việc mà AI chưa phát hiện..." className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm" />
        <button
          type="button"
          onClick={() => apiClient.callForFeature('LBL-06', 'POST', '/labeling/missed-reports', { camera_id: 'cam-01', occurred_at: formatDateTimeVN(new Date()), description: missedDesc }).then(() => { setMissedDesc(''); onToast('Đã ghi nhận báo cáo AI bỏ sót'); }).catch((e) => onToast(e.message, true))}
          className="min-h-[44px] px-5 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold"
        >
          Gửi báo cáo bỏ sót
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold flex items-center gap-2"><Tags className="w-5 h-5" /> Hàng đợi Gán nhãn & Gán nhãn kép (SCR-19 · LBL-01..04)</h2>
      <div className="space-y-3">
        {queue.map((q) => (
          <div key={q.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-mono text-xs text-slate-500">{q.id} · Sự kiện {q.event_id} · Tập {q.dataset_split}</div>
              <div className="font-semibold text-sm mt-1">Dự đoán AI: {q.predicted_signals.join(', ')} (Mức {q.predicted_level})</div>
              <div className="text-xs text-slate-500 mt-1">
                Nhãn A: {q.label_a ? `${q.label_a.is_incident ? 'Có sự việc' : 'Không'} (${q.label_a.annotator_id})` : 'Chưa gán'} ·
                Nhãn B (đối chứng): {q.label_b ? `${q.label_b.is_incident ? 'Có sự việc' : 'Không'} (${q.label_b.annotator_id})` : 'Chờ người thứ hai'}
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => submitLabel(q.id, true)} className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-xs font-semibold">Xác nhận có sự việc</button>
              <button type="button" onClick={() => submitLabel(q.id, false)} className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">Không phải sự việc</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// SCR-21 & SCR-22: Datasets, 13 Go/No-Go Quality Metrics & Replay
export const DatasetsAndReplayScreen: React.FC<AdminProps & { mode: 'metrics' | 'replay' }> = ({ mode, onToast, refreshTrigger }) => {
  const [metrics, setMetrics] = useState<Record<string, unknown> | null>(null);
  const [datasets, setDatasets] = useState<Array<{ name: string; count: number; visible_to_dev: boolean; license: string }>>([]);
  const [replayOut, setReplayOut] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    apiClient.callForFeature<Record<string, unknown>>('REP-08', 'GET', '/metrics/quality').then(setMetrics).catch(() => {});
    apiClient.callForFeature<{ splits: typeof datasets }>('LBL-05', 'GET', '/datasets').then((r) => setDatasets(r.splits || [])).catch(() => {});
  }, [refreshTrigger]);

  const runReplay = async () => {
    try {
      const res = await apiClient.callForFeature<Record<string, unknown>>('LBL-08', 'POST', '/replay', { rule_id: 'R-01' });
      setReplayOut(res);
      onToast('Chạy Replay tái lập thành công');
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  if (mode === 'replay') {
    return (
      <div className="max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h2 className="text-xl font-bold flex items-center gap-2"><Play className="w-5 h-5" /> Replay Quy tắc & Mô hình (SCR-22 · LBL-08, 09)</h2>
        <p className="text-sm text-slate-500">Chạy lại bộ dữ liệu kiểm tra để kiểm chứng quy tắc mới trước khi áp dụng.</p>
        <button type="button" onClick={runReplay} className="min-h-[44px] px-5 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold">
          Chạy Replay bộ R-01..R-15
        </button>
        {replayOut && (
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-4 text-sm font-mono space-y-1">
            <div>Replay ID: {String(replayOut.replay_id)}</div>
            <div>Số sự kiện: {String(replayOut.events_tested)} · Khớp: {String(replayOut.matches)} · Báo nhầm: {String(replayOut.false_positives)}</div>
            <div>Tính tái lập: {replayOut.deterministic ? '100% Tái lập' : 'Không'}</div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2"><Database className="w-5 h-5" /> Bộ dữ liệu & 13 Chỉ tiêu Chất lượng AI Go/No-Go (SCR-21)</h2>
        <p className="text-sm text-slate-500">
          Nguồn: {String(metrics?.data_source ?? '—')} · Cỡ mẫu: {String(metrics?.sample_size ?? 0)} · Kappa: {String(metrics?.cohen_kappa ?? 0)}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {datasets.map((d) => (
          <div key={d.name} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
            <div className="font-bold text-sm">{d.name}</div>
            <div className="text-2xl font-bold tabular-nums">{d.count} mẫu</div>
            <div className="text-xs text-slate-500">{d.license} · {d.visible_to_dev ? 'Lập trình được xem' : 'Tách bạch — Lập trình không được xem'}</div>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            <tr>
              <th className="p-3">Mã</th>
              <th className="p-3">Chỉ tiêu Go/No-Go (Đặc tả 2.6)</th>
              <th className="p-3">Kết quả đo (Kèm CI 95%)</th>
              <th className="p-3">Ngưỡng</th>
              <th className="p-3">Kết luận</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {((metrics?.gonogo_13_indicators as Array<{ code: string; name: string; value: string; target: string; passed: boolean }>) || []).map((row) => (
              <tr key={row.code}>
                <td className="p-3 font-mono text-xs">{row.code}</td>
                <td className="p-3">{row.name}</td>
                <td className="p-3 font-mono text-xs tabular-nums">{row.value}</td>
                <td className="p-3 font-mono text-xs">{row.target}</td>
                <td className="p-3 font-semibold text-emerald-600 dark:text-emerald-400">{row.passed ? 'ĐẠT' : 'KHÔNG ĐẠT'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// SCR-23, SCR-24, SCR-25: AI Models & Signal Modes, Rules, Keywords
export const AiConfigScreens: React.FC<AdminProps & { tab: 'models' | 'rules' | 'keywords' }> = ({ tab, onToast, refreshTrigger }) => {
  const [models, setModels] = useState<Array<{ id: string; name: string; version: string; license: string; status: string }>>([]);
  const [signalModes, setSignalModes] = useState<Record<string, SignalMode>>({});
  const [rules, setRules] = useState<RuleConfig[]>([]);
  const [keywords, setKeywords] = useState<Array<{ id: string; code: string; group: string; label: string; enabled: boolean }>>([]);
  const [confirmSig, setConfirmSig] = useState<{ sig: SignalType; mode: SignalMode } | null>(null);

  useEffect(() => {
    apiClient.callForFeature<{ models: typeof models; signal_modes: Record<string, SignalMode> }>('AI-01', 'GET', '/ai/models')
      .then((r) => { setModels(r.models || []); setSignalModes(r.signal_modes || {}); }).catch(() => {});
    apiClient.callForFeature<{ items: RuleConfig[] }>('RULE-01', 'GET', '/rules').then((r) => setRules(r.items || [])).catch(() => {});
    apiClient.callForFeature<{ items: typeof keywords }>('AI-09', 'GET', '/keywords').then((r) => setKeywords(r.items || [])).catch(() => {});
  }, [refreshTrigger]);

  const proposeModeChange = async () => {
    if (!confirmSig) return;
    try {
      await apiClient.callForFeature('AI-06', 'PUT', `/signals/${confirmSig.sig}/mode`, { mode: confirmSig.mode });
      onToast(`Đã gửi đề xuất chuyển ${confirmSig.sig} → ${confirmSig.mode} (Cần người thứ hai duyệt tại SCR-26)`);
      setConfirmSig(null);
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  if (tab === 'rules') {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold flex items-center gap-2"><Sliders className="w-5 h-5" /> Quy tắc & Ngưỡng Risk Engine (SCR-24 · R-01..R-15)</h2>
        <div className="space-y-3">
          {rules.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm">{r.id} · {r.name}</div>
                <div className="text-xs text-slate-500">{r.description} · Phiên bản {r.version} · Cooldown {r.cooldown_sec}s · Trần tối đa Mức {r.max_level}</div>
              </div>
              <button
                type="button"
                onClick={() => apiClient.callForFeature('RULE-01', 'PUT', '/rules', { rule_id: r.id, threshold: r.threshold, enabled: r.enabled }).then(() => onToast('Đã tạo yêu cầu duyệt 2 người cập nhật quy tắc')).catch((e) => onToast(e.message, true))}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Đề xuất sửa ngưỡng (Loại D)
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'keywords') {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold">Danh mục Từ khóa tiếng Việt — Chỉ SHADOW (SCR-25 · AI-09)</h2>
        <p className="text-sm text-slate-500">Chạy cục bộ, chỉ phát mã từ khóa và độ tin cậy, không lưu transcript. Có công tắc tắt khẩn cấp qua duyệt hai người.</p>
        <div className="space-y-3">
          {keywords.map((k) => (
            <div key={k.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between">
              <div>
                <div className="font-bold text-sm font-mono">{k.code} (Nhóm {k.group})</div>
                <div className="text-xs text-slate-500">{k.label} · Trạng thái: {k.enabled ? 'Đang bật (chỉ SHADOW)' : 'Đã tắt khẩn cấp'}</div>
              </div>
              <button
                type="button"
                onClick={() => apiClient.callForFeature('AI-09', 'PUT', '/keywords', { keyword_id: k.id, enabled: !k.enabled }).then(() => onToast('Đã gửi đề xuất bật/tắt từ khóa (Loại D)')).catch((e) => onToast(e.message, true))}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 dark:text-rose-300 text-xs font-semibold"
              >
                {k.enabled ? 'Công tắc tắt khẩn cấp (Duyệt 2 người)' : 'Đề xuất bật lại'}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold">Mô hình AI & Chế độ tín hiệu (SCR-23 · AI-01..08)</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {models.map((m) => (
          <div key={m.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
            <div className="font-bold text-sm">{m.name}</div>
            <div className="text-xs font-mono text-slate-500">{m.version} · {m.license}</div>
            <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Đang giám sát</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h3 className="text-base font-bold">Bảng chế độ từng loại tín hiệu (Xác nhận hai bước · Duyệt hai người)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(Object.entries(signalModes) as Array<[SignalType, SignalMode]>).map(([sig, mode]) => (
            <div key={sig} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2">
              <div>
                <div className="font-mono text-xs font-bold">{sig}</div>
                <div className="text-xs text-slate-500">{mode}</div>
              </div>
              <select
                value={mode}
                onChange={(e) => setConfirmSig({ sig, mode: e.target.value as SignalMode })}
                className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs px-2 py-1"
              >
                <option value="OFF">OFF</option>
                <option value="SHADOW">SHADOW</option>
                <option value="ALERT_LOW" disabled={sig === 'AUD-06' || sig === 'AUD-07'}>ALERT_LOW</option>
                <option value="ALERT_FULL" disabled={sig === 'AUD-06' || sig === 'AUD-07'}>ALERT_FULL</option>
              </select>
            </div>
          ))}
        </div>
      </div>

      {confirmSig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="max-w-md w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h4 className="text-base font-bold">Xác nhận bước 2: Chuyển chế độ tín hiệu</h4>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Bạn đang đề xuất chuyển <strong>{confirmSig.sig}</strong> sang chế độ <strong>{confirmSig.mode}</strong>. Thao tác loại D yêu cầu người thứ hai phê duyệt.
            </p>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setConfirmSig(null)} className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">Hủy</button>
              <button type="button" onClick={proposeModeChange} className="min-h-[40px] px-4 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-xs font-semibold">Gửi duyệt 2 người</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// SCR-26 & SCR-34: Two-person approvals & Evidence download requests
export const ApprovalsScreen: React.FC<AdminProps & { filterDownloadOnly?: boolean }> = ({
  currentUser,
  filterDownloadOnly = false,
  onToast,
  refreshTrigger,
}) => {
  const [items, setItems] = useState<ApprovalRequest[]>([]);

  const load = () => {
    apiClient.callForFeature<{ items: ApprovalRequest[] }>('EVD-05', 'GET', '/approvals').then((r) => setItems(r.items || [])).catch(() => {});
  };
  useEffect(() => { load(); }, [refreshTrigger]);

  const decide = async (id: string, approved: boolean) => {
    try {
      await apiClient.callForFeature('EVD-05', 'POST', `/approvals/${id}/decision`, { approved, note: approved ? 'Phê duyệt hợp lệ' : 'Từ chối' }, true);
      onToast(approved ? 'Đã phê duyệt thành công' : 'Đã từ chối yêu cầu');
      load();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  const visible = filterDownloadOnly ? items.filter((i) => i.operation_type === 'EVIDENCE_DOWNLOAD') : items;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold flex items-center gap-2">
        <CheckSquare className="w-5 h-5" />
        {filterDownloadOnly ? 'Yêu cầu & Duyệt tải bằng chứng (SCR-34 · EVD-05)' : 'Hộp việc cần duyệt hai người — Thao tác loại D (SCR-26)'}
      </h2>
      <p className="text-sm text-slate-500">Nguyên tắc bắt buộc: Người phê duyệt phải khác người yêu cầu (Kiểm tra tại Backend).</p>

      <div className="space-y-3">
        {visible.map((req) => {
          const isSamePerson = req.requester_id === currentUser.id;
          return (
            <div key={req.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-slate-500">{req.id} · {req.operation_type} · Cần người thứ hai duyệt</span>
                <span className="text-xs font-bold">{req.status}</span>
              </div>
              <div className="text-sm font-medium">{req.summary_vi}</div>
              <div className="text-xs text-slate-500">
                Người yêu cầu: {req.requester_name} ({req.requester_role}) · Lúc {formatDateTimeVN(req.created_at)}
              </div>
              {req.status === 'PENDING' && (
                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => decide(req.id, true)}
                    className="min-h-[40px] px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-semibold"
                  >
                    Phê duyệt (Người thứ hai)
                  </button>
                  <button
                    type="button"
                    onClick={() => decide(req.id, false)}
                    className="min-h-[40px] px-4 py-1.5 rounded-lg border border-rose-300 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                  >
                    Từ chối
                  </button>
                  {isSamePerson && (
                    <span className="text-xs text-amber-600 dark:text-amber-400">
                      Bạn là người tạo yêu cầu này — Backend sẽ chặn nếu tự duyệt (chuyển vai trò khác để duyệt).
                    </span>
                  )}
                </div>
              )}
              {req.approver_name && (
                <div className="text-xs text-slate-500">Người quyết định: {req.approver_name} · {formatDateTimeVN(req.decided_at)}</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// SCR-27, SCR-28, SCR-29: Storage, Watchdog & Technical Incidents
export const SystemOpsScreens: React.FC<AdminProps & { tab: 'storage' | 'health' | 'incidents' }> = ({ tab, onToast, refreshTrigger }) => {
  const [storage, setStorage] = useState<Record<string, unknown> | null>(null);
  const [components, setComponents] = useState<SystemComponentStatus[]>([]);
  const [incidents, setIncidents] = useState<TechnicalIncident[]>([]);

  const load = () => {
    apiClient.callForFeature<Record<string, unknown>>('STORE-02', 'GET', '/storage/usage').then(setStorage).catch(() => {});
    apiClient.callForFeature<{ items: SystemComponentStatus[] }>('SYS-01', 'GET', '/system/components').then((r) => setComponents(r.items || [])).catch(() => {});
    apiClient.callForFeature<{ items: TechnicalIncident[] }>('SYS-03', 'GET', '/system/incidents').then((r) => setIncidents(r.items || [])).catch(() => {});
  };
  useEffect(() => { load(); }, [refreshTrigger]);

  if (tab === 'storage') {
    return (
      <div className="max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h2 className="text-xl font-bold flex items-center gap-2"><HardDrive className="w-5 h-5" /> Chính sách lưu & Dung lượng (SCR-27 · STORE-01..04)</h2>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>Đã dùng: <strong className="tabular-nums">{String(storage?.storage_used_gb ?? 0)} / {String(storage?.storage_total_gb ?? 500)} GB ({String(storage?.used_pct ?? 0)}%)</strong></div>
          <div>Mã hóa đĩa: <strong>{String(storage?.disk_encryption ?? 'LUKS2 AES-256-XTS')}</strong></div>
          <div>Thời hạn lưu clip: <strong>{String(storage?.clip_days ?? 7)} ngày</strong></div>
          <div>Luồng gốc trên đĩa: <strong>{storage?.raw_unmasked_on_disk ? 'CÓ (Cảnh báo)' : 'Không (0 tệp luồng gốc)'}</strong></div>
        </div>
      </div>
    );
  }

  if (tab === 'incidents') {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold flex items-center gap-2"><ShieldAlert className="w-5 h-5" /> Sự cố kỹ thuật — Tách riêng cảnh báo sự cố (SCR-29 · SYS-03)</h2>
        <div className="space-y-3">
          {incidents.map((inc) => (
            <div key={inc.id} className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4">
              <div className="font-bold text-sm">{inc.title}</div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Thành phần: {inc.component_id} · Mức độ: {inc.severity} · Trạng thái: {inc.status} · Phát hiện: {formatDateTimeVN(inc.detected_at)}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2"><Activity className="w-5 h-5" /> Sức khỏe Hệ thống & Watchdog (SCR-28 · SYS-01..09)</h2>
          <p className="text-sm text-slate-500">Giám sát tiến trình, Heartbeat ngoài trường, UPS/NTP & Hạ cấp có kiểm soát</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => apiClient.http.request('POST', '/system/simulate-fault', { fault_type: 'CAMERA_OFFLINE', restore: false }).then(() => { onToast('Đã mô phỏng ngắt CAM-01 (TC-SAF-01)'); load(); })}
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 dark:text-rose-300 text-xs font-semibold"
          >
            Thử ngắt CAM-01
          </button>
          <button
            type="button"
            onClick={() => apiClient.http.request('POST', '/system/simulate-fault', { fault_type: 'CAMERA_OFFLINE', restore: true }).then(() => { onToast('Đã khôi phục CAM-01'); load(); })}
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-emerald-400 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
          >
            Khôi phục CAM-01
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {components.map((c) => (
          <div key={c.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-slate-500">{c.code}</span>
              <span className="text-xs font-bold">{c.status === 'MONITORED' ? 'Đang giám sát' : 'Giám sát suy giảm'}</span>
            </div>
            <div className="font-bold text-sm">{c.name}</div>
            <div className="text-xs text-slate-500 tabular-nums">CPU: {c.cpu_pct}% · RAM: {c.memory_mb} MB · Khởi động lại: {c.restart_count}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

// SCR-30: Drills
export const DrillsScreen: React.FC<AdminProps> = ({ onToast, refreshTrigger }) => {
  const [drills, setDrills] = useState<DrillRecord[]>([]);

  const load = () => {
    apiClient.callForFeature<{ items: DrillRecord[] }>('DRL-01', 'GET', '/drills').then((r) => setDrills(r.items || [])).catch(() => {});
  };
  useEffect(() => { load(); }, [refreshTrigger]);

  const startDrill = async () => {
    try {
      await apiClient.callForFeature('DRL-01', 'POST', '/drills', { title: 'Diễn tập phản ứng nhanh Mức 1 (Có gắn is_drill)', camera_id: 'cam-01', target_level: 1 });
      onToast('Đã kích hoạt kịch bản diễn tập (is_drill = true)');
      load();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Diễn tập Phản ứng nhanh (SCR-30 · DRL-01..05)</h2>
          <p className="text-sm text-slate-500">Mọi bản ghi diễn tập đều gắn nhãn is_drill=true; cảnh báo thật xen vào luôn được ưu tiên.</p>
        </div>
        <button type="button" onClick={startDrill} className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold">
          + Chạy diễn tập mới (F8)
        </button>
      </div>

      <div className="space-y-3">
        {drills.map((d) => (
          <div key={d.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm">{d.title}</div>
              <span className="font-mono text-xs">is_drill=true · {d.status}</span>
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              Độ trễ thông báo: {d.notified_ms ?? '—'} ms · Tiếp nhận: {d.acknowledged_ms ?? '—'} ms · Bắt đầu: {formatDateTimeVN(d.started_at)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// SCR-31: Reports & Statistics (Always includes time range & scope; NEVER ranks individuals/classes)
export const ReportsScreen: React.FC<AdminProps> = ({ refreshTrigger }) => {
  const [report, setReport] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    apiClient.callForFeature<Record<string, unknown>>('REP-01', 'GET', '/reports/operational-summary').then(setReport).catch(() => {});
  }, [refreshTrigger]);

  const scope = report?.data_scope as string | undefined;
  const range = report?.time_range as { from?: string; to?: string } | undefined;
  const summary = report?.summary as { total_events?: number; total_alerts?: number; total_cases?: number; median_ack_sec?: number } | undefined;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2"><BarChart3 className="w-5 h-5" /> Báo cáo & Thống kê (SCR-31 · REP-01..11)</h2>
        <p className="text-sm text-slate-500">
          Khoảng thời gian: <span className="font-mono">{formatDateTimeVN(range?.from)} → {formatDateTimeVN(range?.to)}</span>
        </p>
        <p className="text-xs text-slate-500">Phạm vi dữ liệu: {scope || '—'} · Tuyệt đối không xếp hạng cá nhân hay lớp học.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Tổng sự kiện</div>
          <div className="text-2xl font-bold tabular-nums mt-1">{summary?.total_events ?? 0}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Tổng cảnh báo</div>
          <div className="text-2xl font-bold tabular-nums mt-1">{summary?.total_alerts ?? 0}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Tổng vụ việc</div>
          <div className="text-2xl font-bold tabular-nums mt-1">{summary?.total_cases ?? 0}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Trung vị tiếp nhận</div>
          <div className="text-2xl font-bold tabular-nums mt-1">{summary?.median_ack_sec ?? 0} giây</div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h3 className="text-base font-bold mb-3">Phân bố theo Khu vực công cộng (Điểm nóng REP-07)</h3>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
          {((report?.by_zone as Array<{ zone_id: string; zone_name: string; alert_count: number; event_count: number }>) || []).map((z) => (
            <div key={z.zone_id} className="py-2.5 flex items-center justify-between">
              <span className="font-medium">{z.zone_name}</span>
              <span className="font-mono text-xs tabular-nums">{z.event_count} sự kiện · {z.alert_count} cảnh báo</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// SCR-32: Users, Roles, RBAC & Session Revocation
export const UsersRolesScreen: React.FC<AdminProps> = ({ onToast, refreshTrigger }) => {
  const [users, setUsers] = useState<UserAccount[]>([]);

  const load = () => {
    apiClient.callForFeature<{ items: UserAccount[] }>('USER-01', 'GET', '/users').then((r) => setUsers(r.items || [])).catch(() => {});
  };
  useEffect(() => { load(); }, [refreshTrigger]);

  const revoke = async (id: string) => {
    try {
      await apiClient.callForFeature('USER-05', 'POST', `/users/${id}/sessions/revoke`, {});
      onToast('Đã thu hồi phiên làm việc (hiệu lực tức thì <= 60 giây)');
      load();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold flex items-center gap-2"><Users className="w-5 h-5" /> Người dùng, Vai trò (R1–R7) & Thu hồi phiên (SCR-32)</h2>
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            <tr>
              <th className="p-3.5">Họ tên</th>
              <th className="p-3.5">Email</th>
              <th className="p-3.5">Vai trò</th>
              <th className="p-3.5">Phiên</th>
              <th className="p-3.5 text-right">Hành động</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="p-3.5 font-medium">{u.full_name}</td>
                <td className="p-3.5 font-mono text-xs">{u.email}</td>
                <td className="p-3.5">{u.role} · {ROLE_LABELS[u.role as RoleCode]}</td>
                <td className="p-3.5 font-mono text-xs tabular-nums">v{u.session_version}</td>
                <td className="p-3.5 text-right">
                  <button type="button" onClick={() => revoke(u.id)} className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline">
                    Thu hồi phiên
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

// SCR-33: Hash-chained Audit Log & Evidence Access Log
export const AuditLogScreen: React.FC<AdminProps> = ({ refreshTrigger }) => {
  const [logs, setLogs] = useState<AuditHashEntry[]>([]);
  const [integrity, setIntegrity] = useState<{ valid: boolean; total: number; broken_at_seq: number | null } | null>(null);

  useEffect(() => {
    apiClient.callForFeature<{ items: AuditHashEntry[]; integrity: typeof integrity }>('SYS-05', 'GET', '/audit-log')
      .then((r) => { setLogs(r.items || []); setIntegrity(r.integrity); }).catch(() => {});
  }, [refreshTrigger]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2"><FileCheck2 className="w-5 h-5" /> Nhật ký Kiểm toán Chuỗi băm SHA-256 (SCR-33 · SYS-05, EVD-03)</h2>
          <p className="text-sm text-slate-500">Bản ghi chỉ thêm; phát hiện 100% hành vi sửa xóa bất hợp pháp</p>
        </div>
        {integrity && (
          <div className={`px-3 py-1.5 rounded-lg text-xs font-bold ${integrity.valid ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' : 'bg-red-50 text-red-700'}`}>
            Toàn vẹn chuỗi băm: {integrity.valid ? `HỢP LỆ (${integrity.total} bản ghi)` : `BỊ SỬA TẠI #${integrity.broken_at_seq}`}
          </div>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-xs text-left font-mono">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="p-3">#</th>
              <th className="p-3">Thời gian (+07:00)</th>
              <th className="p-3">Tác nhân</th>
              <th className="p-3">Hành động</th>
              <th className="p-3">Mã băm SHA-256</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {logs.slice(0, 25).map((l) => (
              <tr key={l.id}>
                <td className="p-3 tabular-nums">{l.seq}</td>
                <td className="p-3 tabular-nums">{formatDateTimeVN(l.timestamp)}</td>
                <td className="p-3">{l.actor_id} ({l.actor_role})</td>
                <td className="p-3">{l.action} → {l.target}</td>
                <td className="p-3 text-slate-500">{l.entry_hash.slice(0, 20)}…</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// SCR-36: Error pages (403, 404, Maintenance, Disconnected)
export const ErrorStatesScreen: React.FC<{ onNavigate: (screenId: string) => void }> = ({ onNavigate }) => {
  const [view, setView] = useState<'403' | '404' | 'MAINTENANCE' | 'OFFLINE'>('403');
  const copy = {
    '403': { title: '403 · Không đủ quyền truy cập', desc: 'Vai trò hiện tại không được phép thực hiện thao tác này theo ma trận phân quyền Đặc tả 9.2.', action: 'Quay về Dashboard' },
    '404': { title: '404 · Chức năng hoặc trang không khả dụng', desc: 'Mã chức năng đang ở trạng thái Đang phát triển hoặc chưa được mở trên môi trường hiện tại.', action: 'Xem Sổ trạng thái chức năng' },
    'MAINTENANCE': { title: 'Hệ thống đang bảo trì theo lịch', desc: 'Cửa sổ bảo trì tối đa 5 phút đang diễn ra. Áp dụng quy trình thủ công tại phòng trực (OPS-15).', action: 'Thử tải lại' },
    'OFFLINE': { title: 'Mất kết nối thời gian thực', desc: 'Không hiển thị dữ liệu cũ như thể đang trực tiếp. Mọi trạng thái camera và khu vực được coi là Không rõ.', action: 'Kiểm tra kết nối' },
  }[view];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Trang lỗi & Trạng thái suy giảm chuẩn (SCR-36)</h2>
        <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(['403', '404', 'MAINTENANCE', 'OFFLINE'] as const).map((v) => (
            <button key={v} type="button" onClick={() => setView(v)} className={`px-3 py-1.5 text-xs font-semibold rounded-md ${view === v ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}>
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3 max-w-xl mx-auto">
        {view === '403' ? <Lock className="w-8 h-8 mx-auto text-rose-500" /> : view === 'MAINTENANCE' ? <RefreshCw className="w-8 h-8 mx-auto text-amber-500" /> : <AlertOctagon className="w-8 h-8 mx-auto text-slate-500" />}
        <h3 className="text-lg font-bold">{copy.title}</h3>
        <p className="text-sm text-slate-500">{copy.desc}</p>
        <button type="button" onClick={() => onNavigate(view === '404' ? 'SCR-35' : 'SCR-02')} className="min-h-[44px] px-5 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold">
          {copy.action}
        </button>
      </div>
    </div>
  );
};
