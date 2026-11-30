import crypto from 'crypto';
import type express from 'express';
import { getDb, saveDb } from './db.ts';
import {
  defaultRazorpayTransport,
  getActiveRazorpayMode,
  getRazorpayCredentials,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
  type RazorpayHttpResponse,
  type RazorpayTransportFn,
} from './razorpayService.ts';
import type {
  BillingComplianceSettings,
  PremiumEntitlementSummary,
  PremiumPlanDefinition,
  PremiumPlanId,
  PremiumSessionRecord,
  PremiumSubscriptionRecord,
  PremiumSubscriptionStats,
  RazorpayMode,
  RazorpayPremiumPublicStatus,
} from '../src/types.ts';

export const PREMIUM_SESSION_COOKIE_NAME = 'wcp_premium_session';
const PREMIUM_SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000; // 1 year
const PREMIUM_FLOW_MARKER = 'windowcut_premium';

export const DEFAULT_PREMIUM_PLANS: PremiumPlanDefinition[] = [
  {
    productId: 'JHD_ADFREE_MONTHLY',
    name: 'Monthly Ad-Free Premium',
    priceInr: 49,
    billingCycle: 'monthly',
    durationDays: 30,
    billingLabel: '₹49 / 30 days',
    enabled: true,
    benefits: [
      '100% Ad-Free WindowCut Pro workspace (all AdMob banners, interstitials & app-open ads removed)',
      'Uninterrupted sliding window cutting lists, glass sizes, bulk projects & PDF exports',
      'Instant Premium restoration on reinstall using your verified payment email & Razorpay Payment/Order ID',
    ],
    renewalTerms: 'One-time 30-day Premium access pass (no automatic renewal unless subscribed via Google Play).',
  },
  {
    productId: 'JHD_ADFREE_YEARLY',
    name: 'Yearly Ad-Free Premium',
    priceInr: 399,
    billingCycle: 'yearly',
    durationDays: 365,
    billingLabel: '₹399 / 365 days',
    savingsNote: 'Save ₹189/year compared to monthly billing',
    enabled: true,
    benefits: [
      '100% Ad-Free WindowCut Pro workspace for a full year (365 days)',
      'Uninterrupted sliding window cutting lists, glass sizes, bulk projects & PDF exports',
      'Best value for fabrication workshops — verified restore anytime with your email & Payment/Order ID',
    ],
    renewalTerms: 'One-time 365-day Premium access pass (no automatic renewal unless subscribed via Google Play).',
  },
];

export const DEFAULT_BILLING_COMPLIANCE: BillingComplianceSettings = {
  googlePlayBillingEnabled: true,
  googlePlayAlternativeBillingEnrolled: false,
  enableRazorpayInAndroidApp: false,
  enableRazorpayOnWeb: true,
  alternativeBillingMode: 'google_play_only',
  externalTransactionReportingRequired: true,
  externalTransactionReportingWindowHours: 24,
};

// In-memory rate limiting for restore endpoint (prevents brute-force enumeration)
const restoreAttemptMap = new Map<string, { count: number; resetAt: number }>();

function checkRestoreRateLimit(ipKey: string, nowMs = Date.now()): { allowed: boolean; retryAfterSeconds?: number } {
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 12;
  const entry = restoreAttemptMap.get(ipKey);
  if (!entry || entry.resetAt <= nowMs) {
    restoreAttemptMap.set(ipKey, { count: 1, resetAt: nowMs + windowMs });
    return { allowed: true };
  }
  if (entry.count >= maxAttempts) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - nowMs) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true };
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function normalizeEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().slice(0, 160);
}

