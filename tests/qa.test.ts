import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ALL_FEATURES_CATALOG, SCREENS } from '../src/shared/registry.ts';
import { evaluateRisk } from '../src/shared/riskEngine.ts';
import type { FeatureStatusDocument, SignalMode, SignalType } from '../src/shared/types.ts';
import { createApiApp } from '../src/server/app.ts';
import { AppStore } from '../src/server/store.ts';

const ALL_MODES_FULL: Record<SignalType, SignalMode> = {
  'VID-01': 'SHADOW',
  'VID-02': 'ALERT_FULL',
  'VID-03': 'ALERT_FULL',
  'VID-04': 'ALERT_FULL',
  'VID-05': 'ALERT_FULL',
  'VID-06': 'ALERT_FULL',
  'VID-07': 'ALERT_FULL',
  'VID-08': 'ALERT_FULL',
  'VID-09': 'ALERT_FULL',
  'AUD-01': 'ALERT_FULL',
  'AUD-02': 'ALERT_FULL',
  'AUD-03': 'ALERT_FULL',
  'AUD-04': 'ALERT_FULL',
  'AUD-05': 'ALERT_FULL',
  'AUD-06': 'SHADOW',
  'AUD-07': 'SHADOW',
};

describe('1. Kiểm tra Sổ đăng ký 182 mã chức năng & 37 màn hình (TC-REG)', () => {
  it('có đúng 182 mã chức năng duy nhất và khớp phân bổ 3 giai đoạn / 3 cột mốc', () => {
    expect(ALL_FEATURES_CATALOG).toHaveLength(182);
    const uniqueCodes = new Set(ALL_FEATURES_CATALOG.map((f) => f.code));
    expect(uniqueCodes.size).toBe(182);

    const phases: Record<string, number> = { GĐ0: 0, MVP: 0, P1: 0 };
    const milestones: Record<string, number> = { M1: 0, M2: 0, M4: 0 };
    for (const f of ALL_FEATURES_CATALOG) {
      phases[f.phase] += 1;
      const mKey = f.milestone.split(' ')[0];
      milestones[mKey] = (milestones[mKey] || 0) + 1;
    }
    expect(phases).toEqual({ GĐ0: 95, MVP: 60, P1: 27 });
    expect(milestones).toEqual({ M1: 97, M2: 58, M4: 27 });
  });

  it('có đúng 37 màn hình (SCR-01..SCR-37) và mọi mã chức năng đều được ánh xạ tới màn hình', () => {
    expect(SCREENS).toHaveLength(37);
    const mappedCodes = new Set<string>();
    for (const s of SCREENS) {
      for (const c of s.featureCodes) {
        if (c !== 'feature-status') mappedCodes.add(c);
      }
    }
    for (const f of ALL_FEATURES_CATALOG) {
      expect(mappedCodes.has(f.code)).toBe(true);
    }
  });

  it('feature-status.json và openapi-v1.json hợp lệ với 182 mã', () => {
    const fsDoc = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'feature-status.json'), 'utf8')
    ) as FeatureStatusDocument;
    expect(fsDoc.features).toHaveLength(182);

    const openapi = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'openapi/openapi-v1.json'), 'utf8')
    ) as { openapi: string; paths: Record<string, unknown> };
    expect(openapi.openapi.startsWith('3.')).toBe(true);
    expect(Object.keys(openapi.paths)).toContain('/alerts/{id}/verify');
    expect(Object.keys(openapi.paths)).toContain('/stream');
  });

  it('không chứa nhãn trạng thái chung chung "An toàn" hay "Bình thường" trong UI screens/utils/fixtures', () => {
    const uiFiles = [
      'src/client/utils.ts',
      'src/client/fixtures.ts',
      'src/client/components/ScreenShell.tsx',
      'src/client/screens/OperationsScreens.tsx',
      'src/client/screens/SurveillanceScreens.tsx',
      'src/client/screens/AuthAndDutyScreens.tsx',
      'src/client/screens/AiAndAdminScreens.tsx',
    ];
    for (const rel of uiFiles) {
      const text = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      const lines = text.split('\n').filter((line) => !line.trim().startsWith('//'));
      const clean = lines.join('\n');
      expect(clean).not.toMatch(/bình thường/i);
      expect(clean).not.toMatch(/>[\s]*an toàn[\s]*</i);
      expect(clean).not.toMatch(/['"`]an toàn['"`]/i);
    }
  });
});

