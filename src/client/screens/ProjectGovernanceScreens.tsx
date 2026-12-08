import React, { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Code2, Layers, Palette, Server, ShieldCheck } from 'lucide-react';
import {
  DEV_WORK_PACKAGES,
  GO_LIVE_CHECKLIST,
  OPS_DELIVERABLES,
  OPS_RUNBOOKS,
  PROTOTYPE_FLOWS,
  QA_DELIVERABLES,
  SCREENS,
} from '../../shared/registry.ts';
import type {
  FeaturePhase,
  FeatureStatus,
  FeatureStatusDocument,
  RuntimeEnvironment,
} from '../../shared/types.ts';
import { FEATURE_STATUS_LABELS } from '../../shared/types.ts';
import { apiClient } from '../apiClient.ts';
import { formatDateTimeVN } from '../utils.ts';

interface GovProps {
  featureStatus: FeatureStatusDocument | null;
  onReloadFeatureStatus: () => void;
  onNavigate: (screenId: string) => void;
  onToast: (msg: string, isError?: boolean) => void;
}

export const FeatureRegistryAndGovernanceScreen: React.FC<GovProps> = ({
  featureStatus,
  onReloadFeatureStatus,
  onNavigate,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<'registry' | 'teams' | 'ops'>('registry');
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [phaseFilter, setPhaseFilter] = useState<'ALL' | FeaturePhase>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | FeatureStatus>('ALL');

  const features = featureStatus?.features ?? [];
  const groups = useMemo(() => ['ALL', ...Array.from(new Set(features.map((f) => f.group)))], [features]);

  const counts = useMemo(() => {
    const map: Record<FeatureStatus, number> = {
      DEVELOPING: 0,
      READY_FOR_TEST: 0,
      ACCEPTED: 0,
      LIVE: 0,
      LOCKED: 0,
    };
    for (const f of features) map[f.status] = (map[f.status] || 0) + 1;
    return map;
  }, [features]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return features.filter((f) => {
      if (groupFilter !== 'ALL' && f.group !== groupFilter) return false;
      if (phaseFilter !== 'ALL' && f.phase !== phaseFilter) return false;
      if (statusFilter !== 'ALL' && f.status !== statusFilter) return false;
      if (q && !`${f.code} ${f.name} ${f.screen} ${f.wp}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [features, groupFilter, phaseFilter, statusFilter, search]);

  const updateEnvironment = async (environment: RuntimeEnvironment) => {
    try {
      await apiClient.http.request('PUT', '/feature-status', { environment });
      onToast(`Đã chuyển môi trường Sổ đăng ký sang ${environment}`);
      onReloadFeatureStatus();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  const resetAllStatus = async (reset_all_status: FeatureStatus) => {
    try {
      await apiClient.http.request('PUT', '/feature-status', { reset_all_status });
      onToast(`Đã cập nhật toàn bộ 182 chức năng sang trạng thái ${FEATURE_STATUS_LABELS[reset_all_status]}`);
      onReloadFeatureStatus();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  const transitionSingle = async (code: string, nextStatus: FeatureStatus) => {
    try {
      await apiClient.http.request('PUT', '/feature-status', {
        updates: [{ code, status: nextStatus, note: `Cập nhật bởi QLDA trên SCR-35` }],
      });
      onToast(`Đã chuyển ${code} → ${FEATURE_STATUS_LABELS[nextStatus]}`);
      onReloadFeatureStatus();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold">Sổ Đăng Ký 182 Chức Năng & Điều Phối 4 Đội (SCR-35)</h2>
          <p className="text-xs font-mono text-slate-500">
            Build: {featureStatus?.build ?? '—'} · Môi trường: {featureStatus?.environment ?? 'PILOT'} · Cập nhật: {formatDateTimeVN(featureStatus?.generated_at)}
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button type="button" onClick={() => setActiveTab('registry')} className={`px-3 py-1.5 text-xs font-semibold rounded-md ${activeTab === 'registry' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}>
            182 Chức năng ({features.length})
          </button>
          <button type="button" onClick={() => setActiveTab('teams')} className={`px-3 py-1.5 text-xs font-semibold rounded-md ${activeTab === 'teams' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}>
            Hồ sơ 4 Đội & 37 Màn hình
          </button>
          <button type="button" onClick={() => setActiveTab('ops')} className={`px-3 py-1.5 text-xs font-semibold rounded-md ${activeTab === 'ops' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}>
            Checklist Go-Live & 11 Runbook
          </button>
        </div>
      </div>

      {activeTab === 'registry' && (
        <div className="space-y-5">
          {/* QLDA Environment & State Switcher */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-bold">Điều khiển Sổ đăng ký QLDA (feature-status.json)</div>
              <div className="text-xs text-slate-500">
                Giao diện và Backend cùng đọc tệp này. Chuyển môi trường hoặc trạng thái để kiểm thử đủ 5 hành vi (TC-UI-03, TC-UI-04).
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(['TEST-1', 'TEST-2', 'STAGING', 'PILOT'] as RuntimeEnvironment[]).map((env) => (
                <button
                  key={env}
                  type="button"
                  onClick={() => updateEnvironment(env)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border ${
                    featureStatus?.environment === env
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-600 dark:border-sky-600'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {env}
                </button>
              ))}
              <button
                type="button"
                onClick={() => resetAllStatus('DEVELOPING')}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-amber-400 text-amber-700 dark:text-amber-300 text-xs font-semibold"
              >
                Đặt mặc định M0 (100% Đang phát triển)
              </button>
              <button
                type="button"
                onClick={() => resetAllStatus('LIVE')}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-emerald-400 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
              >
                Mở bản tích hợp hoàn chỉnh (LIVE)
              </button>
            </div>
          </div>

          {/* Summary KPI strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 tabular-nums">
            {(Object.entries(counts) as Array<[FeatureStatus, number]>).map(([st, cnt]) => (
              <div key={st} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                <div className="text-xs text-slate-500">{FEATURE_STATUS_LABELS[st]}</div>
                <div className="text-2xl font-bold mt-1">{cnt}</div>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã (VD: ALT-04, R-01, SCR-04, WP-DEV-09)..."
              className="flex-1 min-w-[220px] min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
            />
            <select value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs">
              {groups.map((g) => <option key={g} value={g}>{g === 'ALL' ? 'Tất cả 12 nhóm' : g}</option>)}
            </select>
            <select value={phaseFilter} onChange={(e) => setPhaseFilter(e.target.value as 'ALL' | FeaturePhase)} className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs">
              <option value="ALL">Mọi giai đoạn (182)</option>
              <option value="GĐ0">GĐ0 (95)</option>
              <option value="MVP">MVP (60)</option>
              <option value="P1">P1 (27)</option>
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'ALL' | FeatureStatus)} className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs">
              <option value="ALL">Mọi trạng thái</option>
              <option value="DEVELOPING">Đang phát triển</option>
              <option value="READY_FOR_TEST">Sẵn sàng thử</option>
              <option value="ACCEPTED">Đã nghiệm thu</option>
              <option value="LIVE">Đang vận hành</option>
              <option value="LOCKED">Tạm khóa</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="p-3">Mã</th>
                  <th className="p-3">Tên chức năng</th>
                  <th className="p-3">Nhóm</th>
                  <th className="p-3">GĐ / Mốc</th>
                  <th className="p-3">Màn hình</th>
                  <th className="p-3">Gói Dev</th>
                  <th className="p-3">QA / Ops</th>
                  <th className="p-3">Trạng thái</th>
                  <th className="p-3">Chuyển trạng thái (Không nhảy cóc)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((f) => {
                  const firstScreen = f.screen.split(',')[0].trim();
                  return (
                    <tr key={f.code} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="p-3 font-mono font-bold">{f.code}</td>
                      <td className="p-3 font-medium text-sm">{f.name}</td>
                      <td className="p-3 text-slate-500">{f.group}</td>
                      <td className="p-3 font-mono">{f.phase} · {f.milestone}</td>
                      <td className="p-3">
                        <button type="button" onClick={() => onNavigate(firstScreen)} className="font-mono text-sky-600 dark:text-sky-400 hover:underline">
                          {f.screen}
                        </button>
                      </td>
                      <td className="p-3 font-mono">{f.wp}</td>
                      <td className="p-3 font-mono text-slate-500">{f.tst} / {f.ops}</td>
                      <td className="p-3 font-semibold">{FEATURE_STATUS_LABELS[f.status]}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {f.status === 'DEVELOPING' && (
                            <button type="button" onClick={() => transitionSingle(f.code, 'READY_FOR_TEST')} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
                              → Sẵn sàng thử
                            </button>
                          )}
                          {f.status === 'READY_FOR_TEST' && (
                            <button type="button" onClick={() => transitionSingle(f.code, 'ACCEPTED')} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
                              → Đã nghiệm thu
                            </button>
                          )}
                          {f.status === 'ACCEPTED' && (
                            <button type="button" onClick={() => transitionSingle(f.code, 'LIVE')} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
                              → Đang vận hành
                            </button>
                          )}
                          {f.status !== 'LOCKED' ? (
                            <button type="button" onClick={() => transitionSingle(f.code, 'LOCKED')} className="px-2 py-1 rounded border border-rose-300 text-rose-600">
                              Tạm khóa
                            </button>
                          ) : (
                            <button type="button" onClick={() => transitionSingle(f.code, 'LIVE')} className="px-2 py-1 rounded border border-emerald-400 text-emerald-700">
                              Mở khóa
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'teams' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
              <div className="flex items-center gap-2 font-bold text-sm"><Palette className="w-4 h-4 text-sky-600" /> Đội Thiết kế (Hồ sơ 01)</div>
              <div className="text-2xl font-bold tabular-nums">37 / 37 màn hình</div>
              <div className="text-xs text-slate-500">11 đầu ra DES-01..11 · 8 luồng F1..F8 · WCAG 2.1 AA</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
              <div className="flex items-center gap-2 font-bold text-sm"><Code2 className="w-4 h-4 text-emerald-600" /> Đội Lập trình (Hồ sơ 02)</div>
              <div className="text-2xl font-bold tabular-nums">26 / 26 gói WP-DEV</div>
              <div className="text-xs text-slate-500">OpenAPI v1.0 · Risk Engine R-01..R-15 · SSE · SHA-256</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
              <div className="flex items-center gap-2 font-bold text-sm"><ClipboardCheck className="w-4 h-4 text-indigo-600" /> Đội Kiểm thử (Hồ sơ 03)</div>
              <div className="text-2xl font-bold tabular-nums">16 / 16 gói TST</div>
              <div className="text-xs text-slate-500">182/182 truy vết · 13 chỉ tiêu Go/No-Go · 0 lỗi S1/S2</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
              <div className="flex items-center gap-2 font-bold text-sm"><Server className="w-4 h-4 text-amber-600" /> Đội Triển khai (Hồ sơ 04)</div>
              <div className="text-2xl font-bold tabular-nums">16 / 16 gói OPS</div>
              <div className="text-xs text-slate-500">Checklist go-live 12/12 · 11 Runbook · 5 nhóm đào tạo</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-bold text-base flex items-center gap-2"><Layers className="w-4 h-4" /> Danh mục 37 Màn hình Bắt buộc (Click để mở trực tiếp)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-96 overflow-y-auto text-xs">
                {SCREENS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onNavigate(s.id)}
                    className="text-left rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <div className="font-mono font-bold text-sky-600 dark:text-sky-400">{s.id} ({s.batch})</div>
                    <div className="font-medium mt-0.5">{s.title}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-bold text-base">8 Luồng Prototype Chính (F1–F8)</h3>
              <div className="space-y-2 text-xs">
                {PROTOTYPE_FLOWS.map((f) => (
                  <div key={f.id} className="rounded-lg border border-slate-100 dark:border-slate-800 p-2.5 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold">{f.id}:</span> {f.name}
                    </div>
                    <button type="button" onClick={() => onNavigate(f.screens[0])} className="text-sky-600 font-semibold whitespace-nowrap">
                      Chạy luồng →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
              <h3 className="font-bold text-base">26 Gói việc Đội Lập trình (WP-DEV-01..26)</h3>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {DEV_WORK_PACKAGES.map((wp) => (
                  <div key={wp.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold">{wp.id}</span> ({wp.phase}) · {wp.name}
                      <div className="text-slate-500">{wp.acceptance}</div>
                    </div>
                    <span className="font-semibold text-emerald-600 shrink-0">HOÀN THÀNH</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
              <h3 className="font-bold text-base">16 Đầu ra Kiểm thử (TST-01..16)</h3>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {QA_DELIVERABLES.map((t) => (
                  <div key={t.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold">{t.id}</span> ({t.gate}) · {t.name}
                      <div className="text-slate-500">{t.scope}</div>
                    </div>
                    <span className="font-semibold text-emerald-600 shrink-0">ĐẠT</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'ops' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-bold text-base flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-600" /> Checklist Go-Live PILOT (12 / 12 Đạt)</h3>
              <div className="space-y-2 text-xs">
                {GO_LIVE_CHECKLIST.map((item) => (
                  <div key={item.id} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item.id}. {item.title}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
              <h3 className="font-bold text-base">16 Đầu ra Đội Triển khai (OPS-01..16)</h3>
              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {OPS_DELIVERABLES.map((o) => (
                  <div key={o.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold">{o.id}</span> ({o.milestone}) · {o.name}
                      <div className="text-slate-500">{o.scope}</div>
                    </div>
                    <span className="font-semibold text-emerald-600 shrink-0">ĐẠT</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="font-bold text-base">11 Runbook Vận hành Bắt buộc (Hồ sơ 04 mục 6)</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {OPS_RUNBOOKS.map((rb) => (
                <div key={rb.id} className="rounded-lg border border-slate-100 dark:border-slate-800 p-3 space-y-1">
                  <div className="font-bold">{rb.id} · {rb.title}</div>
                  <div><strong>Dấu hiệu:</strong> {rb.symptom}</div>
                  <div><strong>Kiểm tra:</strong> {rb.check}</div>
                  <div><strong>Xử lý:</strong> {rb.action}</div>
                  <div className="text-slate-500">Phụ trách: {rb.owner} · Leo thang: {rb.escalate}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
