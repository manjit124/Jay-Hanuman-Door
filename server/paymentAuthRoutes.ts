import crypto from 'crypto';
import type express from 'express';
import { getDb } from './db.ts';
import {
  createRazorpayOrderForCustomer,
  exportPaymentsToCsv,
  getAdminPaymentSettingsSummary,
  getPublicPaymentConfig,
  normalizeIndianMobile,
  processRazorpayWebhook,
  queryAdminPayments,
  recordClientFailureOrCancel,
  syncRazorpayTransactionStatus,
  updateAdminPaymentSettings,
  verifyCheckoutPayment,
  type PaymentCustomerRef,
  type PricingCalculators,
} from './razorpayService.ts';
import {
  isWindowCutPremiumWebhookPayload,
  processRazorpayPremiumWebhook,
} from './premiumSubscriptionService.ts';

function resolveGuestPaymentCustomer(req: express.Request): PaymentCustomerRef {
  const body = req.body || {};
  const deviceToken = String(
    req.headers['x-fabricator-token'] || body.deviceId || ''
  )
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);

  const guestId = deviceToken
    ? `guest_${deviceToken}`
    : `guest_${crypto.randomBytes(6).toString('hex')}`;

  const rawName = typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 80) : '';
  const rawMobile = normalizeIndianMobile(body.customerMobile);
  const rawEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim().toLowerCase().slice(0, 140) : '';
  const rawCity = typeof body.customerCity === 'string' ? body.customerCity.trim().slice(0, 80) : '';

  return {
    id: guestId,
    name: rawName || 'Workshop Customer',
    mobile: rawMobile,
    email: rawEmail || undefined,
    city: rawCity || undefined,
  };
}

/**
 * Registers physical business-order Razorpay payment routes & Admin payment management routes.
 * Completely separated from digital WindowCut Pro Premium subscriptions (see monetizationRoutes.ts).
 * All obsolete SMS OTP / APITXT authentication routes have been removed.
 */