describe('2. Risk Engine R-01..R-15 (TST-05)', () => {
  const baseInput = {
    camera_id: 'cam-01',
    zone_id: 'zone-courtyard',
    low_image_quality: false,
    school_hours_active: true,
    signal_modes: ALL_MODES_FULL,
    now_ms: 1_700_000_000_000,
    model_version: 'v1.0.0',
    rule_version: 'rule-v1.0',
  };

  const ts = '2026-12-07T10:00:00+07:00';

  it('R-01: S3 + AUD-01 (kêu cứu) -> Mức 1', () => {
    const res = evaluateRisk({
      ...baseInput,
      signals: [
        { type: 'VID-03', confidence: 0.9, timestamp: ts },
        { type: 'AUD-01', confidence: 0.85, timestamp: ts },
      ],
    });
    expect(res.level).toBe(1);
    expect(res.rule_id).toBe('R-01');
    expect(res.escalation_stage).toBe('S3');
  });

  it('R-02: S3 + S4 -> Mức 1', () => {
    const res = evaluateRisk({
      ...baseInput,
      signals: [
        { type: 'VID-04', confidence: 0.9, timestamp: ts },
        { type: 'VID-06', confidence: 0.92, timestamp: ts },
      ],
    });
    expect(res.level).toBe(1);
    expect(res.rule_id).toBe('R-02');
    expect(res.escalation_stage).toBe('S4');
  });

  it('R-06: S2 + vây quanh (VID-08) -> Mức 2', () => {
    const res = evaluateRisk({
      ...baseInput,
      signals: [
        { type: 'VID-02', confidence: 0.88, timestamp: ts },
        { type: 'VID-08', confidence: 0.86, timestamp: ts },
      ],
    });
    expect(res.level).toBe(2);
    expect(res.rule_id).toBe('R-06');
  });

  it('R-13: Âm thanh / từ khóa đơn lẻ không vượt quá Mức 3', () => {
    const res = evaluateRisk({
      ...baseInput,
      signals: [{ type: 'AUD-01', confidence: 0.99, timestamp: ts }],
    });
    expect(res.level).toBe(3);
    expect(res.rule_id).toBe('R-08');
  });

  it('R-14: Chất lượng hình ảnh thấp không hạ Mức 1', () => {
    const res = evaluateRisk({
      ...baseInput,
      low_image_quality: true,
      signals: [
        { type: 'VID-03', confidence: 0.9, timestamp: ts },
        { type: 'AUD-01', confidence: 0.9, timestamp: ts },
      ],
    });
    expect(res.level).toBe(1);
    expect(res.low_quality_flagged).toBe(true);
  });

  it('R-11 & R-12: Merge window chỉ nâng mức, chống trùng lặp trong 30 giây', () => {
    const upgraded = evaluateRisk({
      ...baseInput,
      signals: [
        { type: 'VID-03', confidence: 0.9, timestamp: ts },
        { type: 'AUD-01', confidence: 0.9, timestamp: ts },
      ],
      existing_recent_alert: {
        id: 'alt-prev',
        level: 3,
        last_updated_ms: baseInput.now_ms - 5000,
        cooldown_sec: 30,
      },
    });
    expect(upgraded.deduplicated_action).toBe('UPGRADE');
    expect(upgraded.level).toBe(1);

    const skipped = evaluateRisk({
      ...baseInput,
      signals: [{ type: 'VID-01', confidence: 0.7, timestamp: ts }],
      existing_recent_alert: {
        id: 'alt-prev',
        level: 2,
        last_updated_ms: baseInput.now_ms - 10_000,
        cooldown_sec: 30,
      },
    });
    expect(skipped.deduplicated_action).toBe('COOLDOWN_SKIP');
    expect(skipped.should_emit).toBe(false);
    expect(skipped.level).toBe(2);
  });
});

