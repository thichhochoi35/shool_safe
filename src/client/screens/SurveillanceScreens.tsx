import React, { useEffect, useState } from 'react';
import { Camera, Check, Clock, Eye, Layers, Shield, Video } from 'lucide-react';
import type {
  CameraRecord,
  EventRecord,
  SignalType,
  UserAccount,
  ZoneRecord,
} from '../../shared/types.ts';
import { apiClient } from '../apiClient.ts';
import { DynamicWatermarkFrame } from '../components/ScreenShell.tsx';
import { formatDateTimeVN, getCameraStateLabel, getZoneStateLabel } from '../utils.ts';

interface SurvProps {
  currentUser: UserAccount;
  sseDisconnected: boolean;
  selectedId?: string;
  onNavigate: (screenId: string, contextId?: string) => void;
  onToast: (msg: string, isError?: boolean) => void;
  refreshTrigger: number;
}

export const CameraListScreen: React.FC<SurvProps> = ({ sseDisconnected, onNavigate, refreshTrigger }) => {
  const [cameras, setCameras] = useState<CameraRecord[]>([]);

  useEffect(() => {
    apiClient.callForFeature<{ items: CameraRecord[] }>('CAM-01', 'GET', '/cameras').then((r) => setCameras(r.items || [])).catch(() => {});
  }, [refreshTrigger]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Danh sách Camera & Trạng thái (SCR-12)</h2>
          <p className="text-sm text-slate-500">CAM-01, 07, 08 · Không hiển thị mật khẩu hay khóa camera</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('SCR-13')}
          className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold"
        >
          + Thêm / Kiểm định camera (SCR-13)
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {cameras.map((cam) => (
          <div key={cam.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="aspect-video bg-slate-950 relative">
              <img src={cam.preview_image} alt={cam.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              <div className="absolute bottom-2 left-2 bg-black/75 text-white text-[11px] font-mono px-2 py-0.5 rounded">
                {sseDisconnected ? 'Không rõ' : getCameraStateLabel(cam.state)}
              </div>
            </div>
            <div className="p-4 space-y-2">
              <div className="font-bold text-sm">{cam.name}</div>
              <div className="text-xs text-slate-500 font-mono">
                Tham chiếu bí mật: {cam.secret_ref} · Kết nối: {cam.active_connections}/{cam.max_connections}
              </div>
              <div className="text-xs text-slate-500 tabular-nums">
                FPS: {cam.fps} · NTP lệch: {cam.ntp_offset_ms} ms {cam.ntp_offset_ms > 200 ? '(Cảnh báo >200ms)' : ''}
              </div>
              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('SCR-14', cam.id)}
                  className="flex-1 min-h-[38px] rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-xs font-semibold"
                >
                  Xem trực tiếp
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('SCR-13', cam.id)}
                  className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                >
                  Cấu hình
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const CameraDetailFormScreen: React.FC<SurvProps> = ({ selectedId, onToast, refreshTrigger }) => {
  const [cameras, setCameras] = useState<CameraRecord[]>([]);
  const [selected, setSelected] = useState<CameraRecord | null>(null);
  const [newName, setNewName] = useState('');
  const [newZone, setNewZone] = useState('zone-courtyard');
  const [newRtsp, setNewRtsp] = useState('rtsp://vlan10-cam.local/stream/cam-04');

  const load = () => {
    apiClient.callForFeature<{ items: CameraRecord[] }>('CAM-01', 'GET', '/cameras').then((r) => {
      setCameras(r.items || []);
      const found = r.items.find((c) => c.id === selectedId) || r.items[0];
      setSelected(found || null);
    }).catch(() => {});
  };

  useEffect(() => {
    load();
  }, [selectedId, refreshTrigger]);

  const handleTest = async () => {
    if (!selected) return;
    try {
      const res = await apiClient.callForFeature<{ reachable: boolean; latency_ms: number }>('CAM-05', 'POST', `/cameras/${selected.id}/test`, {});
      onToast(`Kiểm tra kết nối ${selected.name}: ${res.reachable ? 'Kết nối đạt' : 'Mất kết nối'} (${res.latency_ms} ms)`);
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  const handleQualify = async () => {
    if (!selected) return;
    try {
      await apiClient.callForFeature('CAM-10', 'POST', `/cameras/${selected.id}/qualification`, {
        passed: true,
        notes: 'Đạt bảng kiểm 2.4: không ra Internet, VLAN cách ly, đã đổi mật khẩu mặc định',
      });
      onToast(`Đã lưu kết quả kiểm định 2.4 cho ${selected.name}`);
      load();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  const handleMaintenance = async () => {
    if (!selected) return;
    try {
      await apiClient.callForFeature('CAM-09', 'POST', `/cameras/${selected.id}/maintenance`, { duration_minutes: 30 });
      onToast(`Đã chuyển ${selected.name} sang Đang bảo trì 30 phút`);
      load();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  const handleAddCamera = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.callForFeature('CAM-02', 'POST', '/cameras', { name: newName, zone_id: newZone, rtsp_ref: newRtsp });
      setNewName('');
      onToast('Đã thêm camera mới (mật khẩu lưu tại kho bí mật Vault)');
      load();
    } catch (err) {
      onToast((err as Error).message, true);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Camera className="w-5 h-5" />
            Chi tiết, Kiểm định & Bảo trì (SCR-13)
          </h2>
          <select
            value={selected?.id || ''}
            onChange={(e) => setSelected(cameras.find((c) => c.id === e.target.value) || null)}
            className="min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
          >
            {cameras.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        {selected && (
          <div className="space-y-3 text-sm">
            <div>Trạng thái: <strong>{getCameraStateLabel(selected.state)}</strong> · Tham chiếu RTSP: <span className="font-mono text-xs">{selected.rtsp_ref}</span></div>
            <div>Kiểm định 2.4: <strong>{selected.qualification_passed ? 'Đạt chuẩn' : 'Chưa đạt'}</strong> — {selected.qualification_notes}</div>
            <div className="text-xs text-slate-500">Bảo mật: Mật khẩu camera không bao giờ trả qua API hay hiển thị trên giao diện ({selected.secret_ref}).</div>
            <div className="flex flex-wrap gap-2 pt-2">
              <button type="button" onClick={handleTest} className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">
                Kiểm tra kết nối (CAM-05)
              </button>
              <button type="button" onClick={handleQualify} className="min-h-[40px] px-3 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-xs font-semibold">
                Xác nhận kiểm định 2.4 (CAM-10)
              </button>
              <button type="button" onClick={handleMaintenance} className="min-h-[40px] px-3 py-2 rounded-lg border border-amber-400 text-amber-700 dark:text-amber-300 text-xs font-semibold">
                Đặt bảo trì 30 phút (CAM-09)
              </button>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleAddCamera} className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h3 className="text-base font-bold">Thêm Camera mới (CAM-02)</h3>
        <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Tên camera (VD: CAM-04 · Cầu thang B)" className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
        <select value={newZone} onChange={(e) => setNewZone(e.target.value)} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
          <option value="zone-courtyard">Sân trường trung tâm</option>
          <option value="zone-corridor-a">Hành lang khu A - Tầng 2</option>
          <option value="zone-gate">Cổng chính & Nhà xe</option>
        </select>
        <input required value={newRtsp} onChange={(e) => setNewRtsp(e.target.value)} placeholder="RTSP Ref (VLAN nội bộ)" className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs font-mono" />
        <button type="submit" className="w-full min-h-[44px] rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold">
          Thêm camera vào hệ thống
        </button>
      </form>
    </div>
  );
};

export const LiveStreamScreen: React.FC<SurvProps> = ({ currentUser, selectedId, refreshTrigger }) => {
  const [cameras, setCameras] = useState<CameraRecord[]>([]);
  const [activeCamId, setActiveCamId] = useState<string>(selectedId || 'cam-01');
  const [sessionData, setSessionData] = useState<{ watermark_text: string; preview_image: string; privacy_masks: CameraRecord['privacy_masks']; is_mock?: boolean } | null>(null);

  useEffect(() => {
    apiClient.callForFeature<{ items: CameraRecord[] }>('CAM-01', 'GET', '/cameras').then((r) => {
      setCameras(r.items || []);
      if (r.items.length > 0 && !r.items.some((c) => c.id === activeCamId)) {
        setActiveCamId(r.items[0].id);
      }
    }).catch(() => {});
  }, [refreshTrigger]);

  useEffect(() => {
    if (!activeCamId) return;
    apiClient.callForFeature<{ watermark_text: string; preview_image: string; privacy_masks: CameraRecord['privacy_masks']; is_mock?: boolean }>(
      'CAM-06',
      'GET',
      `/cameras/${activeCamId}/live-session`
    ).then((res) => {
      setSessionData(res);
    }).catch(() => {
      const cam = cameras.find((c) => c.id === activeCamId);
      if (cam) {
        setSessionData({
          watermark_text: `${currentUser.full_name} · ${formatDateTimeVN(new Date())}`,
          preview_image: cam.preview_image,
          privacy_masks: cam.privacy_masks,
          is_mock: cam.is_mock,
        });
      }
    });
  }, [activeCamId, cameras.length, refreshTrigger]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Video className="w-5 h-5" />
            Xem trực tiếp có hình mờ động (SCR-14 · CAM-06, EVD-04)
          </h2>
          <p className="text-sm text-slate-500">Vùng che riêng tư được áp dụng trực tiếp tại Ingest trước khi truyền lên Relay</p>
        </div>
        <select
          value={activeCamId}
          onChange={(e) => setActiveCamId(e.target.value)}
          className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
        >
          {cameras.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {sessionData && (
        <DynamicWatermarkFrame
          imageSrc={sessionData.preview_image}
          alt="Luồng trực tiếp đã che riêng tư"
          watermarkText={sessionData.watermark_text || `${currentUser.full_name} · ${formatDateTimeVN(new Date())}`}
          privacyMasks={sessionData.privacy_masks}
          isMock={sessionData.is_mock}
        />
      )}
    </div>
  );
};

export const ZonesAndPrivacyMaskScreen: React.FC<SurvProps> = ({ onToast, refreshTrigger }) => {
  const [zones, setZones] = useState<ZoneRecord[]>([]);
  const [maskLabel, setMaskLabel] = useState('Cửa sổ phòng học tầng 1');

  useEffect(() => {
    apiClient.callForFeature<{ items: ZoneRecord[] }>('ZONE-01', 'GET', '/zones').then((r) => setZones(r.items || [])).catch(() => {});
  }, [refreshTrigger]);

  const handleProposePrivacyMask = async () => {
    try {
      await apiClient.callForFeature('ZONE-05', 'PUT', '/cameras/cam-01/privacy-masks', {
        privacy_masks: [
          { id: 'pm-1', label: 'Cửa sổ phòng giáo viên', x: 6, y: 8, w: 20, h: 16 },
          { id: `pm-${Date.now()}`, label: maskLabel, x: 55, y: 12, w: 18, h: 16 },
        ],
      });
      onToast('Đã gửi đề xuất vùng che riêng tư (Thao tác loại D — Cần người thứ hai duyệt tại SCR-26)');
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Layers className="w-5 h-5" />
          Khu vực, Vùng quan sát (ROI) & Vùng che riêng tư (SCR-15)
        </h2>
        <p className="text-sm text-slate-500">Khu vực chưa duyệt thu âm sẽ bị cắt track audio ngay tại Ingest (WP-DEV-02)</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {zones.map((z) => (
          <div key={z.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <div className="font-bold text-sm">{z.name}</div>
            <div className="text-xs text-slate-500">{z.location_type}</div>
            <div className="text-xs">Trạng thái: <strong>{getZoneStateLabel(z.state)}</strong></div>
            <div className="text-xs">Thu âm: <strong>{z.audio_approved ? 'Đã duyệt pháp lý' : 'Cắt audio tại Ingest'}</strong></div>
            <div className="text-xs font-mono text-slate-500">ROI: {z.roi_polygons.length} vùng · Camera: {z.camera_ids.join(', ')}</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 max-w-xl">
        <h3 className="text-base font-bold flex items-center gap-2">
          <Shield className="w-4 h-4 text-sky-600" />
          Đề xuất thay đổi Vùng che riêng tư (ZONE-05 · Thao tác loại D)
        </h3>
        <p className="text-xs text-slate-500">Mọi thay đổi vùng che riêng tư bắt buộc qua duyệt hai người (người yêu cầu khác người duyệt).</p>
        <div className="flex gap-2">
          <input value={maskLabel} onChange={(e) => setMaskLabel(e.target.value)} className="flex-1 min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
          <button type="button" onClick={handleProposePrivacyMask} className="min-h-[42px] px-4 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-xs font-semibold whitespace-nowrap">
            Gửi duyệt 2 người
          </button>
        </div>
      </div>
    </div>
  );
};

export const QualityMonitorScreen: React.FC<SurvProps> = ({ refreshTrigger }) => {
  const [cameras, setCameras] = useState<CameraRecord[]>([]);

  useEffect(() => {
    apiClient.callForFeature<{ items: CameraRecord[] }>('CAM-01', 'GET', '/cameras').then((r) => setCameras(r.items || [])).catch(() => {});
  }, [refreshTrigger]);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Clock className="w-5 h-5" />
          Chất lượng hình ảnh & Đồng bộ giờ NTP (SCR-16 · QLT-01..07)
        </h2>
        <p className="text-sm text-slate-500">Phát hiện tối, mờ, đứng hình, bị che và cảnh báo khi lệch giờ video/audio vượt 200 ms</p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            <tr>
              <th className="p-3.5">Camera</th>
              <th className="p-3.5">Độ sáng (QLT-01)</th>
              <th className="p-3.5">Độ rõ (QLT-02)</th>
              <th className="p-3.5">Hình đứng (QLT-03)</th>
              <th className="p-3.5">Bị che (QLT-04)</th>
              <th className="p-3.5">Lệch NTP (QLT-07)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
            {cameras.map((cam) => (
              <tr key={cam.id}>
                <td className="p-3.5 font-medium">{cam.name}</td>
                <td className="p-3.5">{cam.brightness}%</td>
                <td className="p-3.5">{cam.sharpness}%</td>
                <td className="p-3.5">{cam.frozen ? 'Có (Cảnh báo)' : 'Không'}</td>
                <td className="p-3.5">{cam.occluded ? 'Có (Cảnh báo)' : 'Không'}</td>
                <td className={`p-3.5 font-mono font-semibold ${cam.ntp_offset_ms > 200 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                  {cam.ntp_offset_ms} ms {cam.ntp_offset_ms > 200 ? '· Vượt ngưỡng >200ms' : '· Đạt'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const EventsListAndDetailScreen: React.FC<SurvProps> = ({ selectedId, onNavigate, onToast, refreshTrigger }) => {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [selected, setSelected] = useState<EventRecord | null>(null);
  const [simSignals, setSimSignals] = useState<SignalType[]>(['VID-03', 'AUD-02']);

  const load = () => {
    apiClient.callForFeature<{ items: EventRecord[] }>('EVT-01', 'GET', '/events').then((r) => {
      setEvents(r.items || []);
      const found = r.items.find((e) => e.id === selectedId) || r.items[0];
      setSelected(found || null);
    }).catch(() => {});
  };

  useEffect(() => {
    load();
  }, [selectedId, refreshTrigger]);

  const handleSimulateRiskEvent = async () => {
    try {
      const res = await apiClient.http.request<{ event: EventRecord; alert: { id: string } | null }>('POST', '/events/simulate', {
        camera_id: 'cam-01',
        signals: simSignals.map((t) => ({ type: t, confidence: 0.9 })),
      });
      onToast(`Risk Engine đánh giá: ${res.event.rule_id} · Mức ${res.event.level} (${res.event.signal_mode})`);
      load();
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  const toggleSig = (s: SignalType) => {
    setSimSignals((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Sự kiện & Dòng thời gian Risk Engine (SCR-17 / SCR-18)</h2>
          <p className="text-sm text-slate-500">Gắn phiên bản mô hình, phiên bản quy tắc và câu giải thích tiếng Việt</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['VID-03', 'VID-06', 'AUD-02', 'AUD-06'] as SignalType[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => toggleSig(s)}
              className={`px-2.5 py-1.5 rounded text-xs font-mono border ${
                simSignals.includes(s) ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-600 dark:border-sky-600' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              {s}
            </button>
          ))}
          <button
            type="button"
            onClick={handleSimulateRiskEvent}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-xs font-semibold"
          >
            Phát sự kiện qua Risk Engine
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {events.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => {
                setSelected(ev);
                onNavigate('SCR-18', ev.id);
              }}
              className={`w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                selected?.id === ev.id ? 'bg-slate-50 dark:bg-slate-800/80' : ''
              }`}
            >
              <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                <span>{ev.id} · {ev.rule_id} · Mức {ev.level} · {ev.escalation_stage}</span>
                <span>{ev.signal_mode}</span>
              </div>
              <div className="mt-1 text-sm font-medium">{ev.explanation_vi}</div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">{formatDateTimeVN(ev.occurred_at)}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          {selected ? (
            <>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">Chi tiết Sự kiện {selected.id} (SCR-18)</h3>
                <span className="font-mono text-xs">{selected.state}</span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-200">{selected.explanation_vi}</p>
              <div className="space-y-1.5 text-xs font-mono text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-3">
                <div>Tín hiệu: {selected.signal_types.join(', ')}</div>
                <div>Quy tắc: {selected.rule_id} ({selected.rule_version})</div>
                <div>Mô hình: {selected.model_version}</div>
                <div>Chế độ tín hiệu: {selected.signal_mode}</div>
                <div>Dòng leo thang Risk Engine: S0 → S1 → S2 → {selected.escalation_stage}</div>
              </div>
              <div className="pt-2 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                <Check className="w-4 h-4" />
                <span>Không chứa trường danh tính cá nhân (Đặc tả 1.3)</span>
              </div>
            </>
          ) : (
            <div className="text-sm text-slate-500">Chọn một sự kiện để xem dòng thời gian leo thang.</div>
          )}
        </div>
      </div>
    </div>
  );
};
