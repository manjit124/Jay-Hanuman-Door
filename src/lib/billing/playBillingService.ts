import { registerPlugin } from '@capacitor/core';
import {
  getAdminToken,
  getApiBaseUrl,
  getPremiumMemoryToken,
  setPremiumMemoryToken,
} from '../api.ts';
import { loadRazorpayCheckoutScript } from '../customerPaymentApi.ts';
import type {
  AdMobSettings,
  BillingComplianceSettings,
  GooglePlayBillingServerStatus,
  MonetizationPublicConfig,
  PremiumEntitlementSummary,
  PremiumPlanDefinition,
  PremiumPlanId,
  PremiumSubscriptionRecord,
  PremiumSubscriptionStats,
  RazorpayPremiumPublicStatus,
} from '../../types.ts';

// ============================================================================
// CAPACITOR NATIVE GOOGLE PLAY BILLING PLUGIN BRIDGE
// ============================================================================

export interface NativePlayProduct {
  productId: PremiumPlanId;
  title: string;
  description: string;
  offerToken?: string;
  basePlanId?: string;
  formattedPrice?: string;
  priceCurrencyCode?: string;
  priceAmountMicros?: number;
  billingPeriod?: string;
}

export interface NativePlayPurchase {
  productId: string;
  purchaseToken: string;
  orderId?: string;
  packageName: string;
  purchaseTime: number;
  autoRenewing: boolean;
  acknowledged: boolean;
  purchaseState: 'PURCHASED' | 'PENDING' | 'UNSPECIFIED';
}

interface PlayBillingCapacitorPlugin {
  queryProducts(options: { productIds: PremiumPlanId[] }): Promise<{ products: NativePlayProduct[] }>;
  purchaseSubscription(options: {
    productId: PremiumPlanId;
    obfuscatedAccountId?: string;
  }): Promise<NativePlayPurchase>;
  restorePurchases(): Promise<{ purchases: NativePlayPurchase[] }>;
  openManageSubscriptions(options: { productId?: string }): Promise<{ opened: boolean; url: string }>;
}

const NativePlayBilling = registerPlugin<PlayBillingCapacitorPlugin>('PlayBilling');

export const PREMIUM_PLANS: PremiumPlanDefinition[] = [
  {
    productId: 'JHD_ADFREE_MONTHLY',
    name: 'Monthly Ad-Free Premium',
    priceInr: 49,
    billingCycle: 'monthly',
    durationDays: 30,
    billingLabel: '₹49 / month',
    enabled: true,
    benefits: [
      '100% Ad-Free WindowCut Pro experience (zero banners, interstitials, or app-open ads)',
      'Uninterrupted sliding-window, Indian window & chaukhat cutting lists',
      'Instant entitlement restoration on any device with verified purchase ID',
    ],
    renewalTerms: 'Valid for 30 days. Non-auto-debit Razorpay pass or auto-renewing Google Play subscription.',
  },
  {
    productId: 'JHD_ADFREE_YEARLY',
    name: 'Yearly Ad-Free Premium',
    priceInr: 399,
    billingCycle: 'yearly',
    durationDays: 365,
    billingLabel: '₹399 / year',
    savingsNote: 'Save ₹189/year compared to monthly billing',
    enabled: true,
    benefits: [
      'Full year of 100% Ad-Free WindowCut Pro across all calculators',
      'Uninterrupted workshop cutting lists, glass sizes, and exports',
      'Priority purchase restoration via verified email + payment ID',
    ],
    renewalTerms: 'Valid for 365 days. Automatically reverts to Free with ads on expiry.',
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

export const DEFAULT_RAZORPAY_PREMIUM_STATUS: RazorpayPremiumPublicStatus = {
  configured: false,
  mode: 'test',
  keyId: '',
  webhookSecretSet: false,
  missingEnvVars: [],
};

export const FREE_ENTITLEMENT: PremiumEntitlementSummary = {
  subscriptionPlan: 'free',
  subscriptionStatus: 'none',
  subscriptionExpiryDate: null,
  isPremium: false,
  adsRemoved: false,
  status: 'none',
  productId: null,
  planName: null,
  priceInr: null,
  billingCycle: null,
  startDate: null,
  expiryTimeMillis: null,
  expiryDate: null,
  autoRenewing: false,
  lastVerifiedAt: null,
  customerEmail: null,
  paymentId: null,
  orderId: null,
  source: 'none',
};

export function isAndroidNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as any).Capacitor;
  if (!cap) return false;
  try {
    if (typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
      return typeof cap.getPlatform === 'function' ? cap.getPlatform() === 'android' : true;
    }
  } catch {}
  return false;
}