export function isValidEmail(email: string): boolean {
  if (!email || email.length < 5 || email.length > 160) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function maskReference(ref: string): string {
  const s = String(ref || '').trim();
  if (s.length <= 8) return s ? `${s.slice(0, 2)}***` : '';
  return `${s.slice(0, 6)}...${s.slice(-4)}`;
}

export function createFreePremiumEntitlement(
  status: PremiumEntitlementSummary['status'] = 'none',
  message?: string
): PremiumEntitlementSummary {
  return {
    subscriptionPlan: 'free',
    subscriptionStatus: status,
    subscriptionExpiryDate: null,
    isPremium: false,
    adsRemoved: false,
    status,
    productId: null,
    planName: null,
    priceInr: null,
    billingCycle: null,
    startDate: null,
    expiryTimeMillis: null,
    expiryDate: null,
    autoRenewing: false,
    lastVerifiedAt: null,
    source: 'none',
    customerEmail: null,
    paymentId: null,
    orderId: null,
    message,
  };
}

// ============================================================================
// CONFIGURABLE PLANS & GOOGLE PLAY COMPLIANCE SETTINGS
// ============================================================================

export function getPremiumPlans(includeDisabled = false): PremiumPlanDefinition[] {
  const db = getDb();
  const stored = Array.isArray(db.premiumPlans) && db.premiumPlans.length > 0
    ? db.premiumPlans
    : DEFAULT_PREMIUM_PLANS;

  const normalized: PremiumPlanDefinition[] = stored.map((plan) => {
    const durationDays = Math.max(1, Math.min(3650, Math.round(Number(plan.durationDays) || 30)));
    const priceInr = Math.max(1, Math.min(100000, Math.round(Number(plan.priceInr) || 49)));
    const billingCycle: 'monthly' | 'yearly' =
      plan.billingCycle === 'yearly' || durationDays >= 180 ? 'yearly' : 'monthly';
    return {
      productId: String(plan.productId || '').trim() || `WCP_PLAN_${durationDays}D`,
      name: String(plan.name || '').trim() || (billingCycle === 'yearly' ? 'Yearly Ad-Free Premium' : 'Monthly Ad-Free Premium'),
      priceInr,
      billingCycle,
      durationDays,
      billingLabel:
        String(plan.billingLabel || '').trim() ||
        `₹${priceInr} / ${durationDays === 30 ? '30 days' : durationDays === 365 ? 'year' : `${durationDays} days`}`,
      savingsNote: plan.savingsNote ? String(plan.savingsNote).trim() : undefined,
      enabled: plan.enabled !== false,
      benefits: Array.isArray(plan.benefits) && plan.benefits.length > 0
        ? plan.benefits.map((b) => String(b).trim()).filter(Boolean).slice(0, 8)
        : DEFAULT_PREMIUM_PLANS[0].benefits,
      renewalTerms:
        String(plan.renewalTerms || '').trim() ||
        `One-time ${durationDays}-day Premium access pass (reverts to Free automatically after expiry).`,
    };
  });

  return includeDisabled ? normalized : normalized.filter((p) => p.enabled !== false);
}

export function getBillingComplianceSettings(): BillingComplianceSettings {
  const db = getDb();
  const stored = db.billingCompliance || {};
  const enrolled = Boolean((stored as Partial<BillingComplianceSettings>).googlePlayAlternativeBillingEnrolled);
  const enableRazorpayInAndroidApp =
    enrolled && Boolean((stored as Partial<BillingComplianceSettings>).enableRazorpayInAndroidApp);

  const rawMode = (stored as Partial<BillingComplianceSettings>).alternativeBillingMode;
  const alternativeBillingMode: BillingComplianceSettings['alternativeBillingMode'] =
    !enrolled
      ? 'google_play_only'
      : rawMode === 'alternative_billing_only' || rawMode === 'user_choice_billing'
      ? rawMode
      : 'user_choice_billing';

  return {
    googlePlayBillingEnabled: (stored as Partial<BillingComplianceSettings>).googlePlayBillingEnabled !== false,
    googlePlayAlternativeBillingEnrolled: enrolled,
    enableRazorpayInAndroidApp,
    enableRazorpayOnWeb: (stored as Partial<BillingComplianceSettings>).enableRazorpayOnWeb !== false,
    alternativeBillingMode,
    externalTransactionReportingRequired:
      (stored as Partial<BillingComplianceSettings>).externalTransactionReportingRequired !== false,
    externalTransactionReportingWindowHours: Math.max(
      1,
      Math.min(72, Number((stored as Partial<BillingComplianceSettings>).externalTransactionReportingWindowHours) || 24)
    ),
    updatedAt: (stored as Partial<BillingComplianceSettings>).updatedAt,
  };
}

export function getRazorpayPremiumPublicStatus(): RazorpayPremiumPublicStatus {
  const mode = getActiveRazorpayMode();
  const creds = getRazorpayCredentials(mode);
  return {
    configured: creds.configured,
    mode,
    keyId: creds.configured ? creds.keyId : '', // Public Key ID only — NEVER secret
    webhookSecretSet: Boolean(creds.webhookSecret),
    missingEnvVars: creds.missingEnvVars,
  };
}

// ============================================================================
// COOKIE & IN-MEMORY ENTITLEMENT SESSION MANAGEMENT (NO LOCALSTORAGE, NO OTP)
// ============================================================================

export function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function extractPremiumSessionToken(req: express.Request): {
  token: string | null;
  viaCookie: boolean;
} {
  const headerToken = String(req.headers['x-premium-token'] || '').trim();
  if (headerToken && headerToken.length >= 24) {
    return { token: headerToken, viaCookie: false };
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies[PREMIUM_SESSION_COOKIE_NAME];
  if (cookieToken && cookieToken.length >= 24) {
    return { token: cookieToken, viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

export function setPremiumSessionCookie(res: express.Response, token: string): void {
  const maxAgeSec = Math.floor(PREMIUM_SESSION_TTL_MS / 1000);
  const parts = [
    `${PREMIUM_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
    `Max-Age=${maxAgeSec}`,
  ];
  res.append('Set-Cookie', parts.join('; '));
}

export function clearPremiumSessionCookie(res: express.Response): void {
  const parts = [
    `${PREMIUM_SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
    'Max-Age=0',
  ];
  res.append('Set-Cookie', parts.join('; '));
}

export function issuePremiumSession(params: {
  entitlementId?: string;
  customerEmail?: string;
  subscriptionId?: string;
  userAgent?: string;
  nowMs?: number;
}): { token: string; session: PremiumSessionRecord } {
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256Hex(rawToken);
  const entitlementId =
    params.entitlementId || `ent_${crypto.randomBytes(8).toString('hex')}`;

  const db = getDb();
  if (!Array.isArray(db.premiumSessions)) db.premiumSessions = [];

  const session: PremiumSessionRecord = {
    id: `psess_${nowMs}_${crypto.randomBytes(4).toString('hex')}`,
    entitlementId,
    tokenHash,
    customerEmail: params.customerEmail ? normalizeEmail(params.customerEmail) : undefined,
    subscriptionId: params.subscriptionId,
    createdAt: nowIso,
    lastUsedAt: nowIso,
    expiresAt: new Date(nowMs + PREMIUM_SESSION_TTL_MS).toISOString(),
    revoked: false,
    userAgent: params.userAgent ? String(params.userAgent).slice(0, 180) : undefined,
  };

  db.premiumSessions.unshift(session);
  if (db.premiumSessions.length > 2000) {
    db.premiumSessions = db.premiumSessions.slice(0, 2000);
  }
  saveDb(db);

  return { token: rawToken, session };
}

export function resolvePremiumSessionFromToken(
  token: string | null,
  nowMs = Date.now()
): PremiumSessionRecord | null {
  if (!token || token.length < 24) return null;
  const db = getDb();
  const sessions = Array.isArray(db.premiumSessions) ? db.premiumSessions : [];
  const tokenHash = sha256Hex(token);
  const session = sessions.find((s) => s.tokenHash === tokenHash && !s.revoked);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= nowMs) return null;
  return session;
}

export function updatePremiumSessionBinding(
  token: string,
  updates: { customerEmail?: string; subscriptionId?: string; entitlementId?: string }
): PremiumSessionRecord | null {
  const db = getDb();
  if (!Array.isArray(db.premiumSessions)) return null;
  const tokenHash = sha256Hex(token);
  const session = db.premiumSessions.find((s) => s.tokenHash === tokenHash && !s.revoked);
  if (!session) return null;
  if (updates.customerEmail) session.customerEmail = normalizeEmail(updates.customerEmail);
  if (updates.subscriptionId) session.subscriptionId = updates.subscriptionId;
  if (updates.entitlementId) session.entitlementId = updates.entitlementId;
  session.lastUsedAt = new Date().toISOString();
  saveDb(db);
  return session;
}

// ============================================================================
// AUTHORITATIVE EXPIRY & ENTITLEMENT EVALUATION
// ============================================================================

export function refreshExpiredPremiumSubscriptions(nowMs = Date.now()): boolean {
  const db = getDb();
  if (!Array.isArray(db.premiumSubscriptions)) return false;

  let changed = false;
  const nowIso = new Date(nowMs).toISOString();
  for (const sub of db.premiumSubscriptions) {
    if (
      (sub.status === 'active' || sub.status === 'cancelled') &&
      Number(sub.expiryTimeMillis || 0) <= nowMs
    ) {
      sub.status = 'expired';
      sub.autoRenewing = false;
      sub.updatedAt = nowIso;
      changed = true;
    }
  }
  if (changed) {
    saveDb(db);
  }
  return changed;
}

function mapPlatformToEntitlementSource(
  platform: PremiumSubscriptionRecord['platform']
): PremiumEntitlementSummary['source'] {
  if (platform === 'razorpay_premium') return 'razorpay_premium';
  if (platform === 'admin_manual') return 'admin_manual';
  return 'google_play_billing';
}

function toEntitlementSummaryFromRecord(
  sub: PremiumSubscriptionRecord,
  nowMs = Date.now()
): PremiumEntitlementSummary {
  const isEntitled =
    (sub.status === 'active' || sub.status === 'cancelled') &&
    Number(sub.expiryTimeMillis || 0) > nowMs;

  if (!isEntitled) {
    return createFreePremiumEntitlement(
      sub.status,
      sub.status === 'expired'
        ? 'Your Premium subscription has expired. Free plan with standard ads is now active.'
        : sub.status === 'revoked' || sub.status === 'refunded'
        ? 'Your Premium subscription is no longer active. Free plan with standard ads is now active.'
        : 'Free plan active.'
    );
  }

  return {
    subscriptionPlan: 'premium',
    subscriptionStatus: sub.status,
    subscriptionExpiryDate: sub.expiryDate,
    isPremium: true,
    adsRemoved: true,
    status: sub.status,
    productId: sub.productId,
    planName: sub.planName,
    priceInr: sub.priceInr,
    billingCycle: sub.billingCycle,
    startDate: sub.startDate || new Date(sub.startTimeMillis).toISOString(),
    expiryTimeMillis: sub.expiryTimeMillis,
    expiryDate: sub.expiryDate,
    autoRenewing: Boolean(sub.autoRenewing),
    lastVerifiedAt: sub.lastVerifiedAt,
    source: mapPlatformToEntitlementSource(sub.platform),
    customerEmail: sub.customerEmail || null,
    paymentId: sub.razorpayPaymentId || null,
    orderId: sub.razorpayOrderId || sub.orderId || null,
  };
}

export function evaluatePremiumEntitlementForIdentity(params: {
  entitlementId?: string | null;
  customerEmail?: string | null;
  subscriptionId?: string | null;
  nowMs?: number;
}): {
  entitlement: PremiumEntitlementSummary;
  activeRecord: PremiumSubscriptionRecord | null;
  history: PremiumSubscriptionRecord[];
} {
  const nowMs = params.nowMs ?? Date.now();
  refreshExpiredPremiumSubscriptions(nowMs);

  const db = getDb();
  const allSubs = Array.isArray(db.premiumSubscriptions) ? db.premiumSubscriptions : [];
  const normEmail = normalizeEmail(params.customerEmail);
  const entId = params.entitlementId ? String(params.entitlementId).trim() : '';
  const subId = params.subscriptionId ? String(params.subscriptionId).trim() : '';

  if (!entId && !normEmail && !subId) {
    return {
      entitlement: createFreePremiumEntitlement('none'),
      activeRecord: null,
      history: [],
    };
  }

  const matched = allSubs
    .filter((sub) => {
      if (subId && sub.id === subId) return true;
      if (entId && (sub.entitlementId === entId || sub.customerId === entId)) return true;
      if (normEmail && normalizeEmail(sub.customerEmail) === normEmail) return true;
      return false;
    })
    .sort((a, b) => Number(b.expiryTimeMillis || 0) - Number(a.expiryTimeMillis || 0));

  if (matched.length === 0) {
    return {
      entitlement: createFreePremiumEntitlement('none'),
      activeRecord: null,
      history: [],
    };
  }

  const active = matched.find(
    (sub) =>
      (sub.status === 'active' || sub.status === 'cancelled') &&
      Number(sub.expiryTimeMillis || 0) > nowMs
  );

  if (active) {
    return {
      entitlement: toEntitlementSummaryFromRecord(active, nowMs),
      activeRecord: active,
      history: matched,
    };
  }

  const latest = matched[0];
  return {
    entitlement: toEntitlementSummaryFromRecord(latest, nowMs),
    activeRecord: null,
    history: matched,
  };
}

export function resolvePremiumEntitlementForRequest(
  req: express.Request,
  nowMs = Date.now()
): {
  session: PremiumSessionRecord | null;
  entitlement: PremiumEntitlementSummary;
  activeRecord: PremiumSubscriptionRecord | null;
  history: PremiumSubscriptionRecord[];
} {
  const { token } = extractPremiumSessionToken(req);
  const session = resolvePremiumSessionFromToken(token, nowMs);
  if (!session) {
    return {
      session: null,
      entitlement: createFreePremiumEntitlement('none'),
      activeRecord: null,
      history: [],
    };
  }

  const evaluated = evaluatePremiumEntitlementForIdentity({
    entitlementId: session.entitlementId,
    customerEmail: session.customerEmail,
    subscriptionId: session.subscriptionId,
    nowMs,
  });

  return {
    session,
    ...evaluated,
  };
}

// ============================================================================
// RAZORPAY PREMIUM ORDER CREATION (SERVER-SIDE ONLY)
// ============================================================================

export async function createRazorpayPremiumOrder(params: {
  planId: string;
  customerEmail: string;
  customerName?: string;
  clientPlatform?: 'web' | 'android_play';
  externalTransactionToken?: string;
  existingSession?: PremiumSessionRecord | null;
  userAgent?: string;
  transport?: RazorpayTransportFn;
  overrideCreds?: { mode: RazorpayMode; keyId: string; keySecret: string };
}) {
  const cleanPlanId = String(params.planId || '').trim();
  const email = normalizeEmail(params.customerEmail);
  const customerName = String(params.customerName || '').trim().slice(0, 80) || email.split('@')[0] || 'WindowCut Pro User';
  const clientPlatform = params.clientPlatform === 'android_play' ? 'android_play' : 'web';

  if (!isValidEmail(email)) {
    return {
      ok: false,
      statusCode: 400,
      errorCode: 'INVALID_EMAIL',
      error: 'Please enter a valid email address. Your email is used to send your receipt and restore Premium access securely.',
    };
  }

  const enabledPlans = getPremiumPlans(false);
  const plan = enabledPlans.find((p) => p.productId === cleanPlanId);
  if (!plan) {
    return {
      ok: false,
      statusCode: 400,
      errorCode: 'INVALID_OR_DISABLED_PLAN',
      error: 'Selected Premium plan is invalid or currently disabled.',
    };
  }

  // MANDATORY GOOGLE PLAY STORE BILLING COMPLIANCE GUARD
  const compliance = getBillingComplianceSettings();
  if (clientPlatform === 'android_play') {
    if (!compliance.googlePlayAlternativeBillingEnrolled || !compliance.enableRazorpayInAndroidApp) {
      return {
        ok: false,
        statusCode: 403,
        errorCode: 'PLAY_ALTERNATIVE_BILLING_NOT_ENROLLED',
        error:
          'Razorpay alternative billing inside the Android Play Store app requires Google Play India Alternative / User Choice Billing enrollment in Google Play Console. Please subscribe via Google Play Billing or complete Play Console enrollment first.',
      };
    }
  } else if (!compliance.enableRazorpayOnWeb) {
    return {
      ok: false,
      statusCode: 403,
      errorCode: 'RAZORPAY_WEB_DISABLED',
      error: 'Razorpay Premium checkout is currently disabled by administrator settings.',
    };
  }

  const mode = params.overrideCreds?.mode || getActiveRazorpayMode();
  const creds = params.overrideCreds
    ? {
        mode: params.overrideCreds.mode,
        keyId: params.overrideCreds.keyId,
        keySecret: params.overrideCreds.keySecret,
        configured: Boolean(params.overrideCreds.keyId && params.overrideCreds.keySecret),
        missingEnvVars: [] as string[],
      }
    : getRazorpayCredentials(mode);

  if (!creds.configured) {
    return {
      ok: false,
      statusCode: 424,
      errorCode: 'RAZORPAY_NOT_CONFIGURED',
      mode,
      missingEnvVars: creds.missingEnvVars,
      error: `Razorpay ${mode.toUpperCase()} credentials are not configured on the server. Set ${creds.missingEnvVars.join(', ')} in server environment variables.`,
    };
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const amountInr = Math.round(Number(plan.priceInr));
  const amountPaise = Math.round(amountInr * 100);
  const receiptId = `WCP-PRM-${new Date(nowMs).getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  // Ensure device/browser has a backend entitlement session ID
  let entitlementId = params.existingSession?.entitlementId || `ent_${crypto.randomBytes(8).toString('hex')}`;
  let issuedToken: string | undefined;
  if (!params.existingSession) {
    const issued = issuePremiumSession({
      entitlementId,
      customerEmail: email,
      userAgent: params.userAgent,
      nowMs,
    });
    entitlementId = issued.session.entitlementId;
    issuedToken = issued.token;
  }

  const transportFn = params.transport || defaultRazorpayTransport;
  let rzpRes: RazorpayHttpResponse;
  try {
    rzpRes = await transportFn({
      method: 'POST',
      path: '/orders',
      keyId: creds.keyId,
      keySecret: creds.keySecret,
      body: {
        amount: amountPaise,
        currency: 'INR',
        receipt: receiptId,
        notes: {
          flow: PREMIUM_FLOW_MARKER,
          planId: plan.productId,
          planName: plan.name.slice(0, 80),
          durationDays: String(plan.durationDays),
          customerEmail: email,
          entitlementId,
          clientPlatform,
          ...(params.externalTransactionToken
            ? { externalTransactionToken: String(params.externalTransactionToken).slice(0, 120) }
            : {}),
        },
      },
    });
  } catch (err: any) {
    return {
      ok: false,
      statusCode: 424,
      errorCode: 'RAZORPAY_NETWORK_ERROR',
      error: `Unable to contact Razorpay gateway: ${err?.message || 'Network error'}`,
    };
  }

  if (!rzpRes.ok || !rzpRes.data?.id) {
    return {
      ok: false,
      statusCode: 424,
      errorCode: 'RAZORPAY_ORDER_CREATION_FAILED',
      error:
        rzpRes.data?.error?.description ||
        `Razorpay rejected order creation (HTTP ${rzpRes.status}). Check your ${mode.toUpperCase()} API keys.`,
    };
  }

  const returnedAmount = Number(rzpRes.data.amount);
  if (returnedAmount !== amountPaise) {
    return {
      ok: false,
      statusCode: 500,
      errorCode: 'RAZORPAY_AMOUNT_MISMATCH',
      error: 'Order amount verification failed with payment gateway.',
    };
  }

  const razorpayOrderId = String(rzpRes.data.id);
  const db = getDb();
  if (!Array.isArray(db.premiumSubscriptions)) db.premiumSubscriptions = [];

  const pendingRecord: PremiumSubscriptionRecord = {
    id: `prm-${nowMs}-${crypto.randomBytes(5).toString('hex')}`,
    customerId: entitlementId,
    entitlementId,
    customerMobile: '',
    customerName,
    customerEmail: email,
    productId: plan.productId,
    planName: plan.name,
    priceInr: amountInr,
    durationDays: plan.durationDays,
    billingCycle: plan.billingCycle,
    platform: 'razorpay_premium',
    packageName: process.env.GOOGLE_PLAY_PACKAGE_NAME || 'com.doorstudio.ai',
    purchaseTokenHash: sha256Hex(`rzp_order:${razorpayOrderId}`),
    purchaseTokenMasked: maskReference(razorpayOrderId),
    orderId: razorpayOrderId,
    razorpayOrderId,
    razorpayMode: mode,
    paymentStatus: 'pending',
    razorpaySignatureVerified: false,
    webhookVerified: false,
    externalTransactionToken: params.externalTransactionToken
      ? String(params.externalTransactionToken).trim().slice(0, 200)
      : undefined,
    externalTransactionReportStatus:
      clientPlatform === 'android_play' ? 'pending_report' : 'not_applicable',
    status: 'pending',
    autoRenewing: false,
    acknowledged: false,
    startTimeMillis: nowMs,
    expiryTimeMillis: nowMs, // Not active until backend signature + payment verification succeeds!
    expiryDate: nowIso,
    verificationSource: 'razorpay_checkout_verify',
    lastVerifiedAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.premiumSubscriptions.unshift(pendingRecord);
  saveDb(db);

  return {
    ok: true,
    statusCode: 201,
    entitlementToken: issuedToken,
    order: {
      subscriptionRecordId: pendingRecord.id,
      receiptId,
      razorpayOrderId,
      amountPaise,
      amountInr,
      currency: 'INR' as const,
      keyId: creds.keyId, // Public Key ID only
      mode,
      planId: plan.productId,
      planName: plan.name,
      durationDays: plan.durationDays,
      brandName: db.settings?.businessName || 'WindowCut Pro',
      description: `${plan.name} (${plan.durationDays} days Ad-Free)`,
      themeColor: '#0B5ED7',
      prefill: {
        name: customerName,
        email,
      },
    },
  };
}

// ============================================================================
// INTERNAL IDEMPOTENT PREMIUM ACTIVATION HELPER
// ============================================================================

function activatePremiumRecordIdempotently(
  record: PremiumSubscriptionRecord,
  details: {
    razorpayPaymentId: string;
    paymentMethod?: string;
    viaWebhook?: boolean;
    verificationSource: PremiumSubscriptionRecord['verificationSource'];
    nowMs?: number;
  }
): { record: PremiumSubscriptionRecord; alreadyActivated: boolean } {
  const nowMs = details.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const db = getDb();

  // Strictly idempotent: if already verified & activated with this exact paymentId, do NOT extend expiry again!
  if (
    record.status === 'active' &&
    record.razorpayPaymentId === details.razorpayPaymentId &&
    record.razorpaySignatureVerified &&
    record.paymentStatus === 'captured'
  ) {
    if (details.viaWebhook && !record.webhookVerified) {
      record.webhookVerified = true;
      record.updatedAt = nowIso;
      saveDb(db);
    }
    return { record, alreadyActivated: true };
  }

  const durationDays = Math.max(1, Number(record.durationDays) || (record.billingCycle === 'yearly' ? 365 : 30));
  const durationMs = durationDays * 24 * 60 * 60 * 1000;

  // Preserve remaining active time if the same email is renewing/upgrading before expiry
  const normEmail = normalizeEmail(record.customerEmail);
  let baseStartMs = nowMs;
  if (normEmail) {
    const existingActive = (db.premiumSubscriptions || []).find(
      (s) =>
        s.id !== record.id &&
        normalizeEmail(s.customerEmail) === normEmail &&
        (s.status === 'active' || s.status === 'cancelled') &&
        Number(s.expiryTimeMillis || 0) > nowMs
    );
    if (existingActive && Number(existingActive.expiryTimeMillis) > nowMs) {
      baseStartMs = Number(existingActive.expiryTimeMillis);
    }
  }

  const expiryMs = baseStartMs + durationMs;
  const expiryIso = new Date(expiryMs).toISOString();

  record.razorpayPaymentId = details.razorpayPaymentId;
  record.purchaseTokenHash = sha256Hex(`rzp_payment:${details.razorpayPaymentId}`);
  record.purchaseTokenMasked = maskReference(details.razorpayPaymentId);
  record.paymentStatus = 'captured';
  if (details.paymentMethod) {
    record.paymentMethod = details.paymentMethod;
  }
  record.razorpaySignatureVerified = true;
  if (details.viaWebhook) {
    record.webhookVerified = true;
  }
  record.status = 'active';
  record.acknowledged = true;
  record.startDate = record.startDate || nowIso;
  record.startTimeMillis = record.startTimeMillis && record.status === 'active' ? record.startTimeMillis : nowMs;
  record.expiryTimeMillis = expiryMs;
  record.expiryDate = expiryIso;
  record.verificationSource = details.verificationSource;
  record.lastVerifiedAt = nowIso;
  record.updatedAt = nowIso;

  saveDb(db);
  return { record, alreadyActivated: false };
}

// ============================================================================
// RAZORPAY PREMIUM PAYMENT VERIFICATION (HMAC + API CHECK + IDEMPOTENCY)
// ============================================================================

export async function verifyRazorpayPremiumPayment(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  existingSessionToken?: string | null;
  userAgent?: string;
  transport?: RazorpayTransportFn;
  overrideKeySecret?: string;
  nowMs?: number;
}) {
  const orderId = String(params.razorpayOrderId || '').trim();
  const paymentId = String(params.razorpayPaymentId || '').trim();
  const signature = String(params.razorpaySignature || '').trim();

  if (!orderId || !paymentId || !signature) {
    return {
      ok: false,
      statusCode: 400,
      errorCode: 'MISSING_VERIFICATION_FIELDS',
      error: 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.',
    };
  }

  const db = getDb();
  if (!Array.isArray(db.premiumSubscriptions)) db.premiumSubscriptions = [];

  const record = db.premiumSubscriptions.find(
    (s) => s.platform === 'razorpay_premium' && s.razorpayOrderId === orderId
  );
  if (!record) {
    return {
      ok: false,
      statusCode: 404,
      errorCode: 'PREMIUM_ORDER_NOT_FOUND',
      error: 'Premium payment order not found on server.',
    };
  }

  // Prevent replaying the same Razorpay payment ID across two different orders
  const duplicateOther = db.premiumSubscriptions.find(
    (s) => s.razorpayPaymentId === paymentId && s.id !== record.id
  );
  if (duplicateOther) {
    return {
      ok: false,
      statusCode: 409,
      errorCode: 'DUPLICATE_PAYMENT_ID',
      error: 'This Razorpay payment ID has already been processed.',
    };
  }

  const mode: RazorpayMode = record.razorpayMode || getActiveRazorpayMode();
  const creds = getRazorpayCredentials(mode);
  const keySecret = params.overrideKeySecret || creds.keySecret;
  if (!keySecret) {
    return {
      ok: false,
      statusCode: 424,
      errorCode: 'RAZORPAY_NOT_CONFIGURED',
      error: `Razorpay ${mode.toUpperCase()} key secret is not configured on the server.`,
    };
  }

  // 1. Cryptographic HMAC-SHA256 verification (constant-time)
  const validSig = verifyRazorpayCheckoutSignature({
    razorpayOrderId: orderId,
    razorpayPaymentId: paymentId,
    razorpaySignature: signature,
    keySecret,
  });

  if (!validSig) {
    if (record.status === 'pending') {
      record.paymentStatus = 'failed';
      record.updatedAt = new Date().toISOString();
      saveDb(db);
    }
    return {
      ok: false,
      statusCode: 400,
      errorCode: 'INVALID_PAYMENT_SIGNATURE',
      error: 'Razorpay payment signature verification failed. Premium was NOT activated.',
    };
  }

  // 2. Verify live payment amount, currency, and status via Razorpay Payments API when credentials/transport are available
  let paymentMethod: string | undefined;
  const expectedAmountPaise = Math.round(Number(record.priceInr) * 100);
  const transportFn = params.transport || (creds.configured ? defaultRazorpayTransport : undefined);

  if (transportFn && (creds.keyId || params.overrideKeySecret)) {
    try {
      const fetchRes = await transportFn({
        method: 'GET',
        path: `/payments/${encodeURIComponent(paymentId)}`,
        keyId: creds.keyId || 'rzp_test_verify',
        keySecret,
      });
      if (fetchRes.ok && fetchRes.data) {
        const gwAmount = Number(fetchRes.data.amount);
        const gwCurrency = String(fetchRes.data.currency || '').toUpperCase();
        const gwStatus = String(fetchRes.data.status || '').toLowerCase();
        const gwOrderId = String(fetchRes.data.order_id || '').trim();

        if (gwOrderId && gwOrderId !== orderId) {
          return {
            ok: false,
            statusCode: 400,
            errorCode: 'PAYMENT_ORDER_MISMATCH',
            error: 'Razorpay payment does not belong to this order.',
          };
        }
        if (Number.isFinite(gwAmount) && gwAmount !== expectedAmountPaise) {
          record.paymentStatus = 'failed';
          record.updatedAt = new Date().toISOString();
          saveDb(db);
          return {
            ok: false,
            statusCode: 400,
            errorCode: 'PAYMENT_AMOUNT_MISMATCH',
            error: 'Paid amount does not match selected Premium plan price.',
          };
        }
        if (gwCurrency && gwCurrency !== 'INR') {
          return {
            ok: false,
            statusCode: 400,
            errorCode: 'PAYMENT_CURRENCY_MISMATCH',
            error: 'Unexpected payment currency.',
          };
        }
        if (gwStatus === 'failed' || gwStatus === 'refunded') {
          record.paymentStatus = gwStatus === 'refunded' ? 'refunded' : 'failed';
          record.status = gwStatus === 'refunded' ? 'refunded' : 'pending';
          record.updatedAt = new Date().toISOString();
          saveDb(db);
          return {
            ok: false,
            statusCode: 400,
            errorCode: 'PAYMENT_NOT_CAPTURED',
            error: `Payment status is ${gwStatus} at Razorpay. Premium was NOT activated.`,
          };
        }
        if (fetchRes.data.method) {
          paymentMethod = String(fetchRes.data.method);
        }
      }
    } catch {
      // Cryptographic HMAC signature already matched; webhook will reconcile if transient fetch error occurred.
    }
  }

  // 3. Idempotent activation
  const activated = activatePremiumRecordIdempotently(record, {
    razorpayPaymentId: paymentId,
    paymentMethod,
    verificationSource: 'razorpay_checkout_verify',
    nowMs: params.nowMs,
  });

  // 4. Bind or issue secure HttpOnly entitlement session
  let entitlementToken: string | undefined;
  if (params.existingSessionToken) {
    const updated = updatePremiumSessionBinding(params.existingSessionToken, {
      entitlementId: record.entitlementId || record.customerId,
      customerEmail: record.customerEmail,
      subscriptionId: record.id,
    });
    if (updated) {
      entitlementToken = params.existingSessionToken;
    }
  }
  if (!entitlementToken) {
    const issued = issuePremiumSession({
      entitlementId: record.entitlementId || record.customerId,
      customerEmail: record.customerEmail,
      subscriptionId: record.id,
      userAgent: params.userAgent,
      nowMs: params.nowMs,
    });
    entitlementToken = issued.token;
  }

  const entitlement = toEntitlementSummaryFromRecord(activated.record, params.nowMs ?? Date.now());

  return {
    ok: true,
    statusCode: 200,
    alreadyVerified: activated.alreadyActivated,
    entitlementToken,
    entitlement,
    subscription: activated.record,
  };
}

// ============================================================================
// RAZORPAY PREMIUM WEBHOOK (VERIFIED HMAC + IDEMPOTENT + SEPARATED FROM DOOR ORDERS)
// ============================================================================

export function isWindowCutPremiumWebhookPayload(parsedBody: any): boolean {
  const paymentNotes = parsedBody?.payload?.payment?.entity?.notes || {};
  const orderNotes = parsedBody?.payload?.order?.entity?.notes || {};
  const subNotes = parsedBody?.payload?.subscription?.entity?.notes || {};
  if (
    paymentNotes?.flow === PREMIUM_FLOW_MARKER ||
    orderNotes?.flow === PREMIUM_FLOW_MARKER ||
    subNotes?.flow === PREMIUM_FLOW_MARKER
  ) {
    return true;
  }
  const orderId = String(
    parsedBody?.payload?.payment?.entity?.order_id ||
      parsedBody?.payload?.order?.entity?.id ||
      ''
  ).trim();
  const paymentId = String(
    parsedBody?.payload?.payment?.entity?.id ||
      parsedBody?.payload?.refund?.entity?.payment_id ||
      ''
  ).trim();

  const db = getDb();
  const subs = Array.isArray(db.premiumSubscriptions) ? db.premiumSubscriptions : [];
  return subs.some(
    (s) =>
      s.platform === 'razorpay_premium' &&
      ((orderId && s.razorpayOrderId === orderId) ||
        (paymentId && s.razorpayPaymentId === paymentId))
  );
}

export function processRazorpayPremiumWebhook(params: {
  rawBody: Buffer | string;
  parsedBody: any;
  signatureHeader: string;
  eventIdHeader?: string;
  overrideWebhookSecret?: string;
  nowMs?: number;
}) {
  const mode = getActiveRazorpayMode();
  const webhookSecret =
    params.overrideWebhookSecret ||
    getRazorpayCredentials(mode).webhookSecret ||
    String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();

  if (!webhookSecret) {
    return {
      ok: false,
      statusCode: 424,
      errorCode: 'WEBHOOK_SECRET_NOT_CONFIGURED',
      error: 'RAZORPAY_WEBHOOK_SECRET is not configured on the server.',
    };
  }

  if (
    !verifyRazorpayWebhookSignature({
      rawBody: params.rawBody,
      signatureHeader: params.signatureHeader,
      webhookSecret,
    })
  ) {
    return {
      ok: false,
      statusCode: 400,
      errorCode: 'INVALID_WEBHOOK_SIGNATURE',
      error: 'Invalid X-Razorpay-Signature header.',
    };
  }

  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const eventType = String(params.parsedBody?.event || '').trim();
  const paymentEntity = params.parsedBody?.payload?.payment?.entity || {};
  const orderEntity = params.parsedBody?.payload?.order?.entity || {};
  const refundEntity = params.parsedBody?.payload?.refund?.entity || {};
  const subscriptionEntity = params.parsedBody?.payload?.subscription?.entity || {};

  const razorpayOrderId = String(paymentEntity.order_id || orderEntity.id || '').trim();
  const razorpayPaymentId = String(paymentEntity.id || refundEntity.payment_id || '').trim();
  const razorpaySubId = String(subscriptionEntity.id || '').trim();

  const dedupKey =
    (params.eventIdHeader && String(params.eventIdHeader).trim()) ||
    `prm:${eventType}:${razorpayOrderId || razorpaySubId || 'no_order'}:${razorpayPaymentId || 'no_pay'}:${params.parsedBody?.created_at || ''}`;

  const db = getDb();
  if (!Array.isArray(db.premiumWebhookEvents)) db.premiumWebhookEvents = [];
  if (!Array.isArray(db.premiumSubscriptions)) db.premiumSubscriptions = [];

  const alreadyProcessed = db.premiumWebhookEvents.find((ev) => ev.eventId === dedupKey);
  if (alreadyProcessed) {
    return {
      ok: true,
      statusCode: 200,
      duplicate: true,
      eventType,
      eventId: dedupKey,
    };
  }

  let matched = razorpayOrderId
    ? db.premiumSubscriptions.find(
        (s) => s.platform === 'razorpay_premium' && s.razorpayOrderId === razorpayOrderId
      )
    : undefined;
  if (!matched && razorpayPaymentId) {
    matched = db.premiumSubscriptions.find(
      (s) => s.platform === 'razorpay_premium' && s.razorpayPaymentId === razorpayPaymentId
    );
  }
  if (!matched && razorpaySubId) {
    matched = db.premiumSubscriptions.find(
      (s) => s.platform === 'razorpay_premium' && s.orderId === razorpaySubId
    );
  }

  if (matched) {
    if (eventType === 'payment.captured' || eventType === 'order.paid' || eventType === 'subscription.charged') {
      const expectedPaise = Math.round(Number(matched.priceInr) * 100);
      const gwAmount = Number(paymentEntity.amount ?? orderEntity.amount_paid ?? expectedPaise);
      if (gwAmount === expectedPaise) {
        activatePremiumRecordIdempotently(matched, {
          razorpayPaymentId: razorpayPaymentId || matched.razorpayPaymentId || `wh_${nowMs}`,
          paymentMethod: paymentEntity.method ? String(paymentEntity.method) : matched.paymentMethod,
          viaWebhook: true,
          verificationSource: 'razorpay_webhook',
          nowMs,
        });
      }
    } else if (eventType === 'payment.failed') {
      if (matched.status !== 'active') {
        matched.paymentStatus = 'failed';
        matched.razorpayPaymentId = razorpayPaymentId || matched.razorpayPaymentId;
        matched.webhookVerified = true;
        matched.updatedAt = nowIso;
      }
    } else if (eventType === 'refund.created' || eventType === 'refund.processed') {
      matched.status = 'refunded';
      matched.paymentStatus = 'refunded';
      matched.autoRenewing = false;
      matched.revokedAt = nowIso;
      matched.cancelReason = 'Payment refunded via Razorpay';
      matched.webhookVerified = true;
      matched.updatedAt = nowIso;
    } else if (
      eventType === 'subscription.cancelled' ||
      eventType === 'subscription.halted' ||
      eventType === 'subscription.completed'
    ) {
      matched.autoRenewing = false;
      matched.status = Number(matched.expiryTimeMillis || 0) > nowMs ? 'cancelled' : 'expired';
      matched.cancelReason = `Razorpay event: ${eventType}`;
      matched.webhookVerified = true;
      matched.updatedAt = nowIso;
    }
  }

  db.premiumWebhookEvents.unshift({
    id: `pwh-${nowMs}-${crypto.randomBytes(4).toString('hex')}`,
    eventId: dedupKey,
    eventType,
    razorpayOrderId: razorpayOrderId || undefined,
    razorpayPaymentId: razorpayPaymentId || undefined,
    mode: matched?.razorpayMode || mode,
    processedAt: nowIso,
  });
  if (db.premiumWebhookEvents.length > 1000) {
    db.premiumWebhookEvents = db.premiumWebhookEvents.slice(0, 1000);
  }
  saveDb(db);

  return {
    ok: true,
    statusCode: 200,
    duplicate: false,
    eventType,
    eventId: dedupKey,
    subscriptionUpdated: Boolean(matched),
    subscriptionStatus: matched?.status,
  };
}

// ============================================================================
// SAFE NO-OTP PREMIUM RESTORATION (REQUIRES VERIFIED EMAIL + PAYMENT/ORDER ID)
// ============================================================================

export async function restoreRazorpayPremiumEntitlement(params: {
  customerEmail: string;
  paymentOrOrderId: string;
  ipKey: string;
  userAgent?: string;
  transport?: RazorpayTransportFn;
  nowMs?: number;
}) {
  const nowMs = params.nowMs ?? Date.now();
  const rl = checkRestoreRateLimit(params.ipKey || 'unknown', nowMs);
  if (!rl.allowed) {
    return {
      ok: false,
      statusCode: 429,
      errorCode: 'RESTORE_RATE_LIMITED',
      error: `Too many restore attempts. Please wait ${rl.retryAfterSeconds} seconds before trying again.`,
    };
  }

  const email = normalizeEmail(params.customerEmail);
  const reference = String(params.paymentOrOrderId || '').trim();

  // NEVER allow restoring by unverified email alone or payment ID alone!
  if (!isValidEmail(email)) {
    return {
      ok: false,
      statusCode: 400,
      errorCode: 'EMAIL_REQUIRED',
      error: 'Enter the email address used during your Premium purchase.',
    };
  }
  if (!reference || reference.length < 8) {
    return {
      ok: false,
      statusCode: 400,
      errorCode: 'PAYMENT_REFERENCE_REQUIRED',
      error:
        'Enter your verified Razorpay Payment ID (pay_...), Order ID (order_...), or Admin Grant Reference alongside your email to restore Premium safely.',
    };
  }

  refreshExpiredPremiumSubscriptions(nowMs);
  const db = getDb();
  if (!Array.isArray(db.premiumSubscriptions)) db.premiumSubscriptions = [];

  // 1. Check verified backend subscription records matching BOTH email AND payment/order/grant ID
  let matched = db.premiumSubscriptions.find((sub) => {
    if (normalizeEmail(sub.customerEmail) !== email) return false;
    const isVerifiedSource =
      (sub.platform === 'razorpay_premium' && sub.razorpaySignatureVerified) ||
      sub.platform === 'admin_manual';
    if (!isVerifiedSource) return false;
    return (
      sub.razorpayPaymentId === reference ||
      sub.razorpayOrderId === reference ||
      sub.orderId === reference ||
      sub.id === reference
    );
  });

  // 2. Fallback: If not present in local DB and reference is a Razorpay Payment ID (pay_*),
  // verify live against Razorpay API checking captured status + email + windowcut_premium flow note!
  if (!matched && reference.startsWith('pay_')) {
    const mode = getActiveRazorpayMode();
    const creds = getRazorpayCredentials(mode);
    const transportFn = params.transport || (creds.configured ? defaultRazorpayTransport : undefined);

    if (transportFn && (creds.configured || params.transport)) {
      try {
        const res = await transportFn({
          method: 'GET',
          path: `/payments/${encodeURIComponent(reference)}`,
          keyId: creds.keyId || 'rzp_test_restore',
          keySecret: creds.keySecret || 'restore_secret',
        });

        if (res.ok && res.data) {
          const gwStatus = String(res.data.status || '').toLowerCase();
          const gwNotes = res.data.notes || {};
          const gwEmail = normalizeEmail(res.data.email || gwNotes.customerEmail);
          const gwFlow = String(gwNotes.flow || '');
          const gwPlanId = String(gwNotes.planId || '').trim();
          const gwAmountPaise = Number(res.data.amount || 0);
          const gwCreatedMs = Number(res.data.created_at) ? Number(res.data.created_at) * 1000 : nowMs;

          // Must strictly be a captured WindowCut Pro Premium payment matching this exact email!
          if (gwStatus === 'captured' && gwFlow === PREMIUM_FLOW_MARKER && gwEmail === email) {
            const plans = getPremiumPlans(true);
            const plan =
              plans.find((p) => p.productId === gwPlanId) ||
              plans.find((p) => Math.round(p.priceInr * 100) === gwAmountPaise);

            if (plan) {
              const durationDays = Math.max(1, Number(gwNotes.durationDays) || plan.durationDays);
              const expiryMs = gwCreatedMs + durationDays * 24 * 60 * 60 * 1000;
              const isStillValid = expiryMs > nowMs;
              const nowIso = new Date(nowMs).toISOString();
              const entitlementId =
                String(gwNotes.entitlementId || '').trim() ||
                `ent_${crypto.randomBytes(8).toString('hex')}`;

              const recovered: PremiumSubscriptionRecord = {
                id: `prm-${nowMs}-${crypto.randomBytes(5).toString('hex')}`,
                customerId: entitlementId,
                entitlementId,
                customerMobile: '',
                customerName: email.split('@')[0] || 'WindowCut Pro User',
                customerEmail: email,
                productId: plan.productId,
                planName: plan.name,
                priceInr: Math.round(gwAmountPaise / 100),
                durationDays,
                billingCycle: plan.billingCycle,
                platform: 'razorpay_premium',
                packageName: process.env.GOOGLE_PLAY_PACKAGE_NAME || 'com.doorstudio.ai',
                purchaseTokenHash: sha256Hex(`rzp_payment:${reference}`),
                purchaseTokenMasked: maskReference(reference),
                orderId: String(res.data.order_id || ''),
                razorpayOrderId: String(res.data.order_id || ''),
                razorpayPaymentId: reference,
                razorpayMode: mode,
                paymentStatus: 'captured',
                paymentMethod: res.data.method ? String(res.data.method) : undefined,
                razorpaySignatureVerified: true,
                webhookVerified: false,
                status: isStillValid ? 'active' : 'expired',
                autoRenewing: false,
                acknowledged: true,
                startDate: new Date(gwCreatedMs).toISOString(),
                startTimeMillis: gwCreatedMs,
                expiryTimeMillis: expiryMs,
                expiryDate: new Date(expiryMs).toISOString(),
                verificationSource: 'razorpay_api_restore',
                lastVerifiedAt: nowIso,
                createdAt: nowIso,
                updatedAt: nowIso,
              };

              db.premiumSubscriptions.unshift(recovered);
              saveDb(db);
              matched = recovered;
            }
          }
        }
      } catch {
        // Fall through to not found error
      }
    }
  }

  if (!matched) {
    return {
      ok: false,
      statusCode: 404,
      errorCode: 'VERIFIED_PURCHASE_NOT_FOUND',
      entitlement: createFreePremiumEntitlement('none'),
      error:
        'No verified Premium purchase matched that email and Payment/Order ID combination. Please double-check your Razorpay receipt email and Payment ID (pay_...) or Order ID (order_...).',
    };
  }

  const entitlement = toEntitlementSummaryFromRecord(matched, nowMs);
  if (!entitlement.isPremium) {
    return {
      ok: false,
      statusCode: 200,
      errorCode: 'SUBSCRIPTION_NOT_ACTIVE',
      entitlement,
      error:
        matched.status === 'expired'
          ? `This Premium purchase expired on ${new Date(matched.expiryDate).toLocaleDateString('en-IN')}. Please renew to restore ad-free access.`
          : `This Premium subscription is currently ${matched.status} and cannot be restored.`,
    };
  }

  // Verified active Premium found -> issue fresh secure HttpOnly session cookie + in-memory token
  const issued = issuePremiumSession({
    entitlementId: matched.entitlementId || matched.customerId,
    customerEmail: matched.customerEmail,
    subscriptionId: matched.id,
    userAgent: params.userAgent,
    nowMs,
  });

  return {
    ok: true,
    statusCode: 200,
    entitlementToken: issued.token,
    entitlement,
    message: `Premium access restored (${matched.planName}, active until ${new Date(matched.expiryDate).toLocaleDateString('en-IN')}).`,
  };
}

// ============================================================================
// GOOGLE PLAY EXTERNAL TRANSACTION REPORTING HOOK (24-HOUR PLAY COMPLIANCE)
// ============================================================================

export function recordExternalTransactionToken(params: {
  subscriptionId: string;
  externalTransactionToken: string;
}) {
  const token = String(params.externalTransactionToken || '').trim().slice(0, 240);
  if (!token) {
    return { ok: false, statusCode: 400, error: 'externalTransactionToken is required.' };
  }
  const db = getDb();
  const sub = (db.premiumSubscriptions || []).find(
    (s) => s.id === params.subscriptionId || s.razorpayOrderId === params.subscriptionId
  );
  if (!sub) {
    return { ok: false, statusCode: 404, error: 'Subscription record not found.' };
  }
  sub.externalTransactionToken = token;
  sub.externalTransactionReportStatus = 'pending_report';
  sub.updatedAt = new Date().toISOString();
  saveDb(db);
  return {
    ok: true,
    statusCode: 200,
    subscriptionId: sub.id,
    externalTransactionReportStatus: sub.externalTransactionReportStatus,
    message:
      'External transaction token stored for Google Play External Transactions API reporting within 24 hours.',
  };
}

// ============================================================================
// ADMIN PANEL: PLANS, COMPLIANCE, SEARCH, MANUAL GRANT & REVOKE (AUDIT LOGGED)
// ============================================================================

function appendAdminAuditLog(action: string, details: string, adminActor = 'Admin'): void {
  const db = getDb();
  if (!Array.isArray(db.auditLogs)) db.auditLogs = [];
  db.auditLogs.unshift({
    id: `audit-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
    action,
    details,
    actor: adminActor,
  } as any);
  if (db.auditLogs.length > 500) {
    db.auditLogs = db.auditLogs.slice(0, 500);
  }
}

export function getAdminPremiumOverview(filters?: {
  status?: string;
  platform?: string;
  productId?: string;
  search?: string;
}) {
  const nowMs = Date.now();
  refreshExpiredPremiumSubscriptions(nowMs);

  const db = getDb();
  const allSubs = [...(db.premiumSubscriptions || [])].sort(
    (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
  );

  const statusFilter = String(filters?.status || 'all').trim().toLowerCase();
  const platformFilter = String(filters?.platform || 'all').trim().toLowerCase();
  const productFilter = String(filters?.productId || 'all').trim();
  const search = String(filters?.search || '').trim().toLowerCase();

  const filtered = allSubs.filter((sub) => {
    if (statusFilter && statusFilter !== 'all' && sub.status !== statusFilter) return false;
    if (platformFilter && platformFilter !== 'all' && sub.platform !== platformFilter) return false;
    if (productFilter && productFilter !== 'all' && sub.productId !== productFilter) return false;
    if (search) {
      const hay = [
        sub.id,
        sub.customerName,
        sub.customerEmail || '',
        sub.customerMobile || '',
        sub.orderId || '',
        sub.razorpayOrderId || '',
        sub.razorpayPaymentId || '',
        sub.productId,
        sub.planName,
        sub.platform,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const isEntitledNow = (s: PremiumSubscriptionRecord) =>
    (s.status === 'active' || s.status === 'cancelled') && Number(s.expiryTimeMillis || 0) > nowMs;

  const activeList = allSubs.filter(isEntitledNow);
  const razorpayCaptured = allSubs.filter(
    (s) => s.platform === 'razorpay_premium' && s.paymentStatus === 'captured'
  );

  const stats: PremiumSubscriptionStats = {
    activePremiumCustomers: activeList.length,
    activeAutoRenewingCount: activeList.filter((s) => s.status === 'active' && s.autoRenewing).length,
    cancelledActiveCount: activeList.filter((s) => s.status === 'cancelled').length,
    cancelledActiveUntilExpiry: activeList.filter((s) => s.status === 'cancelled').length,
    expiredSubscriptions: allSubs.filter((s) => s.status === 'expired').length,
    pendingSubscriptions: allSubs.filter((s) => s.status === 'pending').length,
    refundedOrRevokedSubscriptions: allSubs.filter(
      (s) => s.status === 'refunded' || s.status === 'revoked'
    ).length,
    monthlyActiveCount: activeList.filter((s) => s.billingCycle === 'monthly').length,
    yearlyActiveCount: activeList.filter((s) => s.billingCycle === 'yearly').length,
    monthlyTotalCount: allSubs.filter((s) => s.billingCycle === 'monthly').length,
    yearlyTotalCount: allSubs.filter((s) => s.billingCycle === 'yearly').length,
    razorpayActiveCount: activeList.filter((s) => s.platform === 'razorpay_premium').length,
    googlePlayActiveCount: activeList.filter((s) => s.platform === 'android_google_play').length,
    manualGrantActiveCount: activeList.filter((s) => s.platform === 'admin_manual').length,
    razorpayRevenueInr: razorpayCaptured.reduce((acc, s) => acc + (Number(s.priceInr) || 0), 0),
    totalRecords: allSubs.length,
  };

  return {
    plans: getPremiumPlans(true),
    billingCompliance: getBillingComplianceSettings(),
    razorpayPremium: getRazorpayPremiumPublicStatus(),
    stats,
    subscriptions: filtered,
  };
}

export function updateAdminPremiumPlans(
  rawPlans: unknown,
  adminActor = 'Admin'
): { ok: boolean; statusCode: number; plans?: PremiumPlanDefinition[]; error?: string } {
  if (!Array.isArray(rawPlans) || rawPlans.length === 0) {
    return { ok: false, statusCode: 400, error: 'At least one Premium plan must be provided.' };
  }

  const sanitized: PremiumPlanDefinition[] = [];
  const seenIds = new Set<string>();

  for (const item of rawPlans) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Partial<PremiumPlanDefinition>;
    const productId = String(p.productId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
    const name = String(p.name || '').trim().slice(0, 80);
    const priceInr = Math.round(Number(p.priceInr));
    const durationDays = Math.round(Number(p.durationDays));

    if (!productId || !name) {
      return { ok: false, statusCode: 400, error: 'Every plan must have a valid productId and name.' };
    }
    if (seenIds.has(productId)) {
      return { ok: false, statusCode: 400, error: `Duplicate plan ID: ${productId}` };
    }
    seenIds.add(productId);

    if (!Number.isFinite(priceInr) || priceInr < 1 || priceInr > 100000) {
      return { ok: false, statusCode: 400, error: `Invalid price for ${name} (must be ₹1 – ₹1,00,000).` };
    }
    if (!Number.isFinite(durationDays) || durationDays < 1 || durationDays > 3650) {
      return { ok: false, statusCode: 400, error: `Invalid duration for ${name} (must be 1 – 3650 days).` };
    }

    const billingCycle: 'monthly' | 'yearly' =
      p.billingCycle === 'yearly' || durationDays >= 180 ? 'yearly' : 'monthly';

    sanitized.push({
      productId,
      name,
      priceInr,
      billingCycle,
      durationDays,
      billingLabel:
        String(p.billingLabel || '').trim().slice(0, 50) ||
        `₹${priceInr} / ${durationDays === 30 ? '30 days' : durationDays === 365 ? 'year' : `${durationDays} days`}`,
      savingsNote: p.savingsNote ? String(p.savingsNote).trim().slice(0, 100) : undefined,
      enabled: p.enabled !== false,
      benefits: Array.isArray(p.benefits)
        ? p.benefits.map((b) => String(b).trim().slice(0, 180)).filter(Boolean).slice(0, 8)
        : DEFAULT_PREMIUM_PLANS[0].benefits,
      renewalTerms:
        String(p.renewalTerms || '').trim().slice(0, 220) ||
        `One-time ${durationDays}-day Premium pass.`,
    });
  }

  if (sanitized.length === 0) {
    return { ok: false, statusCode: 400, error: 'No valid Premium plans found in payload.' };
  }

  const db = getDb();
  db.premiumPlans = sanitized;
  appendAdminAuditLog(
    'UPDATE_PREMIUM_PLANS',
    `Updated ${sanitized.length} Premium plan(s): ${sanitized
      .map((p) => `${p.productId}=₹${p.priceInr}/${p.durationDays}d(${p.enabled ? 'on' : 'off'})`)
      .join(', ')}`,
    adminActor
  );
  saveDb(db);

  return { ok: true, statusCode: 200, plans: getPremiumPlans(true) };
}

export function updateAdminBillingCompliance(
  updates: Partial<BillingComplianceSettings>,
  adminActor = 'Admin'
): { ok: boolean; statusCode: number; billingCompliance?: BillingComplianceSettings; error?: string } {
  const current = getBillingComplianceSettings();
  const enrolled =
    updates.googlePlayAlternativeBillingEnrolled !== undefined
      ? Boolean(updates.googlePlayAlternativeBillingEnrolled)
      : current.googlePlayAlternativeBillingEnrolled;

  if (updates.enableRazorpayInAndroidApp === true && !enrolled) {
    return {
      ok: false,
      statusCode: 400,
      error:
        'Cannot enable Razorpay inside the Android Play Store app until Google Play Alternative / User Choice Billing enrollment is confirmed.',
    };
  }

  const next: BillingComplianceSettings = {
    googlePlayBillingEnabled:
      updates.googlePlayBillingEnabled !== undefined
        ? Boolean(updates.googlePlayBillingEnabled)
        : current.googlePlayBillingEnabled,
    googlePlayAlternativeBillingEnrolled: enrolled,
    enableRazorpayInAndroidApp: enrolled
      ? updates.enableRazorpayInAndroidApp !== undefined
        ? Boolean(updates.enableRazorpayInAndroidApp)
        : current.enableRazorpayInAndroidApp
      : false,
    enableRazorpayOnWeb:
      updates.enableRazorpayOnWeb !== undefined
        ? Boolean(updates.enableRazorpayOnWeb)
        : current.enableRazorpayOnWeb,
    alternativeBillingMode: !enrolled
      ? 'google_play_only'
      : updates.alternativeBillingMode === 'alternative_billing_only' ||
        updates.alternativeBillingMode === 'user_choice_billing'
      ? updates.alternativeBillingMode
      : 'user_choice_billing',
    externalTransactionReportingRequired:
      updates.externalTransactionReportingRequired !== undefined
        ? Boolean(updates.externalTransactionReportingRequired)
        : current.externalTransactionReportingRequired,
    externalTransactionReportingWindowHours: Math.max(
      1,
      Math.min(
        72,
        Number(updates.externalTransactionReportingWindowHours) ||
          current.externalTransactionReportingWindowHours ||
          24
      )
    ),
    updatedAt: new Date().toISOString(),
  };

  const db = getDb();
  db.billingCompliance = next;
  appendAdminAuditLog(
    'UPDATE_BILLING_COMPLIANCE',
    `PlayBilling=${next.googlePlayBillingEnabled}, PlayAltEnrolled=${next.googlePlayAlternativeBillingEnrolled}, AndroidRazorpay=${next.enableRazorpayInAndroidApp}, WebRazorpay=${next.enableRazorpayOnWeb}, Mode=${next.alternativeBillingMode}`,
    adminActor
  );
  saveDb(db);

  return { ok: true, statusCode: 200, billingCompliance: next };
}

export function adminGrantPremiumAccess(
  params: {
    customerEmail: string;
    customerName?: string;
    planId?: string;
    durationDays?: number;
    reason: string;
  },
  adminActor = 'Admin'
): {
  ok: boolean;
  statusCode: number;
  subscription?: PremiumSubscriptionRecord;
  grantReferenceId?: string;
  error?: string;
} {
  const email = normalizeEmail(params.customerEmail);
  const reason = String(params.reason || '').trim().slice(0, 240) || 'Admin manual Premium grant';
  if (!isValidEmail(email)) {
    return { ok: false, statusCode: 400, error: 'A valid customer email is required for manual Premium grant.' };
  }

  const plans = getPremiumPlans(true);
  const selectedPlan =
    plans.find((p) => p.productId === params.planId) || plans[0] || DEFAULT_PREMIUM_PLANS[0];
  const durationDays = Math.max(
    1,
    Math.min(3650, Math.round(Number(params.durationDays) || selectedPlan.durationDays || 30))
  );

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const expiryMs = nowMs + durationDays * 24 * 60 * 60 * 1000;
  const expiryIso = new Date(expiryMs).toISOString();
  const grantRef = `WCP-GRANT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const entitlementId = `ent_${crypto.randomBytes(8).toString('hex')}`;

  const record: PremiumSubscriptionRecord = {
    id: grantRef,
    customerId: entitlementId,
    entitlementId,
    customerMobile: '',
    customerName: String(params.customerName || '').trim().slice(0, 80) || email.split('@')[0] || 'Manual Grant',
    customerEmail: email,
    productId: selectedPlan.productId,
    planName: `${selectedPlan.name} (Admin Grant)`,
    priceInr: 0,
    durationDays,
    billingCycle: durationDays >= 180 ? 'yearly' : 'monthly',
    platform: 'admin_manual',
    packageName: process.env.GOOGLE_PLAY_PACKAGE_NAME || 'com.doorstudio.ai',
    purchaseTokenHash: sha256Hex(`manual:${grantRef}`),
    purchaseTokenMasked: grantRef,
    orderId: grantRef,
    paymentStatus: 'manual_grant',
    razorpaySignatureVerified: false,
    status: 'active',
    autoRenewing: false,
    acknowledged: true,
    startDate: nowIso,
    startTimeMillis: nowMs,
    expiryTimeMillis: expiryMs,
    expiryDate: expiryIso,
    auditNote: reason,
    verificationSource: 'admin_manual',
    lastVerifiedAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const db = getDb();
  if (!Array.isArray(db.premiumSubscriptions)) db.premiumSubscriptions = [];
  db.premiumSubscriptions.unshift(record);
  appendAdminAuditLog(
    'ADMIN_GRANT_PREMIUM',
    `Granted ${durationDays}d Premium (${grantRef}) to ${email} — Reason: ${reason}`,
    adminActor
  );
  saveDb(db);

  return { ok: true, statusCode: 201, subscription: record, grantReferenceId: grantRef };
}

export function adminRevokePremiumAccess(
  params: { subscriptionId: string; reason: string },
  adminActor = 'Admin'
): { ok: boolean; statusCode: number; subscription?: PremiumSubscriptionRecord; error?: string } {
  const subId = String(params.subscriptionId || '').trim();
  const reason = String(params.reason || '').trim().slice(0, 240) || 'Revoked by Admin';
  if (!subId) {
    return { ok: false, statusCode: 400, error: 'subscriptionId is required.' };
  }

  const db = getDb();
  const sub = (db.premiumSubscriptions || []).find((s) => s.id === subId);
  if (!sub) {
    return { ok: false, statusCode: 404, error: 'Premium subscription record not found.' };
  }

  const nowIso = new Date().toISOString();
  sub.status = 'revoked';
  sub.autoRenewing = false;
  sub.revokedAt = nowIso;
  sub.cancelReason = reason;
  sub.auditNote = reason;
  sub.updatedAt = nowIso;

  // Revoke any active entitlement sessions bound directly to this subscription so ads resume immediately
  if (Array.isArray(db.premiumSessions)) {
    for (const sess of db.premiumSessions) {
      if (
        sess.subscriptionId === sub.id ||
        (sub.entitlementId && sess.entitlementId === sub.entitlementId)
      ) {
        sess.revoked = true;
      }
    }
  }

  appendAdminAuditLog(
    'ADMIN_REVOKE_PREMIUM',
    `Revoked Premium (${sub.id}, ${sub.customerEmail || sub.customerName}) — Reason: ${reason}`,
    adminActor
  );
  saveDb(db);

  return { ok: true, statusCode: 200, subscription: sub };
}
