import type {
  AlertRecord,
  ApprovalRequest,
  AuditHashEntry,
  CameraRecord,
  CaseRecord,
  DrillRecord,
  DutyShift,
  EventRecord,
  EvidenceRecord,
  LabelingItem,
  RuleConfig,
  SystemComponentStatus,
  TechnicalIncident,
  ZoneRecord,
} from '../shared/types.ts';

// DES-08 Sample Fixtures: 100% OpenAPI valid, every record has is_mock=true, live statuses are UNKNOWN ("Chưa kết nối")
const MOCK_TIME = '2026-12-07T09:00:00+07:00';

export const MOCK_CAMERAS: CameraRecord[] = [
  {
    id: 'mock-cam-01',
    name: 'CAM-MẪU-01 · Sân trường (DỮ LIỆU MẪU)',
    zone_id: 'mock-zone-01',
    rtsp_ref: 'rtsp://sample-only/cam-01',
    secret_ref: 'vault://sample/cam-01',
    state: 'UNKNOWN',
    fps: 0,
    brightness: 0,
    sharpness: 0,
    frozen: false,
    occluded: false,
    ntp_offset_ms: 0,
    max_connections: 4,
    active_connections: 0,
    maintenance_until: null,
    qualification_passed: false,
    qualification_notes: 'Dữ liệu mẫu thiết kế — Chưa kết nối',
    privacy_masks: [{ id: 'pm-m1', label: 'Vùng che mẫu', x: 10, y: 10, w: 20, h: 15 }],
    preview_image: '/src/assets/images/cam_courtyard_synthetic_1796699204715.jpg',
    version: 1,
    updated_at: MOCK_TIME,
    is_mock: true,
  },
  {
    id: 'mock-cam-02',
    name: 'CAM-MẪU-02 · Hành lang (DỮ LIỆU MẪU)',
    zone_id: 'mock-zone-02',
    rtsp_ref: 'rtsp://sample-only/cam-02',
    secret_ref: 'vault://sample/cam-02',
    state: 'UNKNOWN',
    fps: 0,
    brightness: 0,
    sharpness: 0,
    frozen: false,
    occluded: false,
    ntp_offset_ms: 0,
    max_connections: 4,
    active_connections: 0,
    maintenance_until: null,
    qualification_passed: false,
    qualification_notes: 'Dữ liệu mẫu thiết kế — Chưa kết nối',
    privacy_masks: [],
    preview_image: '/src/assets/images/cam_corridor_synthetic_1796699203196.jpg',
    version: 1,
    updated_at: MOCK_TIME,
    is_mock: true,
  },
];

export const MOCK_ZONES: ZoneRecord[] = [
  {
    id: 'mock-zone-01',
    name: 'Khu vực mẫu A — Sân trường',
    location_type: 'Sân công cộng',
    state: 'UNKNOWN',
    audio_approved: false,
    roi_polygons: [],
    camera_ids: ['mock-cam-01'],
    level_threshold_override: null,
    version: 1,
    is_mock: true,
  },
];

export const MOCK_EVENTS: EventRecord[] = [
  {
    id: 'mock-evt-01',
    camera_id: 'mock-cam-01',
    zone_id: 'mock-zone-01',
    state: 'RECORDED_SHADOW',
    signal_types: ['VID-03', 'AUD-02'],
    signal_mode: 'SHADOW',
    level: 1,
    escalation_stage: 'S3',
    rule_id: 'R-01',
    rule_version: 'rules-sample',
    model_version: 'sample-v0',
    explanation_vi: 'DỮ LIỆU MẪU: Tín hiệu cho thấy giằng co mạnh (S3) kèm âm thanh nghi ngờ kêu cứu.',
    low_quality_flagged: false,
    is_drill: false,
    evidence_id: 'mock-evd-01',
    occurred_at: MOCK_TIME,
    is_mock: true,
  },
];

