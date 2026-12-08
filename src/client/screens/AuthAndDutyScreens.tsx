import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, KeyRound, LogIn, ShieldCheck, UserCheck } from 'lucide-react';
import type { DutyShift, UserAccount } from '../../shared/types.ts';
import { ROLE_LABELS } from '../../shared/types.ts';
import { apiClient } from '../apiClient.ts';
import { formatDateTimeVN, playAlertTone } from '../utils.ts';

export const LoginAuthScreen: React.FC<{
  initialized: boolean;
  currentUser: UserAccount | null;
  onAuthSuccess: (user: UserAccount) => void;
  onToast: (msg: string, isError?: boolean) => void;
}> = ({ initialized, currentUser, onAuthSuccess, onToast }) => {
  const [email, setEmail] = useState('quanly@truonghoc.vn');
  const [password, setPassword] = useState('');
  const [bootPasscode, setBootPasscode] = useState('');
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiClient.http.request<{ user: UserAccount }>('POST', '/auth/bootstrap', { passcode: bootPasscode });
      onToast('Đã khởi tạo không gian làm việc 7 vai trò (R1–R7) và đăng nhập thành công');
      onAuthSuccess(res.user);
    } catch (err) {
      onToast((err as Error).message, true);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiClient.http.request<{ user: UserAccount }>('POST', '/auth/login', { email, password });
      onToast(`Đăng nhập thành công: ${res.user.full_name}`);
      onAuthSuccess(res.user);
    } catch (err) {
      onToast((err as Error).message, true);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.http.request('POST', '/auth/password', { current_password: oldPass, new_password: newPass });
      setOldPass('');
      setNewPass('');
      onToast('Đã đổi mật khẩu thành công (USER-04)');
    } catch (err) {
      onToast((err as Error).message, true);
    }
  };

  if (!initialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <form onSubmit={handleBootstrap} className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-5">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-7 h-7 text-sky-600" />
            <div>
              <h1 className="text-lg font-bold">Khởi tạo Hệ thống SchoolWatch VN</h1>
              <p className="text-xs text-slate-500">Thiết lập mật khẩu quản trị lần đầu (Scrypt + Cookie HttpOnly)</p>
            </div>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Hệ thống sẽ khởi tạo 7 tài khoản theo đúng ma trận vai trò R1–R7 (Đặc tả 9.1) để các đội Thiết kế, Lập trình, Kiểm thử và Triển khai vận hành.
          </p>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Đặt mật khẩu khởi tạo (tối thiểu 6 ký tự)</label>
            <input
              type="password"
              required
              minLength={6}
              value={bootPasscode}
              onChange={(e) => setBootPasscode(e.target.value)}
              placeholder="Nhập mật khẩu phiên làm việc..."
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
            />
          </div>
          <button type="submit" className="w-full min-h-[44px] rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold hover:bg-slate-800">
            Khởi tạo & Vào hệ thống
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 py-4">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <LogIn className="w-5 h-5 text-sky-600" />
          <h2 className="text-lg font-bold">Đăng nhập / Chuyển vai trò kiểm thử (SCR-01)</h2>
        </div>
        <form onSubmit={handleLogin} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Tài khoản vai trò (R1–R7)</label>
              <select
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
              >
                <option value="kythuat@truonghoc.vn">R1 · Quản trị kỹ thuật (kythuat@truonghoc.vn)</option>
                <option value="dulieu@truonghoc.vn">R2 · Quản trị dữ liệu (dulieu@truonghoc.vn)</option>
                <option value="danhgia@truonghoc.vn">R3 · Người đánh giá AI (danhgia@truonghoc.vn)</option>
                <option value="baove@truonghoc.vn">R4 · Người trực / Bảo vệ (baove@truonghoc.vn)</option>
                <option value="quanly@truonghoc.vn">R5 · Quản lý nhà trường (quanly@truonghoc.vn)</option>
                <option value="hieutruong@truonghoc.vn">R6 · Lãnh đạo trường (hieutruong@truonghoc.vn)</option>
                <option value="kiemtoan@truonghoc.vn">R7 · Kiểm toán / Thanh tra (kiemtoan@truonghoc.vn)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Mật khẩu</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu..."
                className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
              />
            </div>
          </div>
          <button type="submit" className="min-h-[44px] px-5 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold">
            Đăng nhập phiên Cookie HttpOnly
          </button>
        </form>
      </div>

      {currentUser && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold flex items-center gap-2">
              <KeyRound className="w-4 h-4" />
              Đổi mật khẩu & MFA (USER-04, USER-06)
            </h3>
            <span className="text-xs font-mono text-slate-500">
              {currentUser.role} · {ROLE_LABELS[currentUser.role]} · MFA: {currentUser.mfa_enabled ? 'Đã bật' : 'Chưa bật'}
            </span>
          </div>
          <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="password" required value={oldPass} onChange={(e) => setOldPass(e.target.value)} placeholder="Mật khẩu hiện tại" className="min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
            <input type="password" required minLength={6} value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="Mật khẩu mới (>=6 ký tự)" className="min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
            <button type="submit" className="min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">
              Cập nhật mật khẩu
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export const DutyCheckinScreen: React.FC<{ onToast: (msg: string, isError?: boolean) => void }> = ({ onToast }) => {
  const [audioOk, setAudioOk] = useState(false);
  const [pushOk, setPushOk] = useState(false);

  const testAudio = () => {
    playAlertTone(2);
    setAudioOk(true);
    onToast('Đã cấp quyền âm thanh & kiểm tra âm báo trong ứng dụng');
  };

  const testPush = async () => {
    try {
      const res = await apiClient.callForFeature<{ latency_ms: number }>('NOT-05', 'POST', '/push/test', {});
      setPushOk(true);
      onToast(`Thông báo thử đã đến trong ${res.latency_ms} ms`);
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  const handleCheckIn = async () => {
    try {
      await apiClient.callForFeature('DUTY-06', 'POST', '/duty/check-in', { audio_ok: audioOk, push_ok: pushOk });
      onToast('Nhận ca & kiểm tra sẵn sàng thành công (DUTY-06, NOT-05)');
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  return (
    <div className="max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
      <h2 className="text-xl font-bold flex items-center gap-2">
        <UserCheck className="w-5 h-5" />
        Nhận ca & Kiểm tra sẵn sàng (SCR-06)
      </h2>
      <p className="text-sm text-slate-500">Trước khi nhận ca trực, người trực kiểm tra âm báo ứng dụng và Web Push.</p>
      <div className="space-y-3">
        <button type="button" onClick={testAudio} className="w-full min-h-[44px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center justify-between text-sm font-medium">
          <span>1. Xin quyền & Thử âm báo trong ứng dụng</span>
          <span>{audioOk ? 'Đạt' : 'Kiểm tra'}</span>
        </button>
        <button type="button" onClick={testPush} className="w-full min-h-[44px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center justify-between text-sm font-medium">
          <span>2. Gửi thử thông báo Web Push & Còi (NOT-05)</span>
          <span>{pushOk ? 'Đạt' : 'Gửi thử'}</span>
        </button>
      </div>
      <button type="button" onClick={handleCheckIn} className="w-full min-h-[48px] rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-bold">
        Xác nhận Nhận ca trực
      </button>
    </div>
  );
};

export const DutyHandoverScreen: React.FC<{ onToast: (msg: string, isError?: boolean) => void }> = ({ onToast }) => {
  const [note, setNote] = useState('Đã bàn giao toàn bộ cảnh báo đang mở và tình trạng 3 camera.');
  const handleHandover = async () => {
    try {
      await apiClient.callForFeature('DUTY-03', 'POST', '/duty/handover', { note });
      onToast('Đã bàn giao ca trực thành công');
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };
  return (
    <div className="max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
      <h2 className="text-xl font-bold">Bàn giao ca (SCR-10 · DUTY-03)</h2>
      <textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm" />
      <button type="button" onClick={handleHandover} className="min-h-[44px] px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold">
        Hoàn tất bàn giao ca
      </button>
    </div>
  );
};

export const DutyScheduleScreen: React.FC<{ refreshTrigger: number }> = ({ refreshTrigger }) => {
  const [shifts, setShifts] = useState<DutyShift[]>([]);
  const [policy, setPolicy] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    apiClient.callForFeature<{ items: DutyShift[] }>('DUTY-01', 'GET', '/duty-schedule').then((r) => setShifts(r.items || [])).catch(() => {});
    apiClient.callForFeature<{ policy: Record<string, unknown> }>('NOT-06', 'GET', '/escalation-policy').then((r) => setPolicy(r.policy)).catch(() => {});
  }, [refreshTrigger]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Lịch trực & Thứ tự leo thang (SCR-11)</h2>
        <p className="text-sm text-slate-500">DUTY-01, 02, 04, 05 · NOT-02, 06</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-base font-bold">Ca trực & Người dự phòng</h3>
          {shifts.map((s) => (
            <div key={s.id} className="border-b border-slate-100 dark:border-slate-800 pb-3 text-sm">
              <div className="font-semibold">{s.user_name} · {s.shift_label}</div>
              <div className="text-xs text-slate-500">
                {s.is_backup ? 'Dự phòng leo thang' : 'Trực chính'} · {s.checked_in ? `Đã nhận ca lúc ${formatDateTimeVN(s.checked_in_at)}` : 'Chưa nhận ca'}
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 text-sm">
          <h3 className="text-base font-bold">Chính sách leo thang (NOT-06)</h3>
          <div>Hạn tiếp nhận Mức 1: <strong className="tabular-nums">{String(policy?.level1_ack_sla_sec ?? 45)} giây</strong></div>
          <div>Hạn tiếp nhận Mức 2: <strong className="tabular-nums">{String(policy?.level2_ack_sla_sec ?? 120)} giây</strong></div>
          <div>Lặp ESCALATION_EXHAUSTED: <strong className="tabular-nums">Mỗi {String(policy?.repeat_exhausted_sec ?? 60)} giây (không tự đóng)</strong></div>
          <div>Nhắc khi chưa xác minh: <strong className="tabular-nums">Sau {String(policy?.unverified_reminder_sec ?? 120)} giây</strong></div>
        </div>
      </div>
    </div>
  );
};

export const DeviceNotificationSettingsScreen: React.FC<{ onToast: (msg: string, isError?: boolean) => void }> = ({ onToast }) => {
  const [permState, setPermState] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'default');
  const [secondChannel, setSecondChannel] = useState('SMS / Cuộc gọi dự phòng');

  const requestPush = async () => {
    try {
      if (typeof Notification !== 'undefined') {
        const res = await Notification.requestPermission();
        setPermState(res);
      }
      await apiClient.callForFeature('NOT-01', 'POST', '/push/subscriptions', { endpoint: `webpush://${window.location.host}/sub` });
      onToast('Đã đăng ký nhận thông báo Web Push VAPID');
    } catch (e) {
      onToast((e as Error).message, true);
    }
  };

  return (
    <div className="max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
      <h2 className="text-xl font-bold flex items-center gap-2">
        <Bell className="w-5 h-5" />
        Cài đặt Thiết bị & Thông báo (SCR-37)
      </h2>
      <div className="text-sm text-slate-600 dark:text-slate-300">
        Trạng thái quyền trình duyệt: <strong className="font-mono">{permState}</strong>
        {permState === 'denied' && ' (Đã từ chối — hệ thống tự động chuyển sang còi cục bộ và kênh thứ hai)'}
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={requestPush} className="min-h-[44px] px-4 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold">
          Đăng ký Web Push (NOT-01)
        </button>
        <button
          type="button"
          onClick={() => apiClient.callForFeature('NOT-05', 'POST', '/push/test', {}).then(() => onToast('Đã gửi thử Web Push thành công')).catch((e) => onToast(e.message, true))}
          className="min-h-[44px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold"
        >
          Gửi thử thông báo
        </button>
      </div>
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
        <label className="block text-xs font-semibold">Kênh thứ hai & Bổ sung (NOT-03, NOT-08)</label>
        <select value={secondChannel} onChange={(e) => setSecondChannel(e.target.value)} className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
          <option>SMS / Cuộc gọi dự phòng</option>
          <option>Email nội bộ nhà trường</option>
        </select>
      </div>
      <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
        <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
        <span>Hỗ trợ iOS 16.4+ qua Safari → Chia sẻ → Thêm vào Màn hình chính để nhận thông báo đẩy.</span>
      </div>
    </div>
  );
};