describe('3. Hợp đồng API, RBAC, Duyệt 2 người & Hash-chain (TST-04, 09, 10, 14, 15)', () => {
  let server: http.Server;
  let baseUrl = '';
  let store: AppStore;
  const cookies: Record<string, string> = {};

  async function req(
    method: string,
    pathname: string,
    opts?: { roleCookie?: string; body?: unknown; headers?: Record<string, string> }
  ) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SchoolWatch-UI',
      ...(opts?.headers || {}),
    };
    if (opts?.roleCookie && cookies[opts.roleCookie]) {
      headers.Cookie = cookies[opts.roleCookie];
    }
    const res = await fetch(`${baseUrl}${pathname}`, {
      method,
      headers,
      body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const setCookie = res.headers.get('set-cookie');
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data, setCookie };
  }

  async function loginAs(roleKey: string, email: string, password: string) {
    const r = await req('POST', '/api/v1/auth/login', { body: { email, password } });
    expect(r.status).toBe(200);
    expect(r.setCookie).toContain('HttpOnly');
    expect(r.setCookie).toContain('Partitioned');
    cookies[roleKey] = r.setCookie!.split(';')[0];
  }

  let originalFeatureStatusText = '';

  beforeAll(async () => {
    originalFeatureStatusText = fs.readFileSync(path.resolve(process.cwd(), 'feature-status.json'), 'utf8');
    store = new AppStore();
    // Ensure fresh bootstrap test even if ADMIN_BOOT_PASSWORD wasn't set
    store.users = [];
    store.sessions.clear();
    const app = createApiApp(store);
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    fs.writeFileSync(path.resolve(process.cwd(), 'feature-status.json'), originalFeatureStatusText);
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('healthz, readyz và bootstrap 7 vai trò R1–R7 an toàn', async () => {
    const h = await req('GET', '/healthz');
    expect(h.status).toBe(200);
    const rd = await req('GET', '/readyz');
    expect(rd.status).toBe(200);

    const st0 = await req('GET', '/api/v1/auth/status');
    expect(st0.data.initialized).toBe(false);

    const boot = await req('POST', '/api/v1/auth/bootstrap', { body: { passcode: 'TestPass#2026' } });
    expect(boot.status).toBe(201);
    expect(boot.data.users_count).toBe(7);

    // Prevent second bootstrap
    const boot2 = await req('POST', '/api/v1/auth/bootstrap', { body: { passcode: 'Another#2026' } });
    expect(boot2.status).toBe(409);

    // Wrong password rejected
    const badLogin = await req('POST', '/api/v1/auth/login', {
      body: { email: 'baove@truonghoc.vn', password: 'wrong' },
    });
    expect(badLogin.status).toBe(401);

    await loginAs('R1', 'kythuat@truonghoc.vn', 'TestPass#2026');
    await loginAs('R2', 'dulieu@truonghoc.vn', 'TestPass#2026');
    await loginAs('R4', 'baove@truonghoc.vn', 'TestPass#2026');
    await loginAs('R5', 'quanly@truonghoc.vn', 'TestPass#2026');
  });

  it('không lộ mật khẩu camera và thực thi RBAC 403 trên backend', async () => {
    const cams = await req('GET', '/api/v1/cameras', { roleCookie: 'R1' });
    expect(cams.status).toBe(200);
    const jsonStr = JSON.stringify(cams.data);
    expect(jsonStr).not.toContain('rtsp://admin:');
    expect(jsonStr).not.toContain('password');

    // R4 cannot mutate feature-status or create users
    const r4PutFs = await req('PUT', '/api/v1/feature-status', {
      roleCookie: 'R4',
      body: { environment: 'STAGING' },
    });
    expect(r4PutFs.status).toBe(403);

    const r4CreateUser = await req('POST', '/api/v1/users', {
      roleCookie: 'R4',
      body: { email: 'hacker@truonghoc.vn', full_name: 'X', role: 'R1' },
    });
    expect(r4CreateUser.status).toBe(403);
  });

  it('gating 404 FEATURE_NOT_AVAILABLE & không nhảy cóc trạng thái 409', async () => {
    // Lock ALT-04 via R1
    const lockRes = await req('PUT', '/api/v1/feature-status', {
      roleCookie: 'R1',
      body: { updates: [{ code: 'ALT-04', status: 'LOCKED', note: 'Kiểm thử khóa' }] },
    });
    expect(lockRes.status).toBe(200);

    // Now calling /api/v1/alerts/:id/ack returns 404 FEATURE_NOT_AVAILABLE
    const targetAlertId = store.alerts[0].id;
    const gatedAck = await req('POST', `/api/v1/alerts/${targetAlertId}/ack`, {
      roleCookie: 'R4',
      headers: { 'Idempotency-Key': 'idem-gated-1' },
    });
    expect(gatedAck.status).toBe(404);
    expect(gatedAck.data.code).toBe('FEATURE_NOT_AVAILABLE');

    // Restore ALT-04 -> DEVELOPING -> test invalid skip DEVELOPING -> LIVE (409)
    await req('PUT', '/api/v1/feature-status', {
      roleCookie: 'R1',
      body: { updates: [{ code: 'ALT-04', status: 'DEVELOPING' }] },
    });
    const skipRes = await req('PUT', '/api/v1/feature-status', {
      roleCookie: 'R1',
      body: { updates: [{ code: 'ALT-04', status: 'LIVE' }] },
    });
    expect(skipRes.status).toBe(409);
    expect(skipRes.data.code).toBe('INVALID_STATUS_TRANSITION');

    // Step-by-step valid transitions
    await req('PUT', '/api/v1/feature-status', {
      roleCookie: 'R1',
      body: { updates: [{ code: 'ALT-04', status: 'READY_FOR_TEST' }] },
    });
    await req('PUT', '/api/v1/feature-status', {
      roleCookie: 'R1',
      body: { updates: [{ code: 'ALT-04', status: 'ACCEPTED' }] },
    });
    const liveRes = await req('PUT', '/api/v1/feature-status', {
      roleCookie: 'R1',
      body: { updates: [{ code: 'ALT-04', status: 'LIVE' }] },
    });
    expect(liveRes.status).toBe(200);
  });

  it('Idempotency-Key, cấm hoãn Mức 1, bắt buộc xem bằng chứng trước CONFIRMED, đóng vụ việc bắt buộc kết quả', async () => {
    const level1Alert = store.alerts.find((a) => a.level === 1)!;
    level1Alert.evidence_viewed = false;

    // Missing Idempotency-Key -> 400
    const noIdem = await req('POST', `/api/v1/alerts/${level1Alert.id}/ack`, { roleCookie: 'R4' });
    expect(noIdem.status).toBe(400);
    expect(noIdem.data.code).toBe('IDEMPOTENCY_KEY_REQUIRED');

    // Valid ack + replay
    const ack1 = await req('POST', `/api/v1/alerts/${level1Alert.id}/ack`, {
      roleCookie: 'R4',
      headers: { 'Idempotency-Key': 'idem-ack-1' },
    });
    expect(ack1.status).toBe(200);
    const ackReplay = await req('POST', `/api/v1/alerts/${level1Alert.id}/ack`, {
      roleCookie: 'R4',
      headers: { 'Idempotency-Key': 'idem-ack-1' },
    });
    expect(ackReplay.status).toBe(200);
    expect(ackReplay.data.item.version).toBe(ack1.data.item.version);

    // Level 1 cannot snooze
    const snoozeL1 = await req('POST', `/api/v1/alerts/${level1Alert.id}/snooze`, {
      roleCookie: 'R4',
      headers: { 'Idempotency-Key': 'idem-snooze-1' },
      body: { minutes: 5 },
    });
    expect(snoozeL1.status).toBe(400);
    expect(snoozeL1.data.code).toBe('LEVEL_1_CANNOT_SNOOZE');

    // Verify CONFIRMED before evidence viewed -> 400 EVIDENCE_NOT_VIEWED
    const verifyBeforeView = await req('POST', `/api/v1/alerts/${level1Alert.id}/verify`, {
      roleCookie: 'R4',
      headers: { 'Idempotency-Key': 'idem-ver-before' },
      body: { verify_result: 'CONFIRMED', reason_code: 'INCIDENT_VERIFIED_CLIP' },
    });
    expect(verifyBeforeView.status).toBe(400);
    expect(verifyBeforeView.data.code).toBe('EVIDENCE_NOT_VIEWED');

    // View evidence stream -> watermark returned & marks evidence_viewed = true
    const evd = store.evidence.find((e) => e.event_id === level1Alert.event_id)!;
    const viewEvd = await req('GET', `/api/v1/evidence/${evd.id}/stream`, { roleCookie: 'R4' });
    expect(viewEvd.status).toBe(200);
    expect(viewEvd.data.watermark_text).toContain('+07:00');

    // Now verify CONFIRMED -> 200
    const verifyAfterView = await req('POST', `/api/v1/alerts/${level1Alert.id}/verify`, {
      roleCookie: 'R4',
      headers: { 'Idempotency-Key': 'idem-ver-after' },
      body: { verify_result: 'CONFIRMED', reason_code: 'INCIDENT_VERIFIED_CLIP' },
    });
    expect(verifyAfterView.status).toBe(200);
    expect(verifyAfterView.data.item.state).toBe('VERIFIED');

    // Case close without final_outcome -> 400
    const caseRes = await req('POST', '/api/v1/cases', {
      roleCookie: 'R5',
      body: { title: 'Vụ việc kiểm thử F1', alert_id: level1Alert.id },
    });
    expect(caseRes.status).toBe(201);
    const caseId = caseRes.data.item.id;

    const closeFail = await req('POST', `/api/v1/cases/${caseId}/transition`, {
      roleCookie: 'R5',
      headers: { 'Idempotency-Key': 'idem-case-close-fail' },
      body: { target_state: 'CLOSED', final_outcome: '' },
    });
    expect(closeFail.status).toBe(400);
    expect(closeFail.data.code).toBe('FINAL_OUTCOME_REQUIRED');

    const closeOk = await req('POST', `/api/v1/cases/${caseId}/transition`, {
      roleCookie: 'R5',
      headers: { 'Idempotency-Key': 'idem-case-close-ok' },
      body: { target_state: 'CLOSED', final_outcome: 'Đã hòa giải và lập biên bản phối hợp phụ huynh' },
    });
    expect(closeOk.status).toBe(200);
    expect(closeOk.data.item.state).toBe('CLOSED');
  });

  it('Thao tác loại D bắt buộc 2 người độc lập (403 TWO_PERSON_VIOLATION) và nhật ký chuỗi băm phát hiện sửa đổi 100%', async () => {
    const evdId = store.evidence[0].id;
    const dlReq = await req('POST', `/api/v1/evidence/${evdId}/download-requests`, {
      roleCookie: 'R5',
      body: { reason: 'Phục vụ họp xử lý kỷ luật' },
    });
    expect(dlReq.status).toBe(202);
    const approvalId = dlReq.data.approval.id;

    // Requester (R5) cannot self-approve -> 403 TWO_PERSON_VIOLATION
    const selfApprove = await req('POST', `/api/v1/approvals/${approvalId}/decision`, {
      roleCookie: 'R5',
      headers: { 'Idempotency-Key': 'idem-self-approve' },
      body: { approved: true },
    });
    expect(selfApprove.status).toBe(403);
    expect(selfApprove.data.code).toBe('TWO_PERSON_VIOLATION');

    // Second person (R2) approves -> 200
    const secondApprove = await req('POST', `/api/v1/approvals/${approvalId}/decision`, {
      roleCookie: 'R2',
      headers: { 'Idempotency-Key': 'idem-second-approve' },
      body: { approved: true, note: 'Đã kiểm tra lý do hợp lệ' },
    });
    expect(secondApprove.status).toBe(200);
    expect(secondApprove.data.item.status).toBe('APPROVED');

    // Audit hash-chain integrity check
    const auditBefore = await req('GET', '/api/v1/audit-log', { roleCookie: 'R2' });
    expect(auditBefore.status).toBe(200);
    expect(auditBefore.data.integrity.valid).toBe(true);

    // Simulate tampering -> verifyAuditChain detects exact sequence break
    store.auditLog[1].action = 'TAMPERED_ACTION';
    const checkAfter = store.verifyAuditChain();
    expect(checkAfter.valid).toBe(false);
    expect(checkAfter.broken_at_seq).toBe(store.auditLog[1].seq);
  });
});