export const MOCK_EVIDENCE: EvidenceRecord[] = [
  {
    id: 'mock-evd-01',
    event_id: 'mock-evt-01',
    camera_id: 'mock-cam-01',
    zone_id: 'mock-zone-01',
    clip_duration_sec: 30,
    pre_sec: 10,
    post_sec: 20,
    sha256_hash: '0000000000000000000000000000000000000000000000000000000000000000',
    masked_verified: true,
    audio_stripped: true,
    preview_image: '/src/assets/images/cam_courtyard_synthetic_1796699204715.jpg',
    created_at: MOCK_TIME,
    expires_at: MOCK_TIME,
    is_mock: true,
  },
];

export const MOCK_ALERTS: AlertRecord[] = [
  {
    id: 'mock-alt-01',
    event_id: 'mock-evt-01',
    camera_id: 'mock-cam-01',
    zone_id: 'mock-zone-01',
    kind: 'SAFETY',
    level: 1,
    state: 'ESCALATION_EXHAUSTED',
    escalation_state: 'S3',
    escalation_step_index: 3,
    signal_mode: 'SHADOW',
    rule_id: 'R-01',
    explanation_vi: 'DỮ LIỆU MẪU: Cảnh báo mẫu Mức 1 phục vụ kiểm tra UI Shell (Chưa kết nối dịch vụ thật).',
    ack_deadline_at: MOCK_TIME,
    acknowledged_by: null,
    acknowledged_at: null,
    snoozed_until: null,
    evidence_viewed: false,
    verify_result: null,
    reason_code: null,
    assigned_to: 'Người trực mẫu',
    case_id: null,
    is_drill: false,
    actions: [],
    version: 1,
    created_at: MOCK_TIME,
    updated_at: MOCK_TIME,
    is_mock: true,
  },
];

export const MOCK_CASES: CaseRecord[] = [
  {
    id: 'mock-case-01',
    title: 'Hồ sơ vụ việc mẫu (DỮ LIỆU MẪU)',
    state: 'OPEN',
    zone_id: 'mock-zone-01',
    assignee_id: null,
    assignee_name: 'Chưa kết nối',
    linked_alert_ids: ['mock-alt-01'],
    linked_event_ids: ['mock-evt-01'],
    final_outcome: null,
    is_manual_report: false,
    entries: [],
    version: 1,
    created_at: MOCK_TIME,
    updated_at: MOCK_TIME,
    is_mock: true,
  },
];

export const MOCK_APPROVALS: ApprovalRequest[] = [
  {
    id: 'mock-apr-01',
    operation_type: 'SIGNAL_MODE_CHANGE',
    target_id: 'VID-08',
    summary_vi: 'DỮ LIỆU MẪU: Yêu cầu duyệt hai người mẫu',
    payload: {},
    requester_id: 'mock-r2',
    requester_name: 'Quản trị dữ liệu mẫu',
    requester_role: 'R2',
    status: 'PENDING',
    approver_id: null,
    approver_name: null,
    decision_note: null,
    created_at: MOCK_TIME,
    decided_at: null,
    is_mock: true,
  },
];

export const MOCK_SHIFTS: DutyShift[] = [
  {
    id: 'mock-shift-1',
    user_id: 'mock-r4',
    user_name: 'Người trực mẫu',
    role: 'R4',
    shift_label: 'Ca mẫu (DỮ LIỆU MẪU)',
    start_at: MOCK_TIME,
    end_at: MOCK_TIME,
    is_backup: false,
    checked_in: false,
    checked_in_at: null,
    readiness_passed: false,
    handover_note: null,
    is_mock: true,
  },
];

export const MOCK_COMPONENTS: SystemComponentStatus[] = [
  {
    id: 'mock-c01',
    code: 'C01-C19',
    name: 'Hệ thống dịch vụ (Chưa kết nối — DỮ LIỆU MẪU)',
    status: 'UNKNOWN',
    cpu_pct: 0,
    memory_mb: 0,
    last_heartbeat: MOCK_TIME,
    restart_count: 0,
    is_mock: true,
  },
];

export const MOCK_INCIDENTS: TechnicalIncident[] = [];
export const MOCK_RULES: RuleConfig[] = [];
export const MOCK_DRILLS: DrillRecord[] = [];
export const MOCK_LABELING: LabelingItem[] = [];
export const MOCK_AUDIT: AuditHashEntry[] = [];
