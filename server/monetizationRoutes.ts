import type express from 'express';
import {
  getGooglePlayBillingServerStatus,
  getServerAdMobSettings,
  processGooglePlayRtdnNotification,
  restoreCustomerGooglePlayPurchases,
  updateServerAdMobSettings,
  verifyAndPersistGooglePlayPurchase,
} from './googlePlayBillingService.ts';
import {
  adminGrantPremiumAccess,
  adminRevokePremiumAccess,
  createRazorpayPremiumOrder,
  extractPremiumSessionToken,
  getAdminPremiumOverview,
  getBillingComplianceSettings,
  getPremiumPlans,
  getRazorpayPremiumPublicStatus,
  issuePremiumSession,
  processRazorpayPremiumWebhook,
  recordExternalTransactionToken,
  resolvePremiumEntitlementForRequest,
  restoreRazorpayPremiumEntitlement,
  setPremiumSessionCookie,
  updateAdminBillingCompliance,
  updateAdminPremiumPlans,
  verifyRazorpayPremiumPayment,
} from './premiumSubscriptionService.ts';
import type { CustomerAccount, PremiumPlanId } from '../src/types.ts';

function getClientIp(req: express.Request): string {
  return (
    String(req.headers['x-forwarded-for'] || '')
      .split(',')[0]
      .trim() ||
    req.ip ||
    req.socket?.remoteAddress ||
    'unknown'
  );
}

