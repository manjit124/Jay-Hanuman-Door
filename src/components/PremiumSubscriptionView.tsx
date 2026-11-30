import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Crown,
  Sparkles,
  Calculator,
  RefreshCw,
  ExternalLink,
  AlertCircle,
  ArrowLeft,
  Calendar,
  CreditCard,
  Ban,
  Clock,
  Mail,
  KeyRound,
  Info,
} from 'lucide-react';
import type {
  BillingComplianceSettings,
  PremiumEntitlementSummary,
  PremiumPlanDefinition,
  PremiumPlanId,
  RazorpayPremiumPublicStatus,
} from '../types.ts';
import {
  DEFAULT_BILLING_COMPLIANCE,
  DEFAULT_RAZORPAY_PREMIUM_STATUS,
  FREE_ENTITLEMENT,
  PREMIUM_PLANS,
  fetchSubscriptionStatus,
  isAndroidNativeApp,
  openGooglePlayManageSubscription,
  purchaseGooglePlaySubscription,
  queryNativePlayProducts,
  restoreGooglePlayPurchases,
  restoreRazorpayPremium,
  startRazorpayPremiumCheckout,
  type NativePlayProduct,
} from '../lib/billing/playBillingService.ts';
import { BRAND_LOGO_URL, BRAND_NAME } from '../config/brand.ts';

interface PremiumSubscriptionViewProps {
  entitlement: PremiumEntitlementSummary;
  plans?: PremiumPlanDefinition[];
  billingCompliance?: BillingComplianceSettings;
  razorpayPremium?: RazorpayPremiumPublicStatus;
  onEntitlementUpdated: (entitlement: PremiumEntitlementSummary) => void;
  onBack: () => void;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const PremiumSubscriptionView: React.FC<PremiumSubscriptionViewProps> = ({
  entitlement,
  plans,
  billingCompliance = DEFAULT_BILLING_COMPLIANCE,
  razorpayPremium = DEFAULT_RAZORPAY_PREMIUM_STATUS,
  onEntitlementUpdated,
  onBack,
}) => {
  const effectivePlans = (plans && plans.length > 0 ? plans : PREMIUM_PLANS).filter(
    (p) => p.enabled !== false
  );
  const monthlyPlan =
    effectivePlans.find((p) => p.productId === 'JHD_ADFREE_MONTHLY') ||
    (plans || PREMIUM_PLANS).find((p) => p.productId === 'JHD_ADFREE_MONTHLY') ||
    PREMIUM_PLANS[0];
  const yearlyPlan =
    effectivePlans.find((p) => p.productId === 'JHD_ADFREE_YEARLY') ||
    (plans || PREMIUM_PLANS).find((p) => p.productId === 'JHD_ADFREE_YEARLY') ||
    PREMIUM_PLANS[1];

  const [nativeProducts, setNativeProducts] = useState<Record<string, NativePlayProduct>>({});
  const [customerEmail, setCustomerEmail] = useState(entitlement.customerEmail || '');
  const [customerName, setCustomerName] = useState('');
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [restoringPlay, setRestoringPlay] = useState(false);
  const [restoringRazorpay, setRestoringRazorpay] = useState(false);
  const [restoreEmail, setRestoreEmail] = useState(entitlement.customerEmail || '');
  const [restorePaymentId, setRestorePaymentId] = useState('');
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [notice, setNotice] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);
  const [history, setHistory] = useState<
    Array<{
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
    }>
  >([]);

  const isNativeAndroid = isAndroidNativeApp();

  // Google Play Store Compliance Gate:
  // On Android Play app builds, Razorpay is ONLY exposed when Play Console Alternative Billing
  // enrollment is explicitly completed AND enabled by admin. On Web/PWA, Razorpay is available
  // whenever enableRazorpayOnWeb is true.
  const canUseRazorpayOnThisPlatform = isNativeAndroid
    ? Boolean(
        billingCompliance.googlePlayAlternativeBillingEnrolled &&
          billingCompliance.enableRazorpayInAndroidApp
      )
    : Boolean(billingCompliance.enableRazorpayOnWeb !== false);

  const canUseGooglePlayOnThisPlatform =
    isNativeAndroid && Boolean(billingCompliance.googlePlayBillingEnabled !== false);

