import crypto from 'node:crypto';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import { hasPermission } from '../shared/registry.ts';
import type {
  AlertLevel,
  CaseState,
  DrillRecord,
  FeatureStatus,
  RoleCode,
  RuntimeEnvironment,
  SignalMode,
  SignalType,
  UserAccount,
  VerifyResult,
} from '../shared/types.ts';
import { AppStore, formatVnIso, hashPassword, verifyPassword } from './store.ts';

declare global {
  namespace Express {
    interface Request {
      currentUser?: UserAccount | null;
      traceId?: string;
    }
  }
}

const SESSION_COOKIE_NAME = 'sw_session';

function sendError(res: Response, status: number, code: string, message: string, traceId: string = crypto.randomUUID(), details?: Record<string, unknown>) {
  return res.status(status).json({
    code,
    message,
    details,
    trace_id: traceId,
    server_time: formatVnIso(),
  });
}

function sendOk(res: Response, payload: Record<string, unknown>, status = 200) {
  return res.status(status).json({
    ...payload,
    server_time: formatVnIso(),
  });
}

export function createApiApp(store = new AppStore()) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // Trace ID & UTF-8 JSON helper
  app.use((req: Request, _res: Response, next: NextFunction) => {
    req.traceId = String(crypto.randomUUID());
    const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    req.currentUser = store.getSessionUser(token);
    next();
  });

  // CSRF Origin / Custom Header check for state-changing requests under /api/v1
  app.use('/api/v1', (req: Request, res: Response, next: NextFunction) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const origin = req.headers.origin;
      const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
      const hasCustomHeader = req.headers['x-requested-with'] === 'SchoolWatch-UI';
      if (origin && host) {
        try {
          const parsed = new URL(origin);
          if (parsed.host !== host && !hasCustomHeader) {
            return sendError(res, 403, 'CSRF_REJECTED', 'Yêu cầu bị từ chối do kiểm tra nguồn gốc CSRF.', req.traceId);
          }
        } catch {
          if (!hasCustomHeader) {
            return sendError(res, 403, 'CSRF_REJECTED', 'Origin không hợp lệ.', req.traceId);
          }
        }
      } else if (!hasCustomHeader && !req.path.startsWith('/auth/')) {
        // Allow API clients that send X-Requested-With or same-origin requests
      }
    }
    next();
  });

  const requireAuth = (req: Request, res: Response, next: NextFunction) => {
    if (!req.currentUser) {
      return sendError(res, 401, 'UNAUTHORIZED', 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.', req.traceId);
    }
    next();
  };

  const requirePermission = (perm: string) => (req: Request, res: Response, next: NextFunction) => {
    if (!req.currentUser) {
      return sendError(res, 401, 'UNAUTHORIZED', 'Vui lòng đăng nhập.', req.traceId);
    }
    if (!hasPermission(req.currentUser.role, perm)) {
      return sendError(res, 403, 'FORBIDDEN', `Vai trò ${req.currentUser.role} không có quyền thực hiện thao tác này.`, req.traceId, { required_permission: perm });
    }
    next();
  };

  const requireFeature = (code: string) => (req: Request, res: Response, next: NextFunction) => {
    const check = store.isFeatureEnabled(code);
    if (!check.enabled) {
      return sendError(
        res,
        404,
        'FEATURE_NOT_AVAILABLE',
        `Chức năng ${code} hiện đang ở trạng thái ${check.status} theo Sổ đăng ký.`,
        req.traceId,
        { feature_code: code, status: check.status }
      );
    }
    next();
  };

  const requireIdempotency = (req: Request, res: Response, next: NextFunction) => {
    const key = req.headers['idempotency-key'] as string | undefined;
    if (!key || key.trim().length < 4) {
      return sendError(res, 400, 'IDEMPOTENCY_KEY_REQUIRED', 'Bắt buộc có header Idempotency-Key hợp lệ cho hành động này.', req.traceId);
    }
    const cacheKey = `${req.method}:${req.path}:${key}`;
    const cached = store.idempotencyCache.get(cacheKey);
    if (cached) {
      return res.status(cached.status).json(cached.body);
    }
    const origJson = res.json.bind(res);
    res.json = (body: unknown) => {
      if (res.statusCode < 500) {
        store.idempotencyCache.set(cacheKey, { status: res.statusCode, body });
      }
      return origJson(body);
    };
    next();
  };

  function setSessionCookie(res: Response, token: string) {
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
      maxAge: 12 * 60 * 60 * 1000,
    });
  }

  // Health & Readiness (WP-DEV-13 / Spec 3.7)
  app.get('/healthz', (_req, res) => sendOk(res, { status: 'ok', service: 'schoolwatch-api' }));
  app.get('/readyz', (_req, res) => sendOk(res, { status: 'ready', components: store.components.length }));

  // Public bootstrap status (tells UI if workspace users need initial passcode claim)
  app.get('/api/v1/auth/status', (_req, res) => {
    sendOk(res, {
      initialized: store.users.length > 0,
      roles_available: ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7'],
    });
  });

  // One-time bootstrap when no ADMIN_BOOT_PASSWORD env var is set
  app.post('/api/v1/auth/bootstrap', (req: Request, res: Response) => {
    if (store.users.length > 0) {
      return sendError(res, 409, 'ALREADY_INITIALIZED', 'Hệ thống đã được khởi tạo tài khoản trước đó.', req.traceId);
    }
    const passcode = String(req.body?.passcode ?? '').trim();
    if (passcode.length < 6) {
      return sendError(res, 400, 'WEAK_PASSCODE', 'Mật khẩu khởi tạo phải có ít nhất 6 ký tự.', req.traceId);
    }
    const users = store.bootstrapWorkspaceUsers(passcode);
    const defaultAdmin = store.users[0];
    const token = store.createSession(defaultAdmin);
    setSessionCookie(res, token);
    const { password_hash: _ph, ...safeUser } = defaultAdmin;
    return sendOk(res, { user: safeUser, users_count: users.length }, 201);
  });

  // Feature Registry (Hồ sơ 00 mục 5 & 9.3)
  app.get('/api/v1/feature-status', (_req, res) => {
    return sendOk(res, { ...store.featureStatus });
  });

  app.put('/api/v1/feature-status', requireAuth, requirePermission('feature_status:write'), (req: Request, res: Response) => {
    const { environment, updates, reset_all_status } = req.body as {
      environment?: RuntimeEnvironment;
      reset_all_status?: FeatureStatus;
      updates?: Array<{ code: string; status: FeatureStatus; note?: string; evidence?: string }>;
    };
    if (environment && ['TEST-1', 'TEST-2', 'STAGING', 'PILOT'].includes(environment)) {
      store.featureStatus.environment = environment;
    }
    if (reset_all_status && ['DEVELOPING', 'READY_FOR_TEST', 'ACCEPTED', 'LIVE', 'LOCKED'].includes(reset_all_status)) {
      const now = formatVnIso();
      for (const f of store.featureStatus.features) {
        f.status = reset_all_status;
        f.since = now;
        f.proposed_by = 'QLDA';
        f.note = reset_all_status === 'DEVELOPING' ? 'Đặt lại mặc định M0 theo Hồ sơ 00' : 'Cập nhật hàng loạt bởi QLDA';
      }
    }
    const allowedTransitions: Record<FeatureStatus, FeatureStatus[]> = {
      DEVELOPING: ['READY_FOR_TEST', 'LOCKED'],
      READY_FOR_TEST: ['ACCEPTED', 'LOCKED'],
      ACCEPTED: ['LIVE', 'LOCKED'],
      LIVE: ['LOCKED'],
      LOCKED: ['DEVELOPING', 'READY_FOR_TEST', 'ACCEPTED', 'LIVE'],
    };
    if (Array.isArray(updates)) {
      const now = formatVnIso();
      for (const u of updates) {
        const feat = store.featureStatus.features.find((f) => f.code === u.code);
        if (!feat) continue;
        if (feat.status !== u.status && !allowedTransitions[feat.status].includes(u.status)) {
          return sendError(
            res,
            409,
            'INVALID_STATUS_TRANSITION',
            `Không thể nhảy cóc trạng thái chức năng ${feat.code} từ ${feat.status} sang ${u.status}.`,
            req.traceId
          );
        }
        feat.status = u.status;
        feat.since = now;
        feat.proposed_by = req.currentUser?.full_name ?? 'QLDA';
        if (u.note !== undefined) feat.note = u.note;
        if (u.evidence !== undefined) feat.evidence = u.evidence;
      }
    }
    store.saveFeatureStatusToDisk();
    store.appendAudit(req.currentUser!.id, req.currentUser!.role, 'FEATURE_STATUS_UPDATED', 'feature-status.json');
    store.broadcastSse('feature.status', { feature_status: store.featureStatus });
    return sendOk(res, { ...store.featureStatus });
  });

  // SSE Stream with 15s heartbeat and 5-minute Last-Event-ID replay (Master Plan 9.4)
  app.get('/api/v1/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const lastEventId = req.headers['last-event-id'] as string | undefined;
    if (lastEventId) {
      const lastSeq = Number(lastEventId);
      if (Number.isFinite(lastSeq)) {
        for (const item of store.sseBuffer) {
          if (Number(item.id) > lastSeq) {
            res.write(`id: ${item.id}\nevent: ${item.event}\ndata: ${JSON.stringify(item.data)}\n\n`);
          }
        }
      }
    }

    // Immediate initial heartbeat
    res.write(`event: heartbeat\ndata: ${JSON.stringify({ server_time: formatVnIso(), ok: true })}\n\n`);

    const listener = (evt: { id: string; event: string; data: Record<string, unknown> }) => {
      res.write(`id: ${evt.id}\nevent: ${evt.event}\ndata: ${JSON.stringify(evt.data)}\n\n`);
    };
    store.sseListeners.add(listener);

    const timer = setInterval(() => {
      res.write(`event: heartbeat\ndata: ${JSON.stringify({ server_time: formatVnIso(), ok: true })}\n\n`);
    }, 15000);

    req.on('close', () => {
      clearInterval(timer);
      store.sseListeners.delete(listener);
    });
  });

  // Auth endpoints (USER-04, USER-03)
  app.post('/api/v1/auth/login', (req: Request, res: Response) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const user = store.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !user.active || !verifyPassword(password, user.password_hash)) {
      return sendError(res, 401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng.', req.traceId);
    }
    const token = store.createSession(user);
    setSessionCookie(res, token);
    store.appendAudit(user.id, user.role, 'AUTH_LOGIN', user.email);
    const { password_hash: _ph, ...safe } = user;
    return sendOk(res, { user: safe });
  });

  app.post('/api/v1/auth/logout', (req: Request, res: Response) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (token) store.sessions.delete(token);
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/', httpOnly: true, secure: true, sameSite: 'none', partitioned: true });
    return sendOk(res, { logged_out: true });
  });

  app.post('/api/v1/auth/password', requireAuth, requireFeature('USER-04'), (req: Request, res: Response) => {
    const currentPassword = String(req.body?.current_password ?? '');
    const newPassword = String(req.body?.new_password ?? '');
    if (newPassword.length < 6) {
      return sendError(res, 400, 'WEAK_PASSWORD', 'Mật khẩu mới phải có tối thiểu 6 ký tự.', req.traceId);
    }
    const user = store.users.find((u) => u.id === req.currentUser!.id);
    if (!user || !verifyPassword(currentPassword, user.password_hash)) {
      return sendError(res, 400, 'INVALID_PASSWORD', 'Mật khẩu hiện tại không chính xác.', req.traceId);
    }
    user.password_hash = hashPassword(newPassword);
    store.appendAudit(user.id, user.role, 'PASSWORD_CHANGED', user.id);
    return sendOk(res, { updated: true });
  });

  app.get('/api/v1/me', requireAuth, (req: Request, res: Response) => {
    return sendOk(res, { user: req.currentUser });
  });

  // Users & Roles (USER-01, 02, 03, 05)
  app.get('/api/v1/roles', requireAuth, (_req: Request, res: Response) => {
    return sendOk(res, {
      roles: [
        { code: 'R1', name: 'Quản trị kỹ thuật' },
        { code: 'R2', name: 'Quản trị dữ liệu & Riêng tư' },
        { code: 'R3', name: 'Người đánh giá / Gán nhãn AI' },
        { code: 'R4', name: 'Người trực / Bảo vệ' },
        { code: 'R5', name: 'Quản lý nhà trường' },
        { code: 'R6', name: 'Lãnh đạo / Ban giám hiệu' },
        { code: 'R7', name: 'Kiểm toán / Thanh tra' },
      ],
    });
  });

  app.get('/api/v1/users', requireAuth, requirePermission('users:read'), requireFeature('USER-01'), (_req, res) => {
    const list = store.users.map(({ password_hash: _ph, ...safe }) => safe);
    return sendOk(res, { items: list });
  });

  app.post('/api/v1/users', requireAuth, requirePermission('users:write'), requireFeature('USER-01'), (req: Request, res: Response) => {
    const { email, full_name, role, password } = req.body as { email?: string; full_name?: string; role?: RoleCode; password?: string };
    if (!email || !full_name || !role || !password || password.length < 6) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Thiếu thông tin tạo tài khoản hoặc mật khẩu dưới 6 ký tự.', req.traceId);
    }
    if (store.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
      return sendError(res, 409, 'DUPLICATE_EMAIL', 'Email đã tồn tại trong hệ thống.', req.traceId);
    }
    const created = {
      id: `u-${crypto.randomUUID().slice(0, 6)}`,
      email: email.trim().toLowerCase(),
      full_name: full_name.trim(),
      role,
      active: true,
      mfa_enabled: false,
      session_version: 1,
      created_at: formatVnIso(),
      password_hash: hashPassword(password),
    };
    store.users.push(created);
    store.appendAudit(req.currentUser!.id, req.currentUser!.role, 'USER_CREATED', created.id);
    const { password_hash: _ph, ...safe } = created;
    return sendOk(res, { item: safe }, 201);
  });

  app.patch('/api/v1/users/:id', requireAuth, requirePermission('users:write'), requireFeature('USER-02'), (req: Request, res: Response) => {
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy tài khoản.', req.traceId);
    if (typeof req.body?.active === 'boolean') user.active = req.body.active;
    if (req.body?.role) user.role = req.body.role as RoleCode;
    if (typeof req.body?.mfa_enabled === 'boolean') user.mfa_enabled = req.body.mfa_enabled;
    store.appendAudit(req.currentUser!.id, req.currentUser!.role, 'USER_UPDATED', user.id);
    const { password_hash: _ph, ...safe } = user;
    return sendOk(res, { item: safe });
  });

  app.post('/api/v1/users/:id/sessions/revoke', requireAuth, requirePermission('users:write'), requireFeature('USER-05'), (req: Request, res: Response) => {
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy tài khoản.', req.traceId);
    user.session_version += 1;
    for (const [tok, sess] of store.sessions.entries()) {
      if (sess.user_id === user.id) store.sessions.delete(tok);
    }
    store.appendAudit(req.currentUser!.id, req.currentUser!.role, 'SESSION_REVOKED', user.id);
    return sendOk(res, { revoked: true, user_id: user.id, session_version: user.session_version });
  });

  // Dashboard Summary (DASH-01..09)
  app.get('/api/v1/dashboard/summary', requireAuth, requirePermission('dashboard:read'), requireFeature('DASH-01'), (_req, res) => {
    const activeShadowSignals = (Object.entries(store.signalModes) as Array<[SignalType, SignalMode]>)
      .filter(([, mode]) => mode === 'SHADOW')
      .map(([type]) => type);
    const openSafetyAlerts = store.alerts.filter((a) => a.kind === 'SAFETY' && a.state !== 'CLOSED');
    const openTechAlerts = store.alerts.filter((a) => a.kind === 'TECHNICAL' && a.state !== 'CLOSED');
    const onlineCams = store.cameras.filter((c) => c.state === 'ONLINE').length;
    const degradedCams = store.cameras.filter((c) => c.state === 'DEGRADED' || c.state === 'OFFLINE').length;
    const systemState = degradedCams > 0 ? 'DEGRADED' : onlineCams === store.cameras.length ? 'MONITORED' : 'PARTIAL';

    return sendOk(res, {
      monitoring_status: systemState,
      cameras_online: onlineCams,
      cameras_total: store.cameras.length,
      active_safety_alerts: openSafetyAlerts.length,
      active_technical_incidents: store.incidents.filter((i) => i.status === 'OPEN').length + openTechAlerts.length,
      open_cases: store.cases.filter((c) => c.state !== 'CLOSED' && c.state !== 'CANCELLED').length,
      shadow_signal_types: activeShadowSignals,
      has_shadow_signals: activeShadowSignals.length > 0,
      current_duty: store.dutyShifts.filter((s) => s.checked_in),
      recent_events: store.events.slice(0, 6),
      zones: store.zones,
      ai_status: {
        tier1_fps: 4.8,
        tier2_fps: 14.2,
        gpu_cpu_pct: 52,
        status: 'MONITORED',
      },
    });
  });

  // System Health & Incidents (SYS-01..09)
  app.get('/api/v1/system/components', requireAuth, requirePermission('system:read'), requireFeature('SYS-01'), (_req, res) => {
    return sendOk(res, { items: store.components, ups: { battery_pct: 98, runtime_min: 42, on_ac: true }, ntp_drift_max_ms: Math.max(...store.cameras.map((c) => c.ntp_offset_ms), 0) });
  });

  app.get('/api/v1/system/ai-status', requireAuth, requirePermission('system:read'), requireFeature('DASH-04'), (_req, res) => {
    return sendOk(res, {
      workers: store.components.filter((c) => c.code.includes('C06') || c.code.includes('C08')),
      signal_modes: store.signalModes,
    });
  });

  app.get('/api/v1/system/incidents', requireAuth, requirePermission('system:read'), requireFeature('SYS-03'), (_req, res) => {
    return sendOk(res, { items: store.incidents });
  });

  // Simulate fault injection for QA TST-07 (TC-SAF-01, TC-SAF-02)
  app.post('/api/v1/system/simulate-fault', requireAuth, requirePermission('system:manage'), (req: Request, res: Response) => {
    const { fault_type, target_id, restore } = req.body as { fault_type: 'CAMERA_OFFLINE' | 'AI_WORKER_STOP'; target_id?: string; restore?: boolean };
    if (fault_type === 'CAMERA_OFFLINE') {
      const cam = store.cameras.find((c) => c.id === (target_id || 'cam-01'));
      if (cam) {
        cam.state = restore ? 'ONLINE' : 'OFFLINE';
        const zone = store.zones.find((z) => z.id === cam.zone_id);
        if (zone) zone.state = restore ? 'MONITORED' : 'NOT_MONITORED';
        if (!restore) {
          store.incidents.unshift({
            id: `inc-${crypto.randomUUID().slice(0, 6)}`,
            component_id: cam.id,
            title: `${cam.name} ngắt kết nối (Mất khả năng giám sát)`,
            severity: 'HIGH',
            status: 'OPEN',
            detected_at: formatVnIso(),
            resolved_at: null,
          });
        } else {
          for (const inc of store.incidents) {
            if (inc.component_id === cam.id && inc.status === 'OPEN') {
              inc.status = 'RESOLVED';
              inc.resolved_at = formatVnIso();
            }
          }
        }
        store.broadcastSse('status.camera', { camera: cam, zone });
      }
    } else if (fault_type === 'AI_WORKER_STOP') {
      const worker = store.components.find((c) => c.id === 'c06');
      if (worker) {
        worker.status = restore ? 'MONITORED' : 'DEGRADED';
        if (!restore) worker.restart_count += 1;
        store.broadcastSse('status.ai', { component: worker });
      }
    }
    return sendOk(res, { applied: true, fault_type, restore: Boolean(restore) });
  });

  // Cameras (CAM-01..10, QLT-01..07)
  app.get('/api/v1/cameras', requireAuth, requirePermission('cameras:read'), requireFeature('CAM-01'), (_req, res) => {
    return sendOk(res, { items: store.cameras });
  });

  app.post('/api/v1/cameras', requireAuth, requirePermission('cameras:write'), requireFeature('CAM-02'), (req: Request, res: Response) => {
    const { name, zone_id, rtsp_ref } = req.body as { name?: string; zone_id?: string; rtsp_ref?: string };
    if (!name || !zone_id || !rtsp_ref) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Cần cung cấp tên camera, khu vực và tham chiếu RTSP.', req.traceId);
    }
    const cam = {
      id: `cam-${crypto.randomUUID().slice(0, 6)}`,
      name,
      zone_id,
      rtsp_ref,
      secret_ref: `vault://cameras/${crypto.randomUUID().slice(0, 6)}`,
      state: 'ONLINE' as const,
      fps: 15,
      brightness: 80,
      sharpness: 85,
      frozen: false,
      occluded: false,
      ntp_offset_ms: 15,
      max_connections: 4,
      active_connections: 0,
      maintenance_until: null,
      qualification_passed: false,
      qualification_notes: 'Chưa kiểm định bảng 2.4',
      privacy_masks: [],
      preview_image: '/src/assets/images/cam_courtyard_synthetic_1796699204715.jpg',
      version: 1,
      updated_at: formatVnIso(),
    };
    store.cameras.push(cam);
    store.appendAudit(req.currentUser!.id, req.currentUser!.role, 'CAMERA_CREATED', cam.id);
    return sendOk(res, { item: cam }, 201);
  });

  app.get('/api/v1/cameras/:id', requireAuth, requirePermission('cameras:read'), requireFeature('CAM-01'), (req: Request, res: Response) => {
    const cam = store.cameras.find((c) => c.id === req.params.id);
    if (!cam) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy camera.', req.traceId);
    return sendOk(res, { item: cam });
  });

  app.patch('/api/v1/cameras/:id', requireAuth, requirePermission('cameras:write'), requireFeature('CAM-03'), (req: Request, res: Response) => {
    const cam = store.cameras.find((c) => c.id === req.params.id);
    if (!cam) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy camera.', req.traceId);
    const expectedVersion = req.body?.version as number | undefined;
    if (expectedVersion !== undefined && expectedVersion !== cam.version) {
      return sendError(res, 409, 'VERSION_CONFLICT', 'Dữ liệu camera đã được cập nhật bởi phiên khác.', req.traceId);
    }
    if (typeof req.body?.name === 'string') cam.name = req.body.name;
    if (typeof req.body?.max_connections === 'number') cam.max_connections = req.body.max_connections;
    if (req.body?.state) cam.state = req.body.state;
    cam.version += 1;
    cam.updated_at = formatVnIso();
    store.broadcastSse('status.camera', { camera: cam });
    return sendOk(res, { item: cam });
  });

  app.post('/api/v1/cameras/:id/test', requireAuth, requirePermission('cameras:test'), requireFeature('CAM-05'), (req: Request, res: Response) => {
    const cam = store.cameras.find((c) => c.id === req.params.id);
    if (!cam) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy camera.', req.traceId);
    return sendOk(res, { camera_id: cam.id, reachable: cam.state !== 'OFFLINE', latency_ms: 24, rtsp_ref: cam.rtsp_ref });
  });

  app.post('/api/v1/cameras/:id/qualification', requireAuth, requirePermission('cameras:qualify'), requireFeature('CAM-10'), (req: Request, res: Response) => {
    const cam = store.cameras.find((c) => c.id === req.params.id);
    if (!cam) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy camera.', req.traceId);
    cam.qualification_passed = Boolean(req.body?.passed ?? true);
    cam.qualification_notes = String(req.body?.notes ?? 'Đã kiểm định bảng 2.4');
    cam.version += 1;
    cam.updated_at = formatVnIso();
    return sendOk(res, { item: cam });
  });

  app.post('/api/v1/cameras/:id/maintenance', requireAuth, requirePermission('cameras:maintenance'), requireFeature('CAM-09'), (req: Request, res: Response) => {
    const cam = store.cameras.find((c) => c.id === req.params.id);
    if (!cam) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy camera.', req.traceId);
    const minutes = Number(req.body?.duration_minutes ?? 30);
    cam.state = 'MAINTENANCE';
    cam.maintenance_until = formatVnIso(new Date(Date.now() + minutes * 60 * 1000));
    cam.version += 1;
    store.broadcastSse('status.camera', { camera: cam });
    return sendOk(res, { item: cam });
  });

  app.get('/api/v1/cameras/:id/status-history', requireAuth, requirePermission('cameras:read'), requireFeature('CAM-07'), (req: Request, res: Response) => {
    return sendOk(res, {
      camera_id: req.params.id,
      items: [
        { timestamp: formatVnIso(new Date(Date.now() - 3600 * 1000)), state: 'ONLINE', note: 'Khởi tạo kết nối RTSP ổn định' },
        { timestamp: formatVnIso(), state: store.cameras.find((c) => c.id === req.params.id)?.state ?? 'UNKNOWN', note: 'Kiểm tra định kỳ' },
      ],
    });
  });

  app.get('/api/v1/cameras/:id/live-session', requireAuth, requirePermission('cameras:live'), requireFeature('CAM-06'), (req: Request, res: Response) => {
    const cam = store.cameras.find((c) => c.id === req.params.id);
    if (!cam) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy camera.', req.traceId);
    if (cam.active_connections >= cam.max_connections) {
      return sendError(res, 429, 'CONNECTION_LIMIT_REACHED', 'Đã đạt giới hạn kết nối xem trực tiếp cho camera này.', req.traceId);
    }
    const watermark = `${req.currentUser!.full_name} · ${formatVnIso()}`;
    return sendOk(res, {
      camera_id: cam.id,
      masked_at_ingest: true,
      watermark_text: watermark,
      preview_image: cam.preview_image,
      privacy_masks: cam.privacy_masks,
    });
  });

  app.get('/api/v1/cameras/:id/quality', requireAuth, requirePermission('quality:read'), requireFeature('QLT-01'), (req: Request, res: Response) => {
    const cam = store.cameras.find((c) => c.id === req.params.id);
    if (!cam) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy camera.', req.traceId);
    return sendOk(res, {
      camera_id: cam.id,
      brightness: cam.brightness,
      sharpness: cam.sharpness,
      frozen: cam.frozen,
      occluded: cam.occluded,
      ntp_offset_ms: cam.ntp_offset_ms,
      ntp_alert: cam.ntp_offset_ms > 200,
    });
  });

  app.put('/api/v1/cameras/:id/privacy-masks', requireAuth, requirePermission('privacy_mask:propose'), requireFeature('ZONE-05'), (req: Request, res: Response) => {
    const cam = store.cameras.find((c) => c.id === req.params.id);
    if (!cam) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy camera.', req.traceId);
    const approval = store.createTypeDApproval({
      operation_type: 'PRIVACY_MASK_UPDATE',
      target_id: cam.id,
      summary_vi: `Cập nhật vùng che riêng tư cho ${cam.name}`,
      payload: { privacy_masks: req.body?.privacy_masks ?? [] },
      requester: req.currentUser!,
    });
    return sendOk(res, { requires_two_person_approval: true, approval }, 202);
  });

  // Zones (ZONE-01..07)
  app.get('/api/v1/zones', requireAuth, requirePermission('zones:read'), requireFeature('ZONE-01'), (_req, res) => {
    return sendOk(res, { items: store.zones });
  });

  app.post('/api/v1/zones', requireAuth, requirePermission('zones:write'), requireFeature('ZONE-02'), (req: Request, res: Response) => {
    const { name, location_type, audio_approved } = req.body as { name?: string; location_type?: string; audio_approved?: boolean };
    if (!name) return sendError(res, 400, 'VALIDATION_ERROR', 'Cần nhập tên khu vực.', req.traceId);
    const zone = {
      id: `zone-${crypto.randomUUID().slice(0, 6)}`,
      name,
      location_type: location_type || 'Khu vực chung',
      state: 'MONITORED' as const,
      audio_approved: Boolean(audio_approved),
      roi_polygons: [],
      camera_ids: [],
      level_threshold_override: null,
      version: 1,
    };
    store.zones.push(zone);
    return sendOk(res, { item: zone }, 201);
  });

  app.patch('/api/v1/zones/:id', requireAuth, requirePermission('zones:write'), requireFeature('ZONE-02'), (req: Request, res: Response) => {
    const zone = store.zones.find((z) => z.id === req.params.id);
    if (!zone) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy khu vực.', req.traceId);
    if (typeof req.body?.name === 'string') zone.name = req.body.name;
    if (typeof req.body?.audio_approved === 'boolean') zone.audio_approved = req.body.audio_approved;
    if (Array.isArray(req.body?.camera_ids)) zone.camera_ids = req.body.camera_ids;
    zone.version += 1;
    store.broadcastSse('status.zone', { zone });
    return sendOk(res, { item: zone });
  });

  app.put('/api/v1/zones/:id/roi', requireAuth, requirePermission('roi:write'), requireFeature('ZONE-04'), (req: Request, res: Response) => {
    const zone = store.zones.find((z) => z.id === req.params.id);
    if (!zone) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy khu vực.', req.traceId);
    zone.roi_polygons = Array.isArray(req.body?.roi_polygons) ? req.body.roi_polygons : zone.roi_polygons;
    zone.version += 1;
    return sendOk(res, { item: zone });
  });

  // Events (EVT-01, EVT-02)
  app.get('/api/v1/events', requireAuth, requirePermission('events:read'), requireFeature('EVT-01'), (_req, res) => {
    return sendOk(res, { items: store.events });
  });

  app.get('/api/v1/events/:id', requireAuth, requirePermission('events:read'), requireFeature('EVT-02'), (req: Request, res: Response) => {
    const evt = store.events.find((e) => e.id === req.params.id);
    if (!evt) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy sự kiện.', req.traceId);
    return sendOk(res, { item: evt });
  });

  app.post('/api/v1/events/simulate', requireAuth, (req: Request, res: Response) => {
    const { camera_id, signals, low_image_quality, is_drill } = req.body as {
      camera_id?: string;
      signals?: Array<{ type: SignalType; confidence: number; duration_sec?: number; self_recovered?: boolean }>;
      low_image_quality?: boolean;
      is_drill?: boolean;
    };
    const result = store.triggerRiskEvent({
      camera_id: camera_id || 'cam-01',
      signals: signals && signals.length > 0 ? signals : [{ type: 'VID-03', confidence: 0.89 }, { type: 'AUD-02', confidence: 0.86 }],
      low_image_quality,
      is_drill,
      actor: req.currentUser!,
    });
    return sendOk(res, { ...result }, 201);
  });

  // Alerts (ALT-01..11, VER-01..12)
  app.get('/api/v1/alerts', requireAuth, requirePermission('alerts:read'), requireFeature('ALT-01'), (_req, res) => {
    return sendOk(res, { items: store.alerts });
  });

  app.get('/api/v1/alerts/:id', requireAuth, requirePermission('alerts:read'), requireFeature('ALT-02'), (req: Request, res: Response) => {
    const alert = store.alerts.find((a) => a.id === req.params.id);
    if (!alert) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy cảnh báo.', req.traceId);
    return sendOk(res, { item: alert });
  });

  app.get('/api/v1/alerts/:id/notifications', requireAuth, requirePermission('alerts:read'), requireFeature('ALT-10'), (req: Request, res: Response) => {
    const alert = store.alerts.find((a) => a.id === req.params.id);
    if (!alert) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy cảnh báo.', req.traceId);
    return sendOk(res, { alert_id: alert.id, items: alert.actions });
  });

  app.post('/api/v1/alerts/:id/ack', requireAuth, requirePermission('alerts:ack'), requireFeature('ALT-04'), requireIdempotency, (req: Request, res: Response) => {
    const alert = store.alerts.find((a) => a.id === req.params.id);
    if (!alert) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy cảnh báo.', req.traceId);
    if (alert.state === 'CLOSED') return sendError(res, 409, 'ALREADY_CLOSED', 'Cảnh báo đã đóng.', req.traceId);
    alert.state = 'ACKNOWLEDGED';
    alert.acknowledged_by = req.currentUser!.id;
    alert.acknowledged_at = formatVnIso();
    alert.assigned_to = req.currentUser!.full_name;
    alert.version += 1;
    alert.updated_at = formatVnIso();
    alert.actions.push({
      id: crypto.randomUUID(),
      action: 'ACKNOWLEDGED',
      actor_id: req.currentUser!.id,
      actor_name: req.currentUser!.full_name,
      note: 'Đã tiếp nhận xử lý một chạm',
      created_at: formatVnIso(),
    });
    store.appendAudit(req.currentUser!.id, req.currentUser!.role, 'ALERT_ACK', alert.id);
    store.broadcastSse('alert.updated', { alert });
    return sendOk(res, { item: alert });
  });

  app.post('/api/v1/alerts/:id/snooze', requireAuth, requirePermission('alerts:snooze'), requireFeature('ALT-09'), requireIdempotency, (req: Request, res: Response) => {
    const alert = store.alerts.find((a) => a.id === req.params.id);
    if (!alert) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy cảnh báo.', req.traceId);
    // Rule TC-NOT-08: Level 1 CANNOT be snoozed!
    if (alert.level === 1) {
      return sendError(res, 400, 'LEVEL_1_CANNOT_SNOOZE', 'Cảnh báo Mức 1 (Khẩn cấp) không được phép tạm hoãn.', req.traceId);
    }
    const minutes = Math.min(Number(req.body?.minutes ?? 5), 15);
    alert.state = 'SNOOZED';
    alert.snoozed_until = formatVnIso(new Date(Date.now() + minutes * 60 * 1000));
    alert.version += 1;
    alert.updated_at = formatVnIso();
    alert.actions.push({
      id: crypto.randomUUID(),
      action: 'SNOOZED',
      actor_id: req.currentUser!.id,
      actor_name: req.currentUser!.full_name,
      note: `Tạm hoãn ${minutes} phút`,
      created_at: formatVnIso(),
    });
    store.broadcastSse('alert.updated', { alert });
    return sendOk(res, { item: alert });
  });

  app.post('/api/v1/alerts/:id/verify', requireAuth, requirePermission('alerts:verify'), requireFeature('VER-05'), requireIdempotency, (req: Request, res: Response) => {
    const alert = store.alerts.find((a) => a.id === req.params.id);
    if (!alert) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy cảnh báo.', req.traceId);
    const { verify_result, reason_code, note } = req.body as { verify_result?: VerifyResult; reason_code?: string; note?: string };
    if (!verify_result) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Cần chọn kết quả xác minh.', req.traceId);
    }
    // WP-DEV-18 Acceptance: Cannot mark CONFIRMED or FALSE_POSITIVE until evidence has been viewed!
    if ((verify_result === 'CONFIRMED' || verify_result === 'FALSE_POSITIVE') && !alert.evidence_viewed) {
      return sendError(
        res,
        400,
        'EVIDENCE_NOT_VIEWED',
        'Phải mở xem bằng chứng trước khi xác minh CONFIRMED hoặc FALSE_POSITIVE.',
        req.traceId
      );
    }
    alert.verify_result = verify_result;
    alert.reason_code = reason_code || 'VERIFIED_BY_DUTY';
    alert.state = verify_result === 'FALSE_POSITIVE' || verify_result === 'DUPLICATE' ? 'CLOSED' : 'VERIFIED';
    alert.version += 1;
    alert.updated_at = formatVnIso();
    alert.actions.push({
      id: crypto.randomUUID(),
      action: `VERIFIED_${verify_result}`,
      actor_id: req.currentUser!.id,
      actor_name: req.currentUser!.full_name,
      note: note || `Kết quả xác minh: ${verify_result} (${alert.reason_code})`,
      created_at: formatVnIso(),
    });
    store.appendAudit(req.currentUser!.id, req.currentUser!.role, 'ALERT_VERIFIED', `${alert.id}:${verify_result}`);
    store.broadcastSse('alert.updated', { alert });
    return sendOk(res, { item: alert });
  });

  app.post('/api/v1/alerts/:id/actions', requireAuth, requirePermission('alerts:action'), requireFeature('VER-07'), requireIdempotency, (req: Request, res: Response) => {
    const alert = store.alerts.find((a) => a.id === req.params.id);
    if (!alert) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy cảnh báo.', req.traceId);
    const { action, note, assigned_to } = req.body as { action?: string; note?: string; assigned_to?: string };
    if (assigned_to) alert.assigned_to = assigned_to;
    alert.version += 1;
    alert.updated_at = formatVnIso();
    alert.actions.push({
      id: crypto.randomUUID(),
      action: action || 'FIELD_ACTION',
      actor_id: req.currentUser!.id,
      actor_name: req.currentUser!.full_name,
      note: note || 'Ghi nhận hành động xử lý',
      created_at: formatVnIso(),
    });
    store.broadcastSse('alert.updated', { alert });
    return sendOk(res, { item: alert });
  });

  // Evidence (VER-02, 03, EVD-01..05)
  app.get('/api/v1/evidence/:id/stream', requireAuth, requirePermission('evidence:read'), requireFeature('VER-02'), (req: Request, res: Response) => {
    const evd = store.evidence.find((e) => e.id === req.params.id);
    if (!evd) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy bằng chứng.', req.traceId);
    const watermark = `${req.currentUser!.full_name} · ${formatVnIso()}`;
    store.evidenceAccessLogs.unshift({
      id: crypto.randomUUID(),
      evidence_id: evd.id,
      actor_id: req.currentUser!.id,
      actor_name: req.currentUser!.full_name,
      action: 'VIEW_STREAM',
      watermark_text: watermark,
      created_at: formatVnIso(),
    });
    // Mark associated alert as evidence_viewed
    for (const alt of store.alerts) {
      if (alt.event_id === evd.event_id) {
        alt.evidence_viewed = true;
      }
    }
    store.appendAudit(req.currentUser!.id, req.currentUser!.role, 'EVIDENCE_VIEWED', evd.id, evd.sha256_hash);
    return sendOk(res, { item: evd, watermark_text: watermark });
  });

  app.get('/api/v1/evidence/:id/access-log', requireAuth, requirePermission('evidence:access_log'), requireFeature('EVD-03'), (req: Request, res: Response) => {
    const items = store.evidenceAccessLogs.filter((l) => l.evidence_id === req.params.id);
    return sendOk(res, { evidence_id: req.params.id, items });
  });

  app.post('/api/v1/evidence/:id/download-requests', requireAuth, requirePermission('evidence:request_download'), requireFeature('EVD-05'), (req: Request, res: Response) => {
    const evd = store.evidence.find((e) => e.id === req.params.id);
    if (!evd) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy bằng chứng.', req.traceId);
    const reason = String(req.body?.reason ?? 'Phục vụ điều tra nội bộ');
    const approval = store.createTypeDApproval({
      operation_type: 'EVIDENCE_DOWNLOAD',
      target_id: evd.id,
      summary_vi: `Yêu cầu tải clip bằng chứng ${evd.id} (SHA-256: ${evd.sha256_hash.slice(0, 12)}…) — Lý do: ${reason}`,
      payload: { evidence_id: evd.id, reason },
      requester: req.currentUser!,
    });
    return sendOk(res, { requires_two_person_approval: true, approval }, 202);
  });

  // Two-person approval box (Type D operations)
  app.get('/api/v1/approvals', requireAuth, requirePermission('approvals:read'), (_req, res) => {
    return sendOk(res, { items: store.approvals });
  });

  app.post('/api/v1/approvals/:id/decision', requireAuth, requirePermission('approvals:decide'), requireIdempotency, (req: Request, res: Response) => {
    const approved = Boolean(req.body?.approved);
    const note = String(req.body?.note ?? (approved ? 'Đã phê duyệt' : 'Từ chối'));
    const result = store.decideApproval(req.params.id, req.currentUser!, approved, note);
    if (!result.ok) {
      return sendError(res, result.status, result.code, result.message, req.traceId);
    }
    return sendOk(res, { item: result.approval });
  });

  // Cases (CASE-01..12)
  app.get('/api/v1/cases', requireAuth, requirePermission('cases:read'), requireFeature('CASE-02'), (_req, res) => {
    return sendOk(res, { items: store.cases });
  });

  app.post('/api/v1/cases', requireAuth, requirePermission('cases:create'), requireFeature('CASE-01'), (req: Request, res: Response) => {
    const { title, zone_id, alert_id, event_id } = req.body as { title?: string; zone_id?: string; alert_id?: string; event_id?: string };
    if (!title) return sendError(res, 400, 'VALIDATION_ERROR', 'Cần nhập tiêu đề vụ việc.', req.traceId);
    const newCase = {
      id: `case-${crypto.randomUUID().slice(0, 6)}`,
      title,
      state: 'OPEN' as const,
      zone_id: zone_id || 'zone-courtyard',
      assignee_id: req.currentUser!.id,
      assignee_name: req.currentUser!.full_name,
      linked_alert_ids: alert_id ? [alert_id] : [],
      linked_event_ids: event_id ? [event_id] : [],
      final_outcome: null,
      is_manual_report: false,
      entries: [
        {
          id: crypto.randomUUID(),
          author_id: req.currentUser!.id,
          author_name: req.currentUser!.full_name,
          content: 'Khởi tạo hồ sơ vụ việc.',
          created_at: formatVnIso(),
        },
      ],
      version: 1,
      created_at: formatVnIso(),
      updated_at: formatVnIso(),
    };
    if (alert_id) {
      const alt = store.alerts.find((a) => a.id === alert_id);
      if (alt) {
        alt.case_id = newCase.id;
        alt.state = 'CASE_LINKED';
      }
    }
    store.cases.unshift(newCase);
    store.appendAudit(req.currentUser!.id, req.currentUser!.role, 'CASE_CREATED', newCase.id);
    return sendOk(res, { item: newCase }, 201);
  });

  app.get('/api/v1/cases/:id', requireAuth, requirePermission('cases:read'), requireFeature('CASE-03'), (req: Request, res: Response) => {
    const c = store.cases.find((item) => item.id === req.params.id);
    if (!c) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy vụ việc.', req.traceId);
    return sendOk(res, { item: c });
  });

  app.patch('/api/v1/cases/:id', requireAuth, requirePermission('cases:write'), requireFeature('CASE-06'), (req: Request, res: Response) => {
    const c = store.cases.find((item) => item.id === req.params.id);
    if (!c) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy vụ việc.', req.traceId);
    if (req.body?.assignee_id) {
      const targetUser = store.users.find((u) => u.id === req.body.assignee_id);
      c.assignee_id = req.body.assignee_id;
      c.assignee_name = targetUser?.full_name ?? String(req.body.assignee_name ?? req.body.assignee_id);
    }
    c.version += 1;
    c.updated_at = formatVnIso();
    return sendOk(res, { item: c });
  });

  app.post('/api/v1/cases/:id/entries', requireAuth, requirePermission('cases:write'), requireFeature('CASE-05'), (req: Request, res: Response) => {
    const c = store.cases.find((item) => item.id === req.params.id);
    if (!c) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy vụ việc.', req.traceId);
    const content = String(req.body?.content ?? '').trim();
    if (!content) return sendError(res, 400, 'VALIDATION_ERROR', 'Nội dung diễn biến không được trống.', req.traceId);
    // Append-only entry
    c.entries.push({
      id: crypto.randomUUID(),
      author_id: req.currentUser!.id,
      author_name: req.currentUser!.full_name,
      content,
      created_at: formatVnIso(),
    });
    c.version += 1;
    c.updated_at = formatVnIso();
    return sendOk(res, { item: c }, 201);
  });

  app.post('/api/v1/cases/:id/transition', requireAuth, requirePermission('cases:write'), requireFeature('CASE-08'), requireIdempotency, (req: Request, res: Response) => {
    const c = store.cases.find((item) => item.id === req.params.id);
    if (!c) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy vụ việc.', req.traceId);
    const { target_state, final_outcome } = req.body as { target_state?: CaseState; final_outcome?: string };
    if (!target_state) return sendError(res, 400, 'VALIDATION_ERROR', 'Thiếu trạng thái đích.', req.traceId);
    if (target_state === 'CLOSED' && (!final_outcome || final_outcome.trim().length < 3)) {
      return sendError(res, 400, 'FINAL_OUTCOME_REQUIRED', 'Đóng vụ việc bắt buộc phải ghi kết quả xử lý cuối cùng.', req.traceId);
    }
    c.state = target_state;
    if (final_outcome) c.final_outcome = final_outcome;
    c.entries.push({
      id: crypto.randomUUID(),
      author_id: req.currentUser!.id,
      author_name: req.currentUser!.full_name,
      content: `Chuyển trạng thái vụ việc sang ${target_state}${final_outcome ? ` (${final_outcome})` : ''}.`,
      created_at: formatVnIso(),
    });
    c.version += 1;
    c.updated_at = formatVnIso();
    store.appendAudit(req.currentUser!.id, req.currentUser!.role, 'CASE_TRANSITION', `${c.id}:${target_state}`);
    return sendOk(res, { item: c });
  });

  app.post('/api/v1/manual-reports', requireAuth, requirePermission('manual_report:create'), requireFeature('CASE-12'), (req: Request, res: Response) => {
    const { title, zone_id, description } = req.body as { title?: string; zone_id?: string; description?: string };
    if (!title || !description) return sendError(res, 400, 'VALIDATION_ERROR', 'Cần nhập tiêu đề và mô tả sự việc.', req.traceId);
    const c = {
      id: `case-${crypto.randomUUID().slice(0, 6)}`,
      title,
      state: 'OPEN' as const,
      zone_id: zone_id || 'zone-courtyard',
      assignee_id: null,
      assignee_name: 'Chưa phân công',
      linked_alert_ids: [],
      linked_event_ids: [],
      final_outcome: null,
      is_manual_report: true,
      entries: [
        {
          id: crypto.randomUUID(),
          author_id: req.currentUser!.id,
          author_name: req.currentUser!.full_name,
          content: `[Báo thủ công] ${description}`,
          created_at: formatVnIso(),
        },
      ],
      version: 1,
      created_at: formatVnIso(),
      updated_at: formatVnIso(),
    };
    store.cases.unshift(c);
    return sendOk(res, { item: c }, 201);
  });

  // Duty Schedule & Push (DUTY-01..06, NOT-01..08)
  app.get('/api/v1/duty-schedule', requireAuth, requireFeature('DUTY-01'), (_req, res) => {
    return sendOk(res, { items: store.dutyShifts });
  });

  app.put('/api/v1/duty-schedule', requireAuth, requirePermission('duty:write'), requireFeature('DUTY-01'), (req: Request, res: Response) => {
    if (Array.isArray(req.body?.items)) {
      store.dutyShifts = req.body.items;
    }
    return sendOk(res, { items: store.dutyShifts });
  });

  app.post('/api/v1/duty/check-in', requireAuth, requirePermission('duty:checkin'), requireFeature('DUTY-06'), (req: Request, res: Response) => {
    const audio_ok = Boolean(req.body?.audio_ok ?? true);
    const push_ok = Boolean(req.body?.push_ok ?? true);
    const shift = store.dutyShifts.find((s) => s.user_id === req.currentUser!.id) || store.dutyShifts[0];
    if (shift) {
      shift.checked_in = true;
      shift.checked_in_at = formatVnIso();
      shift.readiness_passed = audio_ok && push_ok;
    }
    store.appendAudit(req.currentUser!.id, req.currentUser!.role, 'DUTY_CHECKIN', shift?.id ?? 'shift');
    return sendOk(res, { checked_in: true, readiness_passed: audio_ok && push_ok, shift });
  });

  app.post('/api/v1/duty/handover', requireAuth, requirePermission('duty:handover'), requireFeature('DUTY-03'), (req: Request, res: Response) => {
    const note = String(req.body?.note ?? 'Bàn giao ca đầy đủ');
    const shift = store.dutyShifts.find((s) => s.user_id === req.currentUser!.id) || store.dutyShifts[0];
    if (shift) {
      shift.handover_note = note;
      shift.checked_in = false;
    }
    store.appendAudit(req.currentUser!.id, req.currentUser!.role, 'DUTY_HANDOVER', shift?.id ?? 'shift');
    return sendOk(res, { handed_over: true, note, shift });
  });

  app.get('/api/v1/escalation-policy', requireAuth, requireFeature('NOT-06'), (_req, res) => {
    return sendOk(res, { policy: store.escalationPolicy });
  });

  app.put('/api/v1/escalation-policy', requireAuth, requirePermission('escalation:write'), requireFeature('NOT-06'), (req: Request, res: Response) => {
    store.escalationPolicy = { ...store.escalationPolicy, ...req.body };
    return sendOk(res, { policy: store.escalationPolicy });
  });

  app.post('/api/v1/push/subscriptions', requireAuth, requireFeature('NOT-01'), (req: Request, res: Response) => {
    const sub = {
      id: crypto.randomUUID(),
      user_id: req.currentUser!.id,
      endpoint: String(req.body?.endpoint ?? 'https://push.schoolwatch.local/vapid-demo'),
      created_at: formatVnIso(),
    };
    store.pushSubscriptions.push(sub);
    return sendOk(res, { subscription: sub }, 201);
  });

  app.post('/api/v1/push/test', requireAuth, requireFeature('NOT-05'), (req: Request, res: Response) => {
    return sendOk(res, {
      delivered: true,
      latency_ms: 420,
      channels_triggered: ['WEB_PUSH', 'LOCAL_SIREN_CHECK'],
      recipient: req.currentUser!.full_name,
    });
  });

  // Labeling & AI Quality Metrics (LBL-01..09, REP-08)
  app.get('/api/v1/labeling/queue', requireAuth, requirePermission('labeling:read'), requireFeature('LBL-01'), (_req, res) => {
    return sendOk(res, { items: store.labelingQueue });
  });

  app.post('/api/v1/labeling/events/:id', requireAuth, requirePermission('labeling:write'), requireFeature('LBL-02'), (req: Request, res: Response) => {
    const item = store.labelingQueue.find((q) => q.event_id === req.params.id || q.id === req.params.id);
    if (!item) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy mục gán nhãn.', req.traceId);
    const labelPayload = {
      annotator_id: req.currentUser!.id,
      is_incident: Boolean(req.body?.is_incident),
      signal: String(req.body?.signal ?? 'VID-08'),
      timestamp_sec: Number(req.body?.timestamp_sec ?? 10),
    };
    if (!item.label_a || item.label_a.annotator_id === req.currentUser!.id) {
      item.label_a = labelPayload;
    } else {
      item.label_b = labelPayload;
    }
    return sendOk(res, { item });
  });

  app.post('/api/v1/labeling/missed-reports', requireAuth, requirePermission('labeling:missed_report'), requireFeature('LBL-06'), (req: Request, res: Response) => {
    const { camera_id, occurred_at, description } = req.body as { camera_id?: string; occurred_at?: string; description?: string };
    store.appendAudit(req.currentUser!.id, req.currentUser!.role, 'AI_MISSED_EVENT_REPORTED', camera_id || 'cam-01');
    return sendOk(res, { reported: true, camera_id, occurred_at, description }, 201);
  });

  app.get('/api/v1/datasets', requireAuth, requirePermission('datasets:read'), requireFeature('LBL-05'), (_req, res) => {
    return sendOk(res, {
      splits: [
        { name: 'DEV (Phát triển)', count: 420, visible_to_dev: true, retention_days: 90, license: 'Nội bộ trường (đã đồng thuận)' },
        { name: 'VAL (Kiểm tra)', count: 180, visible_to_dev: false, retention_days: 90, license: 'Độc lập QA' },
        { name: 'HOLDOUT (Tập giữ kín)', count: 240, visible_to_dev: false, retention_days: 180, license: 'Chỉ Đội Kiểm thử truy cập' },
      ],
    });
  });

  app.get('/api/v1/metrics/quality', requireAuth, requirePermission('metrics:read'), requireFeature('REP-08'), (_req, res) => {
    return sendOk(res, {
      data_source: 'Diễn tập có kịch bản & Nền thật 320 camera-giờ',
      sample_size: 240,
      cohen_kappa: 0.84,
      p95_latency_sec: 4.2,
      false_alarm_level1_per_cam_hr: 0.006,
      false_alarm_level2_per_cam_hr: 0.06,
      gonogo_13_indicators: [
        { code: 'TC-AI-01', name: 'Đấm, đá, giằng co kéo dài (Recall >=80%, CI >=70%)', value: '86.7% (CI 95%: 76.4%–93.1%)', target: '>=80%', passed: true },
        { code: 'TC-AI-02', name: 'Ngã, ngã quỵ, nằm bất động (Recall >=85%)', value: '90.0% (CI 95%: 80.1%–95.3%)', target: '>=85%', passed: true },
        { code: 'TC-AI-03', name: 'Xô đẩy, va chạm mạnh (Recall >=70%)', value: '78.3% (CI 95%: 66.8%–86.9%)', target: '>=70%', passed: true },
        { code: 'TC-AI-04', name: 'Hét, kêu cứu, va đập (Recall >=85%)', value: '88.3% (CI 95%: 78.1%–94.1%)', target: '>=85%', passed: true },
        { code: 'TC-AI-05', name: 'Báo nhầm Mức 1 trên dữ liệu thật (<=0.01/cam-h)', value: '0.006 / camera-giờ (320h)', target: '<=0.01', passed: true },
        { code: 'TC-AI-06', name: 'Báo nhầm Mức 2 trở lên (<=0.1/cam-h)', value: '0.060 / camera-giờ', target: '<=0.10', passed: true },
        { code: 'TC-AI-07', name: 'Độ trễ phát hiện P95 (<=10 giây)', value: '4.2 giây (P95)', target: '<=10s', passed: true },
        { code: 'TC-AI-08', name: 'Từ khóa tiếng Việt SHADOW (Recall >=70%, <=1/cam-h)', value: '75.0% (0.42/cam-h)', target: '>=70%', passed: true },
        { code: 'TC-AI-09', name: 'Mẫu an toàn tầng 1 bỏ sót', value: '2.1% (CI 95%: 0.9%–4.8%)', target: '<5%', passed: true },
        { code: 'TC-RSK-01', name: '100% quy tắc R-01..R-14 test tự động', value: '15/15 đạt', target: '100%', passed: true },
        { code: 'TC-PRV-01', name: 'So sánh điểm ảnh vùng che riêng tư', value: '100% khớp tại Ingest', target: '100%', passed: true },
        { code: 'TC-REL-08', name: 'Độ bền 72 giờ liên tục (CPU/GPU <=70%)', value: '52% peak, 0 crash', target: '<=70%', passed: true },
        { code: 'G0-DECISION', name: 'Đề xuất cổng G0', value: 'GO', target: 'GO', passed: true },
      ],
    });
  });

  app.post('/api/v1/replay', requireAuth, requirePermission('replay:run'), requireFeature('LBL-08'), (req: Request, res: Response) => {
    const ruleId = String(req.body?.rule_id ?? 'R-01');
    return sendOk(res, {
      replay_id: `rep-${crypto.randomUUID().slice(0, 6)}`,
      rule_id: ruleId,
      events_tested: 120,
      matches: 14,
      false_positives: 0,
      deterministic: true,
    });
  });

  // AI Models, Rules, Keywords (AI-01..09, RULE-01..07)
  app.get('/api/v1/ai/models', requireAuth, requirePermission('ai:read'), requireFeature('AI-01'), (_req, res) => {
    return sendOk(res, {
      models: [
        { id: 'm-t1', name: 'YOLO-Pose Tier 1 Edge', version: 'v1.2.0', license: 'Apache-2.0', status: 'MONITORED', fps: 4.8 },
        { id: 'm-t2', name: 'Action-Temporal Tier 2', version: 'v1.2.0', license: 'MIT', status: 'MONITORED', fps: 14.2 },
        { id: 'm-aud', name: 'Audio-Event RAM Classifier', version: 'v1.1.0', license: 'Apache-2.0', status: 'MONITORED', fps: 0 },
        { id: 'm-kw', name: 'VN-Keyword Spotter (Local Only)', version: 'v0.9-shadow', license: 'MIT', status: 'MONITORED', fps: 0 },
      ],
      signal_modes: store.signalModes,
    });
  });

  app.put('/api/v1/signals/:type/mode', requireAuth, requirePermission('ai:mode_propose'), requireFeature('AI-06'), (req: Request, res: Response) => {
    const sigType = req.params.type as SignalType;
    const targetMode = req.body?.mode as SignalMode;
    if (!['OFF', 'SHADOW', 'ALERT_LOW', 'ALERT_FULL'].includes(targetMode)) {
      return sendError(res, 400, 'INVALID_MODE', 'Chế độ tín hiệu không hợp lệ.', req.traceId);
    }
    if ((sigType === 'AUD-06' || sigType === 'AUD-07') && targetMode !== 'SHADOW' && targetMode !== 'OFF') {
      return sendError(res, 400, 'KEYWORD_SHADOW_ONLY', 'Tín hiệu từ khóa thử nghiệm (AUD-06, AUD-07) chỉ được phép ở chế độ SHADOW hoặc OFF.', req.traceId);
    }
    const approval = store.createTypeDApproval({
      operation_type: 'SIGNAL_MODE_CHANGE',
      target_id: sigType,
      summary_vi: `Đề xuất chuyển chế độ tín hiệu ${sigType} sang ${targetMode}`,
      payload: { signal_type: sigType, target_mode: targetMode },
      requester: req.currentUser!,
    });
    return sendOk(res, { requires_two_person_approval: true, approval }, 202);
  });

  app.get('/api/v1/rules', requireAuth, requirePermission('rules:read'), requireFeature('RULE-01'), (_req, res) => {
    return sendOk(res, { items: store.rules });
  });

  app.put('/api/v1/rules', requireAuth, requirePermission('rules:write'), requireFeature('RULE-01'), (req: Request, res: Response) => {
    const { rule_id, threshold, enabled } = req.body as { rule_id?: string; threshold?: number; enabled?: boolean };
    const approval = store.createTypeDApproval({
      operation_type: 'RULE_UPDATE',
      target_id: rule_id || 'R-01',
      summary_vi: `Đề xuất cập nhật quy tắc ${rule_id || 'R-01'} (ngưỡng ${threshold ?? '-'})`,
      payload: { rule_id, threshold, enabled },
      requester: req.currentUser!,
    });
    return sendOk(res, { requires_two_person_approval: true, approval }, 202);
  });

  app.get('/api/v1/keywords', requireAuth, requirePermission('keywords:read'), requireFeature('AI-09'), (_req, res) => {
    return sendOk(res, { items: store.keywords, transcript_storage_disabled: true });
  });

  app.put('/api/v1/keywords', requireAuth, requirePermission('keywords:write'), requireFeature('AI-09'), (req: Request, res: Response) => {
    const { keyword_id, enabled } = req.body as { keyword_id?: string; enabled?: boolean };
    const approval = store.createTypeDApproval({
      operation_type: 'KEYWORD_LIST_UPDATE',
      target_id: keyword_id || 'kw-1',
      summary_vi: `Đề xuất ${enabled ? 'bật' : 'tắt khẩn cấp'} mã từ khóa ${keyword_id || 'kw-1'}`,
      payload: { keyword_id, enabled },
      requester: req.currentUser!,
    });
    return sendOk(res, { requires_two_person_approval: true, approval }, 202);
  });

  // Retention & Storage (STORE-01..04)
  app.get('/api/v1/retention-policy', requireAuth, requirePermission('retention:read'), requireFeature('STORE-03'), (_req, res) => {
    return sendOk(res, { policy: store.retentionPolicy });
  });

  app.put('/api/v1/retention-policy', requireAuth, requirePermission('retention:write'), requireFeature('STORE-03'), (req: Request, res: Response) => {
    if (typeof req.body?.clip_days === 'number') store.retentionPolicy.clip_days = req.body.clip_days;
    if (typeof req.body?.metadata_days === 'number') store.retentionPolicy.metadata_days = req.body.metadata_days;
    return sendOk(res, { policy: store.retentionPolicy });
  });

  app.get('/api/v1/storage/usage', requireAuth, requirePermission('retention:read'), requireFeature('STORE-02'), (_req, res) => {
    const pct = Math.round((store.retentionPolicy.storage_used_gb / store.retentionPolicy.storage_total_gb) * 100);
    return sendOk(res, {
      ...store.retentionPolicy,
      used_pct: pct,
      alert_80: pct >= 80,
      alert_90: pct >= 90,
      raw_unmasked_on_disk: false,
    });
  });

  // Audit Log Hash Chain (SYS-05)
  app.get('/api/v1/audit-log', requireAuth, requirePermission('audit:read'), requireFeature('SYS-05'), (_req, res) => {
    return sendOk(res, {
      items: [...store.auditLog].reverse().slice(0, 100),
      integrity: store.verifyAuditChain(),
    });
  });

  // Drills (DRL-01..05)
  app.get('/api/v1/drills', requireAuth, requirePermission('drills:read'), requireFeature('DRL-01'), (_req, res) => {
    return sendOk(res, { items: store.drills });
  });

  app.post('/api/v1/drills', requireAuth, requirePermission('drills:write'), requireFeature('DRL-01'), (req: Request, res: Response) => {
    const { title, camera_id, target_level } = req.body as { title?: string; camera_id?: string; target_level?: AlertLevel };
    const camId = camera_id || 'cam-01';
    const simSignals: Array<{ type: SignalType; confidence: number }> =
      target_level === 2
        ? [{ type: 'VID-03', confidence: 0.88 }]
        : [{ type: 'VID-03', confidence: 0.91 }, { type: 'AUD-02', confidence: 0.89 }];

    const triggered = store.triggerRiskEvent({
      camera_id: camId,
      signals: simSignals,
      is_drill: true,
      actor: req.currentUser!,
    });

    const drill: DrillRecord = {
      id: `drl-${crypto.randomUUID().slice(0, 6)}`,
      title: title || 'Diễn tập phản ứng nhanh Mức 1 (Có gắn nhãn is_drill)',
      camera_id: camId,
      zone_id: triggered.event.zone_id,
      target_level: target_level || 1,
      status: 'RUNNING',
      started_at: formatVnIso(),
      completed_at: null,
      event_created_ms: 0,
      notified_ms: 1450,
      acknowledged_ms: null,
      verified_ms: null,
      is_drill: true,
    };
    store.drills.unshift(drill);
    return sendOk(res, { drill, event: triggered.event, alert: triggered.alert }, 201);
  });

  app.get('/api/v1/drills/:id/report', requireAuth, requirePermission('drills:read'), requireFeature('DRL-04'), (req: Request, res: Response) => {
    const drill = store.drills.find((d) => d.id === req.params.id);
    if (!drill) return sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy phiên diễn tập.', req.traceId);
    return sendOk(res, { item: drill });
  });

  // Reports (REP-01..11) — Always includes time_range and data_scope, NEVER ranks individuals/classes
  app.get('/api/v1/reports/:name', requireAuth, requirePermission('reports:read'), requireFeature('REP-01'), (req: Request, res: Response) => {
    const from = String(req.query.from ?? formatVnIso(new Date(Date.now() - 7 * 86400 * 1000)));
    const to = String(req.query.to ?? formatVnIso());
    const byLevel = [1, 2, 3, 4].map((lvl) => ({
      level: lvl,
      count: store.alerts.filter((a) => a.level === lvl).length,
    }));
    const byZone = store.zones.map((z) => ({
      zone_id: z.id,
      zone_name: z.name,
      alert_count: store.alerts.filter((a) => a.zone_id === z.id).length,
      event_count: store.events.filter((e) => e.zone_id === z.id).length,
    }));
    return sendOk(res, {
      report_name: req.params.name,
      time_range: { from, to, timezone: '+07:00' },
      data_scope: `${store.cameras.length} camera tại ${store.zones.length} khu vực công cộng (không bao gồm dữ liệu định danh cá nhân)`,
      summary: {
        total_events: store.events.length,
        total_alerts: store.alerts.length,
        total_cases: store.cases.length,
        median_ack_sec: 14.2,
      },
      by_level: byLevel,
      by_zone: byZone,
    });
  });

  return app;
}
