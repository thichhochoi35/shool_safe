// Shared OpenAPI v1.0 types and enums (Master Plan Section 9)
// Note: Standard TypeScript union/const types used for native Node 22 strip-types compatibility.

export type AlertLevel = 1 | 2 | 3 | 4;
export type AlertKind = 'SAFETY' | 'TECHNICAL';

export type AlertState =
  | 'NEW'
  | 'NOTIFIED'
  | 'ESCALATED'
  | 'ESCALATION_EXHAUSTED'
  | 'SNOOZED'
  | 'ACKNOWLEDGED'
  | 'VERIFYING'
  | 'VERIFIED'
  | 'CASE_LINKED'
  | 'CLOSED';

export type VerifyResult =
  | 'CONFIRMED'
  | 'FALSE_POSITIVE'
  | 'INCONCLUSIVE'
  | 'NEED_ONSITE_CHECK'
  | 'DUPLICATE';

export type CaseState =
  | 'OPEN'
  | 'IN_PROGRESS'
  | 'WAITING'
  | 'CLOSED'
  | 'REOPENED'
  | 'CANCELLED';

export type EventState =
  | 'DETECTED'
  | 'RECORDED_SHADOW'
  | 'LABELED'
  | 'ALERTED'
  | 'MERGED'
  | 'ARCHIVED';

export type CameraState =
  | 'ONLINE'
  | 'RECONNECTING'
  | 'OFFLINE'
  | 'DEGRADED'
  | 'MAINTENANCE'
  | 'UNKNOWN';

export type ZoneState =
  | 'MONITORED'
  | 'PARTIAL'
  | 'DEGRADED'
  | 'NOT_MONITORED'
  | 'MAINTENANCE'
  | 'UNKNOWN';

export type SignalMode = 'OFF' | 'SHADOW' | 'ALERT_LOW' | 'ALERT_FULL';

export type SignalType =
  | 'VID-01' | 'VID-02' | 'VID-03' | 'VID-04' | 'VID-05'
  | 'VID-06' | 'VID-07' | 'VID-08' | 'VID-09'
  | 'AUD-01' | 'AUD-02' | 'AUD-03' | 'AUD-04' | 'AUD-05' | 'AUD-06' | 'AUD-07';

export type EscalationState = 'S0' | 'S1' | 'S2' | 'S3' | 'S4';

export type RoleCode = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7';

export type FeatureStatus =
  | 'DEVELOPING'
  | 'READY_FOR_TEST'
  | 'ACCEPTED'
  | 'LIVE'
  | 'LOCKED';

export type FeaturePhase = 'GĐ0' | 'MVP' | 'P1' | 'P2';
export type RuntimeEnvironment = 'TEST-1' | 'TEST-2' | 'STAGING' | 'PILOT';

export interface FeatureEntry {
  code: string;
  name: string;
  group: string;
  phase: FeaturePhase;
  milestone: string;
  screen: string;
  wp: string;
  tst: string;
  ops: string;
  status: FeatureStatus;
  since: string;
  note: string;
  proposed_by?: string;
  build?: string;
  evidence?: string;
}

export interface FeatureStatusDocument {
  version: string;
  generated_at: string;
  build: string;
  environment: RuntimeEnvironment;
  features: FeatureEntry[];
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  trace_id: string;
  server_time: string;
}

export interface UserAccount {
  id: string;
  email: string;
  full_name: string;
  role: RoleCode;
  active: boolean;
  mfa_enabled: boolean;
  session_version: number;
  created_at: string;
  is_mock?: boolean;
}