export function getCurrentClientPlatform(): 'android_play_app' | 'web_pwa' {
  return isAndroidNativeApp() ? 'android_play_app' : 'web_pwa';
}

function resolveUrl(path: string): string {
  const base = getApiBaseUrl();
  return base ? `${base}${path}` : path;
}

function buildPremiumHeaders(includeJson = true): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    Accept: 'application/json',
  };
  if (includeJson) headers['Content-Type'] = 'application/json';
  const token = getPremiumMemoryToken();
  if (token) {
    headers['X-Premium-Token'] = token;
  }
  return headers;
}

function buildAdminHeaders(includeJson = true): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    Accept: 'application/json',
  };
  if (includeJson) headers['Content-Type'] = 'application/json';
  const token = getAdminToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function parseJsonSafe(res: Response): Promise<any> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Unexpected response from server (HTTP ${res.status}).`);
  }
}

// ============================================================================
// SERVER-AUTHORITATIVE MONETIZATION & PREMIUM SUBSCRIPTION API CLIENT
// ============================================================================

export async function fetchMonetizationConfig(): Promise<MonetizationPublicConfig | null> {
  try {
    const res = await fetch(resolveUrl('/api/monetization/config'), {
      credentials: 'include',
      headers: buildPremiumHeaders(false),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data?.success) return null;
    return {
      adSettings: data.adSettings,
      entitlement: data.entitlement || FREE_ENTITLEMENT,
      plans: Array.isArray(data.plans) ? data.plans : PREMIUM_PLANS,
      googlePlayPackageName: data.googlePlayPackageName || 'com.doorstudio.ai',
      googlePlayVerificationConfigured: Boolean(data.googlePlayVerificationConfigured),
      billingCompliance: data.billingCompliance || DEFAULT_BILLING_COMPLIANCE,
      razorpayPremium: data.razorpayPremium || DEFAULT_RAZORPAY_PREMIUM_STATUS,
    };
  } catch {
    return null;
  }
}

export async function fetchSubscriptionStatus(): Promise<{
  authenticated: boolean;
  entitlement: PremiumEntitlementSummary;
  history: Array<{
    id: string;
    productId: PremiumPlanId;
    planName: string;
    priceInr: number;
    billingCycle: 'monthly' | 'yearly';
    status: string;
    autoRenewing: boolean;
    expiryDate: string;
    lastVerifiedAt: string;
    orderId?: string;
    paymentId?: string;
    platform?: string;
  }>;
}> {
  const res = await fetch(resolveUrl('/api/premium/status'), {
    credentials: 'include',
    headers: buildPremiumHeaders(false),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    return { authenticated: false, entitlement: FREE_ENTITLEMENT, history: [] };
  }
  return {
    authenticated: Boolean(data.entitlement?.isPremium),
    entitlement: data.entitlement || FREE_ENTITLEMENT,
    history: Array.isArray(data.history) ? data.history : [],
  };
}

// ============================================================================
// RAZORPAY PREMIUM SUBSCRIPTION CHECKOUT & VERIFIED RESTORATION
// ============================================================================

export interface RazorpayPremiumCheckoutResult {
  outcome: 'paid' | 'failed' | 'cancelled' | 'compliance_blocked' | 'config_required' | 'error';
  entitlement?: PremiumEntitlementSummary;
  paymentId?: string;
  orderId?: string;
  message: string;
  errorCode?: string;
  missingEnvVars?: string[];
}

export async function startRazorpayPremiumCheckout(params: {
  planId: PremiumPlanId;
  customerEmail: string;
  customerName?: string;
  externalTransactionToken?: string;
}): Promise<RazorpayPremiumCheckoutResult> {
  const clientPlatform = getCurrentClientPlatform();
  const orderRes = await fetch(resolveUrl('/api/premium/razorpay/create-order'), {
    method: 'POST',
    credentials: 'include',
    headers: buildPremiumHeaders(true),
    body: JSON.stringify({
      planId: params.planId,
      customerEmail: params.customerEmail.trim(),
      customerName: params.customerName?.trim() || undefined,
      clientPlatform,
      externalTransactionToken: params.externalTransactionToken,
    }),
  });
  const orderData = await parseJsonSafe(orderRes);

  if (!orderRes.ok || !orderData?.success || !orderData?.order) {
    if (orderData?.errorCode === 'PLAY_ALTERNATIVE_BILLING_NOT_ENROLLED') {
      return {
        outcome: 'compliance_blocked',
        errorCode: orderData.errorCode,
        message:
          orderData.error ||
          'Razorpay inside the Google Play Android app requires Google Play Alternative Billing enrollment in Play Console.',
      };
    }
    if (orderData?.errorCode === 'RAZORPAY_NOT_CONFIGURED') {
      return {
        outcome: 'config_required',
        errorCode: orderData.errorCode,
        missingEnvVars: orderData.missingEnvVars,
        message:
          orderData.error || 'Razorpay API keys are not configured on the backend server yet.',
      };
    }
    return {
      outcome: 'error',
      errorCode: orderData?.errorCode,
      message: orderData?.error || 'Could not initiate Razorpay Premium checkout.',
    };
  }

  const loaded = await loadRazorpayCheckoutScript();
  if (!loaded || !(window as any).Razorpay) {
    return {
      outcome: 'error',
      message: 'Could not load Razorpay Checkout script. Please check your internet connection.',
    };
  }

  const ord = orderData.order;

  return new Promise<RazorpayPremiumCheckoutResult>((resolve) => {
    let settled = false;

    const rzp = new (window as any).Razorpay({
      key: ord.keyId,
      amount: ord.amountPaise,
      currency: ord.currency,
      name: ord.brandName || 'WindowCut Pro Premium',
      description: `${ord.planName} (${ord.durationDays} days)`,
      order_id: ord.razorpayOrderId,
      prefill: {
        email: ord.customerEmail,
        name: ord.customerName || '',
      },
      notes: {
        flow: 'windowcut_premium',
        planId: ord.planId,
      },
      theme: {
        color: ord.themeColor || '#C89211',
      },
      modal: {
        ondismiss: () => {
          if (settled) return;
          settled = true;
          resolve({
            outcome: 'cancelled',
            orderId: ord.razorpayOrderId,
            message: 'Premium checkout was cancelled before completing payment.',
          });
        },
      },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        if (settled) return;
        settled = true;
        try {
          const verifyRes = await fetch(resolveUrl('/api/premium/razorpay/verify'), {
            method: 'POST',
            credentials: 'include',
            headers: buildPremiumHeaders(true),
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              customerEmail: ord.customerEmail,
              externalTransactionToken: params.externalTransactionToken,
            }),
          });
          const verified = await parseJsonSafe(verifyRes);
          if (verifyRes.ok && verified?.success && verified?.entitlement?.isPremium) {
            if (verified.premiumToken) {
              setPremiumMemoryToken(verified.premiumToken);
            }
            resolve({
              outcome: 'paid',
              entitlement: verified.entitlement,
              paymentId: response.razorpay_payment_id,
              orderId: response.razorpay_order_id,
              message:
                verified.message ||
                'Payment verified! WindowCut Pro Premium is active and all ads are removed.',
            });
          } else {
            resolve({
              outcome: 'failed',
              paymentId: response.razorpay_payment_id,
              orderId: response.razorpay_order_id,
              errorCode: verified?.errorCode,
              message:
                verified?.error ||
                'Backend payment verification failed. Premium was not activated.',
            });
          }
        } catch (err: any) {
          resolve({
            outcome: 'failed',
            paymentId: response.razorpay_payment_id,
            orderId: response.razorpay_order_id,
            message: err?.message || 'Could not reach server to verify your Premium payment.',
          });
        }
      },
    });

    rzp.on('payment.failed', (failRes: any) => {
      if (settled) return;
      settled = true;
      resolve({
        outcome: 'failed',
        orderId: ord.razorpayOrderId,
        errorCode: failRes?.error?.code || 'PAYMENT_FAILED',
        message: failRes?.error?.description || 'Razorpay payment failed. Please try again.',
      });
    });

    rzp.open();
  });
}

/**
 * Safe, OTP-free Premium restoration: requires BOTH the customer's email AND
 * a verified Razorpay Payment ID (`pay_...`), Order ID (`order_...`), or Admin Grant ID (`GRANT-...`).
 */
export async function restoreRazorpayPremium(params: {
  customerEmail: string;
  paymentOrOrderId: string;
}): Promise<{
  ok: boolean;
  entitlement: PremiumEntitlementSummary;
  message: string;
  errorCode?: string;
}> {
  const res = await fetch(resolveUrl('/api/premium/restore'), {
    method: 'POST',
    credentials: 'include',
    headers: buildPremiumHeaders(true),
    body: JSON.stringify({
      customerEmail: params.customerEmail.trim(),
      paymentOrOrderId: params.paymentOrOrderId.trim(),
    }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    return {
      ok: false,
      entitlement: data?.entitlement || FREE_ENTITLEMENT,
      errorCode: data?.errorCode,
      message: data?.error || 'Could not verify and restore Premium access.',
    };
  }
  if (data.premiumToken) {
    setPremiumMemoryToken(data.premiumToken);
  }
  return {
    ok: true,
    entitlement: data.entitlement || FREE_ENTITLEMENT,
    message: data.message || 'Premium subscription restored successfully.',
  };
}

// ============================================================================
// GOOGLE PLAY BILLING (NATIVE ANDROID — NO OTP REQUIRED)
// ============================================================================

export async function queryNativePlayProducts(): Promise<NativePlayProduct[]> {
  if (!isAndroidNativeApp()) return [];
  try {
    const res = await NativePlayBilling.queryProducts({
      productIds: ['JHD_ADFREE_MONTHLY', 'JHD_ADFREE_YEARLY'],
    });
    return Array.isArray(res?.products) ? res.products : [];
  } catch {
    return [];
  }
}

export async function purchaseGooglePlaySubscription(params: {
  productId: PremiumPlanId;
  customerEmail?: string;
}): Promise<{
  ok: boolean;
  entitlement?: PremiumEntitlementSummary;
  errorCode?: string;
  error?: string;
}> {
  if (!isAndroidNativeApp()) {
    return {
      ok: false,
      errorCode: 'ANDROID_GOOGLE_PLAY_REQUIRED',
      error:
        'Google Play Billing is only available inside the WindowCut Pro Android app. On web, please use Razorpay Premium checkout.',
    };
  }

  let nativePurchase: NativePlayPurchase;
  try {
    nativePurchase = await NativePlayBilling.purchaseSubscription({
      productId: params.productId,
    });
  } catch (err: any) {
    const code = String(err?.code || 'GOOGLE_PLAY_PURCHASE_FAILED');
    const msg =
      code === 'USER_CANCELED'
        ? 'Google Play checkout was cancelled.'
        : err?.message || 'Google Play checkout could not be completed.';
    return { ok: false, errorCode: code, error: msg };
  }

  if (!nativePurchase?.purchaseToken) {
    return {
      ok: false,
      errorCode: 'MISSING_PURCHASE_TOKEN',
      error: 'Google Play did not return a purchase token to verify.',
    };
  }

  const verifyRes = await fetch(resolveUrl('/api/subscriptions/google-play/verify'), {
    method: 'POST',
    credentials: 'include',
    headers: buildPremiumHeaders(true),
    body: JSON.stringify({
      productId: nativePurchase.productId || params.productId,
      purchaseToken: nativePurchase.purchaseToken,
      packageName: nativePurchase.packageName || 'com.doorstudio.ai',
      customerEmail: params.customerEmail?.trim() || undefined,
    }),
  });

  const data = await parseJsonSafe(verifyRes);
  if (!verifyRes.ok || !data?.success) {
    return {
      ok: false,
      errorCode: data?.errorCode || 'VERIFICATION_FAILED',
      error: data?.error || 'Server verification of Google Play subscription failed.',
    };
  }

  if (data.premiumToken) {
    setPremiumMemoryToken(data.premiumToken);
  }

  return {
    ok: true,
    entitlement: data.entitlement,
  };
}

export async function restoreGooglePlayPurchases(): Promise<{
  ok: boolean;
  entitlement: PremiumEntitlementSummary;
  message: string;
  warnings: string[];
}> {
  let nativePurchases: NativePlayPurchase[] = [];
  if (isAndroidNativeApp()) {
    try {
      const nativeResult = await NativePlayBilling.restorePurchases();
      if (Array.isArray(nativeResult?.purchases)) {
        nativePurchases = nativeResult.purchases;
      }
    } catch {
      // Fall through to server session restore check
    }
  }

  const res = await fetch(resolveUrl('/api/subscriptions/google-play/restore'), {
    method: 'POST',
    credentials: 'include',
    headers: buildPremiumHeaders(true),
    body: JSON.stringify({
      purchases: nativePurchases.map((p) => ({
        productId: p.productId,
        purchaseToken: p.purchaseToken,
        packageName: p.packageName,
      })),
    }),
  });

  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    return {
      ok: false,
      entitlement: FREE_ENTITLEMENT,
      message: data?.error || 'Could not restore Google Play purchases right now.',
      warnings: [],
    };
  }

  if (data.premiumToken) {
    setPremiumMemoryToken(data.premiumToken);
  }

  return {
    ok: true,
    entitlement: data.entitlement || FREE_ENTITLEMENT,
    message: data.message || 'Google Play restore check completed.',
    warnings: Array.isArray(data.warnings) ? data.warnings : [],
  };
}

export async function openGooglePlayManageSubscription(productId?: PremiumPlanId | null): Promise<void> {
  const pkg = 'com.doorstudio.ai';
  const url = productId
    ? `https://play.google.com/store/account/subscriptions?sku=${encodeURIComponent(productId)}&package=${encodeURIComponent(pkg)}`
    : `https://play.google.com/store/account/subscriptions?package=${encodeURIComponent(pkg)}`;

  if (isAndroidNativeApp()) {
    try {
      await NativePlayBilling.openManageSubscriptions({ productId: productId || undefined });
      return;
    } catch {
      // Fallback to browser link below
    }
  }

  if (typeof window !== 'undefined') {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

// ============================================================================
// ADMIN PANEL MONETIZATION, PREMIUM PLANS, COMPLIANCE & SUBSCRIPTION API
// ============================================================================

export interface AdminMonetizationDashboardPayload {
  adSettings: AdMobSettings;
  plans: PremiumPlanDefinition[];
  billingCompliance: BillingComplianceSettings;
  razorpayPremium: RazorpayPremiumPublicStatus;
  billingServerStatus: GooglePlayBillingServerStatus;
  stats: PremiumSubscriptionStats;
  subscriptions: PremiumSubscriptionRecord[];
}

export async function fetchAdminMonetizationDashboard(filters?: {
  status?: string;
  productId?: string;
  platform?: string;
  search?: string;
}): Promise<AdminMonetizationDashboardPayload> {
  const params = new URLSearchParams();
  if (filters?.status && filters.status !== 'all') params.set('status', filters.status);
  if (filters?.productId && filters.productId !== 'all') params.set('productId', filters.productId);
  if (filters?.platform && filters.platform !== 'all') params.set('platform', filters.platform);
  if (filters?.search && filters.search.trim()) params.set('search', filters.search.trim());
  const qs = params.toString() ? `?${params.toString()}` : '';

  const res = await fetch(resolveUrl(`/api/admin/monetization${qs}`), {
    credentials: 'include',
    headers: buildAdminHeaders(false),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to load Admin Monetization dashboard.');
  }
  return {
    adSettings: data.adSettings,
    plans: data.plans || PREMIUM_PLANS,
    billingCompliance: data.billingCompliance || DEFAULT_BILLING_COMPLIANCE,
    razorpayPremium: data.razorpayPremium || DEFAULT_RAZORPAY_PREMIUM_STATUS,
    billingServerStatus: data.billingServerStatus,
    stats: data.stats,
    subscriptions: Array.isArray(data.subscriptions) ? data.subscriptions : [],
  };
}

export async function saveAdminMonetizationConfig(
  adSettings: AdMobSettings
): Promise<AdMobSettings> {
  const res = await fetch(resolveUrl('/api/admin/monetization/config'), {
    method: 'PUT',
    credentials: 'include',
    headers: buildAdminHeaders(true),
    body: JSON.stringify({ adSettings }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to save AdMob configuration to permanent database.');
  }
  return data.adSettings;
}

export async function saveAdminPremiumPlans(
  plans: Array<Partial<PremiumPlanDefinition> & { productId: PremiumPlanId }>
): Promise<PremiumPlanDefinition[]> {
  const res = await fetch(resolveUrl('/api/admin/premium/plans'), {
    method: 'PUT',
    credentials: 'include',
    headers: buildAdminHeaders(true),
    body: JSON.stringify({ plans }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to update Premium plans.');
  }
  return data.plans;
}

export async function saveAdminBillingCompliance(
  updates: Partial<BillingComplianceSettings>
): Promise<BillingComplianceSettings> {
  const res = await fetch(resolveUrl('/api/admin/premium/compliance'), {
    method: 'PUT',
    credentials: 'include',
    headers: buildAdminHeaders(true),
    body: JSON.stringify(updates),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to save Google Play billing compliance settings.');
  }
  return data.billingCompliance;
}

export async function adminGrantPremiumAccessApi(payload: {
  customerEmail: string;
  customerName?: string;
  planId: PremiumPlanId;
  durationDays?: number;
  reason?: string;
}): Promise<{ subscription: PremiumSubscriptionRecord; grantReferenceId: string }> {
  const res = await fetch(resolveUrl('/api/admin/premium/grant'), {
    method: 'POST',
    credentials: 'include',
    headers: buildAdminHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to grant Premium access.');
  }
  return {
    subscription: data.subscription,
    grantReferenceId: data.grantReferenceId,
  };
}

export async function adminRevokePremiumAccessApi(payload: {
  subscriptionId: string;
  reason?: string;
}): Promise<PremiumSubscriptionRecord> {
  const res = await fetch(resolveUrl('/api/admin/premium/revoke'), {
    method: 'POST',
    credentials: 'include',
    headers: buildAdminHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to revoke Premium access.');
  }
  return data.subscription;
}