  const refreshStatusFromServer = async (showSpinner = false) => {
    if (showSpinner) setRefreshingStatus(true);
    try {
      const res = await fetchSubscriptionStatus();
      onEntitlementUpdated(res.entitlement || FREE_ENTITLEMENT);
      setHistory(res.history || []);
      if (res.entitlement?.customerEmail && !customerEmail) {
        setCustomerEmail(res.entitlement.customerEmail);
        setRestoreEmail(res.entitlement.customerEmail);
      }
    } catch {
      // Keep current entitlement state on transient network failure
    } finally {
      if (showSpinner) setRefreshingStatus(false);
    }
  };

  useEffect(() => {
    refreshStatusFromServer(false);
    if (isNativeAndroid) {
      queryNativePlayProducts()
        .then((items) => {
          const map: Record<string, NativePlayProduct> = {};
          for (const p of items) {
            if (p.productId) map[p.productId] = p;
          }
          setNativeProducts(map);
        })
        .catch(() => {});
    }
  }, []);

  const handleRazorpaySubscribe = async (plan: PremiumPlanDefinition) => {
    setNotice(null);
    const trimmedEmail = customerEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setNotice({
        type: 'error',
        message:
          'Please enter a valid email address above. Your email + Razorpay Payment ID lets you securely restore Premium on any device without OTP login.',
      });
      return;
    }