export interface PrivacyMaskRect {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CameraRecord {
  id: string;
  name: string;
  zone_id: string;
  rtsp_ref: string;
  secret_ref: string;
  state: CameraState;
  fps: number;
  brightness: number;
  sharpness: number;
  frozen: boolean;
  occluded: boolean;
  ntp_offset_ms: number;
  max_connections: number;
  active_connections: number;
  maintenance_until: string | null;
  qualification_passed: boolean;
  qualification_notes: string;
  privacy_masks: PrivacyMaskRect[];
  preview_image: string;
  version: number;
  updated_at: string;
  is_mock?: boolean;
}

export interface ZoneRecord {
  id: string;
  name: string;
  location_type: string;
  state: ZoneState;
  audio_approved: boolean;
  roi_polygons: Array<{ id: string; label: string; points: Array<[number, number]> }>;
  camera_ids: string[];
  level_threshold_override: AlertLevel | null;
  version: number;
  is_mock?: boolean;
}

export interface SignalObservation {
  type: SignalType;
  confidence: number;
  timestamp: string;
  escalation_hint?: EscalationState;
  duration_sec?: number;
  self_recovered?: boolean;
  keyword_code?: string;
}

export interface EventRecord {
  id: string;
  camera_id: string;
  zone_id: string;
  state: EventState;
  signal_types: SignalType[];
  signal_mode: SignalMode;
  level: AlertLevel;
  escalation_stage: EscalationState;
  rule_id: string;
  rule_version: string;
  model_version: string;
  explanation_vi: string;
  low_quality_flagged: boolean;
  is_drill: boolean;
  evidence_id: string | null;
  occurred_at: string;
  is_mock?: boolean;
}

export interface AlertActionLog {
  id: string;
  action: string;
  actor_id: string;
  actor_name: string;
  note: string;
  created_at: string;
}

export interface AlertRecord {
  id: string;
  event_id: string;
  camera_id: string;
  zone_id: string;
  kind: AlertKind;
  level: AlertLevel;
  state: AlertState;
  escalation_state: EscalationState;
  escalation_step_index: number;
  signal_mode: SignalMode;
  rule_id: string;
  explanation_vi: string;
  ack_deadline_at: string;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  snoozed_until: string | null;
  evidence_viewed: boolean;
  verify_result: VerifyResult | null;
  reason_code: string | null;
  assigned_to: string | null;
  case_id: string | null;
  is_drill: boolean;
  actions: AlertActionLog[];
  version: number;
  created_at: string;
  updated_at: string;
  is_mock?: boolean;
}

export interface EvidenceRecord {
  id: string;
  event_id: string;
  camera_id: string;
  zone_id: string;
  clip_duration_sec: number;
  pre_sec: number;
  post_sec: number;
  sha256_hash: string;
  masked_verified: boolean;
  audio_stripped: boolean;
  preview_image: string;
  created_at: string;
  expires_at: string;
  is_mock?: boolean;
}

export interface EvidenceAccessLog {
  id: string;
  evidence_id: string;
  actor_id: string;
  actor_name: string;
  action: 'VIEW_STREAM' | 'VIEW_SNAPSHOT' | 'REQUEST_DOWNLOAD' | 'DOWNLOAD_SIGNED';
  watermark_text: string;
  created_at: string;
}

export interface CaseEntry {
  id: string;
  author_id: string;
  author_name: string;
  content: string;
  created_at: string;
}

export interface CaseRecord {
  id: string;
  title: string;
  state: CaseState;
  zone_id: string;
  assignee_id: string | null;
  assignee_name: string | null;
  linked_alert_ids: string[];
  linked_event_ids: string[];
  final_outcome: string | null;
  is_manual_report: boolean;
  entries: CaseEntry[];
  version: number;
  created_at: string;
  updated_at: string;
  is_mock?: boolean;
}

export type TypeDOperation =
  | 'PRIVACY_MASK_UPDATE'
  | 'EVIDENCE_DOWNLOAD'
  | 'SIGNAL_MODE_CHANGE'
  | 'RULE_UPDATE'
  | 'KEYWORD_LIST_UPDATE';

export interface ApprovalRequest {
  id: string;
  operation_type: TypeDOperation;
  target_id: string;
  summary_vi: string;
  payload: Record<string, unknown>;
  requester_id: string;
  requester_name: string;
  requester_role: RoleCode;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  approver_id: string | null;
  approver_name: string | null;
  decision_note: string | null;
  created_at: string;
  decided_at: string | null;
  is_mock?: boolean;
}

export interface DutyShift {
  id: string;
  user_id: string;
  user_name: string;
  role: RoleCode;
  shift_label: string;
  start_at: string;
  end_at: string;
  is_backup: boolean;
  checked_in: boolean;
  checked_in_at: string | null;
  readiness_passed: boolean;
  handover_note: string | null;
  is_mock?: boolean;
}

export interface AuditHashEntry {
  seq: number;
  id: string;
  timestamp: string;
  actor_id: string;
  actor_role: string;
  action: string;
  target: string;
  evidence_hash: string | null;
  prev_hash: string;
  entry_hash: string;
}

export interface SystemComponentStatus {
  id: string;
  code: string;
  name: string;
  status: 'MONITORED' | 'DEGRADED' | 'NOT_MONITORED' | 'MAINTENANCE' | 'UNKNOWN';
  cpu_pct: number;
  memory_mb: number;
  last_heartbeat: string;
  restart_count: number;
  is_mock?: boolean;
}

export interface TechnicalIncident {
  id: string;
  component_id: string;
  title: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'OPEN' | 'RESOLVED';
  detected_at: string;
  resolved_at: string | null;
  is_mock?: boolean;
}

export interface RuleConfig {
  id: string;
  name: string;
  description: string;
  threshold: number;
  window_sec: number;
  cooldown_sec: number;
  max_level: AlertLevel;
  school_hours_only: boolean;
  version: string;
  enabled: boolean;
  is_mock?: boolean;
}

export interface DrillRecord {
  id: string;
  title: string;
  camera_id: string;
  zone_id: string;
  target_level: AlertLevel;
  status: 'RUNNING' | 'COMPLETED';
  started_at: string;
  completed_at: string | null;
  event_created_ms: number;
  notified_ms: number | null;
  acknowledged_ms: number | null;
  verified_ms: number | null;
  is_drill: true;
  is_mock?: boolean;
}

export interface LabelingItem {
  id: string;
  event_id: string;
  camera_id: string;
  zone_id: string;
  dataset_split: 'DEV' | 'VAL' | 'HOLDOUT';
  predicted_signals: SignalType[];
  predicted_level: AlertLevel;
  label_a: { annotator_id: string; is_incident: boolean; signal: string; timestamp_sec: number } | null;
  label_b: { annotator_id: string; is_incident: boolean; signal: string; timestamp_sec: number } | null;
  created_at: string;
  is_mock?: boolean;
}

export const ROLE_LABELS: Record<RoleCode, string> = {
  R1: 'Quản trị kỹ thuật',
  R2: 'Quản trị dữ liệu & Riêng tư',
  R3: 'Người đánh giá / Gán nhãn AI',
  R4: 'Người trực / Bảo vệ',
  R5: 'Quản lý nhà trường',
  R6: 'Lãnh đạo / Ban giám hiệu',
  R7: 'Kiểm toán / Thanh tra',
};

export const FEATURE_STATUS_LABELS: Record<FeatureStatus, string> = {
  DEVELOPING: 'Đang phát triển',
  READY_FOR_TEST: 'Sẵn sàng thử',
  ACCEPTED: 'Đã nghiệm thu',
  LIVE: 'Đang vận hành',
  LOCKED: 'Tạm khóa',
};
