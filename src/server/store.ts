import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AlertRecord,
  ApprovalRequest,
  AuditHashEntry,
  CameraRecord,
  CaseRecord,
  DrillRecord,
  DutyShift,
  EventRecord,
  EvidenceAccessLog,
  EvidenceRecord,
  FeatureStatus,
  FeatureStatusDocument,
  LabelingItem,
  RoleCode,
  RuleConfig,
  RuntimeEnvironment,
  SignalMode,
  SignalType,
  SystemComponentStatus,
  TechnicalIncident,
  TypeDOperation,
  UserAccount,
  ZoneRecord,
} from '../shared/types.ts';
import { ALL_FEATURES_CATALOG } from '../shared/registry.ts';
import { evaluateRisk } from '../shared/riskEngine.ts';

export function formatVnIso(date = new Date()): string {
  const tzOffsetMs = 7 * 60 * 60 * 1000;
  const local = new Date(date.getTime() + tzOffsetMs);
  return local.toISOString().replace('Z', '+07:00');
}

export function hashPassword(password: string, existingSalt?: string): string {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

interface StoredUser extends UserAccount {
  password_hash: string;
}

export interface SessionRecord {
  token: string;
  user_id: string;
  session_version: number;
  created_at: number;
  expires_at: number;
}

export interface SseBufferedEvent {
  id: string;
  event: string;
  data: Record<string, unknown>;
  timestamp_ms: number;
}

export class AppStore {
  public featureStatus: FeatureStatusDocument;
  public users: StoredUser[] = [];
  public sessions = new Map<string, SessionRecord>();
  public idempotencyCache = new Map<string, { status: number; body: unknown }>();
  public cameras: CameraRecord[] = [];
  public zones: ZoneRecord[] = [];
  public events: EventRecord[] = [];
  public alerts: AlertRecord[] = [];
  public evidence: EvidenceRecord[] = [];
  public evidenceAccessLogs: EvidenceAccessLog[] = [];
  public cases: CaseRecord[] = [];
  public approvals: ApprovalRequest[] = [];
  public dutyShifts: DutyShift[] = [];
  public auditLog: AuditHashEntry[] = [];
  public components: SystemComponentStatus[] = [];
  public incidents: TechnicalIncident[] = [];
  public rules: RuleConfig[] = [];
  public keywords: Array<{ id: string; code: string; group: 'A' | 'B'; label: string; enabled: boolean }> = [];
  public signalModes: Record<SignalType, SignalMode>;
  public drills: DrillRecord[] = [];
  public labelingQueue: LabelingItem[] = [];
  public retentionPolicy = {
    clip_days: 7,
    metadata_days: 30,
    audit_days: 180,
    storage_used_gb: 118,
    storage_total_gb: 500,
    evidence_dir: '/var/lib/schoolwatch/evidence-encrypted',
    disk_encryption: 'LUKS2 AES-256-XTS',
  };
  public escalationPolicy = {
    level1_ack_sla_sec: 45,
    level2_ack_sla_sec: 120,
    level3_ack_sla_sec: 300,
    repeat_exhausted_sec: 60,
    unverified_reminder_sec: 120,
    channels: ['WEB_PUSH', 'SECOND_CHANNEL_SMS', 'LOCAL_SIREN'],
  };
  public pushSubscriptions: Array<{ id: string; user_id: string; endpoint: string; created_at: string }> = [];
  public sseBuffer: SseBufferedEvent[] = [];
  public sseListeners = new Set<(evt: SseBufferedEvent) => void>();
  private featureFilePath: string;
  private sseSeq = 1;

  constructor(featureFilePath = path.resolve(process.cwd(), 'feature-status.json')) {
    this.featureFilePath = featureFilePath;
    this.signalModes = {
      'VID-01': 'ALERT_FULL',
      'VID-02': 'ALERT_LOW',
      'VID-03': 'ALERT_FULL',
      'VID-04': 'ALERT_FULL',
      'VID-05': 'ALERT_FULL',
      'VID-06': 'ALERT_FULL',
      'VID-07': 'ALERT_FULL',
      'VID-08': 'SHADOW',
      'VID-09': 'SHADOW',
      'AUD-01': 'ALERT_LOW',
      'AUD-02': 'ALERT_FULL',
      'AUD-03': 'SHADOW',
      'AUD-04': 'SHADOW',
      'AUD-05': 'SHADOW',
      'AUD-06': 'SHADOW', // Must stay SHADOW by default
      'AUD-07': 'SHADOW', // Must stay SHADOW by default
    };
    this.featureStatus = this.loadFeatureStatusFromDisk();
    this.seedInitialData();
  }

  public loadFeatureStatusFromDisk(): FeatureStatusDocument {
    try {
      if (fs.existsSync(this.featureFilePath)) {
        const raw = JSON.parse(fs.readFileSync(this.featureFilePath, 'utf-8')) as FeatureStatusDocument;
        if (raw && Array.isArray(raw.features)) {
          return raw;
        }
      }
    } catch {
      // Fallback to default DEVELOPING per Rule 5.3.6 when unreadable
    }
    return {
      version: '1.0.0',
      generated_at: formatVnIso(),
      build: 'rel-20261207-1',
      environment: 'PILOT',
      features: ALL_FEATURES_CATALOG.map((f) => ({ ...f, status: 'DEVELOPING' })),
    };
  }

  public saveFeatureStatusToDisk(): void {
    this.featureStatus.generated_at = formatVnIso();
    fs.writeFileSync(this.featureFilePath, JSON.stringify(this.featureStatus, null, 2));
  }

  public isFeatureEnabled(code: string): { enabled: boolean; status: FeatureStatus } {
    const feat = this.featureStatus.features.find((f) => f.code === code);
    if (!feat) return { enabled: false, status: 'DEVELOPING' };
    const env = this.featureStatus.environment;
    if (feat.status === 'DEVELOPING' || feat.status === 'LOCKED') {
      return { enabled: false, status: feat.status };
    }
    if (env === 'PILOT') {
      return { enabled: feat.status === 'LIVE', status: feat.status };
    }
    if (env === 'STAGING') {
      return { enabled: feat.status === 'READY_FOR_TEST' || feat.status === 'ACCEPTED' || feat.status === 'LIVE', status: feat.status };
    }
    if (env === 'TEST-2') {
      return { enabled: feat.status === 'READY_FOR_TEST' || feat.status === 'ACCEPTED' || feat.status === 'LIVE', status: feat.status };
    }
    return { enabled: false, status: feat.status };
  }

  public broadcastSse(event: string, data: Record<string, unknown>): SseBufferedEvent {
    const nowMs = Date.now();
    const evt: SseBufferedEvent = {
      id: String(this.sseSeq++),
      event,
      data: { ...data, server_time: formatVnIso() },
      timestamp_ms: nowMs,
    };
    this.sseBuffer.push(evt);
    // Keep last 5 minutes of SSE replay buffer per Master Plan 9.4
    const cutoff = nowMs - 5 * 60 * 1000;
    this.sseBuffer = this.sseBuffer.filter((item) => item.timestamp_ms >= cutoff);
    for (const listener of this.sseListeners) {
      listener(evt);
    }
    return evt;
  }

  public appendAudit(
    actor_id: string,
    actor_role: string,
    action: string,
    target: string,
    evidence_hash: string | null = null
  ): AuditHashEntry {
    const prev_hash = this.auditLog.length > 0 ? this.auditLog[this.auditLog.length - 1].entry_hash : '0'.repeat(64);
    const seq = this.auditLog.length + 1;
    const id = crypto.randomUUID();
    const timestamp = formatVnIso();
    const payload = `${seq}|${id}|${timestamp}|${actor_id}|${actor_role}|${action}|${target}|${evidence_hash ?? ''}|${prev_hash}`;
    const entry_hash = crypto.createHash('sha256').update(payload).digest('hex');
    const entry: AuditHashEntry = {
      seq,
      id,
      timestamp,
      actor_id,
      actor_role,
      action,
      target,
      evidence_hash,
      prev_hash,
      entry_hash,
    };
    this.auditLog.push(entry);
    return entry;
  }

  public verifyAuditChain(): { valid: boolean; total: number; broken_at_seq: number | null } {
    let expectedPrev = '0'.repeat(64);
    for (const entry of this.auditLog) {
      if (entry.prev_hash !== expectedPrev) {
        return { valid: false, total: this.auditLog.length, broken_at_seq: entry.seq };
      }
      const payload = `${entry.seq}|${entry.id}|${entry.timestamp}|${entry.actor_id}|${entry.actor_role}|${entry.action}|${entry.target}|${entry.evidence_hash ?? ''}|${entry.prev_hash}`;
      const computed = crypto.createHash('sha256').update(payload).digest('hex');
      if (computed !== entry.entry_hash) {
        return { valid: false, total: this.auditLog.length, broken_at_seq: entry.seq };
      }
      expectedPrev = entry.entry_hash;
    }
    return { valid: true, total: this.auditLog.length, broken_at_seq: null };
  }

  public bootstrapWorkspaceUsers(passcode: string): UserAccount[] {
    const accounts: Array<{ id: string; email: string; full_name: string; role: RoleCode; mfa_enabled: boolean }> = [
      { id: 'u-r1', email: 'kythuat@truonghoc.vn', full_name: 'Nguyễn Minh Kỹ (R1)', role: 'R1', mfa_enabled: true },
      { id: 'u-r2', email: 'dulieu@truonghoc.vn', full_name: 'Trần Thị Riêng Tư (R2)', role: 'R2', mfa_enabled: true },
      { id: 'u-r3', email: 'danhgia@truonghoc.vn', full_name: 'Lê Hoàng Gán Nhãn (R3)', role: 'R3', mfa_enabled: false },
      { id: 'u-r4', email: 'baove@truonghoc.vn', full_name: 'Phạm Văn Trực (R4)', role: 'R4', mfa_enabled: false },
      { id: 'u-r5', email: 'quanly@truonghoc.vn', full_name: 'Vũ Thị Quản Lý (R5)', role: 'R5', mfa_enabled: true },
      { id: 'u-r6', email: 'hieutruong@truonghoc.vn', full_name: 'Đỗ Quốc Lãnh Đạo (R6)', role: 'R6', mfa_enabled: true },
      { id: 'u-r7', email: 'kiemtoan@truonghoc.vn', full_name: 'Hoàng Thanh Tra (R7)', role: 'R7', mfa_enabled: false },
    ];
    const now = formatVnIso();
    this.users = accounts.map((acc) => ({
      ...acc,
      active: true,
      session_version: 1,
      created_at: now,
      password_hash: hashPassword(passcode),
    }));
    this.appendAudit('system', 'R1', 'WORKSPACE_BOOTSTRAP', 'users:R1-R7', null);
    return this.users.map(({ password_hash: _ph, ...safe }) => safe);
  }

  public createSession(user: StoredUser): string {
    const token = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    this.sessions.set(token, {
      token,
      user_id: user.id,
      session_version: user.session_version,
      created_at: now,
      expires_at: now + 12 * 60 * 60 * 1000,
    });
    return token;
  }

  public getSessionUser(token: string | undefined): UserAccount | null {
    if (!token) return null;
    const sess = this.sessions.get(token);
    if (!sess || sess.expires_at < Date.now()) {
      this.sessions.delete(token);
      return null;
    }
    const user = this.users.find((u) => u.id === sess.user_id && u.active);
    if (!user || user.session_version !== sess.session_version) {
      this.sessions.delete(token);
      return null;
    }
    const { password_hash: _ph, ...safe } = user;
    return safe;
  }

  private seedInitialData(): void {
    const now = formatVnIso();
    const envBootPass = process.env.ADMIN_BOOT_PASSWORD;
    if (envBootPass && envBootPass.trim().length > 0) {
      this.bootstrapWorkspaceUsers(envBootPass.trim());
    }

    this.zones = [
      {
        id: 'zone-courtyard',
        name: 'Sân trường trung tâm',
        location_type: 'Sân công cộng ngoài trời',
        state: 'MONITORED',
        audio_approved: true,
        roi_polygons: [{ id: 'roi-1', label: 'Khu ghế đá & lối đi chính', points: [[12, 18], [88, 18], [92, 85], [8, 85]] }],
        camera_ids: ['cam-01'],
        level_threshold_override: null,
        version: 1,
      },
      {
        id: 'zone-corridor-a',
        name: 'Hành lang khu A - Tầng 2',
        location_type: 'Hành lang chung',
        state: 'MONITORED',
        audio_approved: false, // Unapproved audio -> audio stripped at Ingest
        roi_polygons: [{ id: 'roi-2', label: 'Hành lang tủ đồ', points: [[10, 22], [90, 22], [90, 88], [10, 88]] }],
        camera_ids: ['cam-02'],
        level_threshold_override: null,
        version: 1,
      },
      {
        id: 'zone-gate',
        name: 'Cổng chính & Nhà xe',
        location_type: 'Khu vực cổng trường',
        state: 'PARTIAL',
        audio_approved: false,
        roi_polygons: [{ id: 'roi-3', label: 'Lối vào cổng bảo vệ', points: [[15, 25], [85, 25], [85, 90], [15, 90]] }],
        camera_ids: ['cam-03'],
        level_threshold_override: null,
        version: 1,
      },
    ];

    this.cameras = [
      {
        id: 'cam-01',
        name: 'CAM-01 · Sân trường trung tâm',
        zone_id: 'zone-courtyard',
        rtsp_ref: 'rtsp://vlan10-cam.local/stream/cam-01',
        secret_ref: 'vault://cameras/cam-01-cred',
        state: 'ONLINE',
        fps: 15,
        brightness: 82,
        sharpness: 91,
        frozen: false,
        occluded: false,
        ntp_offset_ms: 18,
        max_connections: 4,
        active_connections: 1,
        maintenance_until: null,
        qualification_passed: true,
        qualification_notes: 'Đạt bảng kiểm 2.4: độ cao 2.8m, PoE VLAN cách ly, không ra Internet',
        privacy_masks: [{ id: 'pm-1', label: 'Cửa sổ phòng giáo viên', x: 6, y: 8, w: 20, h: 16 }],
        preview_image: '/src/assets/images/cam_courtyard_synthetic_1796699204715.jpg',
        version: 1,
        updated_at: now,
      },
      {
        id: 'cam-02',
        name: 'CAM-02 · Hành lang khu A',
        zone_id: 'zone-corridor-a',
        rtsp_ref: 'rtsp://vlan10-cam.local/stream/cam-02',
        secret_ref: 'vault://cameras/cam-02-cred',
        state: 'ONLINE',
        fps: 15,
        brightness: 78,
        sharpness: 88,
        frozen: false,
        occluded: false,
        ntp_offset_ms: 24,
        max_connections: 4,
        active_connections: 0,
        maintenance_until: null,
        qualification_passed: true,
        qualification_notes: 'Đạt bảng kiểm 2.4: góc nhìn hành lang 2.8m, đã cắt audio tại Ingest',
        privacy_masks: [{ id: 'pm-2', label: 'Cửa kính lớp 10A2', x: 74, y: 20, w: 22, h: 42 }],
        preview_image: '/src/assets/images/cam_corridor_synthetic_1796699203196.jpg',
        version: 1,
        updated_at: now,
      },
      {
        id: 'cam-03',
        name: 'CAM-03 · Cổng chính & Nhà xe',
        zone_id: 'zone-gate',
        rtsp_ref: 'rtsp://vlan10-cam.local/stream/cam-03',
        secret_ref: 'vault://cameras/cam-03-cred',
        state: 'DEGRADED',
        fps: 5,
        brightness: 54,
        sharpness: 61,
        frozen: false,
        occluded: false,
        ntp_offset_ms: 235, // >200ms triggers QLT-07 alert
        max_connections: 4,
        active_connections: 0,
        maintenance_until: null,
        qualification_passed: true,
        qualification_notes: 'Cảnh báo kỹ thuật: lệch giờ NTP 235 ms (>200 ms)',
        privacy_masks: [{ id: 'pm-3', label: 'Biển số xe khu gửi xe', x: 10, y: 34, w: 26, h: 24 }],
        preview_image: '/src/assets/images/cam_gate_synthetic_1796699204626.jpg',
        version: 1,
        updated_at: now,
      },
    ];

    const evd1Id = 'evd-0001';
    const evd2Id = 'evd-0002';
    const hash1 = crypto.createHash('sha256').update('clip-evd-0001-masked').digest('hex');
    const hash2 = crypto.createHash('sha256').update('clip-evd-0002-masked').digest('hex');

    this.evidence = [
      {
        id: evd1Id,
        event_id: 'evt-0001',
        camera_id: 'cam-01',
        zone_id: 'zone-courtyard',
        clip_duration_sec: 30,
        pre_sec: 10,
        post_sec: 20,
        sha256_hash: hash1,
        masked_verified: true,
        audio_stripped: false,
        preview_image: '/src/assets/images/cam_courtyard_synthetic_1796699204715.jpg',
        created_at: now,
        expires_at: formatVnIso(new Date(Date.now() + 7 * 86400 * 1000)),
      },
      {
        id: evd2Id,
        event_id: 'evt-0002',
        camera_id: 'cam-02',
        zone_id: 'zone-corridor-a',
        clip_duration_sec: 30,
        pre_sec: 10,
        post_sec: 20,
        sha256_hash: hash2,
        masked_verified: true,
        audio_stripped: true,
        preview_image: '/src/assets/images/cam_corridor_synthetic_1796699203196.jpg',
        created_at: now,
        expires_at: formatVnIso(new Date(Date.now() + 7 * 86400 * 1000)),
      },
    ];

    this.events = [
      {
        id: 'evt-0001',
        camera_id: 'cam-01',
        zone_id: 'zone-courtyard',
        state: 'ALERTED',
        signal_types: ['VID-03', 'AUD-02'],
        signal_mode: 'ALERT_FULL',
        level: 1,
        escalation_stage: 'S3',
        rule_id: 'R-01',
        rule_version: 'rules-v1.4.0',
        model_version: 'pose-t2-v1.2.0 + audio-ram-v1.1.0',
        explanation_vi: 'Tín hiệu cho thấy giằng co mạnh (S3) kèm âm thanh nghi ngờ kêu cứu tại Sân trường trung tâm.',
        low_quality_flagged: false,
        is_drill: false,
        evidence_id: evd1Id,
        occurred_at: formatVnIso(new Date(Date.now() - 120 * 1000)),
      },
      {
        id: 'evt-0002',
        camera_id: 'cam-02',
        zone_id: 'zone-corridor-a',
        state: 'RECORDED_SHADOW',
        signal_types: ['VID-08', 'VID-02'],
        signal_mode: 'SHADOW',
        level: 2,
        escalation_stage: 'S2',
        rule_id: 'R-06',
        rule_version: 'rules-v1.4.0',
        model_version: 'pose-t2-v1.2.0',
        explanation_vi: 'Tín hiệu cho thấy tiếp xúc va chạm (S2) kèm tụ tập vây quanh tại Hành lang khu A (chế độ SHADOW).',
        low_quality_flagged: false,
        is_drill: false,
        evidence_id: evd2Id,
        occurred_at: formatVnIso(new Date(Date.now() - 480 * 1000)),
      },
    ];

    this.alerts = [
      {
        id: 'alt-0001',
        event_id: 'evt-0001',
        camera_id: 'cam-01',
        zone_id: 'zone-courtyard',
        kind: 'SAFETY',
        level: 1,
        state: 'NOTIFIED',
        escalation_state: 'S3',
        escalation_step_index: 1,
        signal_mode: 'ALERT_FULL',
        rule_id: 'R-01',
        explanation_vi: 'Tín hiệu cho thấy giằng co mạnh (S3) kèm âm thanh nghi ngờ kêu cứu tại Sân trường trung tâm.',
        ack_deadline_at: formatVnIso(new Date(Date.now() + 45 * 1000)),
        acknowledged_by: null,
        acknowledged_at: null,
        snoozed_until: null,
        evidence_viewed: false,
        verify_result: null,
        reason_code: null,
        assigned_to: 'Phạm Văn Trực (R4)',
        case_id: null,
        is_drill: false,
        actions: [
          {
            id: 'act-1',
            action: 'NOTIFIED_PUSH_SIREN',
            actor_id: 'system-c12',
            actor_name: 'Notification Service (C12)',
            note: 'Đã gửi Web Push và kích hoạt còi phòng trực (độ trễ 1.8 giây)',
            created_at: formatVnIso(new Date(Date.now() - 118 * 1000)),
          },
        ],
        version: 1,
        created_at: formatVnIso(new Date(Date.now() - 120 * 1000)),
        updated_at: formatVnIso(new Date(Date.now() - 118 * 1000)),
      },
      {
        id: 'alt-0002',
        event_id: 'evt-0002',
        camera_id: 'cam-03',
        zone_id: 'zone-gate',
        kind: 'TECHNICAL',
        level: 3,
        state: 'ACKNOWLEDGED',
        escalation_state: 'S1',
        escalation_step_index: 1,
        signal_mode: 'ALERT_LOW',
        rule_id: 'QLT-07',
        explanation_vi: 'Lệch giờ đồng bộ NTP trên CAM-03 đạt 235 ms (vượt ngưỡng 200 ms) và độ rõ giảm.',
        ack_deadline_at: formatVnIso(new Date(Date.now() + 300 * 1000)),
        acknowledged_by: 'u-r1',
        acknowledged_at: formatVnIso(new Date(Date.now() - 300 * 1000)),
        snoozed_until: null,
        evidence_viewed: true,
        verify_result: 'NEED_ONSITE_CHECK',
        reason_code: 'TECH_NTP_DRIFT',
        assigned_to: 'Nguyễn Minh Kỹ (R1)',
        case_id: null,
        is_drill: false,
        actions: [
          {
            id: 'act-2',
            action: 'ACKNOWLEDGED',
            actor_id: 'u-r1',
            actor_name: 'Nguyễn Minh Kỹ (R1)',
            note: 'Đã tiếp nhận kiểm tra đồng bộ NTP cổng chính',
            created_at: formatVnIso(new Date(Date.now() - 300 * 1000)),
          },
        ],
        version: 1,
        created_at: formatVnIso(new Date(Date.now() - 360 * 1000)),
        updated_at: formatVnIso(new Date(Date.now() - 300 * 1000)),
      },
    ];

    this.cases = [
      {
        id: 'case-0001',
        title: 'Theo dõi tập trung đông bất thường tại khu vực Sân trường',
        state: 'IN_PROGRESS',
        zone_id: 'zone-courtyard',
        assignee_id: 'u-r4',
        assignee_name: 'Phạm Văn Trực (R4)',
        linked_alert_ids: [],
        linked_event_ids: ['evt-0002'],
        final_outcome: null,
        is_manual_report: false,
        entries: [
          {
            id: 'ce-1',
            author_id: 'u-r5',
            author_name: 'Vũ Thị Quản Lý (R5)',
            content: 'Đã phân công bảo vệ kiểm tra hiện trường và nhắc nhở học sinh giải tán giờ ra chơi.',
            created_at: formatVnIso(new Date(Date.now() - 1800 * 1000)),
          },
        ],
        version: 1,
        created_at: formatVnIso(new Date(Date.now() - 2400 * 1000)),
        updated_at: formatVnIso(new Date(Date.now() - 1800 * 1000)),
      },
    ];

    this.approvals = [
      {
        id: 'apr-0001',
        operation_type: 'SIGNAL_MODE_CHANGE',
        target_id: 'VID-08',
        summary_vi: 'Đề xuất chuyển tín hiệu VID-08 (Vây quanh) từ SHADOW sang ALERT_LOW sau khi đạt KPI GĐ0',
        payload: { signal_type: 'VID-08', target_mode: 'ALERT_LOW' },
        requester_id: 'u-r2',
        requester_name: 'Trần Thị Riêng Tư (R2)',
        requester_role: 'R2',
        status: 'PENDING',
        approver_id: null,
        approver_name: null,
        decision_note: null,
        created_at: formatVnIso(new Date(Date.now() - 3600 * 1000)),
        decided_at: null,
      },
    ];

    this.dutyShifts = [
      {
        id: 'shift-morning',
        user_id: 'u-r4',
        user_name: 'Phạm Văn Trực (R4)',
        role: 'R4',
        shift_label: 'Ca Sáng (06:30 – 12:00)',
        start_at: formatVnIso(new Date(Date.now() - 2 * 3600 * 1000)),
        end_at: formatVnIso(new Date(Date.now() + 4 * 3600 * 1000)),
        is_backup: false,
        checked_in: true,
        checked_in_at: formatVnIso(new Date(Date.now() - 2 * 3600 * 1000)),
        readiness_passed: true,
        handover_note: null,
      },
      {
        id: 'shift-backup',
        user_id: 'u-r5',
        user_name: 'Vũ Thị Quản Lý (R5)',
        role: 'R5',
        shift_label: 'Trực dự phòng & Leo thang cấp 2',
        start_at: formatVnIso(new Date(Date.now() - 2 * 3600 * 1000)),
        end_at: formatVnIso(new Date(Date.now() + 8 * 3600 * 1000)),
        is_backup: true,
        checked_in: true,
        checked_in_at: formatVnIso(new Date(Date.now() - 2 * 3600 * 1000)),
        readiness_passed: true,
        handover_note: null,
      },
    ];

    this.components = [
      { id: 'c01', code: 'C01-C02', name: 'Ingest & Privacy Masking', status: 'MONITORED', cpu_pct: 28, memory_mb: 640, last_heartbeat: now, restart_count: 0 },
      { id: 'c03', code: 'C03-C04', name: 'Stream Relay & Ring Buffer', status: 'MONITORED', cpu_pct: 19, memory_mb: 512, last_heartbeat: now, restart_count: 0 },
      { id: 'c06', code: 'C06-C07', name: 'AI Video Tier 1 & Tier 2', status: 'MONITORED', cpu_pct: 52, memory_mb: 2048, last_heartbeat: now, restart_count: 0 },
      { id: 'c08', code: 'C08', name: 'Audio RAM & Keyword Worker', status: 'MONITORED', cpu_pct: 16, memory_mb: 380, last_heartbeat: now, restart_count: 0 },
      { id: 'c09', code: 'C09-C10', name: 'Risk Engine & Escalation Tracker', status: 'MONITORED', cpu_pct: 8, memory_mb: 190, last_heartbeat: now, restart_count: 0 },
      { id: 'c12', code: 'C12', name: 'Notification Service (Độc lập)', status: 'MONITORED', cpu_pct: 6, memory_mb: 128, last_heartbeat: now, restart_count: 0 },
      { id: 'c19', code: 'C19', name: 'Watchdog & External Heartbeat', status: 'MONITORED', cpu_pct: 4, memory_mb: 96, last_heartbeat: now, restart_count: 0 },
    ];

    this.incidents = [
      {
        id: 'inc-0001',
        component_id: 'cam-03',
        title: 'CAM-03 Cổng chính lệch giờ NTP 235 ms (vượt ngưỡng 200 ms)',
        severity: 'MEDIUM',
        status: 'OPEN',
        detected_at: formatVnIso(new Date(Date.now() - 360 * 1000)),
        resolved_at: null,
      },
    ];

    this.rules = [
      { id: 'R-01', name: 'S3 và âm thanh hoặc từ khóa kêu cứu → Mức 1', description: 'Tổ hợp hành vi giằng co mạnh kèm âm thanh kêu cứu', threshold: 0.78, window_sec: 15, cooldown_sec: 30, max_level: 1, school_hours_only: false, version: 'v1.4.0', enabled: true },
      { id: 'R-02', name: 'S3 rồi S4 (ngã quỵ, nằm bất động) → Mức 1', description: 'Va chạm mạnh dẫn tới ngã quỵ hoặc nằm bất động', threshold: 0.75, window_sec: 20, cooldown_sec: 30, max_level: 1, school_hours_only: false, version: 'v1.4.0', enabled: true },
      { id: 'R-03', name: 'Ngã kèm tiếng kêu cứu → Mức 1', description: 'Phát hiện ngã đột ngột kèm âm thanh la lớn/kêu cứu', threshold: 0.75, window_sec: 15, cooldown_sec: 30, max_level: 1, school_hours_only: false, version: 'v1.4.0', enabled: true },
      { id: 'R-04', name: 'S3 một mình → Mức 2', description: 'Xô đẩy, đánh đá đơn thuần không có tín hiệu S4/kêu cứu', threshold: 0.72, window_sec: 12, cooldown_sec: 30, max_level: 2, school_hours_only: false, version: 'v1.4.0', enabled: true },
      { id: 'R-08', name: 'Âm thanh/từ khóa đơn lẻ → Tối đa Mức 3 (R-13)', description: 'Trần mức R-13 bảo đảm âm thanh đơn lẻ không vượt Mức 3', threshold: 0.70, window_sec: 10, cooldown_sec: 30, max_level: 3, school_hours_only: true, version: 'v1.4.0', enabled: true },
    ];

    this.keywords = [
      { id: 'kw-1', code: 'KW-A01', group: 'A', label: 'Nhóm A · Tín hiệu kêu cứu khẩn (mã hóa cục bộ)', enabled: true },
      { id: 'kw-2', code: 'KW-A02', group: 'A', label: 'Nhóm A · Tín hiệu gọi hỗ trợ (mã hóa cục bộ)', enabled: true },
      { id: 'kw-3', code: 'KW-B01', group: 'B', label: 'Nhóm B · Tín hiệu đe dọa nghiêm trọng (mã hóa cục bộ)', enabled: true },
    ];

    this.labelingQueue = [
      {
        id: 'lbl-1',
        event_id: 'evt-0002',
        camera_id: 'cam-02',
        zone_id: 'zone-corridor-a',
        dataset_split: 'VAL',
        predicted_signals: ['VID-08', 'VID-02'],
        predicted_level: 2,
        label_a: { annotator_id: 'u-r3', is_incident: true, signal: 'VID-08', timestamp_sec: 12 },
        label_b: null,
        created_at: now,
      },
    ];

    this.drills = [
      {
        id: 'drl-0001',
        title: 'Diễn tập định kỳ phản ứng nhanh Mức 1 — Sân trường',
        camera_id: 'cam-01',
        zone_id: 'zone-courtyard',
        target_level: 1,
        status: 'COMPLETED',
        started_at: formatVnIso(new Date(Date.now() - 86400 * 1000)),
        completed_at: formatVnIso(new Date(Date.now() - 86400 * 1000 + 38000)),
        event_created_ms: 0,
        notified_ms: 1650,
        acknowledged_ms: 14200,
        verified_ms: 38000,
        is_drill: true,
      },
    ];

    this.appendAudit('system', 'R1', 'EVIDENCE_CREATED', evd1Id, hash1);
    this.appendAudit('system', 'R1', 'EVIDENCE_CREATED', evd2Id, hash2);
  }

  public triggerRiskEvent(params: {
    camera_id: string;
    signals: Array<{ type: SignalType; confidence: number; duration_sec?: number; self_recovered?: boolean }>;
    low_image_quality?: boolean;
    is_drill?: boolean;
    actor: UserAccount;
  }) {
    const cam = this.cameras.find((c) => c.id === params.camera_id) || this.cameras[0];
    const zone = this.zones.find((z) => z.id === cam.zone_id) || this.zones[0];
    const nowMs = Date.now();
    const recentAlert = this.alerts.find(
      (a) => a.camera_id === cam.id && a.state !== 'CLOSED' && a.kind === 'SAFETY'
    );

    const evalOut = evaluateRisk({
      camera_id: cam.id,
      zone_id: zone.id,
      signals: params.signals.map((s) => ({ ...s, timestamp: formatVnIso() })),
      low_image_quality: Boolean(params.low_image_quality),
      school_hours_active: true,
      zone_threshold_override: zone.level_threshold_override,
      signal_modes: this.signalModes,
      existing_recent_alert: recentAlert
        ? {
            id: recentAlert.id,
            level: recentAlert.level,
            last_updated_ms: new Date(recentAlert.updated_at).getTime(),
            cooldown_sec: 30,
          }
        : null,
      now_ms: nowMs,
      model_version: 'pose-t2-v1.2.0 + audio-ram-v1.1.0',
      rule_version: 'rules-v1.4.0',
    });

    const eventId = `evt-${crypto.randomUUID().slice(0, 8)}`;
    const evdId = `evd-${crypto.randomUUID().slice(0, 8)}`;
    const sha = crypto.createHash('sha256').update(`${eventId}:${cam.id}:${nowMs}`).digest('hex');

    const evd: EvidenceRecord = {
      id: evdId,
      event_id: eventId,
      camera_id: cam.id,
      zone_id: zone.id,
      clip_duration_sec: 30,
      pre_sec: 10,
      post_sec: 20,
      sha256_hash: sha,
      masked_verified: true,
      audio_stripped: !zone.audio_approved,
      preview_image: cam.preview_image,
      created_at: formatVnIso(),
      expires_at: formatVnIso(new Date(nowMs + this.retentionPolicy.clip_days * 86400 * 1000)),
    };
    this.evidence.unshift(evd);

    const evt: EventRecord = {
      id: eventId,
      camera_id: cam.id,
      zone_id: zone.id,
      state: evalOut.effective_mode === 'SHADOW' ? 'RECORDED_SHADOW' : 'ALERTED',
      signal_types: params.signals.map((s) => s.type),
      signal_mode: evalOut.effective_mode,
      level: evalOut.level,
      escalation_stage: evalOut.escalation_stage,
      rule_id: evalOut.rule_id,
      rule_version: evalOut.rule_version,
      model_version: evalOut.model_version,
      explanation_vi: evalOut.explanation_vi,
      low_quality_flagged: evalOut.low_quality_flagged,
      is_drill: Boolean(params.is_drill),
      evidence_id: evdId,
      occurred_at: formatVnIso(),
    };
    this.events.unshift(evt);
    this.appendAudit(params.actor.id, params.actor.role, 'EVENT_CREATED', eventId, sha);

    let alertResult: AlertRecord | null = null;
    if (evalOut.effective_mode !== 'SHADOW' && evalOut.effective_mode !== 'OFF' && evalOut.should_emit) {
      if (evalOut.deduplicated_action === 'UPGRADE' && recentAlert) {
        recentAlert.level = evalOut.level;
        recentAlert.escalation_state = evalOut.escalation_stage;
        recentAlert.rule_id = evalOut.rule_id;
        recentAlert.explanation_vi = evalOut.explanation_vi;
        recentAlert.updated_at = formatVnIso();
        recentAlert.version += 1;
        recentAlert.actions.push({
          id: crypto.randomUUID(),
          action: 'LEVEL_UPGRADED',
          actor_id: 'risk-engine',
          actor_name: 'Risk Engine (C09)',
          note: `Nâng mức cảnh báo lên Mức ${evalOut.level} (${evalOut.rule_id})`,
          created_at: formatVnIso(),
        });
        alertResult = recentAlert;
        this.broadcastSse('alert.updated', { alert: recentAlert });
      } else {
        const slaSec = evalOut.level === 1 ? this.escalationPolicy.level1_ack_sla_sec : this.escalationPolicy.level2_ack_sla_sec;
        const newAlert: AlertRecord = {
          id: `alt-${crypto.randomUUID().slice(0, 8)}`,
          event_id: eventId,
          camera_id: cam.id,
          zone_id: zone.id,
          kind: 'SAFETY',
          level: evalOut.level,
          state: 'NOTIFIED',
          escalation_state: evalOut.escalation_stage,
          escalation_step_index: 1,
          signal_mode: evalOut.effective_mode,
          rule_id: evalOut.rule_id,
          explanation_vi: evalOut.explanation_vi,
          ack_deadline_at: formatVnIso(new Date(nowMs + slaSec * 1000)),
          acknowledged_by: null,
          acknowledged_at: null,
          snoozed_until: null,
          evidence_viewed: false,
          verify_result: null,
          reason_code: null,
          assigned_to: 'Người trực ca hiện tại',
          case_id: null,
          is_drill: Boolean(params.is_drill),
          actions: [
            {
              id: crypto.randomUUID(),
              action: 'NOTIFIED',
              actor_id: 'system-c12',
              actor_name: 'Notification Service (C12)',
              note: `Phát thông báo Mức ${evalOut.level}${params.is_drill ? ' [DIỄN TẬP]' : ''}`,
              created_at: formatVnIso(),
            },
          ],
          version: 1,
          created_at: formatVnIso(),
          updated_at: formatVnIso(),
        };
        this.alerts.unshift(newAlert);
        alertResult = newAlert;
        this.broadcastSse('alert.created', { alert: newAlert });
      }
    }

    return { event: evt, alert: alertResult, evaluation: evalOut };
  }

  public createTypeDApproval(params: {
    operation_type: TypeDOperation;
    target_id: string;
    summary_vi: string;
    payload: Record<string, unknown>;
    requester: UserAccount;
  }): ApprovalRequest {
    const req: ApprovalRequest = {
      id: `apr-${crypto.randomUUID().slice(0, 8)}`,
      operation_type: params.operation_type,
      target_id: params.target_id,
      summary_vi: params.summary_vi,
      payload: params.payload,
      requester_id: params.requester.id,
      requester_name: params.requester.full_name,
      requester_role: params.requester.role,
      status: 'PENDING',
      approver_id: null,
      approver_name: null,
      decision_note: null,
      created_at: formatVnIso(),
      decided_at: null,
    };
    this.approvals.unshift(req);
    this.appendAudit(params.requester.id, params.requester.role, 'APPROVAL_REQUESTED', req.id);
    this.broadcastSse('approval.requested', { approval: req });
    return req;
  }

  public decideApproval(approvalId: string, approver: UserAccount, approved: boolean, note: string): { ok: true; approval: ApprovalRequest } | { ok: false; status: number; code: string; message: string } {
    const req = this.approvals.find((a) => a.id === approvalId);
    if (!req) {
      return { ok: false, status: 404, code: 'NOT_FOUND', message: 'Không tìm thấy yêu cầu phê duyệt.' };
    }
    if (req.status !== 'PENDING') {
      return { ok: false, status: 409, code: 'ALREADY_DECIDED', message: 'Yêu cầu này đã được xử lý trước đó.' };
    }
    if (req.requester_id === approver.id) {
      return {
        ok: false,
        status: 403,
        code: 'TWO_PERSON_VIOLATION',
        message: 'Vi phạm quy tắc duyệt hai người: người phê duyệt phải khác người yêu cầu.',
      };
    }

    req.status = approved ? 'APPROVED' : 'REJECTED';
    req.approver_id = approver.id;
    req.approver_name = approver.full_name;
    req.decision_note = note;
    req.decided_at = formatVnIso();

    if (approved) {
      if (req.operation_type === 'SIGNAL_MODE_CHANGE') {
        const sig = req.payload.signal_type as SignalType;
        const mode = req.payload.target_mode as SignalMode;
        if (sig && mode) {
          this.signalModes[sig] = mode;
          this.broadcastSse('status.ai', { signal_type: sig, mode });
        }
      } else if (req.operation_type === 'PRIVACY_MASK_UPDATE') {
        const cam = this.cameras.find((c) => c.id === req.target_id);
        if (cam && Array.isArray(req.payload.privacy_masks)) {
          cam.privacy_masks = req.payload.privacy_masks as CameraRecord['privacy_masks'];
          cam.version += 1;
          cam.updated_at = formatVnIso();
        }
      } else if (req.operation_type === 'KEYWORD_LIST_UPDATE') {
        const kwId = req.payload.keyword_id as string;
        const enabled = req.payload.enabled as boolean;
        const kw = this.keywords.find((k) => k.id === kwId);
        if (kw && typeof enabled === 'boolean') {
          kw.enabled = enabled;
        }
      } else if (req.operation_type === 'RULE_UPDATE') {
        const r = this.rules.find((item) => item.id === req.target_id);
        if (r && typeof req.payload.threshold === 'number') {
          r.threshold = req.payload.threshold;
        }
        if (r && typeof req.payload.enabled === 'boolean') {
          r.enabled = req.payload.enabled;
        }
      }
    }

    this.appendAudit(approver.id, approver.role, approved ? 'APPROVAL_APPROVED' : 'APPROVAL_REJECTED', req.id);
    this.broadcastSse('approval.decided', { approval: req });
    return { ok: true, approval: req };
  }
}
