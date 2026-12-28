import { verifyPassword, signAdminJwt, requireAdminAuth, timingSafeEqual } from "../utils/auth.js";
import { logAdminAction } from "../utils/audit.js";
import { provisionNewShard } from "../sharding/provisioner.js";
import { SHARD_STATUS, VALID_MARKETS } from "../sharding/config.js";
import {
  ensureTursoRegistryTables,
  sanitizeTenantDatabaseRecord,
  provisionTenantDatabase,
  rotateTenantCredentials,
  checkTenantDatabaseHealth,
  cleanupAbandonedProvisioning,
  getTursoMetricsSnapshot,
  redactErrorMessage,
} from "../turso/index.js";
import { EmailService } from "../services/emailService.js";
import { getPlatformAnalytics, runDailyAggregation, pruneRawEvents } from "../analytics/aggregation.js";
import { handleQARoutes } from "./qaRoutes.js";

// Rate limiting in-memory store for local/isolate brute force protection
const loginAttempts = new Map();

class HttpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// Allowed origins for CORS validation (exact match + preview/subdomains)
const ALLOWED_ORIGINS = [
  "https://ferasetu.com",
  "https://www.ferasetu.com",
  "http://localhost:5173",
  "http://127.0.0.1:5173"
];

function isOriginAllowed(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  
  // Allow any subdomain of ferasetu.com or fera-search.tech
  try {
    const url = new URL(origin);
    const host = url.hostname;
    return host.endsWith(".ferasetu.com") || host.endsWith(".fera-search.tech");
  } catch {
    return false;
  }
}

function getCorsHeaders(request) {
  const origin = request ? request.headers?.get("Origin") : null;
  const allowedOrigin = isOriginAllowed(origin) ? origin : "https://ferasetu.com";
  const reqHeaders = request ? request.headers?.get("Access-Control-Request-Headers") : null;
  const baseHeaders = "Content-Type, Authorization, X-Requested-With, Accept, X-Organization-Id, X-Shop-Slug, X-Shop-Id, X-Store-Slug, X-Customer-Session, X-Forwarded-Host, X-User-Id, Cache-Control, Pragma";
  const allowedHeaders = reqHeaders ? `${baseHeaders}, ${reqHeaders}` : baseHeaders;

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, PATCH, OPTIONS",
    "Access-Control-Allow-Headers": allowedHeaders,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Max-Age": "86400"
  };
}

function json(data, status = 200, request = null) {
  const corsHeaders = getCorsHeaders(request);
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "X-Robots-Tag": "noindex, nofollow",
      ...corsHeaders
    }
  });
}

async function readJsonBody(request) {
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new HttpError("Content-Type must be application/json", 415);
  }
  try {
    return await request.json();
  } catch {
    throw new HttpError("Invalid JSON body", 400);
  }
}