function buildSyntheticPlayCustomer(entitlementId: string, customerEmail?: string): CustomerAccount {
  const nowIso = new Date().toISOString();
  return {
    id: entitlementId,
    mobile: '',
    countryCode: '+91',
    name: customerEmail ? customerEmail.split('@')[0] : 'Android Play Subscriber',
    email: customerEmail || undefined,
    woodScanCredits: 0,
    subscriptionPlan: 'free',
    subscriptionStatus: 'none',
    subscriptionExpiryDate: null,
    verifiedAt: nowIso,
    lastLoginAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Registers all server-authoritative AdMob, Google Play Billing, and Razorpay Premium routes.
 * No SMS OTP login is required anywhere in the Free or Premium experience.
 */
export function registerMonetizationRoutes(
  app: express.Express,
  deps: {
    verifyAdminToken: express.RequestHandler;
  }
): void {
  // ============================================================================
  // 1. PUBLIC MONETIZATION CONFIG & AUTHORITATIVE ENTITLEMENT STATUS (NO OTP)
  // ============================================================================

  app.get('/api/monetization/config', (req, res) => {
    const adSettings = getServerAdMobSettings();
    const billingStatus = getGooglePlayBillingServerStatus();
    const { entitlement } = resolvePremiumEntitlementForRequest(req);

    return res.json({
      success: true,
      adSettings,
      entitlement,
      plans: getPremiumPlans(false),
      billingCompliance: getBillingComplianceSettings(),
      razorpayPremium: getRazorpayPremiumPublicStatus(),
      googlePlayPackageName: billingStatus.packageName,
      googlePlayVerificationConfigured: billingStatus.configured,
    });
  });

  app.get('/api/premium/plans', (_req, res) => {
    return res.json({
      success: true,
      plans: getPremiumPlans(false),
      billingCompliance: getBillingComplianceSettings(),
      razorpayPremium: getRazorpayPremiumPublicStatus(),
      googlePlayPackageName: getGooglePlayBillingServerStatus().packageName,
    });
  });

  app.get(['/api/subscriptions/status', '/api/premium/status'], (req, res) => {
    const resolved = resolvePremiumEntitlementForRequest(req);

    return res.json({
      success: true,
      authenticated: Boolean(resolved.session),
      entitlement: resolved.entitlement,
      history: resolved.history.slice(0, 15).map((s) => ({
        id: s.id,
        productId: s.productId,
        planName: s.planName,
        priceInr: s.priceInr,
        billingCycle: s.billingCycle,
        platform: s.platform,
        status: s.status,
        autoRenewing: s.autoRenewing,
        startDate: s.startDate || new Date(s.startTimeMillis).toISOString(),
        expiryDate: s.expiryDate,
        lastVerifiedAt: s.lastVerifiedAt,
        orderId: s.razorpayOrderId || s.orderId,
        paymentId: s.razorpayPaymentId,
        customerEmail: s.customerEmail,
      })),
    });
  });

  // ============================================================================
  // 2. RAZORPAY PREMIUM SUBSCRIPTION ROUTES (SERVER-SIDE VERIFIED, NO OTP)
  // ============================================================================

  app.post('/api/premium/razorpay/create-order', async (req, res) => {
    try {
      const resolved = resolvePremiumEntitlementForRequest(req);
      const rawPlatform = String(req.body?.clientPlatform || '').trim().toLowerCase();
      const normalizedPlatform =
        rawPlatform === 'android_play' ||
        rawPlatform === 'android_play_app' ||
        rawPlatform === 'android'
          ? 'android_play'
          : 'web';
      const result = await createRazorpayPremiumOrder({
        planId: String(req.body?.planId || req.body?.productId || '').trim(),
        customerEmail: String(req.body?.customerEmail || req.body?.email || '').trim(),
        customerName: typeof req.body?.customerName === 'string' ? req.body.customerName : undefined,
        clientPlatform: normalizedPlatform,
        externalTransactionToken:
          typeof req.body?.externalTransactionToken === 'string'
            ? req.body.externalTransactionToken
            : undefined,
        existingSession: resolved.session,
        userAgent: req.headers['user-agent'],
      });

      if (result.ok && result.entitlementToken) {
        setPremiumSessionCookie(res, result.entitlementToken);
      }

      return res.status(result.statusCode).json({
        success: result.ok,
        premiumToken: result.entitlementToken,
        ...result,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Unable to create Razorpay Premium order.',
      });
    }
  });

  app.post('/api/premium/razorpay/verify', async (req, res) => {
    try {
      const { token } = extractPremiumSessionToken(req);
      const result = await verifyRazorpayPremiumPayment({
        razorpayOrderId: String(req.body?.razorpay_order_id || '').trim(),
        razorpayPaymentId: String(req.body?.razorpay_payment_id || '').trim(),
        razorpaySignature: String(req.body?.razorpay_signature || '').trim(),
        existingSessionToken: token,
        userAgent: req.headers['user-agent'],
      });

      if (result.ok && result.entitlementToken) {
        setPremiumSessionCookie(res, result.entitlementToken);
      }

      return res.status(result.statusCode).json({
        success: result.ok,
        premiumToken: result.entitlementToken,
        ...result,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Unable to verify Razorpay Premium payment.',
      });
    }
  });

  // Dedicated Razorpay Webhook endpoint for WindowCut Pro Premium (HMAC-SHA256 verified)
  app.post('/api/premium/razorpay/webhook', (req, res) => {
    try {
      const rawBody: Buffer | string = (req as any).rawBody || JSON.stringify(req.body || {});
      const signatureHeader = String(req.headers['x-razorpay-signature'] || '').trim();
      const eventIdHeader = String(req.headers['x-razorpay-event-id'] || '').trim();

      const result = processRazorpayPremiumWebhook({
        rawBody,
        parsedBody: req.body,
        signatureHeader,
        eventIdHeader: eventIdHeader || undefined,
      });

      return res.status(result.statusCode).json({
        received: result.ok,
        ...result,
      });
    } catch (err: any) {
      return res.status(500).json({
        received: false,
        error: err?.message || 'Premium webhook processing error.',
      });
    }
  });

  // Safe No-OTP Restore Premium (verifies BOTH email + Razorpay Payment/Order ID or Grant ID)
  app.post('/api/premium/restore', async (req, res) => {
    try {
      const result = await restoreRazorpayPremiumEntitlement({
        customerEmail: String(req.body?.customerEmail || req.body?.email || '').trim(),
        paymentOrOrderId: String(
          req.body?.paymentOrOrderId ||
            req.body?.razorpay_payment_id ||
            req.body?.razorpay_order_id ||
            ''
        ).trim(),
        ipKey: getClientIp(req),
        userAgent: req.headers['user-agent'],
      });

      if (result.ok && result.entitlementToken) {
        setPremiumSessionCookie(res, result.entitlementToken);
      }

      return res.status(result.statusCode).json({
        success: result.ok,
        premiumToken: result.entitlementToken,
        ...result,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Unable to restore Premium access right now.',
      });
    }
  });

  // Modular Google Play External Transaction token storage hook (for Play Console 24h reporting)
  app.post('/api/premium/play/report-external-transaction', (req, res) => {
    const result = recordExternalTransactionToken({
      subscriptionId: String(req.body?.subscriptionId || req.body?.razorpayOrderId || '').trim(),
      externalTransactionToken: String(req.body?.externalTransactionToken || '').trim(),
    });
    return res.status(result.statusCode).json({
      success: result.ok,
      ...result,
    });
  });

  // ============================================================================
  // 3. GOOGLE PLAY BILLING VERIFY, RESTORE & RTDN WEBHOOK (NO OTP REQUIRED)
  // ============================================================================

  app.post('/api/subscriptions/google-play/verify', async (req, res) => {
    try {
      const productId = String(req.body?.productId || '').trim() as PremiumPlanId;
      const purchaseToken = String(req.body?.purchaseToken || '').trim();
      const packageName =
        typeof req.body?.packageName === 'string' ? req.body.packageName.trim() : undefined;

      const resolved = resolvePremiumEntitlementForRequest(req);
      let entitlementId = resolved.session?.entitlementId;
      let issuedToken: string | undefined;

      if (!entitlementId) {
        const issued = issuePremiumSession({ userAgent: req.headers['user-agent'] });
        entitlementId = issued.session.entitlementId;
        issuedToken = issued.token;
      }

      const syntheticCustomer = buildSyntheticPlayCustomer(
        entitlementId,
        resolved.session?.customerEmail
      );

      const result = await verifyAndPersistGooglePlayPurchase({
        customer: syntheticCustomer,
        productId,
        purchaseToken,
        packageName,
      });

      if (result.ok && issuedToken) {
        setPremiumSessionCookie(res, issuedToken);
      }

      return res.status(result.statusCode).json({
        success: result.ok,
        premiumToken: issuedToken,
        entitlementToken: issuedToken,
        ...result,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        errorCode: 'VERIFY_ERROR',
        error: err?.message || 'Unable to verify Google Play subscription right now.',
      });
    }
  });

  app.post('/api/subscriptions/google-play/restore', async (req, res) => {
    try {
      const purchases = Array.isArray(req.body?.purchases) ? req.body.purchases : [];
      const resolved = resolvePremiumEntitlementForRequest(req);
      let entitlementId = resolved.session?.entitlementId;
      let issuedToken: string | undefined;

      if (!entitlementId) {
        const issued = issuePremiumSession({ userAgent: req.headers['user-agent'] });
        entitlementId = issued.session.entitlementId;
        issuedToken = issued.token;
      }

      const syntheticCustomer = buildSyntheticPlayCustomer(
        entitlementId,
        resolved.session?.customerEmail
      );

      const result = await restoreCustomerGooglePlayPurchases({
        customer: syntheticCustomer,
        purchases,
      });

      // Also check if current session already has an active Razorpay or Manual entitlement
      const refreshed = resolvePremiumEntitlementForRequest(req);
      const effectiveEntitlement =
        result.entitlement?.isPremium ? result.entitlement : refreshed.entitlement;

      if (effectiveEntitlement?.isPremium && issuedToken) {
        setPremiumSessionCookie(res, issuedToken);
      }

      return res.status(result.statusCode).json({
        success: result.ok,
        premiumToken: effectiveEntitlement?.isPremium ? issuedToken : undefined,
        entitlementToken: effectiveEntitlement?.isPremium ? issuedToken : undefined,
        entitlement: effectiveEntitlement,
        message: effectiveEntitlement?.isPremium
          ? 'Premium subscription restored successfully.'
          : result.message,
        warnings: result.warnings,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Unable to restore Google Play purchases right now.',
      });
    }
  });

  app.post('/api/subscriptions/google-play/rtdn', async (req, res) => {
    try {
      const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;
      const headerToken =
        typeof req.headers['x-rtdn-token'] === 'string' ? req.headers['x-rtdn-token'] : undefined;

      const result = await processGooglePlayRtdnNotification({
        body: req.body,
        providedToken: queryToken || headerToken,
      });

      return res.status(result.statusCode).json({
        success: result.ok,
        ...result,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'RTDN processing error.',
      });
    }
  });

  // ============================================================================
  // 4. ADMIN PANEL: ADMOB, PREMIUM PLANS, COMPLIANCE, SUBSCRIPTIONS, GRANT/REVOKE
  // ============================================================================

  app.get('/api/admin/monetization', deps.verifyAdminToken, (req, res) => {
    const overview = getAdminPremiumOverview({
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      platform: typeof req.query.platform === 'string' ? req.query.platform : undefined,
      productId: typeof req.query.productId === 'string' ? req.query.productId : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });

    return res.json({
      success: true,
      adSettings: getServerAdMobSettings(),
      billingServerStatus: getGooglePlayBillingServerStatus(),
      ...overview,
    });
  });

  app.put('/api/admin/monetization/config', deps.verifyAdminToken, (req, res) => {
    try {
      const payload = req.body?.adSettings || req.body || {};
      const updated = updateServerAdMobSettings(payload);
      if (!updated.ok) {
        return res.status(updated.statusCode || 400).json({
          success: false,
          error: updated.error || 'Failed to save AdMob configuration.',
        });
      }
      return res.json({
        success: true,
        adSettings: updated.adSettings,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || 'Failed to save AdMob configuration.',
      });
    }
  });

  app.get('/api/admin/premium/overview', deps.verifyAdminToken, (req, res) => {
    const overview = getAdminPremiumOverview({
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      platform: typeof req.query.platform === 'string' ? req.query.platform : undefined,
      productId: typeof req.query.productId === 'string' ? req.query.productId : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    return res.json({
      success: true,
      billingServerStatus: getGooglePlayBillingServerStatus(),
      ...overview,
    });
  });

  app.put('/api/admin/premium/plans', deps.verifyAdminToken, (req, res) => {
    const result = updateAdminPremiumPlans(req.body?.plans);
    return res.status(result.statusCode).json({
      success: result.ok,
      ...result,
    });
  });

  app.put('/api/admin/premium/compliance', deps.verifyAdminToken, (req, res) => {
    const result = updateAdminBillingCompliance(req.body?.billingCompliance || req.body || {});
    return res.status(result.statusCode).json({
      success: result.ok,
      ...result,
    });
  });

  app.post('/api/admin/premium/grant', deps.verifyAdminToken, (req, res) => {
    const result = adminGrantPremiumAccess({
      customerEmail: String(req.body?.customerEmail || ''),
      customerName: typeof req.body?.customerName === 'string' ? req.body.customerName : undefined,
      planId: typeof req.body?.planId === 'string' ? req.body.planId : undefined,
      durationDays: req.body?.durationDays !== undefined ? Number(req.body.durationDays) : undefined,
      reason: String(req.body?.reason || ''),
    });
    return res.status(result.statusCode).json({
      success: result.ok,
      ...result,
    });
  });

  app.post('/api/admin/premium/revoke', deps.verifyAdminToken, (req, res) => {
    const result = adminRevokePremiumAccess({
      subscriptionId: String(req.body?.subscriptionId || ''),
      reason: String(req.body?.reason || ''),
    });
    return res.status(result.statusCode).json({
      success: result.ok,
      ...result,
    });
  });
}
