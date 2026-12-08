import type {
  FeatureStatus,
  FeatureStatusDocument,
  RuntimeEnvironment,
} from '../shared/types.ts';
import {
  MOCK_ALERTS,
  MOCK_APPROVALS,
  MOCK_AUDIT,
  MOCK_CAMERAS,
  MOCK_CASES,
  MOCK_COMPONENTS,
  MOCK_DRILLS,
  MOCK_EVENTS,
  MOCK_EVIDENCE,
  MOCK_INCIDENTS,
  MOCK_LABELING,
  MOCK_RULES,
  MOCK_SHIFTS,
  MOCK_ZONES,
} from './fixtures.ts';

export class ApiClientError extends Error {
  public status: number;
  public code: string;
  public trace_id?: string;

  constructor(status: number, code: string, message: string, trace_id?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.trace_id = trace_id;
  }
}

function makeIdempotencyKey(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export class HttpClient {
  async request<T>(method: string, path: string, body?: unknown, idempotent = false): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SchoolWatch-UI',
    };
    if (idempotent) {
      headers['Idempotency-Key'] = makeIdempotencyKey();
    }
    const res = await fetch(`/api/v1${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ApiClientError(
        res.status,
        data?.code || 'HTTP_ERROR',
        data?.message || `Lỗi máy chủ (${res.status})`,
        data?.trace_id
      );
    }
    return data as T;
  }
}

export class MockClient {
  getMockPayload(featureCode: string): unknown {
    if (featureCode.startsWith('DASH-')) {
      return {
        monitoring_status: 'UNKNOWN',
        cameras_online: 0,
        cameras_total: MOCK_CAMERAS.length,
        active_safety_alerts: 0,
        active_technical_incidents: 0,
        open_cases: 0,
        shadow_signal_types: ['VID-01', 'AUD-06', 'AUD-07'],
        has_shadow_signals: true,
        current_duty: MOCK_SHIFTS,
        recent_events: MOCK_EVENTS,
        zones: MOCK_ZONES,
        ai_status: { tier1_fps: 0, tier2_fps: 0, gpu_cpu_pct: 0, status: 'UNKNOWN' },
        is_mock: true,
      };
    }
    if (featureCode.startsWith('CAM-') || featureCode.startsWith('QLT-')) return { items: MOCK_CAMERAS, is_mock: true };
    if (featureCode.startsWith('ZONE-')) return { items: MOCK_ZONES, is_mock: true };
    if (featureCode.startsWith('EVT-')) return { items: MOCK_EVENTS, is_mock: true };
    if (featureCode.startsWith('ALT-') || featureCode.startsWith('VER-')) return { items: MOCK_ALERTS, is_mock: true };
    if (featureCode.startsWith('EVD-')) return { item: MOCK_EVIDENCE[0], items: MOCK_EVIDENCE, is_mock: true };
    if (featureCode.startsWith('CASE-')) return { items: MOCK_CASES, is_mock: true };
    if (featureCode.startsWith('DUTY-')) return { items: MOCK_SHIFTS, is_mock: true };
    if (featureCode.startsWith('SYS-')) return { items: MOCK_COMPONENTS, incidents: MOCK_INCIDENTS, integrity: { valid: true, total: 0, broken_at_seq: null }, is_mock: true };
    if (featureCode.startsWith('RULE-')) return { items: MOCK_RULES, is_mock: true };
    if (featureCode.startsWith('DRL-')) return { items: MOCK_DRILLS, is_mock: true };
    if (featureCode.startsWith('LBL-')) return { items: MOCK_LABELING, is_mock: true };
    return { items: MOCK_APPROVALS, audit: MOCK_AUDIT, is_mock: true };
  }
}

export class FeatureAwareApiClient {
  public http = new HttpClient();
  public mock = new MockClient();
  private statusDoc: FeatureStatusDocument | null = null;

  setFeatureStatus(doc: FeatureStatusDocument | null) {
    this.statusDoc = doc;
  }

  getFeatureState(code: string): { status: FeatureStatus; phase: string; usable: boolean; useMock: boolean; note: string } {
    if (!this.statusDoc) {
      return { status: 'DEVELOPING', phase: 'GĐ0', usable: false, useMock: true, note: 'Không đọc được Sổ đăng ký' };
    }
    const found = this.statusDoc.features.find((f) => f.code === code);
    if (!found) {
      return { status: 'DEVELOPING', phase: 'GĐ0', usable: false, useMock: true, note: '' };
    }
    const env: RuntimeEnvironment = this.statusDoc.environment || 'PILOT';
    if (found.status === 'DEVELOPING') {
      return { status: 'DEVELOPING', phase: found.phase, usable: false, useMock: true, note: found.note };
    }
    if (found.status === 'LOCKED') {
      return { status: 'LOCKED', phase: found.phase, usable: false, useMock: false, note: found.note };
    }
    if (found.status === 'READY_FOR_TEST') {
      const usable = env === 'TEST-2' || env === 'STAGING';
      return { status: 'READY_FOR_TEST', phase: found.phase, usable, useMock: env === 'TEST-1', note: found.note };
    }
    if (found.status === 'ACCEPTED') {
      const usable = env === 'STAGING' || env === 'TEST-2';
      return { status: 'ACCEPTED', phase: found.phase, usable, useMock: env === 'TEST-1', note: found.note };
    }
    // LIVE
    return { status: 'LIVE', phase: found.phase, usable: env !== 'TEST-1', useMock: env === 'TEST-1', note: found.note };
  }

  async callForFeature<T>(featureCode: string, method: string, path: string, body?: unknown, idempotent = false): Promise<T & { is_mock?: boolean }> {
    const state = this.getFeatureState(featureCode);
    if (state.useMock) {
      return this.mock.getMockPayload(featureCode) as T & { is_mock?: boolean };
    }
    if (!state.usable) {
      throw new ApiClientError(404, 'FEATURE_NOT_AVAILABLE', `Chức năng ${featureCode} ở trạng thái ${state.status}, chưa được phép thao tác trong môi trường này.`);
    }
    return this.http.request<T>(method, path, body, idempotent) as Promise<T & { is_mock?: boolean }>;
  }
}

export const apiClient = new FeatureAwareApiClient();