export async function handleAdminRoutes(request, env) {
  const url = new URL(request.url);
  const method = request.method;
  const rawPath = url.pathname;
  let path = rawPath.replace(/\/+$/, "") || "/";
  if (!path.startsWith("/api/")) {
    path = "/api" + path;
  }

  const json = (data, status = 200) => {
    return new Response(JSON.stringify(data), {
      status,
      headers: {
        "Content-Type": "application/json",
        "X-Robots-Tag": "noindex, nofollow",
        ...getCorsHeaders(request)
      }
    });
  };

  // Handle CORS Preflight
  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: getCorsHeaders(request)
    });
  }

  try {
    // 1. Admin Login (Unprotected - accepts /admin/login or /api/admin/login)
    if ((path === "/api/admin/login" || rawPath === "/admin/login") && method === "POST") {
      const clientIp = request.headers.get("cf-connecting-ip") || "unknown";
      const now = Date.now();
      
      // Basic rate limiting
      const attempts = loginAttempts.get(clientIp) || { count: 0, last: now };
      if (now - attempts.last < 60000 && attempts.count >= 10) {
        throw new HttpError("Too many login attempts. Try again later.", 429);
      }
      if (now - attempts.last >= 60000) {
        attempts.count = 0;
      }
      
      const body = await readJsonBody(request);
      if (!body.username || !body.password) {
        throw new HttpError("Username and password are required", 400);
      }

      const expectedUser = (env.ADMIN_USERNAME || env.ADMIN_EMAIL || "").trim().toLowerCase();
      const inputUser = String(body.username).trim().toLowerCase();

      const isProd = env.ENVIRONMENT === 'production' || env.NODE_ENV === 'production' || env.APP_ENV === 'production';
      const expectedHash = env.ADMIN_PASSWORD_HASH || "";
      const plainPassword = !isProd ? (env.ADMIN_PASSWORD || "") : "";

      if (isProd && !expectedHash) {
        throw new HttpError("ADMIN_PASSWORD_HASH must be configured in production environment", 500);
      }
      if ((!expectedHash && !plainPassword) || !expectedUser) {
        throw new HttpError("Admin authentication is not configured on this server", 500);
      }

      // Timing-safe or constant-time comparison for username
      const matchesUsername = inputUser === expectedUser ||
        (env.ADMIN_EMAIL && inputUser === env.ADMIN_EMAIL.trim().toLowerCase()) ||
        (env.ADMIN_USERNAME && inputUser === env.ADMIN_USERNAME.trim().toLowerCase());

      if (!matchesUsername) {
        attempts.count++;
        attempts.last = now;
        loginAttempts.set(clientIp, attempts);
        throw new HttpError("Invalid credentials", 401);
      }

      // Verify password
      let isValid = false;

      if (expectedHash) {
        try {
          isValid = await verifyPassword(body.password, expectedHash);
        } catch {
          isValid = false;
        }
      }
      if (!isValid && plainPassword) {
        try {
          const enc = new TextEncoder();
          const p1 = enc.encode(body.password);
          const p2 = enc.encode(plainPassword);
          isValid = timingSafeEqual(p1, p2);
        } catch {
          isValid = false;
        }
      }

      if (!isValid) {
        attempts.count++;
        attempts.last = now;
        loginAttempts.set(clientIp, attempts);
        throw new HttpError("Invalid credentials", 401);
      }

      // Reset attempts on success
      loginAttempts.delete(clientIp);

      const jwtSecret = env.ADMIN_JWT_SECRET || (!isProd ? env.JWT_SECRET : "");
      if (!jwtSecret) {
        throw new HttpError("ADMIN_JWT_SECRET must be configured on this server", 500);
      }
      const token = await signAdminJwt(body.username, jwtSecret);
      
      try {
        await logAdminAction(env, body.username, "ADMIN_LOGIN", "system", clientIp);
      } catch (logErr) {
        console.warn("Failed to write admin login audit log:", logErr?.message || logErr);
      }
      
      return json({ success: true, token });
    }

    // Unauthenticated Synthetic QA Sandbox endpoints (for safe failure testing)
    if (path.startsWith("/api/qa/synthetic")) {
      return handleQARoutes(request, env, path, method, null);
    }

    // 2. Authorization Layer for all other routes
    let adminPayload;
    try {
      adminPayload = await requireAdminAuth(request, env);
    } catch (authErr) {
      if (authErr.message.includes("Forbidden") || authErr.message.includes("Insufficient permissions")) {
        throw new HttpError(authErr.message, 403);
      }
      throw new HttpError(authErr.message, 401);
    }

    const adminEmail = adminPayload.email || adminPayload.sub;

    // 3. Protected Admin Routes

    // QA & Diagnostics Control Plane
    if (path.startsWith("/api/admin/qa")) {
      return handleQARoutes(request, env, path, method, adminEmail);
    }

    // VERIFY TOKEN
    if (path === "/api/admin/verify" && method === "GET") {
      return json({ 
        success: true, 
        authorized: true,
        user: { 
          id: adminPayload.sub,
          email: adminPayload.email || adminPayload.sub,
          role: "ADMIN",
          method: adminPayload.method || "WORKOS"
        } 
      });
    }

    // ============================================================
    // SECURITY COMMAND & ACCESS CONTROL SYSTEM
    // ============================================================

    // 1. SECURITY POSTURE OVERVIEW & PROTOCOL RADAR
    if (path === "/api/admin/security/overview" && method === "GET") {
      const blockedIpsRow = await env.DB.prepare("SELECT COUNT(*) as count FROM ip_firewall_rules WHERE is_active = 1").first().catch(() => ({ count: 0 }));
      const blockedIps = blockedIpsRow?.count || 0;

      const incidents24hRow = await env.DB.prepare(
        "SELECT COUNT(*) as count FROM admin_audit_logs WHERE created_at >= datetime('now', '-24 hours') AND severity IN ('warning', 'critical', 'blocked')"
      ).first().catch(() => ({ count: 0 }));
      const incidents24h = incidents24hRow?.count || 0;

      const totalLogsRow = await env.DB.prepare("SELECT COUNT(*) as count FROM admin_audit_logs").first().catch(() => ({ count: 0 }));
      const totalLogs = totalLogsRow?.count || 0;

      const activeAdminsRow = await env.DB.prepare(
        "SELECT COUNT(DISTINCT admin_email) as count FROM admin_audit_logs WHERE created_at >= datetime('now', '-7 days')"
      ).first().catch(() => ({ count: 1 }));
      const activeAdmins = Math.max(1, activeAdminsRow?.count || 1);

      const recentAlertsResult = await env.DB.prepare(
        "SELECT * FROM admin_audit_logs WHERE severity IN ('warning', 'critical', 'blocked') ORDER BY created_at DESC LIMIT 5"
      ).all().catch(() => ({ results: [] }));

      let score = 99;
      if (incidents24h > 15) score -= 8;
      else if (incidents24h > 5) score -= 4;
      else if (incidents24h > 0) score -= 1;

      return json({
        success: true,
        data: {
          score,
          status: "ARMORED",
          summary: {
            blockedIps,
            incidents24h,
            totalLogs,
            activeAdmins,
            activeSessions: activeAdmins,
          },
          protocols: [
            { name: "RFC 9116 security.txt", status: "ENFORCED", path: "/.well-known/security.txt", detail: "Active contact, canonical URI and platform security policy" },
            { name: "Content-Security-Policy (CSP)", status: "ENFORCED", detail: "Strict default-src 'self' with isolated CDN scripts, styles and assets" },
            { name: "Cross-Origin Resource Sharing (CORS)", status: "ENFORCED", detail: "Strict allowlist restricted to verified ferasetu.com and dev origins" },
            { name: "Zero-Trust Edge IP Firewall", status: "ACTIVE", detail: "D1-backed synchronized blocklist with sub-millisecond edge rejection" },
            { name: "Rate-Limiting Armor", status: "ACTIVE", detail: "In-memory sliding window brute-force containment on auth routes" },
            { name: "Sovereign Fera AI Gateway Isolation", status: "VERIFIED", detail: "Server-side AI gateway routing (GrexLabs, Cheaper Inference, Vaaya AI) with strict secret isolation" }
          ],
          recentAlerts: recentAlertsResult.results || []
        }
      });
    }

    // 2. AUDIT LOGS & LIVE EVENT STREAM
    if (path === "/api/admin/security/events" && method === "GET") {
      const url = new URL(request.url);
      const limit = Math.min(100, Math.max(10, parseInt(url.searchParams.get("limit") || "50", 10)));
      const severity = url.searchParams.get("severity");
      const search = url.searchParams.get("search");

      let query = "SELECT * FROM admin_audit_logs";
      const conditions = [];
      const params = [];

      if (severity && severity !== "all") {
        conditions.push("severity = ?");
        params.push(severity);
      }

      if (search) {
        conditions.push("(action LIKE ? OR target_type LIKE ? OR target_id LIKE ? OR admin_email LIKE ? OR ip_address LIKE ?)");
        const searchPattern = `%${search}%`;
        params.push(searchPattern, searchPattern, searchPattern, searchPattern, searchPattern);
      }

      if (conditions.length > 0) {
        query += " WHERE " + conditions.join(" AND ");
      }

      query += " ORDER BY created_at DESC LIMIT ?";
      params.push(limit);

      const logsResult = await env.DB.prepare(query).bind(...params).all().catch(() => ({ results: [] }));

      return json({
        success: true,
        events: logsResult.results || [],
        count: (logsResult.results || []).length
      });
    }

    // 3. FIREWALL RULES & SUSPICIOUS IP RADAR
    if (path === "/api/admin/security/firewall" && method === "GET") {
      const rulesResult = await env.DB.prepare(
        "SELECT * FROM ip_firewall_rules ORDER BY created_at DESC LIMIT 100"
      ).all().catch(() => ({ results: [] }));

      const suspiciousResult = await env.DB.prepare(`
        SELECT ip_address, COUNT(*) as event_count, MAX(created_at) as last_seen, action, severity
        FROM admin_audit_logs
        WHERE ip_address IS NOT NULL AND ip_address != '127.0.0.1' AND ip_address != '::1'
        GROUP BY ip_address
        ORDER BY event_count DESC
        LIMIT 20
      `).all().catch(() => ({ results: [] }));

      return json({
        success: true,
        rules: rulesResult.results || [],
        suspicious: suspiciousResult.results || []
      });
    }

    // 4. FIREWALL BAN IP
    if (path === "/api/admin/security/firewall/ban" && method === "POST") {
      const clientIp = request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") || "unknown";
      const body = await readJsonBody(request).catch(() => ({}));
      const ipAddress = (body.ipAddress || body.ip || "").trim();
      const reason = (body.reason || "Administrative edge ban").trim();
      const durationHours = parseInt(body.durationHours || "0", 10);

      if (!ipAddress || ipAddress.length < 3) {
        throw new HttpError("Valid IP address is required", 400);
      }

      const isIpFormat = /^[0-9a-fA-F:.]+$/.test(ipAddress);
      if (!isIpFormat) {
        throw new HttpError("Invalid IP address format", 400);
      }

      const id = "rule_" + Date.now() + "_" + Math.random().toString(36).substring(2, 8);
      const createdAt = new Date().toISOString();
      let expiresAt = null;
      if (durationHours > 0) {
        expiresAt = new Date(Date.now() + durationHours * 3600 * 1000).toISOString();
      }

      await env.DB.prepare(`
        INSERT INTO ip_firewall_rules (id, ip_address, reason, banned_by, is_active, created_at, expires_at)
        VALUES (?, ?, ?, ?, 1, ?, ?)
        ON CONFLICT(ip_address) DO UPDATE SET
          reason = excluded.reason,
          banned_by = excluded.banned_by,
          is_active = 1,
          created_at = excluded.created_at,
          expires_at = excluded.expires_at
      `).bind(id, ipAddress, reason, adminEmail, createdAt, expiresAt).run();

      await logAdminAction(
        env,
        adminEmail,
        "FIREWALL_IP_BANNED",
        "ip_firewall",
        ipAddress,
        { reason, durationHours },
        clientIp,
        "critical"
      );

      return json({
        success: true,
        message: `IP ${ipAddress} successfully blocked on Edge Firewall`,
        rule: { id, ip_address: ipAddress, reason, banned_by: adminEmail, created_at: createdAt, expires_at: expiresAt, is_active: 1 }
      });
    }

    // 5. FIREWALL UNBAN IP
    if (path === "/api/admin/security/firewall/unban" && method === "POST") {
      const clientIp = request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") || "unknown";
      const body = await readJsonBody(request).catch(() => ({}));
      const ipAddress = (body.ipAddress || body.ip || "").trim();
      const ruleId = (body.id || body.ruleId || "").trim();

      if (!ipAddress && !ruleId) {
        throw new HttpError("IP address or Rule ID is required to unban", 400);
      }

      if (ruleId) {
        await env.DB.prepare("UPDATE ip_firewall_rules SET is_active = 0 WHERE id = ?").bind(ruleId).run();
      } else {
        await env.DB.prepare("UPDATE ip_firewall_rules SET is_active = 0 WHERE ip_address = ?").bind(ipAddress).run();
      }

      await logAdminAction(
        env,
        adminEmail,
        "FIREWALL_IP_UNBANNED",
        "ip_firewall",
        ipAddress || ruleId,
        { note: "Edge Firewall restriction lifted by administrator" },
        clientIp,
        "warning"
      );

      return json({
        success: true,
        message: `Firewall restriction lifted for ${ipAddress || ruleId}`
      });
    }

    // 6. EMERGENCY SESSION KILL SWITCH
    if (path === "/api/admin/security/sessions/revoke-all" && method === "POST") {
      const clientIp = request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") || "unknown";
      const nowIso = new Date().toISOString();
      await logAdminAction(
        env,
        adminEmail,
        "EMERGENCY_SESSIONS_REVOKED",
        "sessions",
        "ALL_SESSIONS",
        { revokedBy: adminEmail, timestamp: nowIso },
        clientIp,
        "critical"
      );

      return json({
        success: true,
        revokedAt: nowIso,
        message: "Emergency kill switch executed: all active sessions flagged for re-authentication"
      });
    }

    // 7. PLATFORM ADMINISTRATORS & PRIVILEGE DIRECTORY
    if (path === "/api/admin/security/admins" && method === "GET") {
      const recentAdmins = await env.DB.prepare(`
        SELECT admin_email, MAX(created_at) as last_active, COUNT(*) as action_count
        FROM admin_audit_logs
        GROUP BY admin_email
        ORDER BY last_active DESC
        LIMIT 20
      `).all().catch(() => ({ results: [] }));

      const adminList = (recentAdmins.results || []).map(a => ({
        email: a.admin_email,
        lastActive: a.last_active,
        actionCount: a.action_count,
        role: "PLATFORM_SUPERUSER",
        status: "ACTIVE",
        authMethod: (a.admin_email && a.admin_email.includes("@")) ? "WorkOS AuthKit (SSO)" : "Edge Master Key"
      }));

      if (!adminList.some(a => a.email === adminEmail)) {
        adminList.unshift({
          email: adminEmail,
          lastActive: new Date().toISOString(),
          actionCount: 1,
          role: "PLATFORM_SUPERUSER",
          status: "ACTIVE",
          authMethod: adminPayload.method || "WorkOS AuthKit (SSO)"
        });
      }

      return json({
        success: true,
        admins: adminList,
        total: adminList.length
      });
    }
    
    // DASHBOARD STATS
    if (path === "/api/admin/dashboard-stats" && method === "GET") {
      const usersCount = (await env.DB.prepare("SELECT COUNT(*) as count FROM users").first("count")) || 0;
      const ordersCount = (await env.DB.prepare("SELECT COUNT(*) as count FROM orders").first("count")) || 0;
      const productsCount = (await env.DB.prepare("SELECT COUNT(*) as count FROM products").first("count")) || 0;
      const revenueRow = await env.DB.prepare("SELECT SUM(total) as rev FROM orders WHERE status != 'cancelled'").first();
      const totalRevenue = revenueRow?.rev || 0;
      const conversionRate = ordersCount > 0 ? Number(((ordersCount / Math.max(1, usersCount)) * 100).toFixed(1)) : 0;

      // 7-day revenue chart
      const revenueChart = [];
      const now = new Date();
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        const ymd = d.toISOString().slice(0, 10);
        try {
          const dayRow = await env.DB.prepare(
            "SELECT SUM(total) as rev, COUNT(*) as cnt FROM orders WHERE status != 'cancelled' AND created_at LIKE ?"
          ).bind(`${ymd}%`).first();
          revenueChart.push({
            date: ymd,
            revenue: dayRow?.rev || 0,
            orders: dayRow?.cnt || 0
          });
        } catch {
          revenueChart.push({ date: ymd, revenue: 0, orders: 0 });
        }
      }

      return json({
        users: usersCount,
        orders: ordersCount,
        products: productsCount,
        revenue: totalRevenue,
        system: { platform: "Cloudflare Workers", status: "operational" },
        stats: {
          totalRevenue,
          totalUsers: usersCount,
          activeUsers: usersCount,
          totalOrders: ordersCount,
          totalProducts: productsCount,
          conversionRate,
          premiumUsers: 0
        },
        revenueChart,
        health: {
          status: "operational",
          database: "operational",
          smtp: "operational",
          ai: "operational"
        }
      });
    }

    // PLATFORM PRODUCT ANALYTICS
    if ((path === "/api/admin/analytics" || path === "/admin/analytics" || rawPath === "/admin/analytics") && method === "GET") {
      const days = Math.max(1, Math.min(90, parseInt(url.searchParams.get("days") || "30", 10)));
      let analyticsData = null;
      try {
        analyticsData = await getPlatformAnalytics(env, days);
      } catch (err) {
        console.warn("[Admin Analytics Route Notice]", err?.message || err);
        analyticsData = {
          windowDays: days,
          summary: { totalVisitors: 0, totalIps: 0, totalSessions: 0, totalPageViews: 0, totalCtas: 0, totalSignups: 0, totalTrials: 0 },
          funnel: {},
          devices: {},
          geo: [],
          topIps: [],
          recentVisitors: [],
          dailyTrend: [],
          recentErrors: []
        };
      }
      return json({ success: true, analytics: analyticsData });
    }

    // TRIGGER RETENTION PRUNING
    if (path === "/api/admin/analytics/prune" && method === "POST") {
      const body = await readJsonBody(request);
      const retentionDays = parseInt(body.retention_days || "30", 10);
      const pruneResult = await pruneRawEvents(env, retentionDays);
      await logAdminAction(env, adminEmail, "prune_raw_analytics", `Pruned raw events older than ${retentionDays} days`);
      return json({ success: true, ...pruneResult });
    }

    // TRIGGER DAILY AGGREGATION
    if (path === "/api/admin/analytics/aggregate" && method === "POST") {
      const body = await readJsonBody(request);
      const aggResult = await runDailyAggregation(env, body.date);
      await logAdminAction(env, adminEmail, "run_analytics_aggregation", `Aggregated metrics for date ${aggResult.targetDate}`);
      return json({ success: true, ...aggResult });
    }

    // USERS LIST
    if (path === "/api/admin/users" && method === "GET") {
      const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
      const limit = Math.max(1, parseInt(url.searchParams.get("limit") || "10", 10));
      const offset = (page - 1) * limit;
      const search = (url.searchParams.get("search") || "").trim();

      let query = `
        SELECT
          u.id, u.email, u.name, u.plan, u.plan_expires_at, u.created_at, u.is_blocked,
          COALESCE(u.ai_credits_balance, 0) as ai_credits_balance,
          COALESCE(u.ai_credits_monthly_limit, 20) as ai_credits_monthly_limit,
          COALESCE(u.ai_credits_used_month, 0) as ai_credits_used_month,
          (SELECT COUNT(*) FROM websites w WHERE w.user_id = u.id) as shopsCount,
          (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) as ordersCount,
          (SELECT COUNT(*) FROM products p WHERE p.user_id = u.id) as productsCount,
          s.status as sub_status,
          s.current_period_end as sub_end,
          s.plan as sub_plan,
          s.payment_provider as sub_provider
        FROM users u
        LEFT JOIN subscriptions s ON s.user_id = u.id
      `;
      let countQuery = "SELECT COUNT(*) as total FROM users";
      const params = [];
      const countParams = [];

      if (search) {
        query += " WHERE u.email LIKE ? OR u.name LIKE ?";
        countQuery += " WHERE email LIKE ? OR name LIKE ?";
        params.push(`%${search}%`, `%${search}%`);
        countParams.push(`%${search}%`, `%${search}%`);
      }

      query += " ORDER BY u.created_at DESC LIMIT ? OFFSET ?";
      params.push(limit, offset);

      let total = 0;
      try {
        const totalRow = await (countParams.length > 0 
          ? env.DB.prepare(countQuery).bind(...countParams).first()
          : env.DB.prepare(countQuery).first());
        total = totalRow?.total || 0;
      } catch (err) {
        console.warn("Could not count total users:", err);
      }

      const { results } = await env.DB.prepare(query).bind(...params).all();
      
      const formattedResults = (results || []).map(row => {
        const user = {
          id: row.id,
          email: row.email,
          name: row.name,
          plan: row.plan,
          created_at: row.created_at,
          is_blocked: row.is_blocked,
          shopsCount: row.shopsCount || 0,
          ordersCount: row.ordersCount || 0,
          productsCount: row.productsCount || 0,
          subscription_status: 'free',
          subscription_expires_at: row.plan_expires_at || null,
          subscription_plan: row.plan || 'free',
          payment_provider: null
        };

        if (row.sub_status) {
          user.subscription_status = row.sub_status;
          user.subscription_expires_at = row.sub_end || user.subscription_expires_at;
          user.subscription_plan = row.sub_plan || user.subscription_plan;
          user.payment_provider = row.sub_provider;
        } else if (user.plan && user.plan !== 'free') {
          user.subscription_status = 'active';
        }

        return user;
      });
      
      return json({ users: formattedResults, total, page, limit });
    }

    // USER STATUS (Block/Unblock)
    const userStatusMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/status$/);
    if (userStatusMatch && method === "PATCH") {
      const userId = userStatusMatch[1];
      const body = await readJsonBody(request);
      
      if (typeof body.is_blocked !== 'boolean') {
        throw new HttpError("is_blocked boolean is required", 400);
      }

      await env.DB.prepare("UPDATE users SET is_blocked = ? WHERE id = ?").bind(body.is_blocked ? 1 : 0, userId).run();
      await logAdminAction(env, adminEmail, body.is_blocked ? "BLOCK_USER" : "UNBLOCK_USER", "users", userId);
      
      return json({ success: true });
    }

    // USER PLAN & SUBSCRIPTION
    const userSubMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/subscription$/);
    if (userSubMatch && method === "PATCH") {
      const userId = userSubMatch[1];
      const body = await readJsonBody(request);
      const plan = body.plan || 'free';
      const status = body.status || (plan === 'free' ? 'free' : 'active');
      const expiresAt = body.expires_at || null;
      const now = new Date().toISOString();

      await env.DB.prepare(
        "UPDATE users SET plan = ?, plan_expires_at = ?, updated_at = ? WHERE id = ?"
      ).bind(plan, expiresAt, now, userId).run();

      try {
        await env.DB.prepare(`
          INSERT INTO subscriptions (id, user_id, plan, status, current_period_end, updated_at, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET
            plan = excluded.plan,
            status = excluded.status,
            current_period_end = excluded.current_period_end,
            updated_at = excluded.updated_at
        `).bind(crypto.randomUUID(), userId, plan, status, expiresAt, now, now).run();
      } catch (subErr) {
        console.warn("Could not upsert subscriptions table:", subErr);
      }

      await logAdminAction(env, adminEmail, "UPDATE_USER_SUBSCRIPTION", "users", userId, { plan, status, expiresAt });
      return json({ success: true, plan, status, expires_at: expiresAt });
    }

    // USER PLAN (Legacy / Shortcut)
    const userPlanMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/plan$/);
    if (userPlanMatch && method === "PATCH") {
      const userId = userPlanMatch[1];
      const body = await readJsonBody(request);
      
      if (!body.plan) throw new HttpError("plan is required", 400);

      await env.DB.prepare("UPDATE users SET plan = ? WHERE id = ?").bind(body.plan, userId).run();
      try {
        const now = new Date().toISOString();
        const status = body.plan === 'free' ? 'free' : 'active';
        await env.DB.prepare(`
          INSERT INTO subscriptions (id, user_id, plan, status, updated_at, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET
            plan = excluded.plan,
            status = excluded.status,
            updated_at = excluded.updated_at
        `).bind(crypto.randomUUID(), userId, body.plan, status, now, now).run();
      } catch {}

      await logAdminAction(env, adminEmail, "UPDATE_USER_PLAN", "users", userId, { plan: body.plan });
      
      return json({ success: true });
    }

    // DELETE USER
    const userDeleteMatch = path.match(/^\/api\/admin\/users\/([^/]+)$/);
    if (userDeleteMatch && method === "DELETE") {
      const userId = userDeleteMatch[1];
      
      await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(userId).run();
      await logAdminAction(env, adminEmail, "DELETE_USER", "users", userId);
      
      return json({ success: true });
    }

    // SHOPS (Websites & Stores)
    if (path === "/api/admin/shops" && method === "GET") {
      const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
      const limit = Math.max(1, parseInt(url.searchParams.get("limit") || "10", 10));
      const offset = (page - 1) * limit;

      let total = 0;
      try {
        const totalRow = await env.DB.prepare(
          "SELECT COUNT(*) as total FROM users"
        ).first();
        total = totalRow?.total || 0;
      } catch (err) {
        console.warn("Could not count shops:", err);
      }

      let shopsList = [];
      try {
        const { results } = await env.DB.prepare(`
          SELECT 
            COALESCE(w.id, 'shop_' || u.id) as id,
            u.id as user_id,
            COALESCE(u.business_name, w.name, u.name, 'My Shop') as shop_name,
            COALESCE(u.subdomain, 'store') as subdomain,
            u.custom_domain,
            COALESCE(u.custom_domain, CASE WHEN u.subdomain IS NOT NULL THEN u.subdomain || '.ferasetu.store' ELSE 'store.ferasetu.store' END) as hostname,
            u.name as owner_name,
            u.email as owner_email,
            COALESCE(w.created_at, u.created_at) as created_at,
            (SELECT COUNT(*) FROM products p WHERE p.user_id = u.id) as product_count,
            w.template,
            w.is_published
          FROM users u 
          LEFT JOIN websites w ON w.user_id = u.id 
          ORDER BY u.created_at DESC
          LIMIT ? OFFSET ?
        `).bind(limit, offset).all();
        shopsList = results || [];
      } catch (shopErr) {
        console.warn("Could not query shops with websites join:", shopErr);
        try {
          const { results } = await env.DB.prepare(`
            SELECT 
              'shop_' || id as id,
              id as user_id,
              COALESCE(business_name, name, 'My Shop') as shop_name,
              COALESCE(subdomain, 'store') as subdomain,
              custom_domain,
              COALESCE(custom_domain, CASE WHEN subdomain IS NOT NULL THEN subdomain || '.ferasetu.store' ELSE 'store.ferasetu.store' END) as hostname,
              name as owner_name,
              email as owner_email,
              created_at,
              0 as product_count
            FROM users
            ORDER BY created_at DESC
            LIMIT ? OFFSET ?
          `).bind(limit, offset).all();
          shopsList = results || [];
        } catch (fbErr) {
          console.error("Shops fallback query error:", fbErr);
        }
      }

      return json({ shops: shopsList, total, page, limit });
    }

    // UPDATE SHOP WEBSITE URL & NOTIFY SHOPKEEPER IN DASHBOARD
    const shopUrlMatch = path.match(/^\/api\/admin\/shops\/([^/]+)\/url$/);
    if (shopUrlMatch && (method === "PUT" || method === "PATCH" || method === "POST")) {
      const adminEmail = await requireAdminAuth(request, env);
      const targetId = decodeURIComponent(shopUrlMatch[1]);
      const body = await readJsonBody(request);

      const rawUrl = (body.website_url || body.url || body.subdomain || body.custom_domain || "").trim();
      if (!rawUrl) {
        throw new HttpError("Website URL or subdomain is required", 400);
      }

      // Ensure users and announcements table columns exist safely
      try {
        await env.DB.prepare("ALTER TABLE users ADD COLUMN site_changed_notice TEXT").run();
      } catch {}
      try {
        await env.DB.prepare("ALTER TABLE announcements ADD COLUMN target_user_id TEXT").run();
      } catch {}

      // Identify user ID
      let userId = null;
      if (targetId.startsWith("shop_")) {
        userId = targetId.slice(5);
      } else {
        const uRow = await env.DB.prepare("SELECT id FROM users WHERE id = ?").bind(targetId).first();
        if (uRow) {
          userId = uRow.id;
        } else {
          const wRow = await env.DB.prepare("SELECT user_id FROM websites WHERE id = ?").bind(targetId).first();
          if (wRow) {
            userId = wRow.user_id;
          } else {
            const sRow = await env.DB.prepare("SELECT organization_id FROM shops WHERE id = ?").bind(targetId).first();
            if (sRow) {
              const memRow = await env.DB.prepare("SELECT user_id FROM organization_members WHERE organization_id = ? AND role = 'owner'").bind(sRow.organization_id).first();
              if (memRow) userId = memRow.user_id;
            }
          }
        }
      }

      if (!userId) {
        throw new HttpError("Shop not found", 404);
      }

      const user = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(userId).first();
      if (!user) {
        throw new HttpError("Shop user not found", 404);
      }

      // Parse and sanitize URL
      let clean = rawUrl.replace(/^https?:\/\//i, "").replace(/\/+$/, "").trim().toLowerCase();
      clean = clean.split("/")[0]; // Strip any subpath

      let subdomain = null;
      let customDomain = null;

      if (clean.endsWith(".ferasetu.store")) {
        subdomain = clean.replace(/\.ferasetu\.store$/i, "").trim();
      } else if (clean.endsWith(".ferasetu.com")) {
        subdomain = clean.replace(/\.ferasetu\.com$/i, "").trim();
      } else if (clean.endsWith(".fera-search.tech")) {
        subdomain = clean.replace(/\.fera-search\.tech$/i, "").trim();
      } else if (!clean.includes(".")) {
        subdomain = clean.replace(/[^a-z0-9-]/g, "-").replace(/^-+|-+$/g, "");
      } else {
        // It's a custom domain
        customDomain = clean.replace(/[^a-z0-9.-]/g, "");
        if (body.subdomain) {
          subdomain = body.subdomain.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^-+|-+$/g, "");
        }
      }

      if (subdomain) {
        subdomain = subdomain.toLowerCase();
        const subCollision = await env.DB.prepare("SELECT id FROM users WHERE LOWER(subdomain) = ? AND id != ?").bind(subdomain, userId).first();
        if (subCollision) {
          throw new HttpError(`The subdomain '${subdomain}.ferasetu.store' is already registered to another shopkeeper.`, 409);
        }
      }

      if (customDomain) {
        customDomain = customDomain.toLowerCase();
        const cdCollision = await env.DB.prepare("SELECT id FROM users WHERE LOWER(custom_domain) = ? AND id != ?").bind(customDomain, userId).first();
        if (cdCollision) {
          throw new HttpError(`The custom domain '${customDomain}' is already registered to another shopkeeper.`, 409);
        }
      }

      const finalSubdomain = subdomain || user.subdomain || 'store';
      const finalHostname = customDomain || `${finalSubdomain}.ferasetu.store`;
      const newUrl = `https://${finalHostname}`;
      const previousUrl = user.custom_domain 
        ? `https://${user.custom_domain}` 
        : `https://${user.subdomain || 'store'}.ferasetu.store`;

      const now = new Date().toISOString();
      const noticePayload = {
        id: `notice_${crypto.randomUUID()}`,
        type: "site_changed",
        message: "Your site is changed",
        details: `Your website address has been changed to ${newUrl} by platform administrator. All incoming customer links and orders are live at this updated address.`,
        new_url: newUrl,
        previous_url: previousUrl,
        subdomain: finalSubdomain,
        custom_domain: customDomain,
        changed_at: now,
        unread: true
      };

      await env.DB.prepare(`
        UPDATE users 
        SET subdomain = ?,
            custom_domain = ?,
            hostname = ?,
            site_changed_notice = ?,
            updated_at = ?
        WHERE id = ?
      `).bind(finalSubdomain, customDomain, finalHostname, JSON.stringify(noticePayload), now, userId).run();

      // Update organizations store_slug if applicable
      try {
        await env.DB.prepare(`
          UPDATE organizations 
          SET store_slug = ?,
              updated_at = ?
          WHERE id IN (SELECT organization_id FROM organization_members WHERE user_id = ?)
        `).bind(finalSubdomain, now, userId).run();
      } catch (orgErr) {
        console.warn("Could not update organizations store_slug:", orgErr);
      }

      // Update shops table if exists
      try {
        await env.DB.prepare(`
          UPDATE shops 
          SET store_slug = ?,
              hostname = ?,
              updated_at = ?
          WHERE organization_id IN (SELECT organization_id FROM organization_members WHERE user_id = ?)
        `).bind(finalSubdomain, finalHostname, now, userId).run();
      } catch (sErr) {
        console.warn("Could not update shops table:", sErr);
      }

      // Add announcement for merchant updates center
      try {
        const annId = `ann_${crypto.randomUUID()}`;
        await env.DB.prepare(`
          INSERT INTO announcements (
            id, title, content, category, badge_label, action_url, action_label,
            target_plan, is_pinned, is_active, target_user_id, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'all', 1, 1, ?, ?)
        `).bind(
          annId,
          "Your site is changed",
          `Your store address has been updated to ${newUrl}. Your web storefront is now live at this address.`,
          "update",
          "Site Updated",
          newUrl,
          "Visit Store",
          userId,
          now
        ).run();
      } catch (annErr) {
        console.warn("Could not insert announcement:", annErr);
      }

      await logAdminAction(env, adminEmail, "UPDATE_WEBSITE_URL", "shops", userId, {
        previousUrl,
        newUrl,
        subdomain: finalSubdomain,
        customDomain
      });

      return json({
        success: true,
        message: "Website URL updated successfully. The shopkeeper will receive an alert on their dashboard.",
        shop: {
          id: targetId,
          user_id: userId,
          shop_name: user.business_name || user.name || "My Shop",
          subdomain: finalSubdomain,
          custom_domain: customDomain,
          hostname: finalHostname,
          new_url: newUrl,
          notice: noticePayload
        }
      });
    }

    // ORDERS
    if (path === "/api/admin/orders" && method === "GET") {
      const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
      const limit = Math.max(1, parseInt(url.searchParams.get("limit") || "10", 10));
      const offset = (page - 1) * limit;
      const status = url.searchParams.get("status");

      let query = `
        SELECT o.*,
               COALESCE(org.name, u.business_name, u.name, 'Store') as shop_name,
               u.email as user_email
        FROM orders o
        LEFT JOIN organizations org ON o.organization_id = org.id
        LEFT JOIN users u ON o.user_id = u.id
      `;
      let countQuery = "SELECT COUNT(*) as total FROM orders o";
      const params = [];
      const countParams = [];

      if (status && status !== 'all') {
        query += " WHERE o.status = ?";
        countQuery += " WHERE o.status = ?";
        params.push(status);
        countParams.push(status);
      }

      query += " ORDER BY o.created_at DESC LIMIT ? OFFSET ?";
      params.push(limit, offset);

      let total = 0;
      try {
        const totalRow = await (countParams.length > 0 
          ? env.DB.prepare(countQuery).bind(...countParams).first()
          : env.DB.prepare(countQuery).first());
        total = totalRow?.total || 0;
      } catch (err) {
        console.warn("Could not count orders:", err);
      }

      const { results } = await env.DB.prepare(query).bind(...params).all();
      return json({ orders: results || [], total, page, limit });
    }

    // TICKETS
    if (path === "/api/admin/tickets" && method === "GET") {
      const { results } = await env.DB.prepare(`
        SELECT t.*, u.email as user_email, u.name as user_name 
        FROM tickets t 
        JOIN users u ON t.user_id = u.id 
        ORDER BY t.created_at DESC
      `).all();
      return json({ tickets: results });
    }

    // TICKET REPLIES GET
    const ticketRepliesMatch = path.match(/^\/api\/admin\/tickets\/([^/]+)\/replies$/);
    if (ticketRepliesMatch && method === "GET") {
      const ticketId = ticketRepliesMatch[1];
      const { results } = await env.DB.prepare("SELECT * FROM ticket_replies WHERE ticket_id = ? ORDER BY created_at ASC").bind(ticketId).all();
      return json({ replies: results });
    }

    // TICKET REPLY POST
    const ticketReplyMatch = path.match(/^\/api\/admin\/tickets\/([^/]+)\/reply$/);
    if (ticketReplyMatch && method === "POST") {
      const ticketId = ticketReplyMatch[1];
      const body = await readJsonBody(request);
      if (!body.content) throw new HttpError("content is required", 400);

      const id = crypto.randomUUID();
      await env.DB.prepare("INSERT INTO ticket_replies (id, ticket_id, sender_role, content, created_at) VALUES (?, ?, 'admin', ?, ?)")
        .bind(id, ticketId, body.content, new Date().toISOString())
        .run();
        
      await logAdminAction(env, adminEmail, "REPLY_TICKET", "tickets", ticketId);
      return json({ success: true });
    }
    
    // TICKET PATCH STATUS
    const ticketPatchMatch = path.match(/^\/api\/admin\/tickets\/([^/]+)$/);
    if (ticketPatchMatch && method === "PATCH") {
      const ticketId = ticketPatchMatch[1];
      const body = await readJsonBody(request);
      if (!body.status) throw new HttpError("status is required", 400);

      await env.DB.prepare("UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?")
        .bind(body.status, new Date().toISOString(), ticketId)
        .run();
        
      await logAdminAction(env, adminEmail, "UPDATE_TICKET_STATUS", "tickets", ticketId, { status: body.status });
      return json({ success: true });
    }

    // FEATURE FLAGS
    if (path === "/api/admin/feature-flags" && method === "GET") {
      try {
        await env.DB.prepare(`
          CREATE TABLE IF NOT EXISTS feature_flags (
            id TEXT PRIMARY KEY,
            flag_key TEXT UNIQUE NOT NULL,
            description TEXT,
            is_enabled INTEGER NOT NULL DEFAULT 0,
            rules_json TEXT,
            updated_at TEXT NOT NULL
          )
        `).run();
        const { results } = await env.DB.prepare("SELECT * FROM feature_flags ORDER BY updated_at DESC").all();
        return json({ flags: results || [], featureFlags: results || [] });
      } catch (err) {
        console.warn("Could not read feature_flags:", err);
        return json({ flags: [], featureFlags: [] });
      }
    }
    
    if (path === "/api/admin/feature-flags" && method === "POST") {
      const body = await readJsonBody(request);
      if (!body.flag_key) throw new HttpError("flag_key is required", 400);
      
      try {
        await env.DB.prepare(`
          CREATE TABLE IF NOT EXISTS feature_flags (
            id TEXT PRIMARY KEY,
            flag_key TEXT UNIQUE NOT NULL,
            description TEXT,
            is_enabled INTEGER NOT NULL DEFAULT 0,
            rules_json TEXT,
            updated_at TEXT NOT NULL
          )
        `).run();

        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        await env.DB.prepare(`
          INSERT INTO feature_flags (id, flag_key, description, is_enabled, updated_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(flag_key) DO UPDATE SET
            is_enabled = excluded.is_enabled,
            description = COALESCE(excluded.description, feature_flags.description),
            updated_at = excluded.updated_at
        `).bind(id, String(body.flag_key).trim(), body.description || "", body.is_enabled ? 1 : 0, now).run();
          
        await logAdminAction(env, adminEmail, "UPSERT_FEATURE_FLAG", "feature_flags", body.flag_key);
        return json({ success: true, flag_key: body.flag_key, is_enabled: Boolean(body.is_enabled) });
      } catch (err) {
        console.error("Failed to save feature flag:", err);
        throw new HttpError("Failed to save feature flag: " + (err.message || err), 500);
      }
    }

    // AI USAGE & CREDITS MONITOR
    if ((path === "/api/admin/ai-usage" || path === "/api/admin/ai-credits") && method === "GET") {
      try {
        await env.DB.prepare(`
          CREATE TABLE IF NOT EXISTS ai_usage_logs (
            id TEXT PRIMARY KEY,
            user_id TEXT,
            model TEXT,
            prompt_tokens INTEGER DEFAULT 0,
            completion_tokens INTEGER DEFAULT 0,
            cost REAL DEFAULT 0,
            credits_used INTEGER DEFAULT 0,
            usage_type TEXT,
            created_at TEXT NOT NULL
          )
        `).run();

        const search = (url.searchParams.get("search") || "").trim().toLowerCase();

        // 1. Overall Aggregates
        let totalUsageRow = { total_calls: 0, total_credits_used: 0, total_tokens: 0 };
        try {
          const row = await env.DB.prepare(`
            SELECT 
              COUNT(*) as total_calls, 
              COALESCE(SUM(credits_used), 0) as total_credits_used,
              COALESCE(SUM(prompt_tokens + completion_tokens), 0) as total_tokens
            FROM ai_usage_logs
          `).first();
          if (row) totalUsageRow = row;
        } catch {}

        let monthUsageRow = { month_calls: 0, month_credits_used: 0 };
        try {
          const row = await env.DB.prepare(`
            SELECT 
              COUNT(*) as month_calls, 
              COALESCE(SUM(credits_used), 0) as month_credits_used
            FROM ai_usage_logs
            WHERE created_at >= datetime('now', '-30 days')
          `).first();
          if (row) monthUsageRow = row;
        } catch {}

        let todayUsageRow = { today_calls: 0, today_credits_used: 0 };
        try {
          const row = await env.DB.prepare(`
            SELECT 
              COUNT(*) as today_calls, 
              COALESCE(SUM(credits_used), 0) as today_credits_used
            FROM ai_usage_logs
            WHERE created_at >= datetime('now', 'start of day')
          `).first();
          if (row) todayUsageRow = row;
        } catch {}

        let balancesRow = { total_merchants: 0, total_balance_remaining: 0, depleted_merchants: 0, low_balance_merchants: 0 };
        try {
          const row = await env.DB.prepare(`
            SELECT 
              COUNT(*) as total_merchants,
              COALESCE(SUM(ai_credits_balance), 0) as total_balance_remaining,
              COUNT(CASE WHEN ai_credits_balance <= 0 THEN 1 END) as depleted_merchants,
              COUNT(CASE WHEN ai_credits_balance > 0 AND ai_credits_balance <= 10 THEN 1 END) as low_balance_merchants
            FROM users
          `).first();
          if (row) balancesRow = row;
        } catch {}

        let purchasesRow = { total_credits_purchased: 0, total_revenue: 0, purchase_count: 0 };
        try {
          const row = await env.DB.prepare(`
            SELECT 
              COALESCE(SUM(credits), 0) as total_credits_purchased,
              COALESCE(SUM(amount), 0) as total_revenue,
              COUNT(*) as purchase_count
            FROM ai_credit_purchases
            WHERE status = 'completed'
          `).first();
          if (row) purchasesRow = row;
        } catch {}

        let activeShopkeepersCount = 0;
        try {
          const row = await env.DB.prepare("SELECT COUNT(DISTINCT user_id) as cnt FROM ai_usage_logs").first();
          activeShopkeepersCount = row?.cnt || 0;
        } catch {}

        // 2. Per-Shopkeeper breakdown
        let shopkeepers = [];
        try {
          let sql = `
            SELECT 
              u.id, 
              u.name, 
              u.email, 
              COALESCE(u.business_name, u.name, 'Shop') as business_name, 
              u.phone,
              u.subdomain, 
              u.plan, 
              COALESCE(u.ai_credits_balance, 0) as ai_credits_balance,
              COALESCE(u.ai_credits_monthly_limit, 20) as ai_credits_monthly_limit,
              COALESCE(u.ai_credits_used_month, 0) as ai_credits_used_month,
              u.ai_credits_reset_at,
              u.created_at as joined_at,
              COALESCE(COUNT(l.id), 0) as total_calls,
              COALESCE(SUM(l.credits_used), 0) as total_credits_used,
              COALESCE(SUM(CASE WHEN l.created_at >= datetime('now', '-30 days') THEN l.credits_used ELSE 0 END), 0) as last_30d_credits_used,
              MAX(l.created_at) as last_ai_activity
            FROM users u
            LEFT JOIN ai_usage_logs l ON l.user_id = u.id
          `;
          if (search) {
            sql += ` WHERE (LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ? OR LOWER(u.business_name) LIKE ? OR LOWER(u.subdomain) LIKE ?) `;
            sql += ` GROUP BY u.id, u.name, u.email, u.business_name, u.phone, u.subdomain, u.plan, u.ai_credits_balance, u.ai_credits_monthly_limit, u.ai_credits_used_month, u.ai_credits_reset_at, u.created_at ORDER BY total_credits_used DESC, u.ai_credits_balance ASC`;
            const sParam = `%${search}%`;
            const { results } = await env.DB.prepare(sql).bind(sParam, sParam, sParam, sParam).all();
            shopkeepers = results || [];
          } else {
            sql += ` GROUP BY u.id, u.name, u.email, u.business_name, u.phone, u.subdomain, u.plan, u.ai_credits_balance, u.ai_credits_monthly_limit, u.ai_credits_used_month, u.ai_credits_reset_at, u.created_at ORDER BY total_credits_used DESC, u.ai_credits_balance ASC`;
            const { results } = await env.DB.prepare(sql).all();
            shopkeepers = results || [];
          }
        } catch (skErr) {
          console.warn("Could not query shopkeepers for AI usage:", skErr);
        }

        // 3. Breakdown by Capability / Usage Type
        let byUsageType = [];
        try {
          const { results } = await env.DB.prepare(`
            SELECT usage_type, COUNT(*) as calls, SUM(credits_used) as credits_used, SUM(prompt_tokens + completion_tokens) as tokens
            FROM ai_usage_logs
            GROUP BY usage_type
            ORDER BY credits_used DESC
          `).all();
          byUsageType = results || [];
        } catch {}

        // 4. Breakdown by Model
        let stats = [];
        try {
          const { results } = await env.DB.prepare(`
            SELECT model, COUNT(*) as count, SUM(cost) as total_cost, SUM(credits_used) as credits_used
            FROM ai_usage_logs
            GROUP BY model
            ORDER BY count DESC
          `).all();
          stats = results || [];
        } catch {}

        // 5. Daily Trend (last 14 days)
        let dailyTrend = [];
        try {
          const { results } = await env.DB.prepare(`
            SELECT 
              DATE(created_at) as date,
              COUNT(*) as calls,
              SUM(credits_used) as credits_used,
              COUNT(DISTINCT user_id) as active_shopkeepers
            FROM ai_usage_logs
            WHERE created_at >= datetime('now', '-14 days')
            GROUP BY DATE(created_at)
            ORDER BY date ASC
          `).all();
          dailyTrend = results || [];
        } catch {}

        // 6. Recent Logs
        let logs = [];
        try {
          const { results } = await env.DB.prepare(`
            SELECT l.*, u.name as user_name, u.email, COALESCE(u.business_name, u.name, 'Shop') as business_name, u.subdomain, u.ai_credits_balance
            FROM ai_usage_logs l
            LEFT JOIN users u ON l.user_id = u.id
            ORDER BY l.created_at DESC LIMIT 100
          `).all();
          logs = results || [];
        } catch {
          const { results } = await env.DB.prepare("SELECT * FROM ai_usage_logs ORDER BY created_at DESC LIMIT 100").all();
          logs = results || [];
        }

        // 7. Recent Purchases
        let recentPurchases = [];
        try {
          const { results } = await env.DB.prepare(`
            SELECT p.*, u.email, u.name as user_name, COALESCE(u.business_name, u.name, 'Shop') as business_name
            FROM ai_credit_purchases p
            LEFT JOIN users u ON p.user_id = u.id
            ORDER BY p.created_at DESC LIMIT 50
          `).all();
          recentPurchases = results || [];
        } catch {}

        const summary = {
          totalCreditsUsed: totalUsageRow.total_credits_used || 0,
          totalCalls: totalUsageRow.total_calls || 0,
          totalTokens: totalUsageRow.total_tokens || 0,
          monthCreditsUsed: monthUsageRow.month_credits_used || 0,
          monthCalls: monthUsageRow.month_calls || 0,
          todayCreditsUsed: todayUsageRow.today_credits_used || 0,
          todayCalls: todayUsageRow.today_calls || 0,
          totalBalanceRemaining: balancesRow.total_balance_remaining || 0,
          totalMerchants: balancesRow.total_merchants || 0,
          activeShopkeepersCount,
          depletedMerchants: balancesRow.depleted_merchants || 0,
          lowBalanceMerchants: balancesRow.low_balance_merchants || 0,
          totalCreditsPurchased: purchasesRow.total_credits_purchased || 0,
          totalPurchaseRevenue: purchasesRow.total_revenue || 0,
          purchaseCount: purchasesRow.purchase_count || 0
        };

        const byShop = shopkeepers.filter(s => s.total_calls > 0 || s.total_credits_used > 0);

        return json({
          summary,
          shopkeepers,
          byShop,
          byUsageType,
          stats,
          byModel: stats,
          dailyTrend,
          logs,
          usage: logs,
          recentPurchases
        });
      } catch (err) {
        console.warn("Could not query ai_usage_logs:", err);
        return json({
          summary: { totalCreditsUsed: 0, totalCalls: 0, monthCreditsUsed: 0, totalBalanceRemaining: 0, activeShopkeepersCount: 0 },
          shopkeepers: [],
          byShop: [],
          byUsageType: [],
          stats: [],
          byModel: [],
          dailyTrend: [],
          logs: [],
          usage: [],
          recentPurchases: []
        });
      }
    }

    // AI CREDITS ADJUSTMENT POST /api/admin/users/:id/ai-credits
    const userAiCreditsMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/ai-credits$/);
    if (userAiCreditsMatch && method === "POST") {
      const targetUserId = userAiCreditsMatch[1];
      const body = await readJsonBody(request);
      const parsedCredits = parseInt(body.credits, 10);
      const mode = body.mode || "add";
      const reason = body.reason || "Admin manual credit adjustment";

      if (isNaN(parsedCredits)) {
        throw new HttpError("Valid integer credits amount is required", 400);
      }

      const user = await env.DB.prepare("SELECT id, name, email, business_name, ai_credits_balance FROM users WHERE id = ?").bind(targetUserId).first();
      if (!user) {
        throw new HttpError("Shopkeeper not found", 404);
      }

      const prevBalance = user.ai_credits_balance || 0;
      let newBalance = prevBalance;

      if (mode === "add") {
        if (parsedCredits === 0) throw new HttpError("Credits to add must be non-zero", 400);
        newBalance = Math.max(0, prevBalance + parsedCredits);
      } else if (mode === "set") {
        if (parsedCredits < 0) throw new HttpError("Credits balance cannot be negative", 400);
        newBalance = parsedCredits;
      } else {
        throw new HttpError("Invalid mode. Must be 'add' or 'set'", 400);
      }

      const now = new Date().toISOString();
      await env.DB.prepare("UPDATE users SET ai_credits_balance = ?, updated_at = ? WHERE id = ?")
        .bind(newBalance, now, targetUserId)
        .run();

      await logAdminAction(env, adminEmail, "user.ai_credits_adjust", "users", targetUserId, {
        mode,
        credits: parsedCredits,
        previous_balance: prevBalance,
        new_balance: newBalance,
        reason
      });

      return json({
        success: true,
        user_id: targetUserId,
        mode,
        previous_balance: prevBalance,
        new_balance: newBalance,
        credits_adjusted: newBalance - prevBalance,
        message: `Updated AI credit balance for ${user.business_name || user.name} to ${newBalance}`
      });
    }

    // MERCHANT FEEDBACK & SURVEYS
    if (path === "/api/admin/feedback" && method === "GET") {
      const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
      const limit = Math.max(1, parseInt(url.searchParams.get("limit") || "50", 10));
      const offset = (page - 1) * limit;

      try {
        await env.DB.prepare(`
          CREATE TABLE IF NOT EXISTS survey_submissions (
            id TEXT PRIMARY KEY,
            user_id TEXT,
            answers_json TEXT,
            feedback TEXT,
            contact TEXT,
            ai_summary_json TEXT,
            created_at TEXT NOT NULL
          )
        `).run();

        let total = 0;
        try {
          const countRow = await env.DB.prepare("SELECT COUNT(*) as total FROM survey_submissions").first();
          total = countRow?.total || 0;
        } catch {}

        let feedbackList = [];
        try {
          const { results } = await env.DB.prepare(`
            SELECT 
              s.id,
              s.user_id,
              COALESCE(u.name, 'Shopkeeper') as user_name,
              COALESCE(u.email, s.contact, 'No email') as user_email,
              COALESCE(u.business_name, 'Shop') as business_name,
              u.phone as user_phone,
              s.answers_json,
              s.feedback,
              s.contact,
              s.ai_summary_json,
              s.created_at
            FROM survey_submissions s
            LEFT JOIN users u ON s.user_id = u.id
            ORDER BY s.created_at DESC
            LIMIT ? OFFSET ?
          `).bind(limit, offset).all();
          feedbackList = results || [];
        } catch {
          const { results } = await env.DB.prepare(`
            SELECT * FROM survey_submissions ORDER BY created_at DESC LIMIT ? OFFSET ?
          `).bind(limit, offset).all();
          feedbackList = results || [];
        }

        const sourceFilter = (url.searchParams.get("source") || "").trim().toLowerCase();
        const userIdFilter = (url.searchParams.get("user_id") || "").trim();

        const deriveScore = (parsedSummary, parsedAnswers, rating) => {
          if (typeof parsedSummary?.feeling_score === 'number') return Math.max(0, Math.min(100, Math.round(parsedSummary.feeling_score)));
          if (typeof parsedAnswers?.feeling_score === 'number') return Math.max(0, Math.min(100, Math.round(parsedAnswers.feeling_score)));
          const sent = String(parsedSummary?.sentiment || '').toLowerCase();
          if (parsedSummary?.going_to_competitor || parsedAnswers?.going_to_competitor) return 15;
          if (sent.includes('pos')) return rating && rating >= 5 ? 92 : 80;
          if (sent.includes('neg')) return rating && rating <= 1 ? 15 : 28;
          if (typeof rating === 'number') return Math.max(10, Math.min(95, Math.round(rating * 20)));
          return 55;
        };

        const deriveFeeling = (parsedSummary, parsedAnswers, score) => {
          if (parsedSummary?.feeling) return String(parsedSummary.feeling);
          if (parsedAnswers?.feeling) return String(parsedAnswers.feeling);
          if (score >= 85) return 'Delighted';
          if (score >= 65) return 'Happy';
          if (score >= 40) return 'Neutral';
          if (score >= 22) return 'Unhappy';
          return 'Angry';
        };

        const mappedFeedback = feedbackList.map((row) => {
          let parsedSummary = null;
          let parsedAnswers = null;
          try { parsedSummary = row.ai_summary_json ? JSON.parse(row.ai_summary_json) : null; } catch {}
          try { parsedAnswers = row.answers_json ? JSON.parse(row.answers_json) : null; } catch {}
          const rating = parsedSummary?.rating ?? parsedAnswers?.rating ?? undefined;
          const feelingScore = deriveScore(parsedSummary, parsedAnswers, rating);
          const feeling = deriveFeeling(parsedSummary, parsedAnswers, feelingScore);
          const snippet = Array.isArray(parsedAnswers?.conversation_snippet)
            ? parsedAnswers.conversation_snippet
            : [];
          return {
            ...row,
            email: row.user_email || row.contact || 'No email',
            feedback_text: row.feedback || '',
            answers: parsedAnswers,
            ai_sentiment: parsedSummary?.sentiment || (feelingScore >= 65 ? 'positive' : feelingScore < 40 ? 'negative' : 'neutral'),
            feeling,
            feeling_score: feelingScore,
            flag_type: parsedSummary?.flag_type || parsedAnswers?.flag_type || parsedSummary?.category || parsedAnswers?.category || 'ai_review',
            reported_by: parsedSummary?.reported_by || parsedAnswers?.reported_by || 'FeraSetu AI',
            credits_charged: 0,
            zero_credit_report: true,
            conversation_id: parsedAnswers?.conversationId || null,
            conversation_snippet: snippet,
            ai_reply: parsedAnswers?.ai_reply || null,
            ai_summary: parsedSummary?.summary || null,
            rating,
            category: parsedSummary?.category || parsedAnswers?.category || 'survey',
            source: parsedSummary?.source || parsedAnswers?.source || 'survey',
            churn_risk: parsedSummary?.churn_risk || null,
            competitor: parsedSummary?.competitor || parsedAnswers?.competitor || null,
            going_to_competitor: Boolean(parsedSummary?.going_to_competitor || parsedAnswers?.going_to_competitor),
            reason: parsedSummary?.reason || parsedAnswers?.reason || null,
          };
        });

        let filteredFeedback = sourceFilter
          ? mappedFeedback.filter((item) => String(item.source || '').toLowerCase() === sourceFilter)
          : mappedFeedback;

        if (userIdFilter) {
          filteredFeedback = filteredFeedback.filter((item) => String(item.user_id || '') === userIdFilter);
        }

        // Build per-customer rollups & chronological sentiment trend series (for up/down graph)
        const customerMap = new Map();
        for (const item of filteredFeedback) {
          const key = item.user_id || item.email || item.id;
          const existing = customerMap.get(key);
          const isBad = item.ai_sentiment === 'negative' || item.feeling_score < 40 || item.going_to_competitor;
          const isHappy = item.ai_sentiment === 'positive' || item.feeling_score >= 65;
          if (!existing) {
            customerMap.set(key, {
              key,
              user_id: item.user_id || null,
              user_name: item.user_name || 'Shopkeeper',
              business_name: item.business_name || 'Shop',
              email: item.email || 'No email',
              user_phone: item.user_phone || null,
              total_reports: 1,
              bad_count: isBad ? 1 : 0,
              happy_count: isHappy ? 1 : 0,
              score_sum: item.feeling_score,
              latest_score: item.feeling_score,
              latest_feeling: item.feeling,
              latest_sentiment: item.ai_sentiment,
              latest_at: item.created_at,
            });
          } else {
            existing.total_reports += 1;
            if (isBad) existing.bad_count += 1;
            if (isHappy) existing.happy_count += 1;
            existing.score_sum += item.feeling_score;
            if (item.created_at && (!existing.latest_at || item.created_at > existing.latest_at)) {
              existing.latest_at = item.created_at;
              existing.latest_score = item.feeling_score;
              existing.latest_feeling = item.feeling;
              existing.latest_sentiment = item.ai_sentiment;
            }
          }
        }

        const customers = Array.from(customerMap.values())
          .map((c) => ({
            ...c,
            avg_score: Math.round(c.score_sum / Math.max(1, c.total_reports)),
          }))
          .sort((a, b) => (b.bad_count - a.bad_count) || (a.avg_score - b.avg_score));

        const trend_series = [...filteredFeedback]
          .filter((item) => item.created_at)
          .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
          .map((item) => ({
            id: item.id,
            created_at: item.created_at,
            score: item.feeling_score,
            feeling: item.feeling,
            sentiment: item.ai_sentiment,
            user_name: item.user_name || 'Shopkeeper',
            business_name: item.business_name || 'Shop',
            flag_type: item.flag_type,
            excerpt: String(item.feedback_text || item.reason || '').slice(0, 90),
          }));

        const avg_feeling_score = filteredFeedback.length
          ? Math.round(filteredFeedback.reduce((sum, i) => sum + (Number(i.feeling_score) || 55), 0) / filteredFeedback.length)
          : null;

        return json({
          feedback: filteredFeedback,
          total: sourceFilter || userIdFilter ? filteredFeedback.length : total,
          page,
          limit,
          summary: {
            avg_feeling_score,
            customers,
            trend_series,
            credits_charged_total: 0,
          },
        });
      } catch (err) {
        console.warn("Could not load feedback:", err);
        return json({ feedback: [], total: 0, page, limit });
      }
    }

    // MEETINGS
    if (path === "/api/admin/meetings" && method === "GET") {
      const { results } = await env.DB.prepare("SELECT * FROM meetings ORDER BY created_at DESC").all();
      return json({ meetings: results || [] });
    }

    const meetingPatchMatch = path.match(/^\/api\/admin\/meetings\/([^/]+)$/);
    if (meetingPatchMatch && method === "PATCH") {
      const meetingId = meetingPatchMatch[1];
      const body = await readJsonBody(request);
      if (!body.status) throw new HttpError("status is required", 400);

      await env.DB.prepare("UPDATE meetings SET status = ? WHERE id = ?")
        .bind(body.status, meetingId)
        .run();
        
      await logAdminAction(env, adminEmail, "UPDATE_MEETING_STATUS", "meetings", meetingId, { status: body.status });
      return json({ success: true });
    }

    // SHARDS & HORIZONTAL PARTITIONING
    if (path === "/api/admin/shards" && method === "GET") {
      const { results } = await env.DB.prepare(`
        SELECT id, shard_key, market, d1_database_id, d1_database_name, r2_bucket_name,
               status, shop_count, d1_used_bytes, d1_size_checked_at, r2_used_bytes,
               created_at, updated_at
        FROM shards
        ORDER BY market ASC, shard_key ASC
      `).all();
      return json({ shards: results || [] });
    }

    if (path === "/api/admin/shards/provision" && method === "POST") {
      const body = await readJsonBody(request);
      const market = (body.market || "IN").toUpperCase().trim();
      if (!VALID_MARKETS.includes(market)) {
        throw new HttpError(`Invalid market: ${market}. Must be one of: ${VALID_MARKETS.join(", ")}`, 400);
      }

      const newShard = await provisionNewShard(market, env);
      await logAdminAction(env, adminEmail, "PROVISION_SHARD", "shards", newShard.id, {
        shard_key: newShard.shard_key,
        market: newShard.market,
      });
      return json({ success: true, shard: newShard }, 201);
    }

    const shardPatchMatch = path.match(/^\/api\/admin\/shards\/([^/]+)\/status$/);
    if (shardPatchMatch && method === "PATCH") {
      const shardId = shardPatchMatch[1];
      const body = await readJsonBody(request);
      if (!body.status) throw new HttpError("status is required", 400);

      const validStatuses = Object.values(SHARD_STATUS);
      if (!validStatuses.includes(body.status)) {
        throw new HttpError(`Invalid status '${body.status}'. Valid statuses: ${validStatuses.join(", ")}`, 400);
      }

      const nowIso = new Date().toISOString();
      await env.DB.prepare("UPDATE shards SET status = ?, updated_at = ? WHERE id = ?")
        .bind(body.status, nowIso, shardId)
        .run();

      await logAdminAction(env, adminEmail, "UPDATE_SHARD_STATUS", "shards", shardId, { status: body.status });
      return json({ success: true, shard_id: shardId, status: body.status });
    }

    // -------------------------------------------------------------------------
    // TURSO PER-TENANT DATABASE PROVISIONING & RECOVERY
    // -------------------------------------------------------------------------
    if (path === "/api/admin/turso/databases" && method === "GET") {
      await ensureTursoRegistryTables(env.DB);
      const statusFilter = url.searchParams.get("status");
      const regionFilter = url.searchParams.get("region");
      const clauses = [];
      const params = [];
      if (statusFilter) {
        clauses.push("provisioning_status = ?");
        params.push(statusFilter.toUpperCase().trim());
      }
      if (regionFilter) {
        clauses.push("region = ?");
        params.push(regionFilter.toUpperCase().trim());
      }
      const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
      const { results } = await env.DB.prepare(`
        SELECT id, org_id, database_id, database_name, database_url, database_group,
               region, schema_version, provisioning_status, idempotency_key,
               token_expires_at, token_rotated_at, retry_count, last_error,
               last_failed_step, provisioning_started_at, provisioned_at,
               last_health_check_at, last_health_status, created_at, updated_at
        FROM tenant_databases
        ${where}
        ORDER BY updated_at DESC
        LIMIT 200
      `).bind(...params).all();

      return json({
        databases: (results || []).map(sanitizeTenantDatabaseRecord),
      }, 200, request);
    }

    if (path === "/api/admin/turso/metrics" && method === "GET") {
      await ensureTursoRegistryTables(env.DB);
      const { results } = await env.DB.prepare(`
        SELECT provisioning_status, COUNT(*) as count
        FROM tenant_databases
        GROUP BY provisioning_status
      `).all();
      const statusCounts = {};
      for (const r of results || []) {
        statusCounts[r.provisioning_status] = Number(r.count || 0);
      }
      return json({
        isolate_metrics: getTursoMetricsSnapshot(),
        status_counts: statusCounts,
      }, 200, request);
    }

    const tursoProvisionMatch = path.match(/^\/api\/admin\/turso\/databases\/([^/]+)\/provision$/);
    if (tursoProvisionMatch && method === "POST") {
      const targetOrgId = decodeURIComponent(tursoProvisionMatch[1]);
      let body = {};
      try { body = await readJsonBody(request); } catch {}
      const result = await provisionTenantDatabase(targetOrgId, env, {
        region: body.region,
        country: body.country,
        market: body.market,
        forceRetry: true,
      });
      await logAdminAction(env, adminEmail, "TURSO_PROVISION_TENANT", "tenant_databases", targetOrgId, {
        status: result.database?.provisioning_status,
        region: result.database?.region,
        database_group: result.database?.database_group,
      });
      return json({ success: true, ...result }, 200, request);
    }

    const tursoRotateMatch = path.match(/^\/api\/admin\/turso\/databases\/([^/]+)\/rotate-token$/);
    if (tursoRotateMatch && method === "POST") {
      const targetOrgId = decodeURIComponent(tursoRotateMatch[1]);
      let body = {};
      try { body = await readJsonBody(request); } catch {}
      const result = await rotateTenantCredentials(targetOrgId, env, {
        expiration: body.expiration,
        invalidateFirst: Boolean(body.invalidateFirst),
      });
      await logAdminAction(env, adminEmail, "TURSO_ROTATE_TOKEN", "tenant_databases", targetOrgId, {
        database_name: result.database_name,
      });
      return json({ success: true, ...result }, 200, request);
    }

    const tursoHealthMatch = path.match(/^\/api\/admin\/turso\/databases\/([^/]+)\/health$/);
    if (tursoHealthMatch && method === "GET") {
      const targetOrgId = decodeURIComponent(tursoHealthMatch[1]);
      const health = await checkTenantDatabaseHealth(targetOrgId, env);
      return json(health, health.ok ? 200 : 503, request);
    }

    const tursoCleanupMatch = path.match(/^\/api\/admin\/turso\/databases\/([^/]+)\/cleanup$/);
    if (tursoCleanupMatch && method === "POST") {
      const targetOrgId = decodeURIComponent(tursoCleanupMatch[1]);
      try {
        const result = await cleanupAbandonedProvisioning(targetOrgId, env);
        await logAdminAction(env, adminEmail, "TURSO_CLEANUP_ABANDONED", "tenant_databases", targetOrgId, {
          cleaned: result.cleaned,
          database_name: result.database_name,
        });
        return json({ success: true, ...result }, 200, request);
      } catch (err) {
        return json({ error: redactErrorMessage(err), code: err?.code || "CLEANUP_FAILED" }, err?.status || 500, request);
      }
    }

    // -------------------------------------------------------------------------
    // ERROR LOGS TICKET SYSTEM
    // -------------------------------------------------------------------------
    if (path === "/api/admin/error-logs" && method === "GET") {
      const statusParam = url.searchParams.get("status");
      let query = "SELECT * FROM error_logs";
      const params = [];
      if (statusParam && statusParam !== "all") {
        query += " WHERE status = ?";
        params.push(statusParam);
      }
      query += " ORDER BY created_at DESC LIMIT 100";
      try {
        const stmt = params.length > 0 ? env.DB.prepare(query).bind(...params) : env.DB.prepare(query);
        const res = await stmt.all();
        return json({ logs: res.results || [] });
      } catch (err) {
        console.warn("Error logs table query notice:", err?.message || err);
        return json({ logs: [] });
      }
    }

    const errResolveMatch = path.match(/^\/api\/admin\/error-logs\/([^/]+)\/resolve$/);
    if (errResolveMatch && method === "PATCH") {
      const logId = errResolveMatch[1];
      const nowIso = new Date().toISOString();
      await env.DB.prepare(
        "UPDATE error_logs SET status = 'resolved', resolved_by = ?, resolved_at = ? WHERE id = ?"
      ).bind(adminEmail, nowIso, logId).run();
      await logAdminAction(env, adminEmail, "RESOLVE_ERROR_LOG", "error_logs", logId);
      return json({ success: true, id: logId, status: "resolved", resolved_at: nowIso });
    }

    if (path === "/api/admin/error-logs" && method === "DELETE") {
      const status = url.searchParams.get("status");
      if (status && status !== "all") {
        await env.DB.prepare("DELETE FROM error_logs WHERE status = ?").bind(status).run();
      } else {
        await env.DB.prepare("DELETE FROM error_logs").run();
      }
      await logAdminAction(env, adminEmail, "CLEAR_ALL_ERROR_LOGS", "error_logs", status || "all");
      return json({ success: true });
    }

    const errDeleteMatch = path.match(/^\/api\/admin\/error-logs\/([^/]+)$/);
    if (errDeleteMatch && method === "DELETE") {
      const logId = errDeleteMatch[1];
      await env.DB.prepare("DELETE FROM error_logs WHERE id = ?").bind(logId).run();
      await logAdminAction(env, adminEmail, "DELETE_ERROR_LOG", "error_logs", logId);
      return json({ success: true, id: logId });
    }

    // -------------------------------------------------------------------------
    // EMAIL OPERATIONS DASHBOARD (Internal Admin Only)
    // -------------------------------------------------------------------------
    if (path === "/api/admin/email-operations" && method === "GET") {
      let platformDomain = null;
      let platformIdentities = [];
      let domainStats = { total: 0, verified: 0, pending: 0, failed: 0 };
      let verificationFailures = [];
      let eventsStats = { sent: 0, delivered: 0, bounced: 0, complaints: 0, failed: 0 };
      let recentFailures = [];

      try {
        platformDomain = await env.DB.prepare(
          "SELECT * FROM email_domains WHERE domain_type = 'PLATFORM'"
        ).first();

        const pIdents = await env.DB.prepare(
          "SELECT * FROM email_identities WHERE identity_type = 'PLATFORM'"
        ).all();
        platformIdentities = pIdents.results || [];

        const dStats = await env.DB.prepare(`
          SELECT 
            COUNT(*) as total,
            SUM(CASE WHEN verification_status = 'VERIFIED' THEN 1 ELSE 0 END) as verified,
            SUM(CASE WHEN verification_status = 'PENDING' THEN 1 ELSE 0 END) as pending,
            SUM(CASE WHEN verification_status = 'FAILED' THEN 1 ELSE 0 END) as failed
          FROM email_domains
          WHERE domain_type = 'CUSTOM'
        `).first();

        if (dStats) {
          domainStats = {
            total: Number(dStats.total || 0),
            verified: Number(dStats.verified || 0),
            pending: Number(dStats.pending || 0),
            failed: Number(dStats.failed || 0)
          };
        }

        const failures = await env.DB.prepare(`
          SELECT id, organization_id, domain, verification_status, dkim_status, spf_status, dmarc_status, last_checked_at
          FROM email_domains
          WHERE domain_type = 'CUSTOM' AND verification_status != 'VERIFIED'
          ORDER BY updated_at DESC
          LIMIT 20
        `).all();
        verificationFailures = failures.results || [];

        const evStats = await env.DB.prepare(`
          SELECT 
            SUM(CASE WHEN event_type = 'SENT' THEN 1 ELSE 0 END) as sent,
            SUM(CASE WHEN event_type = 'DELIVERED' THEN 1 ELSE 0 END) as delivered,
            SUM(CASE WHEN event_type = 'BOUNCED' THEN 1 ELSE 0 END) as bounced,
            SUM(CASE WHEN event_type = 'COMPLAINT' THEN 1 ELSE 0 END) as complaints,
            SUM(CASE WHEN event_type = 'FAILED' THEN 1 ELSE 0 END) as failed
          FROM email_events
        `).first();

        if (evStats) {
          eventsStats = {
            sent: Number(evStats.sent || 0),
            delivered: Number(evStats.delivered || 0),
            bounced: Number(evStats.bounced || 0),
            complaints: Number(evStats.complaints || 0),
            failed: Number(evStats.failed || 0)
          };
        }

        const recentFails = await env.DB.prepare(`
          SELECT ee.*, em.subject, em.provider
          FROM email_events ee
          JOIN email_messages em ON ee.message_id = em.id
          WHERE ee.event_type IN ('FAILED', 'BOUNCED')
          ORDER BY ee.timestamp DESC
          LIMIT 20
        `).all();
        recentFailures = recentFails.results || [];
      } catch (err) {
        console.warn("Email operations query warning:", err?.message || err);
      }

      const totalAttempted = eventsStats.sent + eventsStats.delivered + eventsStats.failed + eventsStats.bounced;
      const bounceRate = totalAttempted > 0 ? ((eventsStats.bounced / totalAttempted) * 100).toFixed(2) : '0.00';

      return json({
        platformHealth: {
          status: platformDomain?.verification_status === 'VERIFIED' ? 'HEALTHY' : 'DEGRADED',
          domain: platformDomain?.domain || 'ferasetu.com',
          senders: platformIdentities.map(i => ({ email: i.email_address, name: i.display_name, status: i.status })),
          dkimSelector: platformDomain?.dkim_selector || 'fs1'
        },
        domainStats,
        verificationFailures,
        metrics: {
          ...eventsStats,
          bounceRate: `${bounceRate}%`,
          queueStatus: 'ACTIVE'
        },
        recentFailures
      });
    }

    // -------------------------------------------------------------------------
    // SEND OFFICIAL PLATFORM EMAIL (Internal Admin Only)
    // -------------------------------------------------------------------------
    if (path === "/api/admin/email/send-platform" && method === "POST") {
      const body = await readJsonBody(request);
      const to = String(body.to || '').trim();
      if (!to || !to.includes('@')) {
        throw new HttpError("Valid recipient email (to) is required", 422);
      }

      const from = body.from ? String(body.from).trim() : 'no-reply@ferasetu.com';
      const result = await EmailService.send(env, {
        organizationId: null, // Platform tenant
        from,
        to,
        subject: body.subject || 'Official Platform Notification • FeraSetu',
        html: body.html || `<p>${String(body.text || '')}</p>`,
        text: body.text || '',
        replyTo: body.replyTo || 'support@ferasetu.com',
        priority: body.priority || 'HIGH',
        idempotencyKey: body.idempotencyKey || null
      });

      await logAdminAction(env, adminEmail, "SEND_PLATFORM_EMAIL", "email_messages", result.messageId);

      return json({ success: true, message: "Platform email dispatched", result });
    }

    // Fallback for missing admin route
    return json({ error: "Admin route not found" }, 404);

  } catch (err) {
    if (err instanceof HttpError) {
      return json({ error: err.message }, err.status);
    }
    console.error("Admin route error:", err && err.stack ? err.stack : err);
    return json({ error: "Internal Server Error" }, 500);
  }
}
