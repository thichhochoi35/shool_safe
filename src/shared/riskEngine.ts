import type {
  AlertLevel,
  EscalationState,
  SignalMode,
  SignalObservation,
  SignalType,
} from './types.ts';

export interface RiskEvaluationInput {
  camera_id: string;
  zone_id: string;
  signals: SignalObservation[];
  low_image_quality: boolean;
  school_hours_active: boolean;
  zone_threshold_override?: AlertLevel | null;
  signal_modes: Record<SignalType, SignalMode>;
  existing_recent_alert?: {
    id: string;
    level: AlertLevel;
    last_updated_ms: number;
    cooldown_sec: number;
  } | null;
  now_ms: number;
  model_version: string;
  rule_version: string;
}

export interface RiskEvaluationOutput {
  should_emit: boolean;
  deduplicated_action: 'CREATE' | 'UPGRADE' | 'COOLDOWN_SKIP';
  level: AlertLevel;
  escalation_stage: EscalationState;
  rule_id: string;
  explanation_vi: string;
  effective_mode: SignalMode;
  low_quality_flagged: boolean;
  rule_version: string;
  model_version: string;
}

const CRY_FOR_HELP_AUDIO: SignalType[] = ['AUD-01', 'AUD-02', 'AUD-06'];
const AUDIO_OR_KEYWORD: SignalType[] = ['AUD-01', 'AUD-02', 'AUD-03', 'AUD-04', 'AUD-05', 'AUD-06', 'AUD-07'];
const VIDEO_SIGNALS: SignalType[] = ['VID-01', 'VID-02', 'VID-03', 'VID-04', 'VID-05', 'VID-06', 'VID-07', 'VID-08', 'VID-09'];

function hasAny(types: SignalType[], candidates: SignalType[]): boolean {
  return candidates.some((c) => types.includes(c));
}

function highestMode(modes: SignalMode[]): SignalMode {
  if (modes.includes('ALERT_FULL')) return 'ALERT_FULL';
  if (modes.includes('ALERT_LOW')) return 'ALERT_LOW';
  if (modes.includes('SHADOW')) return 'SHADOW';
  return 'OFF';
}

export function deriveEscalationStage(signals: SignalObservation[]): EscalationState {
  const types = signals.map((s) => s.type);
  if (
    hasAny(types, ['VID-06', 'VID-07']) ||
    signals.some((s) => s.escalation_hint === 'S4')
  ) {
    return 'S4';
  }
  if (
    hasAny(types, ['VID-03', 'VID-04']) ||
    signals.some((s) => s.escalation_hint === 'S3')
  ) {
    return 'S3';
  }
  if (
    hasAny(types, ['VID-02', 'VID-05', 'VID-08', 'VID-09']) ||
    signals.some((s) => s.escalation_hint === 'S2')
  ) {
    return 'S2';
  }
  if (types.includes('VID-01') || hasAny(types, AUDIO_OR_KEYWORD) || signals.some((s) => s.escalation_hint === 'S1')) {
    return 'S1';
  }
  return 'S0';
}