export function registerPaymentRoutes(
  app: express.Express,
  deps: {
    verifyAdminToken: express.RequestHandler;
    isValidAdminToken: (token?: string) => boolean;
    calculators: PricingCalculators;
  }
): void {
  // ==========================================
  // 1. RAZORPAY PHYSICAL ORDER & QUOTATION PAYMENT ROUTES (NO OTP REQUIRED)
  // ==========================================

  app.get('/api/payments/config', (_req, res) => {
    res.json({
      success: true,
      ...getPublicPaymentConfig(),
    });
  });

  app.post('/api/payments/create-order', async (req, res) => {
    try {
      const customer = resolveGuestPaymentCustomer(req);
      // Note: Any req.body.amount is strictly ignored; server calculates price from authoritative DB/config
      const result = await createRazorpayOrderForCustomer({
        customer,
        body: {
          itemType: req.body?.itemType,
          packId: req.body?.packId,
          quoteId: req.body?.quoteId,
          calculationInput: req.body?.calculationInput,
          chaukhatInput: req.body?.chaukhatInput,
        },
        calculators: deps.calculators,
      });

      return res.status(result.statusCode).json({
        success: result.ok,
        ...result,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Failed to create Razorpay payment order.',
      });
    }
  });

  app.post('/api/payments/verify', async (req, res) => {
    try {
      const customer = resolveGuestPaymentCustomer(req);
      const result = await verifyCheckoutPayment({
        customer,
        razorpayOrderId: req.body?.razorpay_order_id,
        razorpayPaymentId: req.body?.razorpay_payment_id,
        razorpaySignature: req.body?.razorpay_signature,
      });
      return res.status(result.statusCode).json({
        success: result.ok,
        ...result,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Payment verification failed.',
      });
    }
  });

  app.post('/api/payments/mark-status', (req, res) => {
    const customer = resolveGuestPaymentCustomer(req);
    const result = recordClientFailureOrCancel({
      customer,
      razorpayOrderId: String(req.body?.razorpay_order_id || '').trim(),
      status: req.body?.status === 'failed' ? 'failed' : 'cancelled',
      reason: req.body?.reason,
      errorCode: req.body?.errorCode,
    });
    return res.status(result.statusCode).json({
      success: result.ok,
      ...result,
    });
  });

  app.get('/api/payments/my-history', (req, res) => {
    const deviceToken = String(req.headers['x-fabricator-token'] || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64);
    const db = getDb();
    const guestId = deviceToken ? `guest_${deviceToken}` : '';
    const payments = guestId
      ? (db.payments || [])
          .filter((p) => p.customerId === guestId)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      : [];

    return res.json({
      success: true,
      payments,
      quotes: [],
      orders: [],
    });
  });

  app.get('/api/payments/:transactionId/receipt', (req, res) => {
    const txKey = String(req.params.transactionId || '').trim();
    const db = getDb();
    const payment = (db.payments || []).find(
      (p) => p.transactionId === txKey || p.id === txKey || p.razorpayOrderId === txKey
    );
    if (!payment) {
      return res.status(404).json({ success: false, error: 'Payment receipt not found.' });
    }

    const adminHeader = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7).trim()
      : String(req.headers['x-admin-token'] || '').trim();
    const isAdmin = deps.isValidAdminToken(adminHeader);

    if (!isAdmin) {
      const deviceToken = String(req.headers['x-fabricator-token'] || '')
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 64);
      const guestId = deviceToken ? `guest_${deviceToken}` : '';
      if (!guestId || payment.customerId !== guestId) {
        return res.status(403).json({
          success: false,
          error: 'Not authorized to access this payment receipt.',
        });
      }
    }

    return res.json({
      success: true,
      payment,
      business: {
        name: db.settings?.businessName || 'WindowCut Pro',
        phone: '',
        whatsapp: '',
        email: db.settings?.email || 'support@windowcutpro.com',
        address: '',
      },
    });
  });

  // Razorpay Server-to-Server Webhook (verifies raw body HMAC-SHA256 signature)
  // Automatically routes WindowCut Pro Premium events to premiumSubscriptionService while
  // keeping physical door-order payments cleanly separated in db.payments.
  app.post('/api/payments/webhook', (req, res) => {
    try {
      const rawBody: Buffer | string = (req as any).rawBody || JSON.stringify(req.body || {});
      const signatureHeader = String(req.headers['x-razorpay-signature'] || '').trim();
      const eventIdHeader = String(req.headers['x-razorpay-event-id'] || '').trim();

      if (isWindowCutPremiumWebhookPayload(req.body)) {
        const premResult = processRazorpayPremiumWebhook({
          rawBody,
          parsedBody: req.body,
          signatureHeader,
          eventIdHeader: eventIdHeader || undefined,
        });
        return res.status(premResult.statusCode).json({
          received: premResult.ok,
          flow: 'windowcut_premium',
          ...premResult,
        });
      }

      const result = processRazorpayWebhook({
        rawBody,
        parsedBody: req.body,
        signatureHeader,
        eventIdHeader: eventIdHeader || undefined,
      });

      return res.status(result.statusCode).json({
        received: result.ok,
        flow: 'business_order',
        ...result,
      });
    } catch (err: any) {
      return res.status(500).json({
        received: false,
        error: err?.message || 'Webhook processing error.',
      });
    }
  });

  // ==========================================
  // 2. ADMIN PANEL PAYMENT MANAGEMENT & SETTINGS
  // ==========================================

  app.get('/api/admin/payments', deps.verifyAdminToken, (req, res) => {
    const result = queryAdminPayments({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      mode: typeof req.query.mode === 'string' ? req.query.mode : undefined,
    });
    return res.json({
      success: true,
      ...result,
    });
  });

  app.get('/api/admin/payments/export', deps.verifyAdminToken, (req, res) => {
    const result = queryAdminPayments({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      mode: typeof req.query.mode === 'string' ? req.query.mode : undefined,
    });
    const csv = exportPaymentsToCsv(result.payments);
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="windowcut-pro-payments-${dateStamp}.csv"`
    );
    return res.status(200).send(csv);
  });

  app.get('/api/admin/payments/:id/check-status', deps.verifyAdminToken, async (req, res) => {
    const result = await syncRazorpayTransactionStatus(String(req.params.id || ''));
    return res.status(result.statusCode).json({
      success: result.ok,
      ...result,
    });
  });

  app.get('/api/admin/payment-settings', deps.verifyAdminToken, (_req, res) => {
    return res.json({
      success: true,
      paymentSettings: getAdminPaymentSettingsSummary(),
    });
  });

  app.put('/api/admin/payment-settings', deps.verifyAdminToken, (req, res) => {
    const result = updateAdminPaymentSettings({
      mode: req.body?.mode,
      checkoutBrandName: req.body?.checkoutBrandName,
      checkoutDescription: req.body?.checkoutDescription,
      checkoutThemeColor: req.body?.checkoutThemeColor,
    });
    return res.status(result.statusCode).json({
      success: result.ok,
      error: result.error,
      paymentSettings: result.settings,
    });
  });
}