    setBusyPlan(`rzp:${plan.productId}`);
    try {
      const result = await startRazorpayPremiumCheckout({
        planId: plan.productId,
        customerEmail: trimmedEmail,
        customerName: customerName.trim() || undefined,
      });

      if (result.outcome === 'paid' && result.entitlement) {
        onEntitlementUpdated(result.entitlement);
        await refreshStatusFromServer(false);
        setNotice({
          type: 'success',
          message: `${result.message}${
            result.paymentId ? ` Save Payment ID ${result.paymentId} with ${trimmedEmail} for future restoration.` : ''
          }`,
        });
      } else if (result.outcome === 'cancelled') {
        setNotice({ type: 'info', message: result.message });
      } else if (result.outcome === 'compliance_blocked' || result.outcome === 'config_required') {
        setNotice({ type: 'info', message: result.message });
      } else {
        setNotice({ type: 'error', message: result.message });
      }
    } finally {
      setBusyPlan(null);
    }
  };

  const handleGooglePlaySubscribe = async (productId: PremiumPlanId) => {
    setNotice(null);
    setBusyPlan(`play:${productId}`);
    try {
      const result = await purchaseGooglePlaySubscription({
        productId,
        customerEmail: EMAIL_REGEX.test(customerEmail.trim()) ? customerEmail.trim() : undefined,
      });

      if (!result.ok) {
        setNotice({
          type: result.errorCode === 'ANDROID_GOOGLE_PLAY_REQUIRED' ? 'info' : 'error',
          message:
            result.error ||
            'Could not complete Google Play subscription right now. Please try again.',
        });
        return;
      }

      if (result.entitlement) {
        onEntitlementUpdated(result.entitlement);
      }
      await refreshStatusFromServer(false);
      setNotice({
        type: 'success',
        message: result.entitlement?.isPremium
          ? `${BRAND_NAME} Premium is now active. All advertisements have been removed across the app.`
          : 'Purchase submitted to Google Play. Your status will activate automatically once payment settles.',
      });
    } finally {
      setBusyPlan(null);
    }
  };

  const handleRestoreRazorpay = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const trimmedEmail = restoreEmail.trim().toLowerCase();
    const trimmedRef = restorePaymentId.trim();

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setNotice({
        type: 'error',
        message: 'Enter the exact email address used during your Razorpay Premium purchase.',
      });
      return;
    }
    if (trimmedRef.length < 6) {
      setNotice({
        type: 'error',
        message:
          'Enter your Razorpay Payment ID (pay_...), Order ID (order_...), or Admin Grant Reference ID to verify and restore.',
      });
      return;
    }

    setRestoringRazorpay(true);
    try {
      const result = await restoreRazorpayPremium({
        customerEmail: trimmedEmail,
        paymentOrOrderId: trimmedRef,
      });
      if (result.ok) {
        onEntitlementUpdated(result.entitlement || FREE_ENTITLEMENT);
        await refreshStatusFromServer(false);
        setRestorePaymentId('');
        setNotice({
          type: result.entitlement?.isPremium ? 'success' : 'info',
          message: result.message,
        });
      } else {
        setNotice({ type: 'error', message: result.message });
      }
    } finally {
      setRestoringRazorpay(false);
    }
  };

  const handleRestoreGooglePlay = async () => {
    setNotice(null);
    setRestoringPlay(true);
    try {
      const result = await restoreGooglePlayPurchases();
      onEntitlementUpdated(result.entitlement || FREE_ENTITLEMENT);
      await refreshStatusFromServer(false);
      setNotice({
        type: result.ok && result.entitlement?.isPremium ? 'success' : result.ok ? 'info' : 'error',
        message: result.message,
      });
    } finally {
      setRestoringPlay(false);
    }
  };

  const handleManageSubscription = async () => {
    await openGooglePlayManageSubscription(entitlement.productId);
  };

  const monthlyDisplayPrice =
    isNativeAndroid && nativeProducts.JHD_ADFREE_MONTHLY?.formattedPrice
      ? nativeProducts.JHD_ADFREE_MONTHLY.formattedPrice
      : `₹${monthlyPlan.priceInr}`;
  const yearlyDisplayPrice =
    isNativeAndroid && nativeProducts.JHD_ADFREE_YEARLY?.formattedPrice
      ? nativeProducts.JHD_ADFREE_YEARLY.formattedPrice
      : `₹${yearlyPlan.priceInr}`;

  const isVerifiedPremium =
    entitlement.subscriptionPlan === 'premium' &&
    entitlement.isPremium &&
    entitlement.adsRemoved;

  const isMonthlyActive =
    isVerifiedPremium && entitlement.productId === 'JHD_ADFREE_MONTHLY';
  const isYearlyActive =
    isVerifiedPremium && entitlement.productId === 'JHD_ADFREE_YEARLY';

  const statusLabel = (() => {
    if (isVerifiedPremium && entitlement.status === 'cancelled') {
      return 'Cancelled — Active Until Expiry';
    }
    if (isVerifiedPremium) {
      return 'Premium Plan (Active — Ad-Free)';
    }
    if (entitlement.status === 'pending') {
      return 'Free Plan (Payment Pending)';
    }
    if (entitlement.status === 'expired') {
      return 'Free Plan (Subscription Expired — Ads Restored)';
    }
    if (entitlement.status === 'refunded' || entitlement.status === 'revoked') {
      return 'Free Plan (Subscription Refunded / Revoked)';
    }
    return 'Free Plan (Ad-Supported)';
  })();

  const sourceLabel = (() => {
    if (entitlement.source === 'razorpay_premium') return 'Razorpay Premium';
    if (entitlement.source === 'google_play') return 'Google Play Billing';
    if (entitlement.source === 'admin_manual') return 'Admin Granted';
    return 'Free Tier';
  })();

  const renderPlanCard = (
    plan: PremiumPlanDefinition,
    displayPrice: string,
    isActive: boolean,
    isFeatured: boolean
  ) => {
    const isEnabled = plan.enabled !== false;
    const periodText = plan.billingCycle === 'yearly' ? '/ year' : '/ month';
    const monthlyEquivalent =
      plan.billingCycle === 'yearly' && plan.priceInr > 0
        ? `(~₹${Math.round(plan.priceInr / 12)}/month)`
        : null;
    const benefits =
      Array.isArray(plan.benefits) && plan.benefits.length > 0
        ? plan.benefits
        : [
            '100% Ad-Free across all screens (banners, interstitials, app-open ads)',
            'All Window, Glass, Chaukhat & Door calculators unlocked without interruptions',
            'Verified entitlement restoration via email + Payment ID',
          ];

    return (
      <div
        key={plan.productId}
        id={plan.billingCycle === 'yearly' ? 'plan-card-yearly' : 'plan-card-monthly'}
        className={`bg-white rounded-2xl p-6 border flex flex-col justify-between transition-colors ${
          isActive
            ? 'border-[#16803A] ring-1 ring-[#16803A]/20'
            : isFeatured
            ? 'border-[#0B5ED7] ring-1 ring-[#0B5ED7]/20'
            : 'border-[#E2E8F0]'
        } ${!isEnabled ? 'opacity-65' : ''}`}
      >
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p
                className={`text-xs font-bold uppercase tracking-wider ${
                  isFeatured ? 'text-[#F97316]' : 'text-[#64748B]'
                }`}
              >
                {plan.billingCycle === 'yearly'
                  ? `Yearly Plan${plan.savingsNote ? ` • ${plan.savingsNote}` : ''}`
                  : `Monthly Plan • ${plan.durationDays} Days`}
              </p>
              <h2 className="text-xl font-extrabold text-[#0A2540] mt-0.5">{plan.name}</h2>
            </div>
            <span className="font-mono text-[11px] text-[#0B5ED7] bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-1 rounded">
              {plan.durationDays}d
            </span>
          </div>

          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-3xl sm:text-4xl font-black text-[#0A2540]">{displayPrice}</span>
            <span className="text-sm text-[#64748B] font-medium">{periodText}</span>
            {monthlyEquivalent && (
              <span className="text-xs font-semibold text-[#16803A] ml-1">{monthlyEquivalent}</span>
            )}
          </div>

          <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] flex items-center justify-between">
            <span>Total Payable Amount</span>
            <span className="font-bold text-[#0A2540] tabular-nums">
              {displayPrice} ({plan.durationDays} days)
            </span>
          </div>

          {plan.renewalTerms && (
            <p className="text-xs text-[#475569] leading-relaxed">{plan.renewalTerms}</p>
          )}

          <ul className="space-y-2 text-xs sm:text-sm text-[#0F172A] pt-2 border-t border-[#E2E8F0]">
            {benefits.map((benefit, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    isFeatured ? 'text-[#0B5ED7]' : 'text-[#16803A]'
                  }`}
                />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 space-y-2.5">
          {!isEnabled ? (
            <div className="w-full py-2.5 px-3 rounded-xl bg-[#F1F5F9] text-[#64748B] text-xs font-semibold text-center">
              Currently Unavailable
            </div>
          ) : isActive ? (
            <div className="w-full h-11 px-4 rounded-xl font-bold text-sm bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] flex items-center justify-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Current Active Plan</span>
            </div>
          ) : (
            <>
              {canUseGooglePlayOnThisPlatform && (
                <button
                  id={`btn-play-subscribe-${plan.billingCycle}`}
                  type="button"
                  disabled={busyPlan !== null}
                  onClick={() => handleGooglePlaySubscribe(plan.productId)}
                  className={`w-full h-11 px-4 rounded-xl font-bold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 ${
                    isFeatured
                      ? 'bg-[#0B5ED7] hover:bg-[#084BB3] text-white'
                      : 'bg-[#0A2540] hover:bg-[#0B5ED7] text-white'
                  }`}
                >
                  <Crown className="w-4 h-4" />
                  <span>
                    {busyPlan === `play:${plan.productId}`
                      ? 'Connecting to Google Play...'
                      : `Pay ${displayPrice} via Google Play`}
                  </span>
                </button>
              )}

              {canUseRazorpayOnThisPlatform && (
                <button
                  id={`btn-razorpay-subscribe-${plan.billingCycle}`}
                  type="button"
                  disabled={busyPlan !== null || !razorpayPremium.configured}
                  onClick={() => handleRazorpaySubscribe(plan)}
                  className={`w-full h-11 px-4 rounded-xl font-bold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 ${
                    canUseGooglePlayOnThisPlatform
                      ? 'bg-[#FFF7ED] hover:bg-[#FFEDD5] text-[#9A3412] border border-[#FED7AA]'
                      : isFeatured
                      ? 'bg-[#0B5ED7] hover:bg-[#084BB3] text-white'
                      : 'bg-[#0A2540] hover:bg-[#0B5ED7] text-white'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>
                    {busyPlan === `rzp:${plan.productId}`
                      ? 'Opening Razorpay Checkout...'
                      : !razorpayPremium.configured
                      ? 'Razorpay Setup Pending'
                      : `Pay ₹${plan.priceInr} with Razorpay (${razorpayPremium.mode === 'live' ? 'UPI / Card' : 'Test Mode'})`}
                  </span>
                </button>
              )}

              {!canUseGooglePlayOnThisPlatform && !canUseRazorpayOnThisPlatform && (
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] text-center">
                  Online Premium checkout is currently disabled by administrator settings.
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <section
      id="premium-subscription-view"
      className="min-h-screen bg-[#F8FAFC] text-[#0F172A] py-6 sm:py-10 pb-24 lg:pb-12"
    >
      <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 space-y-6">
        {/* Top Back Navigation */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#0B5ED7] text-xs font-semibold text-[#0F172A] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#0B5ED7]" />
            <span>Back to Home</span>
          </button>

          <button
            type="button"
            onClick={() => refreshStatusFromServer(true)}
            disabled={refreshingStatus}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#F1F5F9] text-xs font-medium text-[#475569] transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingStatus ? 'animate-spin' : ''}`} />
            <span>Refresh Status</span>
          </button>
        </div>

        {/* Hero Header & Live Entitlement Box */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4 max-w-2xl">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border border-[#E2E8F0] bg-white p-1 shrink-0 hidden sm:flex items-center justify-center shadow-xs">
                <img
                  src={BRAND_LOGO_URL}
                  alt={BRAND_NAME}
                  className="w-full h-full object-contain rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F97316]">
                  <Crown className="w-4 h-4 text-[#F97316]" />
                  <span>No Login Required • Instant Ad-Free Upgrade</span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-extrabold text-[#0A2540] tracking-tight">
                  {BRAND_NAME} Premium
                </h1>
                <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                  All calculators are free to use without registration. Upgrade to Premium to remove all AdMob banners, interstitials, and app-open ads immediately.
                </p>
              </div>
            </div>

            {/* Live Entitlement Status Box */}
            <div
              id="premium-status-card"
              className={`lg:w-80 rounded-xl p-4 border ${
                isVerifiedPremium
                  ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                  : 'bg-[#F8FAFC] border-[#E2E8F0]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Current Plan Status
                </span>
                <span
                  className={`text-[11px] font-bold ${
                    isVerifiedPremium ? 'text-[#065F46]' : 'text-[#475569]'
                  }`}
                >
                  {entitlement.adsRemoved ? '0 Ads' : 'Ads Shown'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm font-bold text-[#0A2540]">
                {isVerifiedPremium ? (
                  <CheckCircle2 className="w-4 h-4 text-[#16803A] shrink-0" />
                ) : (
                  <Clock className="w-4 h-4 text-[#0B5ED7] shrink-0" />
                )}
                <span>{statusLabel}</span>
              </div>
              {(entitlement.planName || entitlement.customerEmail) && (
                <div className="mt-2 pt-2 border-t border-[#E2E8F0] space-y-1 text-xs text-[#475569] tabular-nums">
                  {entitlement.planName && (
                    <div className="flex items-center justify-between gap-2">
                      <span>Plan</span>
                      <span className="font-semibold text-[#0A2540]">{entitlement.planName}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span>Source</span>
                    <span className="font-semibold text-[#0A2540]">{sourceLabel}</span>
                  </div>
                  {entitlement.expiryDate && (
                    <div className="flex items-center justify-between gap-2">
                      <span>{isVerifiedPremium ? 'Valid Until' : 'Ended On'}</span>
                      <span className="font-semibold text-[#0A2540]">
                        {formatDate(entitlement.expiryDate)}
                      </span>
                    </div>
                  )}
                  {entitlement.customerEmail && (
                    <div className="flex items-center justify-between gap-2">
                      <span>Email</span>
                      <span className="font-mono text-[11px] text-[#0A2540] truncate max-w-[165px]">
                        {entitlement.customerEmail}
                      </span>
                    </div>
                  )}
                  {entitlement.paymentId && (
                    <div className="flex items-center justify-between gap-2">
                      <span>Payment ID</span>
                      <span className="font-mono text-[11px] text-[#0A2540] truncate max-w-[165px]">
                        {entitlement.paymentId}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {notice && (
            <div
              role="status"
              className={`mt-5 p-3.5 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5 ${
                notice.type === 'success'
                  ? 'bg-[#F4FBF6] border-[#A7DFB9] text-[#14532D]'
                  : notice.type === 'error'
                  ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#912018]'
                  : 'bg-[#FFF7E3] border-[#E7C77A] text-[#7A5205]'
              }`}
            >
              {notice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#16803A]" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{notice.message}</span>
            </div>
          )}
        </div>

        {/* Google Play Store Compliance Notice on Android when Alternative Billing is not yet enrolled */}
        {isNativeAndroid && !canUseRazorpayOnThisPlatform && (
          <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-2xl p-4 flex items-start gap-3 text-xs text-[#1E3A8A]">
            <Info className="w-4 h-4 text-[#0B5ED7] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold text-[#0A2540]">
                Google Play Store Billing Compliance Active
              </div>
              <p className="leading-relaxed">
                Inside the Google Play Android app (<code className="font-mono">com.doorstudio.ai</code>), subscriptions are processed through Google Play Billing. Razorpay alternative billing inside Android activates only after Google Play Console User Choice / Alternative Billing enrollment is enabled. If you already purchased via Razorpay on web, you can restore it below using your email and verified Payment ID.
              </p>
            </div>
          </div>
        )}

        {/* Email Capture Card for Razorpay Checkout */}
        {canUseRazorpayOnThisPlatform && !isVerifiedPremium && (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-sm font-bold text-[#0A2540] flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#0B5ED7]" />
                  <span>Step 1: Enter Your Email for Receipt &amp; Premium Restoration</span>
                </h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  No OTP or password required. Your email + Razorpay Payment ID lets you restore Premium safely if you clear cache or switch devices.
                </p>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569]">
                Razorpay Mode: {razorpayPremium.configured ? razorpayPremium.mode.toUpperCase() : 'NOT CONFIGURED'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="premium-customer-email"
                  className="block text-xs font-semibold text-[#0F172A] mb-1"
                >
                  Customer Email Address *
                </label>
                <input
                  id="premium-customer-email"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="yourname@example.com"
                  className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0B5ED7]"
                />
              </div>
              <div>
                <label
                  htmlFor="premium-customer-name"
                  className="block text-xs font-semibold text-[#0F172A] mb-1"
                >
                  Full Name / Workshop Name (Optional)
                </label>
                <input
                  id="premium-customer-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Sharma Aluminium Works"
                  className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0B5ED7]"
                />
              </div>
            </div>
          </div>
        )}

        {/* Subscription Plans Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {renderPlanCard(monthlyPlan, monthlyDisplayPrice, isMonthlyActive, false)}
          {renderPlanCard(yearlyPlan, yearlyDisplayPrice, isYearlyActive, true)}
        </div>

        {/* Included Benefits */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-2">
            <Ban className="w-5 h-5 text-[#0B5ED7]" />
            <h3 className="font-bold text-sm text-[#0A2540]">Ad-Free Experience</h3>
            <p className="text-xs text-[#475569] leading-relaxed">
              Removes every adaptive banner, post-calculation interstitial, native card, app-open ad, and rewarded ad prompt immediately upon verified payment.
            </p>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-2">
            <Calculator className="w-5 h-5 text-[#F97316]" />
            <h3 className="font-bold text-sm text-[#0A2540]">Unchanged Precision Formulas</h3>
            <p className="text-xs text-[#475569] leading-relaxed">
              Every sliding window, Indian window system, chaukhat, and door formula remains freely available without login — Premium gives you a zero-distraction workshop screen.
            </p>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-2">
            <Sparkles className="w-5 h-5 text-[#0B5ED7]" />
            <h3 className="font-bold text-sm text-[#0A2540]">Verified Backend Entitlement</h3>
            <p className="text-xs text-[#475569] leading-relaxed">
              Every payment is verified with HMAC-SHA256 signatures and webhooks on our server, and automatically reverts to Free with ads upon expiry without deleting your saved work.
            </p>
          </div>
        </div>

        {/* Safe Restore Premium Section (No OTP — Requires Verified Email + Payment/Order ID) */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#0A2540] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#0B5ED7]" />
                <span>Restore Verified Premium Subscription</span>
              </h3>
              <p className="text-xs text-[#475569]">
                Reinstalled the app, cleared browser cookies, or switched devices? Verify BOTH your purchase email AND your Razorpay Payment ID / Order ID (or Admin Grant ID) to restore active Premium.
              </p>
            </div>
            {isNativeAndroid && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  id="btn-restore-google-play"
                  type="button"
                  onClick={handleRestoreGooglePlay}
                  disabled={restoringPlay}
                  className="h-10 px-4 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#0A2540] border border-[#CBD5E1] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#0B5ED7] ${restoringPlay ? 'animate-spin' : ''}`} />
                  <span>{restoringPlay ? 'Checking Play...' : 'Restore Google Play'}</span>
                </button>
                <button
                  id="btn-manage-subscription"
                  type="button"
                  onClick={handleManageSubscription}
                  className="h-10 px-4 rounded-xl bg-white hover:bg-[#EFF6FF] text-[#0A2540] border border-[#CBD5E1] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#0B5ED7]" />
                  <span>Manage Play</span>
                </button>
              </div>
            )}
          </div>

          <form
            onSubmit={handleRestoreRazorpay}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#F1F5F9]"
          >
            <div>
              <label
                htmlFor="restore-premium-email"
                className="block text-[11px] font-semibold text-[#475569] mb-1"
              >
                Purchase Email *
              </label>
              <input
                id="restore-premium-email"
                type="email"
                required
                value={restoreEmail}
                onChange={(e) => setRestoreEmail(e.target.value)}
                placeholder="yourname@example.com"
                className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-xs text-[#0F172A] focus:outline-none focus:border-[#0B5ED7]"
              />
            </div>
            <div>
              <label
                htmlFor="restore-premium-payment-id"
                className="block text-[11px] font-semibold text-[#475569] mb-1"
              >
                Razorpay Payment ID / Order ID *
              </label>
              <input
                id="restore-premium-payment-id"
                type="text"
                required
                value={restorePaymentId}
                onChange={(e) => setRestorePaymentId(e.target.value)}
                placeholder="pay_... or order_..."
                className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#0B5ED7]"
              />
            </div>
            <div className="flex items-end">
              <button
                id="btn-restore-razorpay-premium"
                type="submit"
                disabled={restoringRazorpay}
                className="w-full h-10 px-4 rounded-xl bg-[#0A2540] hover:bg-[#0B5ED7] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{restoringRazorpay ? 'Verifying...' : 'Verify & Restore Premium'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Subscription History (when current session has verified records) */}
        {history.length > 0 && (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0A2540]">
              <Calendar className="w-4 h-4 text-[#0B5ED7]" />
              <span>Verified Premium Subscription History</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[11px] uppercase tracking-wider text-[#64748B]">
                    <th className="py-2 pr-4">Plan</th>
                    <th className="py-2 pr-4">Source</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Valid Until</th>
                    <th className="py-2">Payment / Order Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {history.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 pr-4 font-semibold text-[#0A2540]">
                        {item.planName} (₹{item.priceInr})
                      </td>
                      <td className="py-2.5 pr-4 text-[#475569]">
                        {item.platform === 'razorpay_premium'
                          ? 'Razorpay'
                          : item.platform === 'admin_manual'
                          ? 'Admin Grant'
                          : 'Google Play'}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold capitalize text-[#0A2540]">
                        {item.status}
                      </td>
                      <td className="py-2.5 pr-4 text-[#475569]">
                        {formatDate(item.expiryDate)}
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-[#64748B]">
                        {item.paymentId || item.orderId || 'Verified'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Billing, Expiry & Play Store Compliance Terms */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-2.5 text-xs text-[#475569] leading-relaxed">
          <div className="flex items-center gap-2 font-bold text-[#0A2540]">
            <ShieldCheck className="w-4 h-4 text-[#0B5ED7]" />
            <span>Billing, Expiry &amp; Google Play Store Compliance Terms</span>
          </div>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>Server-Verified Activation:</strong> Premium access is activated strictly after backend HMAC-SHA256 payment verification, verified Razorpay webhook confirmation, or Google Play Developer API validation.
            </li>
            <li>
              <strong>Automatic Reversion on Expiry:</strong> When your Premium duration ends, or if a payment is refunded or revoked, your app automatically reverts to the Free plan with AdMob ads restored — your saved calculations and settings are never deleted.
            </li>
            <li>
              <strong>Safe Restoration Without OTP:</strong> Because {BRAND_NAME} does not require mobile OTP login, restoring a Razorpay Premium pass on another browser or device requires BOTH your purchase email and your verified Razorpay Payment ID or Order ID.
            </li>
            <li>
              <strong>Google Play Billing Policy:</strong> On Android Play Store builds (<code className="font-mono text-[#0A2540]">com.doorstudio.ai</code>), Google Play Billing is supported directly, and Razorpay alternative billing is enabled only when Google Play Console Alternative Billing enrollment is active.
            </li>
            <li>
              <strong>Separate from Physical Door Orders:</strong> Physical door and chaukhat payments processed via Razorpay remain completely separate from digital {BRAND_NAME} Ad-Free Premium subscriptions.
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
};

export default PremiumSubscriptionView;