export function evaluateRisk(input: RiskEvaluationInput): RiskEvaluationOutput {
  const types = input.signals.map((s) => s.type);
  const modes = types.map((t) => input.signal_modes[t] ?? 'SHADOW');
  const effective_mode = highestMode(modes);

  if (effective_mode === 'OFF' || types.length === 0) {
    return {
      should_emit: false,
      deduplicated_action: 'COOLDOWN_SKIP',
      level: 4,
      escalation_stage: 'S0',
      rule_id: 'R-00',
      explanation_vi: 'Không có tín hiệu hoạt động trong vùng quan sát.',
      effective_mode: 'OFF',
      low_quality_flagged: input.low_image_quality,
      rule_version: input.rule_version,
      model_version: input.model_version,
    };
  }

  const stage = deriveEscalationStage(input.signals);
  const hasVideo = hasAny(types, VIDEO_SIGNALS);
  const hasAudio = hasAny(types, AUDIO_OR_KEYWORD);
  const hasCryForHelp = hasAny(types, CRY_FOR_HELP_AUDIO);
  const hasS3 = stage === 'S3' || hasAny(types, ['VID-03', 'VID-04']);
  const hasS4 = stage === 'S4' || hasAny(types, ['VID-06', 'VID-07']);
  const hasFall = hasAny(types, ['VID-05', 'VID-06']);
  const motionlessLong = input.signals.some((s) => s.type === 'VID-07' && (s.duration_sec ?? 20) >= 20);
  const briefSelfRecover = input.signals.some((s) => s.type === 'VID-05' && s.self_recovered === true);
  const hasSurrounding = types.includes('VID-08');
  const hasS2 = stage === 'S2' || hasAny(types, ['VID-02']);

  let level: AlertLevel = 4;
  let rule_id = 'R-09';
  let explanation_vi = 'Tín hiệu cho thấy có tiếp xúc hoặc va đập đơn lẻ cần theo dõi thêm.';

  // Decision table R-01 through R-15 (neutral Vietnamese phrasing per Rule 5.7)
  if (hasS3 && hasCryForHelp) {
    level = 1;
    rule_id = 'R-01';
    explanation_vi = 'Tín hiệu cho thấy giằng co mạnh (S3) kèm âm thanh hoặc từ khóa nghi ngờ kêu cứu tại khu vực.';
  } else if (hasS3 && hasS4) {
    level = 1;
    rule_id = 'R-02';
    explanation_vi = 'Tín hiệu cho thấy va chạm mạnh (S3) nối tiếp trạng thái ngã quỵ hoặc bất động (S4).';
  } else if (hasFall && hasCryForHelp) {
    level = 1;
    rule_id = 'R-03';
    explanation_vi = 'Tín hiệu cho thấy trạng thái ngã đột ngột kèm âm thanh nghi ngờ kêu cứu.';
  } else if (hasS3) {
    level = 2;
    rule_id = 'R-04';
    explanation_vi = 'Tín hiệu cho thấy xô đẩy hoặc vung tay chân nhanh kéo dài (S3), cần kiểm tra trực tiếp.';
  } else if (hasFall && motionlessLong) {
    level = 2;
    rule_id = 'R-05';
    explanation_vi = 'Tín hiệu cho thấy trạng thái nằm bất động từ 20 giây sau khi ngã.';
  } else if (hasS2 && hasSurrounding) {
    level = 2;
    rule_id = 'R-06';
    explanation_vi = 'Tín hiệu cho thấy tiếp xúc va chạm (S2) kèm dấu hiệu tụ tập vây quanh.';
  } else if (hasS2 && !briefSelfRecover) {
    level = 3;
    rule_id = 'R-07';
    explanation_vi = 'Tín hiệu cho thấy va chạm ở mức trung bình (S2), đề nghị quan sát bổ sung.';
  } else if (!hasVideo && hasAudio) {
    // R-08 & R-13: Audio/keyword alone capped at Level 3 (max level ceiling)
    level = 3;
    rule_id = 'R-08';
    explanation_vi = 'Tín hiệu âm thanh hoặc từ khóa đơn lẻ (giới hạn tối đa Mức 3 theo quy tắc R-13).';
  } else if (briefSelfRecover) {
    level = 4;
    rule_id = 'R-10';
    explanation_vi = 'Tín hiệu cho thấy ngã ngắn và đã tự đứng dậy, ghi nhận mức tham khảo.';
  } else {
    level = 4;
    rule_id = 'R-09';
    explanation_vi = 'Tín hiệu cho thấy va đập nhẹ hoặc theo dõi chuyển động đơn lẻ (S1).';
  }

  // R-13: Level ceiling — audio/keyword alone NEVER exceeds Level 3
  if (!hasVideo && hasAudio && level < 3) {
    level = 3;
    rule_id = 'R-13';
  }

  // R-15: School hours & zone context (only lowers priority for non-Level-1 when outside school hours if zone override is set)
  if (input.zone_threshold_override && level > input.zone_threshold_override) {
    // Zone sensitivity override can elevate awareness, never suppress Level 1
    level = input.zone_threshold_override;
    rule_id = 'R-15';
  }

  // R-14: Low image quality flags the event, NEVER downgrades Level 1
  if (input.low_image_quality) {
    explanation_vi += ' Lưu ý: chất lượng hình ảnh tại thời điểm phát hiện bị suy giảm (R-14).';
  }

  // R-11 & R-12: Merge window upgrade-only & 30s cooldown deduplication
  let deduplicated_action: 'CREATE' | 'UPGRADE' | 'COOLDOWN_SKIP' = 'CREATE';
  let should_emit = true;

  if (input.existing_recent_alert) {
    const elapsedSec = (input.now_ms - input.existing_recent_alert.last_updated_ms) / 1000;
    const cooldown = input.existing_recent_alert.cooldown_sec || 30;
    if (level < input.existing_recent_alert.level) {
      // R-11: Higher severity (smaller number) upgrades existing alert without creating a duplicate
      deduplicated_action = 'UPGRADE';
      rule_id = `${rule_id}+R-11`;
    } else if (elapsedSec < cooldown) {
      // R-12: Same or lower severity within 30s cooldown -> skip duplicate, never downgrade
      deduplicated_action = 'COOLDOWN_SKIP';
      should_emit = false;
      level = input.existing_recent_alert.level;
    }
  }

  return {
    should_emit,
    deduplicated_action,
    level,
    escalation_stage: stage,
    rule_id,
    explanation_vi,
    effective_mode,
    low_quality_flagged: input.low_image_quality,
    rule_version: input.rule_version,
    model_version: input.model_version,
  };
}
