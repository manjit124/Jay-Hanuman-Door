import { Clipboard } from '@capacitor/clipboard';
import { FEATURE_FLAGS } from '../config/featureFlags.ts';
import {
  BRAND_ASSET_VERSION,
  BRAND_LOGO_URL,
  resolveBrandLogoUrl,
  resolveBrandName,
  resolveBrandTagline,
} from '../config/brand.ts';
import {
  Door,
  Category,
  DoorMaterial,
  PolishFinish,
  ChaukhatFrame,
  HardwareItem,
  HomeBanner,
  Article,
  Quotation,
  BusinessSettings,
  CalculationInput,
  CalculationResult,
  UserCalculationRecord,
  NotificationCampaign,
  NotificationPreferences,
  NotificationStats,
  NotificationTokenRecord,
  TeamMember,
  ArticleComment,
  ArticleCategory,
  ArticleAnalyticsSummary,
  CustomerEnquiry,
  AIWoodAnalysisResult,
  AIWoodDetectorStats,
  AIWoodDetectorSettings,
  WoodReferenceSample,
  WoodAccuracyBenchmarkResult,
  TrackingOrder,
  PublicTrackingView,
  TrackingStageId,
  StageStatus,
  TrackingMediaItem,
  TrackingDeliveryInfo,
  IndiaDeliveryState,
  DeliveryStory,
  ChaukhatWoodType,
  ChaukhatSectionSize,
  ChaukhatDimensionPreset,
  ChaukhatDesignCard,
  ChaukhatProduct,
  ChaukhatCalculationResult,
  CombinedQuotation,
} from '../types.ts';
import {
  DEFAULT_INDIA_STATES,
  DEFAULT_DELIVERY_STORIES,
} from '../data/indiaDeliveryData.ts';
import {
  DEFAULT_DOORS,
  DEFAULT_CATEGORIES,
  DEFAULT_BANNERS,
  DEFAULT_ARTICLES,
} from '../data/defaultCatalogData.ts';
import {
  DEFAULT_CHAUKHAT_WOOD_TYPES,
  DEFAULT_CHAUKHAT_SECTION_SIZES,
  DEFAULT_CHAUKHAT_DIMENSION_PRESETS,
  DEFAULT_CHAUKHAT_DESIGNS,
  DEFAULT_CHAUKHAT_PRODUCT,
} from '../data/chaukhatDefaults.ts';
import {
  verifyAdminCredentialsViaFirestore,
  fetchDirectFirestoreData,
  saveDoorDirectFirestore,
  updateDoorDirectFirestore,
  deleteDoorDirectFirestore,
  updateSettingsDirectFirestore,
  saveMaterialDirectFirestore,
  updateMaterialDirectFirestore,
  deleteMaterialDirectFirestore,
  saveFinishDirectFirestore,
  updateFinishDirectFirestore,
  deleteFinishDirectFirestore,
  saveFrameDirectFirestore,
  updateFrameDirectFirestore,
  deleteFrameDirectFirestore,
  saveHardwareDirectFirestore,
  updateHardwareDirectFirestore,
  deleteHardwareDirectFirestore,
  saveBannerDirectFirestore,
  updateBannerDirectFirestore,
  deleteBannerDirectFirestore,
  saveArticleDirectFirestore,
  updateArticleDirectFirestore,
  deleteArticleDirectFirestore,
  saveTeamMemberDirectFirestore,
  updateTeamMemberDirectFirestore,
  toggleTeamMemberDirectFirestore,
  reorderTeamMembersDirectFirestore,
  deleteTeamMemberDirectFirestore,
  toggleStateDeliveryDirectFirestore,
  updateStateDeliveryDirectFirestore,
  createDeliveryStoryDirectFirestore,
  updateDeliveryStoryDirectFirestore,
  deleteDeliveryStoryDirectFirestore,
  saveChaukhatProductDirectFirestore,
  deleteChaukhatProductDirectFirestore,
  reorderChaukhatProductsDirectFirestore,
  saveChaukhatSectionSizeDirectFirestore,
  deleteChaukhatSectionSizeDirectFirestore,
  cleanUndefined,
  isClientAdminAuthorized,
  ensureFirebaseAuthSession,
  adminLogoutViaFirebase,
  uploadDirectFirebaseStorage,
} from './firestoreClient.ts';

const ADMIN_TOKEN_KEY = 'shivshahi_admin_token';
const CUSTOM_API_URL_KEY = 'jai_custom_api_base_url';
const CACHED_PROD_URL_KEY = 'jai_cached_production_api_base_url';
const GUEST_FAVORITES_KEY = 'shivshahi_guest_favorites';
const GUEST_CALCULATIONS_KEY = 'shivshahi_guest_calculations';
const CATALOG_CACHE_KEY = 'shivshahi_cached_catalog_v2';
const CALCULATOR_CACHE_KEY = 'shivshahi_cached_calculator_v2';

export const DEFAULT_MATERIALS: DoorMaterial[] = [
  {
    id: 'mat-1',
    name: 'Sagwan',
    ratePerSqFt: 800,
    image: 'https://images.unsplash.com/photo-1546484396-fb3fc6f95f98?auto=format&fit=crop&w=600&q=80',
    description: 'Premium grade Central Province (CP) Teak Wood with natural oil & high moisture resistance',
    active: true,
  },
  {
    id: 'mat-2',
    name: 'Sal Wood',
    ratePerSqFt: 650,
    image: 'https://images.unsplash.com/photo-1549497538-303791108f95?auto=format&fit=crop&w=600&q=80',
    description: 'Heavy, durable Indian hardwood renowned for extreme load-bearing strength',
    active: true,
  },
  {
    id: 'mat-3',
    name: 'Pine',
    ratePerSqFt: 450,
    image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=600&q=80',
    description: 'Treated pine timber with light grain texture, kiln-dried for dimensional stability',
    active: true,
  },
  {
    id: 'mat-4',
    name: 'Plywood',
    ratePerSqFt: 350,
    image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80',
    description: 'Boiling Waterproof (BWP) marine grade core with hardwood internal framing',
    active: true,
  },
  {
    id: 'mat-5',
    name: 'Teak Veneer Flush Door',
    ratePerSqFt: 550,
    image: 'https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=600&q=80',
    description: 'Solid core flush door with 4mm natural Burma teak wood veneer on both sides',
    active: true,
  },
];

export const DEFAULT_FINISHES: PolishFinish[] = [
  {
    id: 'fin-1',
    name: 'Normal Polish',
    ratePerSqFt: 110,
    image: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=600&q=80',
    description: 'Standard hand-rubbed spirit French polish for natural wood luster',
    active: true,
  },
  {
    id: 'fin-2',
    name: 'Teak Polish',
    ratePerSqFt: 150,
    image: 'https://images.unsplash.com/photo-1546484396-fb3fc6f95f98?auto=format&fit=crop&w=600&q=80',
    description: 'Deep teak oil stain with double protective sealant coat',
    active: true,
  },
  {
    id: 'fin-3',
    name: 'PU Polish (Polyurethane)',
    ratePerSqFt: 250,
    image: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=600&q=80',
    description: 'Ultra-durable polyurethane Italian finish with anti-scratch UV shield',
    active: true,
  },
  {
    id: 'fin-4',
    name: 'Melamine Polish',
    ratePerSqFt: 180,
    image: 'https://images.unsplash.com/photo-1534349762230-e0cadf78f5da?auto=format&fit=crop&w=600&q=80',
    description: 'Heat & water resistant non-yellowing clear protective coat',
    active: true,
  },
  {
    id: 'fin-5',
    name: 'Unpolished / Raw',
    ratePerSqFt: 0,
    image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=600&q=80',
    description: 'Natural seasoned raw timber ready for on-site painter finishing',
    active: true,
  },
];

export const DEFAULT_FRAMES: ChaukhatFrame[] = [
  {
    id: 'frm-0',
    name: 'No Frame (Shutter Only)',
    price: 0,
    description: 'Only door shutter without wooden chaukhat frame',
    active: true,
  },
  {
    id: 'frm-1',
    name: 'Normal Frame',
    price: 3500,
    image: 'https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=1200&q=80',
    description: 'Standard 4×2.5 inch section plain timber Chaukhat with clean rebate',
    active: true,
  },
  {
    id: 'frm-2',
    name: 'Designer Frame',
    price: 11025,
    image: 'https://images.unsplash.com/photo-1534349762230-e0cadf78f5da?auto=format&fit=crop&w=1200&q=80',
    description: '5×3 inch section with stepped moldings, beading, and corner grooving',
    active: true,
  },
  {
    id: 'frm-3',
    name: 'Hand Carving Frame',
    price: 11637,
    image: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80',
    description: 'Heavy 5×3.5 inch pure Sagwan Chaukhat with intricate hand-carved floral border',
    active: true,
  },
];

export const DEFAULT_HARDWARE: HardwareItem[] = [
  {
    id: 'hwd-1',
    name: 'Aldrop Single',
    price: 700,
    image: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1200&q=80',
    description: 'Stainless steel 10-inch single aldrop bolt set with tower bolt and latch',
    active: true,
    defaultQty: 1,
  },
  {
    id: 'hwd-2',
    name: 'Heavy Aldrop',
    price: 1300,
    image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1200&q=80',
    description: 'Heavy-gauge forged brass / SS 12-inch security aldrop kit with heavy duty staples',
    active: true,
    defaultQty: 1,
  },
  {
    id: 'hwd-3',
    name: 'Antique Heavy',
    price: 1700,
    image: 'https://images.unsplash.com/photo-1509644851169-2acc08aa25b5?auto=format&fit=crop&w=1200&q=80',
    description: 'Antique brass finished royal heavy aldrop with lion crest handles & decorative rosette plates',
    active: true,
    defaultQty: 1,
  },
  {
    id: 'hwd-4',
    name: 'Premium Mortise Handle Lock Set',
    price: 2400,
    image: 'https://images.unsplash.com/photo-1588854337236-6889d631faa8?auto=format&fit=crop&w=1200&q=80',
    description: 'High-security computer key double throw brass mortise lock with designer handles',
    active: true,
    defaultQty: 1,
  },
  {
    id: 'hwd-0',
    name: 'No Hardware Included',
    price: 0,
    description: 'Client supplies or fits own hardware',
    active: true,
    defaultQty: 0,
  },
];

export const DEFAULT_SETTINGS: BusinessSettings = {
  businessName: 'WindowCut Pro',
  tagline: 'Sliding Window Fabrication Calculator',
  logoUrl: BRAND_LOGO_URL,
  phone: '',
  whatsappNumber: '',
  email: 'support@windowcutpro.com',
  address: '',
  gstNumber: '27AABCU9603R1ZM',
  currencySymbol: '₹',
  quotePrefix: 'WCP',
  additionalChargePercentage: 0,
  additionalChargeName: 'Taxes',
  terms: [
    'Quotation is valid for 15 days from the date of issue.',
    'Delivery lead time: 10 to 18 working days from confirmed order & advance.',
    'Timber is seasoned and moisture-tested prior to manufacturing.',
  ],
  disclaimer: 'Price shown is an estimated factory price and may vary according to final wood grade, carving details, customized size and hardware fittings.',
  productionApiUrl: 'https://door-price-calculator-door-catalog-322201013200.asia-southeast1.run.app',
};

/**
 * Verified production Cloud Run backend URL for Jai Hanuman Door.
 * Service: door-price-calculator-door-catalog (region: asia-southeast1, project: 322201013200)
 */
export const PRODUCTION_API_BASE_URL = 'https://door-price-calculator-door-catalog-322201013200.asia-southeast1.run.app';

// Self-healing purge: Immediately clear any obsolete ais-dev or non-existent URLs from localStorage on module load
if (typeof window !== 'undefined') {
  try {
    const storedCustom = localStorage.getItem(CUSTOM_API_URL_KEY);
    if (storedCustom && (storedCustom.includes('ais-dev-') || storedCustom.includes('768916382182') || storedCustom.includes('jaihanumandoor.com'))) {
      localStorage.removeItem(CUSTOM_API_URL_KEY);
    }
    const storedCached = localStorage.getItem(CACHED_PROD_URL_KEY);
    if (storedCached && (storedCached.includes('ais-dev-') || storedCached.includes('768916382182') || storedCached.includes('jaihanumandoor.com'))) {
      localStorage.removeItem(CACHED_PROD_URL_KEY);
    }
    // Safe branding cache refresh: clear only cached catalog settings once per brand asset version
    // Never touches user login sessions, favorites, or saved calculations
    const BRAND_CACHE_VER_KEY = 'wcp_brand_cache_version';
    if (localStorage.getItem(BRAND_CACHE_VER_KEY) !== BRAND_ASSET_VERSION) {
      localStorage.removeItem(CATALOG_CACHE_KEY);
      localStorage.setItem(BRAND_CACHE_VER_KEY, BRAND_ASSET_VERSION);
    }
  } catch {}
}

function sanitizeBrandingSettings(raw?: BusinessSettings | null): BusinessSettings {
  const base: BusinessSettings = {
    ...DEFAULT_SETTINGS,
    ...(raw || {}),
  };
  return {
    ...base,
    businessName: resolveBrandName(base.businessName),
    tagline: resolveBrandTagline(base.tagline),
    logoUrl: resolveBrandLogoUrl(base.logoUrl),
  };
}

/**
 * Retrieves user-configured custom API server URL from localStorage.
 * Automatically discards dead placeholder domains, obsolete dev URLs, or mismatched ephemeral container origins.
 */
export function getCustomApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    try {
      const custom = localStorage.getItem(CUSTOM_API_URL_KEY);
      if (custom && custom.trim()) {
        const clean = custom.trim().replace(/\/$/, '');
        // Discard non-existent domain, obsolete dev URLs, or mismatched ephemeral container URLs
        if (
          clean.includes('jaihanumandoor.com') ||
          clean.includes('ais-dev-') ||
          clean.includes('768916382182')
        ) {
          localStorage.removeItem(CUSTOM_API_URL_KEY);
          return '';
        }
        if (!isCapacitorOrNative() && window.location.origin) {
          if (
            (clean.includes('.run.app') && clean !== window.location.origin) ||
            ((clean.includes('localhost') || clean.includes('127.0.0.1')) &&
              window.location.hostname !== 'localhost' &&
              window.location.hostname !== '127.0.0.1')
          ) {
            localStorage.removeItem(CUSTOM_API_URL_KEY);
            return '';
          }
        }
        return clean;
      }
    } catch {}
  }
  return '';
}

/**
 * Persists or clears custom API server URL in localStorage.
 */
export function setCustomApiBaseUrl(url: string): void {
  if (typeof window !== 'undefined') {
    try {
      const clean = (url || '').trim().replace(/\/$/, '');
      if (
        clean &&
        !clean.includes('jaihanumandoor.com') &&
        !clean.includes('ais-dev-') &&
        !clean.includes('768916382182')
      ) {
        localStorage.setItem(CUSTOM_API_URL_KEY, clean);
      } else {
        localStorage.removeItem(CUSTOM_API_URL_KEY);
      }
    } catch {}
  }
}

/**
 * Retrieves dynamically synced production API server URL from localStorage.
 * Automatically populated when app loads master data from Firestore settings.
 */
export function getCachedProductionApiUrl(): string {
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(CACHED_PROD_URL_KEY);
      if (cached && cached.trim()) {
        const clean = cached.trim().replace(/\/$/, '');
        if (
          clean.includes('jaihanumandoor.com') ||
          clean.includes('ais-dev-') ||
          clean.includes('768916382182')
        ) {
          localStorage.removeItem(CACHED_PROD_URL_KEY);
          return '';
        }
        return clean;
      }
    } catch {}
  }
  return '';
}

/**
 * Persists dynamically discovered production API server URL from Firestore settings.
 */
export function setCachedProductionApiUrl(url: string): void {
  if (typeof window !== 'undefined') {
    try {
      const clean = (url || '').trim().replace(/\/$/, '');
      if (
        clean &&
        !clean.includes('jaihanumandoor.com') &&
        !clean.includes('ais-dev-') &&
        !clean.includes('768916382182')
      ) {
        localStorage.setItem(CACHED_PROD_URL_KEY, clean);
      } else {
        localStorage.removeItem(CACHED_PROD_URL_KEY);
      }
    } catch {}
  }
}

/**
 * Detects whether the app is running in native Capacitor (Android WebView)
 * or local WebView schema where relative API routes will otherwise hit bundled index.html.
 */
export function isCapacitorOrNative(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as any).Capacitor;
  const isCapNative =
    typeof cap?.isNativePlatform === 'function'
      ? Boolean(cap.isNativePlatform())
      : typeof cap?.getPlatform === 'function'
      ? cap.getPlatform() === 'android' || cap.getPlatform() === 'ios'
      : false;
  const protocol = window.location.protocol;
  const hostname = window.location.hostname;
  const port = window.location.port;
  const isNativeProtocol =
    protocol === 'capacitor:' || protocol === 'ionic:' || protocol === 'file:';
  // Capacitor Android uses androidScheme: "https" -> https://localhost (no port)
  const isCapacitorHttpsLocalhost = protocol === 'https:' && hostname === 'localhost' && !port;
  const isAndroidWebViewLocalhost =
    hostname === 'localhost' && /\bwv\b/i.test(typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');
  return isCapNative || isNativeProtocol || isCapacitorHttpsLocalhost || isAndroidWebViewLocalhost;
}

/**
 * Returns the resolved API base URL.
 * In standard web browser execution (non-native), ALWAYS prefers relative same-origin routing ('')
 * so API requests hit the Express backend on the exact same origin without CORS or stale URL failures.
 * In native Capacitor (Android APK), connects directly to the verified production Cloud Run backend.
 */
export function getApiBaseUrl(): string {
  // In standard web browser execution (non-native), ALWAYS use relative same-origin routing ('')
  // so all API requests route directly to the Express backend on the current origin.
  if (typeof window !== 'undefined' && !isCapacitorOrNative()) {
    return '';
  }

  const custom = getCustomApiBaseUrl();
  if (custom && !custom.includes('ais-dev-') && !custom.includes('768916382182')) {
    return custom;
  }

  const envUrl = (import.meta as any).env?.VITE_API_BASE_URL || (import.meta as any).env?.VITE_APP_URL;
  if (
    typeof envUrl === 'string' &&
    envUrl.trim() &&
    !envUrl.includes('jaihanumandoor.com') &&
    !envUrl.includes('ais-dev-') &&
    !envUrl.includes('768916382182')
  ) {
    return envUrl.trim().replace(/\/$/, '');
  }

  const cachedProd = getCachedProductionApiUrl();
  if (cachedProd && !cachedProd.includes('ais-dev-') && !cachedProd.includes('768916382182')) {
    return cachedProd;
  }

  return PRODUCTION_API_BASE_URL;
}

export interface SafeJsonResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  isHtml?: boolean;
  status: number;
}

/**
 * Safely parses an HTTP response, strictly validating Content-Type and HTTP status
 * BEFORE attempting JSON deserialization. Prevents "Unexpected token '<'" exceptions
 * when the server or a reverse proxy returns HTML error pages or SPA fallback documents.
 */
export async function parseSafeJsonResponse<T = any>(
  res: Response,
  actionName = 'Operation'
): Promise<SafeJsonResponse<T>> {
  const status = res.status;
  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.toLowerCase().includes('application/json');

  if (!isJson) {
    let previewText = '';
    try {
      previewText = await res.text();
    } catch {}

    const isHtml = previewText.trim().startsWith('<') || contentType.toLowerCase().includes('text/html');
    const cleanError = isHtml
      ? `Server returned an HTML document (${status}) instead of valid JSON for ${actionName}. The backend route may be missing, waking up, or intercepted by SPA routing.`
      : `Server returned non-JSON response (${contentType || 'unknown'}, status ${status}) for ${actionName}.`;

    return {
      success: false,
      error: cleanError,
      isHtml,
      status,
    };
  }

  try {
    const data = await res.json();
    if (!res.ok) {
      const errorMsg = data?.error || data?.message || `${actionName} failed with HTTP status ${status}`;
      return {
        success: false,
        error: errorMsg,
        data,
        status,
      };
    }

    return {
      success: true,
      data: data as T,
      status,
    };
  } catch (err: any) {
    return {
      success: false,
      error: `Failed to parse JSON response for ${actionName}: ${err.message || 'Malformed JSON'}`,
      status,
    };
  }
}

function updateLocalCatalogDoor(savedDoor: Door): void {
  try {
    const cached = localStorage.getItem(CATALOG_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && Array.isArray(parsed.doors)) {
        const idx = parsed.doors.findIndex((d: Door) => d.id === savedDoor.id);
        if (idx !== -1) {
          parsed.doors[idx] = savedDoor;
        } else {
          parsed.doors.unshift(savedDoor);
        }
        localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(parsed));
      }
    }
  } catch {}
}

function removeLocalCatalogDoor(doorId: string): void {
  try {
    const cached = localStorage.getItem(CATALOG_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && Array.isArray(parsed.doors)) {
        parsed.doors = parsed.doors.filter((d: Door) => d.id !== doorId);
        localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(parsed));
      }
    }
  } catch {}
}

/**
 * Resolves a relative path to a fully qualified API URL when needed.
 */
export function resolveApiUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  const base = getApiBaseUrl();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${cleanPath}`;
}

/**
 * Resolves a product or banner image URL with base server URL or fallback.
 */
/**
 * Resolves a product or banner image URL with base server URL or fallback.
 * Automatically extracts and normalizes /uploads/ paths from stale dev URLs or private R2 URLs
 * to ensure images always load reliably via the same-origin backend proxy.
 */
export function resolveImageUrl(path: string | undefined | null, fallback?: string): string {
  const defaultFallback = fallback || 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80';
  if (!path || !path.trim()) return defaultFallback;

  const trimmed = path.trim();

  // Data URLs and Blob URLs are used as-is
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  // If path contains /uploads/ (regardless of whether it was stored with an obsolete dev container URL,
  // a local test host, or private Cloudflare R2 bucket URL):
  const uploadsIdx = trimmed.lastIndexOf('/uploads/');
  if (uploadsIdx !== -1) {
    const filename = trimmed.slice(uploadsIdx + '/uploads/'.length).split('?')[0].split('#')[0];
    if (filename) {
      if (typeof window !== 'undefined' && !isCapacitorOrNative()) {
        return '/uploads/' + filename;
      }
      const base = getApiBaseUrl();
      return base ? base + '/uploads/' + filename : '/uploads/' + filename;
    }
  }

  // Handle prefix like uploads/filename.ext
  if (trimmed.startsWith('uploads/')) {
    const filename = trimmed.slice('uploads/'.length).split('?')[0].split('#')[0];
    if (filename) {
      if (typeof window !== 'undefined' && !isCapacitorOrNative()) {
        return '/uploads/' + filename;
      }
      const base = getApiBaseUrl();
      return base ? base + '/uploads/' + filename : '/uploads/' + filename;
    }
  }

  // Handle /api/bunny/media/... URLs (strip stale origins on web, resolve to production API on Android APK)
  const bunnyMediaIdx = trimmed.lastIndexOf('/api/bunny/media/');
  if (bunnyMediaIdx !== -1) {
    const bunnyPathPart = trimmed.slice(bunnyMediaIdx + '/api/bunny/media/'.length).split('?')[0].split('#')[0];
    if (bunnyPathPart) {
      const cleanBunnyPath = '/api/bunny/media/' + bunnyPathPart;
      if (typeof window !== 'undefined' && !isCapacitorOrNative()) {
        return cleanBunnyPath;
      }
      const base = getApiBaseUrl();
      return base ? base + cleanBunnyPath : cleanBunnyPath;
    }
  }

  // Handle Bunny Pull Zone CDN URLs directly (public HTTPS CDN)
  if (trimmed.includes('.b-cdn.net/')) {
    return trimmed;
  }

  // Handle legacy Cloudflare R2 direct URLs (private bucket access is disabled, so route via backend proxy)
  if (trimmed.includes('r2.cloudflarestorage.com')) {
    const filename = trimmed.split('/').pop()?.split('?')[0].split('#')[0];
    if (filename) {
      if (typeof window !== 'undefined' && !isCapacitorOrNative()) {
        return '/uploads/' + filename;
      }
      const base = getApiBaseUrl();
      return base ? base + '/uploads/' + filename : '/uploads/' + filename;
    }
  }

  // Normalize /api/drive/media/:fileId paths (strip any stale ais-dev/localhost origin on web, use production base on native)
  const driveMediaIdx = trimmed.lastIndexOf('/api/drive/media/');
  if (driveMediaIdx !== -1) {
    const fileIdPart = trimmed.slice(driveMediaIdx + '/api/drive/media/'.length).split('?')[0].split('#')[0];
    if (fileIdPart) {
      const cleanDrivePath = '/api/drive/media/' + fileIdPart;
      if (typeof window !== 'undefined' && !isCapacitorOrNative()) {
        return cleanDrivePath;
      }
      const base = getApiBaseUrl();
      return base ? base + cleanDrivePath : cleanDrivePath;
    }
  }

  // If it's an obsolete dev container URL, strip the obsolete domain and route to production
  if (trimmed.includes('ais-dev-') || trimmed.includes('768916382182')) {
    try {
      const parsed = new URL(trimmed);
      const cleanPath = parsed.pathname || defaultFallback;
      if (typeof window !== 'undefined' && !isCapacitorOrNative()) {
        return cleanPath;
      }
      const base = getApiBaseUrl();
      return base ? base + cleanPath : cleanPath;
    } catch {
      return defaultFallback;
    }
  }

  // Legitimate external image URLs (e.g. Unsplash, external CDN)
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  // Relative path
  const cleanPath = trimmed.startsWith('/') ? trimmed : '/' + trimmed;
  if (typeof window !== 'undefined' && !isCapacitorOrNative()) {
    return cleanPath;
  }
  const base = getApiBaseUrl();
  return base ? base + cleanPath : cleanPath;
}

export async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  retries = 3,
  backoffMs = 300
): Promise<Response> {
  const fullUrl = resolveApiUrl(url);
  const isNative = isCapacitorOrNative();
  const effectiveTimeout = isNative ? 3000 : 15000;
  const maxAttempts = isNative ? 1 : retries;

  let lastError: any = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), effectiveTimeout);
    const signal = options.signal || controller.signal;

    try {
      const response = await fetch(fullUrl, {
        ...options,
        signal,
      });
      clearTimeout(timeoutId);

      // Retry on 502/503/504 (transient server/proxy gateway errors)
      if ((response.status === 502 || response.status === 503 || response.status === 504) && attempt < maxAttempts - 1) {
        await new Promise(r => setTimeout(r, backoffMs * Math.pow(2, attempt)));
        continue;
      }

      return response;
    } catch (err: any) {
      clearTimeout(timeoutId);
      lastError = err;
      if (attempt < maxAttempts - 1) {
        await new Promise(r => setTimeout(r, backoffMs * Math.pow(2, attempt)));
      }
    }
  }

  throw lastError || new Error(`Network request failed for ${url}`);
}

/**
 * Helper for API fetches that ensures URLs are resolved correctly on all platforms,
 * includes same-origin credentials, and automatically falls back to relative same-origin
 * routing if a custom/cached base URL fails at the network layer.
 */
export async function apiFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const cleanRelative = url.startsWith('/') ? url : `/${url}`;
  const fullUrl = resolveApiUrl(url);
  const isSameOrigin = fullUrl.startsWith('/');
  const isNative = isCapacitorOrNative();

  const fetchOpts: RequestInit = {
    ...(isSameOrigin ? { credentials: 'same-origin' } : {}),
    ...options,
  };

  let nativeController: AbortController | null = null;
  let nativeTimeoutId: any = null;

  const isHeavyMediaEndpoint =
    url.includes('/api/upload') ||
    url.includes('video') ||
    url.includes('drive-image') ||
    url.includes('drive-media') ||
    url.includes('import') ||
    url.includes('preview') ||
    url.includes('/api/admin/all-data') ||
    url.includes('wood-analysis') ||
    url.includes('detect-wood') ||
    url.includes('/api/ai/');

  if (!options.signal) {
    nativeController = new AbortController();
    fetchOpts.signal = nativeController.signal;
    const timeoutMs =
      url.includes('import') || url.includes('video')
        ? 90000
        : isHeavyMediaEndpoint
        ? 45000
        : isNative
        ? 15000
        : 25000;
    nativeTimeoutId = setTimeout(() => {
      try { nativeController?.abort(); } catch {}
    }, timeoutMs);
  }

  try {
    const res = await fetch(fullUrl, fetchOpts);
    if (nativeTimeoutId) clearTimeout(nativeTimeoutId);
    return res;
  } catch (err: any) {
    if (nativeTimeoutId) clearTimeout(nativeTimeoutId);
    // If running on native and the request failed with a non-production or stale custom URL,
    // purge the stale storage and retry against the verified PRODUCTION_API_BASE_URL
    if (isNative && !fullUrl.startsWith(PRODUCTION_API_BASE_URL)) {
      try {
        localStorage.removeItem(CUSTOM_API_URL_KEY);
        localStorage.removeItem(CACHED_PROD_URL_KEY);
      } catch {}
      const fallbackUrl = `${PRODUCTION_API_BASE_URL}${cleanRelative}`;
      return await fetch(fallbackUrl, fetchOpts);
    }
    // If a custom or external base URL was prepended in browser and threw Failed to fetch,
    // clear any stale custom base URL and retry against same-origin relative path
    if (fullUrl !== cleanRelative && typeof window !== 'undefined' && !isNative) {
      try {
        localStorage.removeItem(CUSTOM_API_URL_KEY);
      } catch {}
      return await fetch(cleanRelative, {
        credentials: 'same-origin',
        ...options,
      });
    }
    throw err;
  }
}

export function getAdminToken(): string | null {
  try {
    const existing = localStorage.getItem(ADMIN_TOKEN_KEY);
    if (existing && existing.trim()) {
      return existing.trim();
    }
    if (isClientAdminAuthorized()) {
      const minted = `firestore_admin_token_${Date.now()}`;
      localStorage.setItem(ADMIN_TOKEN_KEY, minted);
      return minted;
    }
  } catch {}
  return null;
}

export function setAdminToken(token: string): void {
  localStorage.setItem(ADMIN_TOKEN_KEY, token);
}

export function clearAdminToken(): void {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
}

export function getAdminAuthHeaders(): Record<string, string> {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Keep Customer session token strictly in memory (never localStorage); persistent reloads use HttpOnly cookie
let inMemoryCustomerSessionToken: string | null = null;

export function setCustomerMemoryToken(token: string | null): void {
  inMemoryCustomerSessionToken = token;
}

export function getCustomerMemoryToken(): string | null {
  return inMemoryCustomerSessionToken;
}

/**
 * Builds reverse-proxy-safe customer authentication headers for protected calculation endpoints.
 * Uses X-Customer-Token (plus HttpOnly cookie via credentials: 'include') rather than
 * Authorization: Bearer so Google Cloud Run / AI Studio proxies never intercept the request.
 */
export function buildCustomerCalcHeaders(includeJson = true): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    Accept: 'application/json',
  };
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (inMemoryCustomerSessionToken) {
    headers['X-Customer-Token'] = inMemoryCustomerSessionToken;
  }
  return headers;
}

function authHeaders(): HeadersInit {
  const token = getAdminToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// Guest Favorites (LocalStorage)
export function getGuestFavorites(): string[] {
  try {
    const raw = localStorage.getItem(GUEST_FAVORITES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function setGuestFavorites(ids: string[]): void {
  try {
    localStorage.setItem(GUEST_FAVORITES_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

export function toggleGuestFavorite(doorId: string): string[] {
  const current = getGuestFavorites();
  const exists = current.includes(doorId);
  const updated = exists ? current.filter(id => id !== doorId) : [...current, doorId];
  setGuestFavorites(updated);
  return updated;
}

// Guest Calculation History (LocalStorage)
export function getGuestCalculations(): UserCalculationRecord[] {
  try {
    const raw = localStorage.getItem(GUEST_CALCULATIONS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveGuestCalculation(data: {
  input: CalculationInput;
  result: CalculationResult;
  doorId?: string;
  doorName?: string;
  doorImage?: string;
  notes?: string;
  quotationId?: string;
}): { calculation: UserCalculationRecord; history: UserCalculationRecord[] } {
  const current = getGuestCalculations();
  const newRecord: UserCalculationRecord = {
    id: 'calc-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
    userId: 'guest',
    doorId: data.doorId,
    doorName: data.doorName || 'Custom Engineered Door',
    doorImage: data.doorImage,
    date: new Date().toISOString(),
    input: data.input,
    result: data.result,
    notes: data.notes,
    quotationId: data.quotationId,
  };
  const updated = [newRecord, ...current].slice(0, 50);
  try {
    localStorage.setItem(GUEST_CALCULATIONS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return { calculation: newRecord, history: updated };
}

export function deleteGuestCalculation(id: string): UserCalculationRecord[] {
  const current = getGuestCalculations();
  const updated = current.filter(c => c.id !== id);
  try {
    localStorage.setItem(GUEST_CALCULATIONS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function clearGuestCalculations(): void {
  try {
    localStorage.removeItem(GUEST_CALCULATIONS_KEY);
  } catch {
    // ignore
  }
}

// ---------------- Public Endpoints ----------------

export function invalidateLocalCatalogAndCalculatorCache(): void {
  try {
    localStorage.removeItem(CATALOG_CACHE_KEY);
    localStorage.removeItem(CALCULATOR_CACHE_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function fetchCatalog(): Promise<{
  doors: Door[];
  categories: Category[];
  banners: HomeBanner[];
  articles: Article[];
  teamMembers?: TeamMember[];
  settings: BusinessSettings;
}> {
  // 1. Try server HTTP API endpoint
  try {
    const res = await fetchWithRetry('/api/catalog', {}, 2, 300);
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = await res.json();
      const hasValidPayload = FEATURE_FLAGS.doorCatalogue
        ? data && Array.isArray(data.doors) && data.doors.length > 0
        : Boolean(data && data.settings);
      if (hasValidPayload) {
        const normalized = {
          doors: FEATURE_FLAGS.doorCatalogue && Array.isArray(data.doors) ? data.doors : [],
          categories: FEATURE_FLAGS.doorCatalogue && Array.isArray(data.categories) ? data.categories : [],
          banners: FEATURE_FLAGS.homeBanners && Array.isArray(data.banners) ? data.banners : [],
          articles: FEATURE_FLAGS.articlesBlog && Array.isArray(data.articles) ? data.articles : [],
          teamMembers: Array.isArray(data.teamMembers) ? data.teamMembers : [],
          settings: sanitizeBrandingSettings(data.settings),
        };
        try {
          localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(normalized));
          if (normalized.settings?.productionApiUrl) {
            setCachedProductionApiUrl(normalized.settings.productionApiUrl);
          }
        } catch {}
        return normalized;
      }
    }
  } catch (err: any) {
    console.warn('Network request for catalog failed, trying direct Firestore cloud store...', err.message || err);
  }

  // 2. Authoritative direct Firestore database fetch (Prioritized before local cache so Android APK always gets fresh admin updates)
  try {
    const fsData = await fetchDirectFirestoreData();
    const hasValidFsPayload = FEATURE_FLAGS.doorCatalogue
      ? fsData && Array.isArray(fsData.doors) && fsData.doors.length > 0
      : Boolean(fsData && fsData.settings);
    if (hasValidFsPayload) {
      const activeBanners = FEATURE_FLAGS.homeBanners
        ? (Array.isArray(fsData.banners)
            ? fsData.banners.filter((b: any) => b.active !== false)
            : DEFAULT_BANNERS)
        : [];
      const activeTeamMembers = Array.isArray(fsData.teamMembers)
        ? fsData.teamMembers
            .filter((m: any) => m.active !== false)
            .sort((a: any, b: any) => (a.displayOrder || 0) - (b.displayOrder || 0))
        : [];
      const catalogData = {
        doors: FEATURE_FLAGS.doorCatalogue && Array.isArray(fsData.doors) ? fsData.doors : [],
        categories: FEATURE_FLAGS.doorCatalogue
          ? (Array.isArray(fsData.categories) && fsData.categories.length > 0 ? fsData.categories : DEFAULT_CATEGORIES)
          : [],
        banners: activeBanners,
        articles: FEATURE_FLAGS.articlesBlog
          ? (Array.isArray(fsData.articles) && fsData.articles.length > 0 ? fsData.articles : DEFAULT_ARTICLES)
          : [],
        teamMembers: activeTeamMembers,
        settings: sanitizeBrandingSettings(fsData.settings),
      };
      try {
        localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(catalogData));
        if (fsData.settings?.productionApiUrl) {
          setCachedProductionApiUrl(fsData.settings.productionApiUrl);
        }
      } catch {}
      console.info('Restored catalog data directly from Firestore cloud store.');
      return catalogData;
    }
  } catch (fsErr: any) {
    console.warn('Direct Firestore catalog fallback error:', fsErr.message);
  }

  // 3. Check local client cache (Offline fallback)
  try {
    const cached = localStorage.getItem(CATALOG_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      const hasValidCache = FEATURE_FLAGS.doorCatalogue
        ? parsed && Array.isArray(parsed.doors) && parsed.doors.length > 0
        : Boolean(parsed && parsed.settings);
      if (hasValidCache) {
        console.info('Restored catalog data from client cache.');
        return {
          doors: FEATURE_FLAGS.doorCatalogue ? parsed.doors || [] : [],
          categories: FEATURE_FLAGS.doorCatalogue ? parsed.categories || [] : [],
          banners: FEATURE_FLAGS.homeBanners ? parsed.banners || [] : [],
          articles: FEATURE_FLAGS.articlesBlog ? parsed.articles || [] : [],
          teamMembers: Array.isArray(parsed.teamMembers) ? parsed.teamMembers : [],
          settings: sanitizeBrandingSettings(parsed.settings),
        };
      }
    }
  } catch {}

  // 4. Guaranteed offline fallback dataset (Ensures zero blank screens)
  console.info('Using built-in master settings fallback.');
  return {
    doors: FEATURE_FLAGS.doorCatalogue ? DEFAULT_DOORS : [],
    categories: FEATURE_FLAGS.doorCatalogue ? DEFAULT_CATEGORIES : [],
    banners: FEATURE_FLAGS.homeBanners ? DEFAULT_BANNERS : [],
    articles: FEATURE_FLAGS.articlesBlog ? DEFAULT_ARTICLES : [],
    teamMembers: [],
    settings: DEFAULT_SETTINGS,
  };
}

export async function fetchCalculatorData(): Promise<{
  materials: DoorMaterial[];
  finishes: PolishFinish[];
  frames: ChaukhatFrame[];
  hardware: HardwareItem[];
  settings: BusinessSettings;
}> {
  // 1. Try server HTTP API endpoint
  try {
    const res = await fetchWithRetry('/api/calculator-data', {}, 2, 300);
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = await res.json();
      const result = {
        materials: Array.isArray(data.materials) && data.materials.length > 0 ? data.materials : DEFAULT_MATERIALS,
        finishes: Array.isArray(data.finishes) && data.finishes.length > 0 ? data.finishes : DEFAULT_FINISHES,
        frames: Array.isArray(data.frames) && data.frames.length > 0 ? data.frames : DEFAULT_FRAMES,
        hardware: Array.isArray(data.hardware) && data.hardware.length > 0 ? data.hardware : DEFAULT_HARDWARE,
        settings: data.settings || DEFAULT_SETTINGS,
      };
      try {
        localStorage.setItem(CALCULATOR_CACHE_KEY, JSON.stringify(result));
      } catch {}
      return result;
    }
  } catch (err: any) {
    console.warn('Network request for calculator data failed, checking Firestore and cache...', err.message || err);
  }

  // 2. Authoritative direct Firestore database fetch (Prioritized before local cache so Android APK always gets fresh rates)
  try {
    const fsData = await fetchDirectFirestoreData();
    if (fsData) {
      const result = {
        materials: Array.isArray(fsData.materials) && fsData.materials.length > 0 ? fsData.materials.filter((m: any) => m.active !== false) : DEFAULT_MATERIALS,
        finishes: Array.isArray(fsData.finishes) && fsData.finishes.length > 0 ? fsData.finishes.filter((f: any) => f.active !== false) : DEFAULT_FINISHES,
        frames: Array.isArray(fsData.frames) && fsData.frames.length > 0 ? fsData.frames.filter((fr: any) => fr.active !== false) : DEFAULT_FRAMES,
        hardware: Array.isArray(fsData.hardware) && fsData.hardware.length > 0 ? fsData.hardware.filter((h: any) => h.active !== false) : DEFAULT_HARDWARE,
        settings: fsData.settings || DEFAULT_SETTINGS,
      };
      try {
        localStorage.setItem(CALCULATOR_CACHE_KEY, JSON.stringify(result));
      } catch {}
      return result;
    }
  } catch (fsErr: any) {
    console.warn('Direct Firestore calculator data error:', fsErr.message);
  }

  // 3. Check local client cache (Offline fallback)
  try {
    const cached = localStorage.getItem(CALCULATOR_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && Array.isArray(parsed.materials) && parsed.materials.length > 0) {
        return parsed;
      }
    }
  } catch {}

  // 4. Guaranteed offline fallback master rates
  return {
    materials: DEFAULT_MATERIALS,
    finishes: DEFAULT_FINISHES,
    frames: DEFAULT_FRAMES,
    hardware: DEFAULT_HARDWARE,
    settings: DEFAULT_SETTINGS,
  };
}

export async function calculatePrice(input: CalculationInput): Promise<CalculationResult> {
  const res = await fetchWithRetry('/api/calculate', {
    method: 'POST',
    credentials: 'include',
    headers: buildCustomerCalcHeaders(true),
    body: JSON.stringify(input),
  }, 2, 300);
  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({}));
    const err = new Error(
      errPayload?.error ||
        (res.status === 401
          ? 'Please login with your mobile number to view your calculation results.'
          : 'Calculation failed')
    ) as Error & { status?: number; code?: string; errorCode?: string };
    err.status = res.status;
    err.errorCode = errPayload?.errorCode;
    if (
      res.status === 401 ||
      errPayload?.errorCode === 'CUSTOMER_AUTH_REQUIRED' ||
      errPayload?.errorCode === 'CUSTOMER_SESSION_EXPIRED'
    ) {
      err.code = 'CUSTOMER_AUTH_REQUIRED';
    }
    throw err;
  }
  return res.json();
}

export async function createQuotation(data: {
  customerName: string;
  customerPhone: string;
  customerCity?: string;
  doorId?: string;
  doorName?: string;
  doorImage?: string;
  notes?: string;
  widthInch: number;
  heightInch: number;
  materialId: string;
  finishId: string;
  frameId: string;
  hardwareId: string;
  hardwareQty: number;
}): Promise<{ quotation: Quotation; settings: BusinessSettings }> {
  const res = await fetchWithRetry('/api/quotes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  }, 2, 400);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Failed to create quotation' }));
    throw new Error(err.error || 'Failed to create quotation');
  }
  return res.json();
}

// ---------------- Customer Favorites & Calculations (Client Storage) ----------------

export async function toggleUserFavorite(doorId: string): Promise<{
  favoriteDoorIds: string[];
  isFavorite: boolean;
}> {
  const updated = toggleGuestFavorite(doorId);
  return {
    favoriteDoorIds: updated,
    isFavorite: updated.includes(doorId),
  };
}

export async function fetchUserFavorites(): Promise<Door[]> {
  const guestIds = getGuestFavorites();
  if (guestIds.length === 0) return [];
  const catalog = await fetchCatalog();
  return catalog.doors.filter(d => guestIds.includes(d.id));
}

export async function saveUserCalculation(data: {
  input: CalculationInput;
  result: CalculationResult;
  doorId?: string;
  doorName?: string;
  doorImage?: string;
  notes?: string;
  quotationId?: string;
}): Promise<{ calculation: UserCalculationRecord; history: UserCalculationRecord[] }> {
  return saveGuestCalculation(data);
}

export async function fetchUserCalculations(): Promise<UserCalculationRecord[]> {
  return getGuestCalculations();
}

export async function deleteUserCalculation(id: string): Promise<UserCalculationRecord[]> {
  return deleteGuestCalculation(id);
}

export async function clearUserCalculations(): Promise<void> {
  clearGuestCalculations();
}


export interface ImageUploadOptions {
  /** Target Google Drive subfolder category (e.g. products, catalog, banners, delivery) */
  category?: string;
  /** Optional file description saved on Google Drive */
  description?: string;
  /** Maximum width or height in pixels (default: 1680 for door/product photos, 1920 for banners) */
  maxDimension?: number;
  /** JPEG/WebP compression quality between 0.1 and 1.0 (default: 0.82 to preserve wood grain and carving detail) */
  quality?: number;
  /** Force preservation of alpha transparency (default: auto-detected for PNG/WebP cutouts) */
  preserveTransparency?: boolean;
  /** Skip recompression if file is already <= this size in bytes and within maxDimension (default: 320 KB) */
  skipThresholdBytes?: number;
  /** Optional progress callback (0 to 100) */
  onProgress?: (percent: number, stage?: 'optimizing' | 'uploading') => void;
}

export interface ImageOptimizationResult {
  file: File;
  originalSize: number;
  optimizedSize: number;
  width: number;
  height: number;
  skipped: boolean;
  durationMs: number;
}

export interface UploadedImageResponse {
  url: string;
  fileId?: string;
  filename?: string;
  mimeType?: string;
  storageType?: string;
  originalSize?: number;
  optimizedSize?: number;
  width?: number;
  height?: number;
  durationMs?: number;
}

export function inferMediaKindAndMime(file: File): {
  kind: 'image' | 'video' | 'model3d' | 'unknown';
  mimeType: string;
  extension: string;
} {
  const rawType = (file.type || '').toLowerCase().split(';')[0].trim();
  const rawName = (file.name || '').toLowerCase().trim();
  const dotIdx = rawName.lastIndexOf('.');
  const rawExt = dotIdx !== -1 ? rawName.slice(dotIdx) : '';

  const videoExts: Record<string, string> = {
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.m4v': 'video/mp4',
    '.3gp': 'video/3gpp',
    '.mkv': 'video/x-matroska',
  };
  const modelExts: Record<string, string> = {
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
  };
  const imageExts: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.avif': 'image/avif',
    '.heic': 'image/heic',
    '.heif': 'image/heif',
    '.bmp': 'image/bmp',
  };

  if (rawType.startsWith('video/') || (rawExt && videoExts[rawExt])) {
    const ext = videoExts[rawExt] ? rawExt : rawType.includes('webm') ? '.webm' : rawType.includes('quicktime') ? '.mov' : '.mp4';
    return {
      kind: 'video',
      mimeType: rawType.startsWith('video/') ? rawType : (videoExts[rawExt] || 'video/mp4'),
      extension: ext,
    };
  }

  if (rawType.includes('gltf') || (rawExt && modelExts[rawExt])) {
    const ext = rawExt === '.gltf' ? '.gltf' : '.glb';
    return {
      kind: 'model3d',
      mimeType: modelExts[ext] || 'model/gltf-binary',
      extension: ext,
    };
  }

  if (rawType.startsWith('image/') || (rawExt && imageExts[rawExt])) {
    const ext = imageExts[rawExt]
      ? rawExt
      : rawType.includes('png')
      ? '.png'
      : rawType.includes('webp')
      ? '.webp'
      : rawType.includes('gif')
      ? '.gif'
      : rawType.includes('svg')
      ? '.svg'
      : '.jpg';
    return {
      kind: 'image',
      mimeType: rawType.startsWith('image/') ? rawType : (imageExts[rawExt] || 'image/jpeg'),
      extension: ext,
    };
  }

  // Android WebView content:// URIs sometimes produce empty type "" or "application/octet-stream"
  if (!rawType || rawType === 'application/octet-stream' || rawType === 'binary/octet-stream') {
    if (rawName.includes('video') || rawName.includes('vid_') || rawName.includes('mp4')) {
      return { kind: 'video', mimeType: 'video/mp4', extension: '.mp4' };
    }
    return { kind: 'unknown', mimeType: 'application/octet-stream', extension: rawExt || '.jpg' };
  }

  return { kind: 'unknown', mimeType: rawType, extension: rawExt || '.bin' };
}

/**
 * Checks if a canvas contains any semi-transparent or transparent pixels by sampling a grid.
 */
function canvasHasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  try {
    const sampleW = Math.min(width, 64);
    const sampleH = Math.min(height, 64);
    const stepX = Math.max(1, Math.floor(width / sampleW));
    const stepY = Math.max(1, Math.floor(height / sampleH));
    const imgData = ctx.getImageData(0, 0, width, height).data;
    for (let y = 0; y < height; y += stepY) {
      for (let x = 0; x < width; x += stepX) {
        const alphaIndex = (y * width + x) * 4 + 3;
        if (imgData[alphaIndex] < 250) {
          return true;
        }
      }
    }
  } catch {
    // If tainted or unavailable, assume transparent to be safe
    return true;
  }
  return false;
}

/**
 * Decodes an image file efficiently in the browser using native createImageBitmap (respecting EXIF orientation)
 * with hardware-accelerated downscaling and a fast object-URL fallback.
 */
async function decodeImageSource(file: File, targetMaxDim?: number): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof window !== 'undefined' && typeof createImageBitmap === 'function') {
    try {
      const bitmapOpts: ImageBitmapOptions = { imageOrientation: 'from-image' };
      if (targetMaxDim && targetMaxDim > 0) {
        bitmapOpts.resizeWidth = targetMaxDim;
        bitmapOpts.resizeQuality = 'high';
      }
      const bitmap = await createImageBitmap(file, bitmapOpts);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => {
          try {
            bitmap.close();
          } catch {}
        },
      };
    } catch {
      // Fall through to HTMLImageElement + objectURL
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode image file. Please select a valid JPG, PNG, or WebP photo.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Compresses and resizes an image in the browser before upload while preserving aspect ratio,
 * orientation, wood grain detail, and PNG cutout transparency.
 */
export async function optimizeImageForUpload(
  file: File,
  options: ImageUploadOptions = {}
): Promise<ImageOptimizationResult> {
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const maxDimension = options.maxDimension ?? 1680;
  const quality = options.quality ?? 0.82;
  const skipThresholdBytes = options.skipThresholdBytes ?? 320 * 1024;

  const inferred = inferMediaKindAndMime(file);

  // Never attempt canvas compression on non-image files, SVG vector graphics, or animated GIFs
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    inferred.kind === 'video' ||
    inferred.kind === 'model3d' ||
    (inferred.kind === 'unknown' && file.type && !file.type.startsWith('image/') && file.type !== 'application/octet-stream') ||
    inferred.mimeType === 'image/svg+xml' ||
    inferred.mimeType === 'image/gif'
  ) {
    return {
      file,
      originalSize: file.size,
      optimizedSize: file.size,
      width: 0,
      height: 0,
      skipped: true,
      durationMs: 0,
    };
  }

  const decoded = await decodeImageSource(file, maxDimension);
  try {
    const origWidth = decoded.width;
    const origHeight = decoded.height;
    const needsResize = origWidth > maxDimension || origHeight > maxDimension;

    const isStandardWebImage =
      file.type === 'image/jpeg' || file.type === 'image/jpg' || file.type === 'image/webp' || file.type === 'image/png';

    // Skip recompression when the image is already compact and within target dimensions
    if (!needsResize && file.size <= skipThresholdBytes && isStandardWebImage) {
      const elapsed = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime);
      return {
        file,
        originalSize: file.size,
        optimizedSize: file.size,
        width: origWidth,
        height: origHeight,
        skipped: true,
        durationMs: elapsed,
      };
    }

    let targetWidth = origWidth;
    let targetHeight = origHeight;
    if (needsResize) {
      if (origWidth >= origHeight) {
        targetWidth = maxDimension;
        targetHeight = Math.max(1, Math.round((origHeight * maxDimension) / origWidth));
      } else {
        targetHeight = maxDimension;
        targetWidth = Math.max(1, Math.round((origWidth * maxDimension) / origHeight));
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        file,
        originalSize: file.size,
        optimizedSize: file.size,
        width: origWidth,
        height: origHeight,
        skipped: true,
        durationMs: 0,
      };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(decoded.source, 0, 0, targetWidth, targetHeight);

    const isPngOrWebp =
      file.type === 'image/png' ||
      file.type === 'image/webp' ||
      file.name?.toLowerCase().endsWith('.png') ||
      file.name?.toLowerCase().endsWith('.webp');

    let keepAlpha = Boolean(options.preserveTransparency);
    if (!keepAlpha && isPngOrWebp) {
      keepAlpha = canvasHasTransparency(ctx, targetWidth, targetHeight);
    }

    const outputMime = keepAlpha ? 'image/png' : 'image/jpeg';
    const outputExt = keepAlpha ? '.png' : '.jpg';

    const blob = await new Promise<Blob | null>(resolve => {
      canvas.toBlob(b => resolve(b), outputMime, keepAlpha ? undefined : quality);
    });

    if (!blob) {
      return {
        file,
        originalSize: file.size,
        optimizedSize: file.size,
        width: origWidth,
        height: origHeight,
        skipped: true,
        durationMs: 0,
      };
    }

    // If recompression did not reduce size and no resize occurred, keep the original file untouched
    if (!needsResize && blob.size >= file.size) {
      const elapsed = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime);
      return {
        file,
        originalSize: file.size,
        optimizedSize: file.size,
        width: origWidth,
        height: origHeight,
        skipped: true,
        durationMs: elapsed,
      };
    }

    const baseName = (file.name || 'door-photo').replace(/\.[^/.]+$/, '');
    const optimizedFile = new File([blob], `${baseName}${outputExt}`, {
      type: outputMime,
      lastModified: Date.now(),
    });

    const elapsed = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime);
    return {
      file: optimizedFile,
      originalSize: file.size,
      optimizedSize: optimizedFile.size,
      width: targetWidth,
      height: targetHeight,
      skipped: false,
      durationMs: elapsed,
    };
  } finally {
    decoded.cleanup();
  }
}

/**
 * Compresses an image file on the client using HTML5 Canvas to a web-optimized permanent data URL.
 * Used as an offline/serverless fallback for standalone Android APK builds when the HTTP upload endpoint is unreachable.
 */
export async function compressImageToDataUrl(file: File, maxDimension = 1000, quality = 0.80): Promise<string> {
  const optimized = await optimizeImageForUpload(file, {
    maxDimension,
    quality,
    skipThresholdBytes: 180 * 1024,
  });

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to encode optimized image as Data URL'));
    reader.readAsDataURL(optimized.file);
  });
}

function resolveSafeUploadFilename(file: File, fallbackPrefix = 'jhd_media'): string {
  const inferred = inferMediaKindAndMime(file);
  const rawName = (file.name || '').trim();
  const isGenericBlob =
    !rawName ||
    rawName === 'blob' ||
    rawName.startsWith('image:') ||
    rawName.startsWith('video:') ||
    rawName.startsWith('content://');

  if (!isGenericBlob) {
    const clean = rawName.replace(/[^a-zA-Z0-9_.-]/g, '_');
    const hasExt = /\.[a-z0-9]{2,5}$/i.test(clean);
    return hasExt ? clean : `${clean}${inferred.extension}`;
  }

  const ext = inferred.extension && inferred.extension !== '.bin' ? inferred.extension : '.jpg';
  return `${fallbackPrefix}_${Date.now()}${ext}`;
}

/**
 * Uploads a binary File via XMLHttpRequest with real upload progress events, metadata fields, and strict timeout.
 */
export function uploadFileWithProgress(
  endpoint: string,
  fileToUpload: File,
  onProgress?: (percent: number) => void,
  timeoutMs = 90000,
  extraFields?: Record<string, string | undefined>
): Promise<{ ok: boolean; status: number; errorCode?: string; data?: any; error?: string; isHtml?: boolean }> {
  return new Promise((resolve, reject) => {
    const fullUrl = resolveApiUrl(endpoint);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', fullUrl, true);
    xhr.timeout = timeoutMs;

    const token = getAdminToken();
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          const pct = Math.min(97, Math.max(10, Math.round((event.loaded / event.total) * 100)));
          onProgress(pct);
        }
      };
    }

    xhr.onload = () => {
      const status = xhr.status;
      const contentType = (xhr.getResponseHeader('content-type') || '').toLowerCase();
      const responseText = xhr.responseText || '';
      const isHtml = responseText.trim().startsWith('<') || contentType.includes('text/html');

      if (isHtml || !contentType.includes('application/json')) {
        resolve({
          ok: false,
          status,
          isHtml,
          errorCode: status === 404 ? 'ROUTE_NOT_DEPLOYED' : isHtml ? 'HTML_RESPONSE' : 'NON_JSON_RESPONSE',
          error:
            status === 404
              ? `Backend route "${endpoint}" returned 404 Not Found on "${fullUrl}". Deploy the latest server revision to Cloud Run.`
              : isHtml
              ? `Upload server returned HTML (${status}) instead of JSON. Check Cloud Run URL & deployment.`
              : `Upload server returned non-JSON (${status})`,
        });
        return;
      }

      try {
        const parsed = JSON.parse(responseText);
        if (status >= 200 && status < 300 && parsed && parsed.url) {
          const returnedUrl = String(parsed.url || '').trim();
          const isLegacyLocalPath = returnedUrl.startsWith('/uploads/') || returnedUrl.includes('/uploads/');
          const isBunnyConfirmed =
            parsed.storageType === 'bunny_storage' &&
            parsed.bunnyVerified !== false &&
            !isLegacyLocalPath;

          if (!isBunnyConfirmed) {
            resolve({
              ok: false,
              status: 503,
              errorCode: 'NON_BUNNY_STORAGE_REJECTED',
              data: parsed,
              error: `Upload rejected: server returned non-Bunny storage (${parsed.storageType || 'local_disk'}: "${returnedUrl}") instead of verified Bunny.net Storage. Deploy the latest Cloud Run revision with BUNNY_STORAGE_PASSWORD configured.`,
            });
            return;
          }
          resolve({ ok: true, status, data: parsed });
        } else {
          const isRouteMissing = status === 404;
          resolve({
            ok: false,
            status,
            errorCode: parsed?.errorCode || (isRouteMissing ? 'ROUTE_NOT_DEPLOYED' : undefined),
            data: parsed,
            error: isRouteMissing
              ? `Route "${endpoint}" not found on "${fullUrl}" (${parsed?.error || 'HTTP 404'})`
              : parsed?.error || `Upload failed with HTTP ${status}`,
          });
        }
      } catch (err: any) {
        resolve({
          ok: false,
          status,
          errorCode: 'INVALID_JSON',
          error: `Malformed JSON response from upload server: ${err.message}`,
        });
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          `Network error during upload to ${fullUrl} (HTTP ${xhr.status || 0}). Check internet connection, HTTPS certificate, or Cloud Run server reachability.`
        )
      );
    };

    xhr.ontimeout = () => {
      reject(new Error(`Upload timed out after ${Math.round(timeoutMs / 1000)} seconds. Check connection or try a smaller file.`));
    };

    const formData = new FormData();
    const safeName = resolveSafeUploadFilename(fileToUpload, extraFields?.category ? `jhd_${extraFields.category}` : 'android_upload');
    formData.append('file', fileToUpload, safeName);
    if (extraFields) {
      for (const [key, val] of Object.entries(extraFields)) {
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          formData.append(key, String(val).trim());
        }
      }
    }
    xhr.send(formData);
  });
}

const uploadSessionCache = new Map<string, UploadedImageResponse>();

export async function uploadImage(
  file: File,
  options: ImageUploadOptions = {}
): Promise<UploadedImageResponse> {
  if (!file) {
    throw new Error('No image file provided for upload.');
  }

  const targetCategory = (options.category || 'products').trim() || 'products';
  const cacheKey = `${targetCategory}::${file.name}_${file.size}_${file.lastModified}`;
  if (uploadSessionCache.has(cacheKey)) {
    options.onProgress?.(100, 'uploading');
    console.info(`[AdminUpload] Returning cached upload for ${file.name} (${targetCategory})`);
    return uploadSessionCache.get(cacheKey)!;
  }

  const totalStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  options.onProgress?.(5, 'optimizing');

  // 1. Optimize & resize image in browser BEFORE uploading over the network
  let optimization: ImageOptimizationResult;
  try {
    optimization = await optimizeImageForUpload(file, {
      maxDimension: options.maxDimension ?? 1680,
      quality: options.quality ?? 0.82,
      preserveTransparency: options.preserveTransparency,
      skipThresholdBytes: options.skipThresholdBytes ?? 320 * 1024,
    });
  } catch (optErr: any) {
    console.warn('[AdminUpload] Browser image optimization fallback:', optErr.message);
    optimization = {
      file,
      originalSize: file.size,
      optimizedSize: file.size,
      width: 0,
      height: 0,
      skipped: true,
      durationMs: 0,
    };
  }

  options.onProgress?.(18, 'uploading');

  // 2. Upload photo securely through backend Express API -> Bunny.net Storage ONLY (never fallback to legacy /api/upload)
  const filename = resolveSafeUploadFilename(optimization.file, `door_${targetCategory}`);
  const candidateEndpoints = ['/api/admin/bunny/upload', '/api/admin/upload', '/api/admin/upload-image'];

  let uploadResult = await uploadFileWithProgress(
    candidateEndpoints[0],
    optimization.file,
    pct => options.onProgress?.(pct, 'uploading'),
    90000,
    {
      folder: targetCategory,
      category: targetCategory,
      mediaType: 'image',
      description: options.description || `Admin ${targetCategory} photo upload: ${filename}`,
    }
  );

  for (let i = 1; i < candidateEndpoints.length; i++) {
    if (uploadResult.ok || (uploadResult.status !== 404 && uploadResult.errorCode !== 'ROUTE_NOT_DEPLOYED')) {
      break;
    }
    uploadResult = await uploadFileWithProgress(
      candidateEndpoints[i],
      optimization.file,
      pct => options.onProgress?.(pct, 'uploading'),
      90000,
      {
        folder: targetCategory,
        category: targetCategory,
        mediaType: 'image',
        description: options.description || `Admin ${targetCategory} photo upload: ${filename}`,
      }
    );
  }

  if (!uploadResult.ok || !uploadResult.data?.url) {
    const codePrefix = uploadResult.errorCode ? `[${uploadResult.errorCode}] ` : '';
    throw new Error(`${codePrefix}${uploadResult.error || `Bunny Storage upload failed (HTTP ${uploadResult.status})`}`);
  }

  const totalDurationMs = Math.round(
    (typeof performance !== 'undefined' ? performance.now() : Date.now()) - totalStart
  );
  options.onProgress?.(100, 'uploading');

  const finalRes: UploadedImageResponse = {
    url: uploadResult.data.url,
    fileId: uploadResult.data.fileId || uploadResult.data.storagePath,
    filename: uploadResult.data.name || uploadResult.data.filename || filename,
    mimeType: uploadResult.data.mimeType,
    storageType: uploadResult.data.storageType || 'bunny_storage',
    originalSize: optimization.originalSize,
    optimizedSize: optimization.optimizedSize,
    width: optimization.width,
    height: optimization.height,
    durationMs: totalDurationMs,
  };

  console.info(
    `[AdminUpload] Photo uploaded via backend to ${finalRes.storageType} (${totalDurationMs}ms): url=${finalRes.url}`
  );

  try {
    uploadSessionCache.set(cacheKey, finalRes);
  } catch {}
  return finalRes;
}

export interface DriveMediaPreviewResult {
  success: boolean;
  fileId: string | null;
  isGoogleDrive: boolean;
  originalName?: string;
  originalUrl?: string;
  mimeType: string;
  extension: string;
  size: number;
  width?: number;
  height?: number;
  duration?: number;
  isVideo?: boolean;
  is3DModel?: boolean;
  isDriveEmbed?: boolean;
  embedUrl?: string;
  previewDataUrl?: string;
  previewPosterUrl?: string;
  previewUrl?: string;
  errorCode?: string;
}

export interface DriveMediaImportResult {
  success: boolean;
  deduplicated?: boolean;
  url: string;
  embedUrl?: string;
  isDriveEmbed?: boolean;
  filename: string;
  originalName?: string;
  originalUrl?: string;
  fileId: string | null;
  sourceFileId?: string | null;
  isGoogleDrive: boolean;
  isVideo?: boolean;
  is3DModel?: boolean;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
  duration?: number;
  storageType: string;
  downloadUrl?: string;
  storagePath?: string;
  firebaseBucket?: string;
  r2Bucket?: string;
  r2Key?: string;
  errorCode?: string;
}

export type DriveImagePreviewResult = DriveMediaPreviewResult;
export type DriveImageImportResult = DriveMediaImportResult;

export function isGoogleDriveEmbedUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim().toLowerCase();
  return trimmed.includes('drive.google.com/file/d/') && trimmed.includes('/preview');
}

export function sanitizeDriveUrlInput(rawUrl?: string | null): string {
  const cleaned = String(rawUrl || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .replace(/^["'<(\s]+|["'>)\s]+$/g, '');
  if (!cleaned) return '';

  // Extract first URL if pasted alongside WhatsApp/Android share text
  const urlMatch = cleaned.match(/https?:\/\/[^\s<>"']+/i);
  if (urlMatch && urlMatch[0]) {
    return urlMatch[0].replace(/[.,;]+$/, '');
  }

  // Handle schemeless Google Drive URLs (e.g. drive.google.com/file/d/ID/view?usp=sharing)
  const bareDriveMatch = cleaned.match(/(?:drive|docs)\.google\.com\/[^\s<>"']+/i);
  if (bareDriveMatch && bareDriveMatch[0]) {
    return `https://${bareDriveMatch[0].replace(/[.,;]+$/, '')}`;
  }

  return cleaned;
}

export async function readTextFromClipboard(inputEl?: HTMLInputElement | null): Promise<{
  text: string;
  source: 'web' | 'capacitor' | 'execCommand' | 'none';
  error?: string;
}> {
  let lastErr = '';

  // 1. Standard browser / WebView navigator.clipboard.readText()
  if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
    try {
      const clipText = await navigator.clipboard.readText();
      const cleaned = sanitizeDriveUrlInput(clipText) || String(clipText || '').trim();
      if (cleaned) {
        return { text: cleaned, source: 'web' };
      }
    } catch (err: any) {
      lastErr = String(err?.message || 'Web clipboard read blocked');
    }
  }

  // 2. Capacitor native Android / iOS Clipboard.read() fallback
  try {
    const nativeRead = await Clipboard.read();
    const rawNative = String(nativeRead?.value || '').trim();
    const cleanedNative = sanitizeDriveUrlInput(rawNative) || rawNative;
    if (cleanedNative) {
      return { text: cleanedNative, source: 'capacitor' };
    }
  } catch (capErr: any) {
    lastErr = String(capErr?.message || lastErr || 'Native clipboard read unavailable');
  }

  // 3. Fallback: focus input and trigger execCommand('paste')
  if (inputEl) {
    try {
      inputEl.focus();
      const ok = document.execCommand?.('paste');
      const val = sanitizeDriveUrlInput(inputEl.value) || String(inputEl.value || '').trim();
      if (ok && val) {
        return { text: val, source: 'execCommand' };
      }
    } catch {}
  }

  return {
    text: '',
    source: 'none',
    error: lastErr || 'Clipboard is empty or permission was denied.',
  };
}

export function isClientGoogleDriveFolderUrl(url?: string | null): boolean {
  const trimmed = sanitizeDriveUrlInput(url);
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.hostname.toLowerCase() === 'drive.google.com' &&
      /\/drive\/(?:u\/\d+\/)?folders\/[a-zA-Z0-9_-]{8,120}/i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

export function extractClientGoogleDriveFileId(url?: string | null): string | null {
  const trimmed = sanitizeDriveUrlInput(url);
  if (!trimmed || isClientGoogleDriveFolderUrl(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const isDriveHost =
      host === 'drive.google.com' ||
      host === 'docs.google.com' ||
      host === 'drive.usercontent.google.com' ||
      host.endsWith('.googleusercontent.com');
    if (!isDriveHost) return null;

    const pathMatch = parsed.pathname.match(/\/(?:file\/)?d\/([a-zA-Z0-9_-]{10,120})(?:\/|$|=)/);
    if (pathMatch && pathMatch[1]) {
      return pathMatch[1];
    }

    const idParam = parsed.searchParams.get('id');
    if (idParam && /^[a-zA-Z0-9_-]{10,120}$/.test(idParam.trim())) {
      return idParam.trim();
    }
  } catch {
    return null;
  }
  return null;
}

export interface DriveUrlInputValidation {
  isValid: boolean;
  isGoogleDrive: boolean;
  isFolder: boolean;
  fileId: string | null;
  normalizedUrl: string;
  error?: string;
}

export function validateDriveOrMediaUrlInput(rawUrl?: string | null): DriveUrlInputValidation {
  const trimmed = sanitizeDriveUrlInput(rawUrl);
  if (!trimmed) {
    return {
      isValid: false,
      isGoogleDrive: false,
      isFolder: false,
      fileId: null,
      normalizedUrl: '',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      isValid: false,
      isGoogleDrive: false,
      isFolder: false,
      fileId: null,
      normalizedUrl: trimmed,
      error: 'Please enter a valid https:// Google Drive sharing URL or media link.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      isValid: false,
      isGoogleDrive: false,
      isFolder: false,
      fileId: null,
      normalizedUrl: trimmed,
      error: 'Only https:// or http:// URLs are supported.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  const isDriveHost =
    host === 'drive.google.com' ||
    host === 'docs.google.com' ||
    host === 'drive.usercontent.google.com' ||
    host.endsWith('.googleusercontent.com');

  if (isClientGoogleDriveFolderUrl(trimmed)) {
    return {
      isValid: false,
      isGoogleDrive: true,
      isFolder: true,
      fileId: null,
      normalizedUrl: trimmed,
      error: 'Google Drive folder links cannot be imported directly. Open the folder and copy an individual file link.',
    };
  }

  const fileId = extractClientGoogleDriveFileId(trimmed);
  if (isDriveHost && !fileId) {
    return {
      isValid: false,
      isGoogleDrive: true,
      isFolder: false,
      fileId: null,
      normalizedUrl: trimmed,
      error: 'Could not extract a Google Drive File ID from this link. Expected /file/d/FILE_ID/view or ?id=FILE_ID.',
    };
  }

  return {
    isValid: true,
    isGoogleDrive: Boolean(fileId),
    isFolder: false,
    fileId,
    normalizedUrl: trimmed,
  };
}

export function getClientGoogleDriveDirectUrl(
  fileId: string,
  mediaType: 'image' | 'video' | 'model3d' | 'any' = 'image'
): string {
  const safeId = encodeURIComponent(fileId.trim());
  if (mediaType === 'video') {
    return `https://drive.google.com/file/d/${safeId}/preview`;
  }
  return `https://drive.google.com/uc?export=view&id=${safeId}`;
}

export function getClientGoogleDriveThumbnailUrl(fileId: string, size = 1600): string {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId.trim())}&sz=w${size}`;
}

async function diagnoseBackendNetworkFailure(
  endpointPath: string,
  targetUrl: string,
  rawErrorMsg: string
): Promise<string> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return `[OFFLINE] Device appears to be offline while calling "${targetUrl}". Connect to Wi-Fi/mobile data or use "Upload From Device".`;
  }

  const lowerErr = rawErrorMsg.toLowerCase();
  if (lowerErr.includes('abort') || lowerErr.includes('timeout')) {
    return `[TIMEOUT] Request to "${targetUrl}" timed out. The remote file may be large or the server is busy. Please retry or use "Upload From Device".`;
  }

  // Probe simple GET /api/health (no custom headers -> avoids CORS preflight) to separate CORS block from unreachable host
  const healthUrl = resolveApiUrl('/api/health');
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 5000);
    const probeRes = await fetch(healthUrl, { method: 'GET', signal: controller.signal });
    clearTimeout(tid);
    if (probeRes.ok) {
      return `[CORS_OR_PREFLIGHT_BLOCKED] Server is online (/api/health HTTP ${probeRes.status}), but "${endpointPath}" was blocked by browser/WebView CORS or rejected at preflight (${rawErrorMsg || 'Failed to fetch'}). Backend CORS / redeploy update is required; you can use Direct Drive Link Fallback below or "Upload From Device".`;
    }
    return `[BACKEND_HTTP_${probeRes.status}] Server probe returned HTTP ${probeRes.status} while trying "${targetUrl}" (${rawErrorMsg || 'Failed to fetch'}).`;
  } catch {
    return `[NETWORK_UNREACHABLE] Could not reach backend server at "${targetUrl}" (${rawErrorMsg || 'Failed to fetch'}). Check internet/DNS or use Direct Drive Link Fallback / "Upload From Device".`;
  }
}

async function callDriveMediaEndpoint<T extends { success: boolean; error?: string; errorCode?: string }>(
  endpointPath: string,
  cleanUrl: string,
  actionLabel: string,
  category = 'products',
  mediaType = 'any'
): Promise<T> {
  const token = getAdminToken();
  if (!token) {
    throw new Error(`[HTTP 401 • ADMIN_TOKEN_MISSING] Route "${endpointPath}": Unauthorized. Please sign in to the Admin Panel first.`);
  }

  let lastNetworkError = '';
  const targetUrl = resolveApiUrl(endpointPath);
  const candidateEndpoints = endpointPath.includes('/api/admin/drive-media/')
    ? mediaType === 'model3d'
      ? [
          endpointPath.replace('/api/admin/drive-media/', '/api/admin/drive-model/'),
          endpointPath,
          endpointPath.replace('/api/admin/drive-media/', '/api/admin/drive/'),
        ]
      : mediaType === 'video'
      ? [
          endpointPath.replace('/api/admin/drive-media/', '/api/admin/drive-video/'),
          endpointPath,
          endpointPath.replace('/api/admin/drive-media/', '/api/admin/drive/'),
        ]
      : mediaType === 'image'
      ? [
          endpointPath.replace('/api/admin/drive-media/', '/api/admin/drive-image/'),
          endpointPath,
          endpointPath.replace('/api/admin/drive-media/', '/api/admin/drive/'),
        ]
      : [
          endpointPath,
          endpointPath.replace('/api/admin/drive-media/', '/api/admin/drive-image/'),
          endpointPath.replace('/api/admin/drive-media/', '/api/admin/drive/'),
        ]
    : [endpointPath];

  for (const ep of candidateEndpoints) {
    try {
      const postRes = await apiFetch(ep, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: cleanUrl, category, mediaType }),
      });

      const parsedPost = await parseSafeJsonResponse<T>(postRes, actionLabel);
      if (parsedPost.success && parsedPost.data && parsedPost.data.success) {
        return parsedPost.data;
      }

      if (parsedPost.status === 401) {
        throw new Error(
          `[HTTP 401 • UNAUTHORIZED] Route "${ep}": ${parsedPost.error || 'Admin session expired. Please sign out and sign back in to the Admin Panel.'}`
        );
      }

      if (parsedPost.status === 404) {
        if (ep !== candidateEndpoints[candidateEndpoints.length - 1]) {
          continue;
        }
        throw new Error(
          `[HTTP 404 • ROUTE_NOT_DEPLOYED] Backend route "${ep}" returned 404 Not Found on "${resolveApiUrl(ep)}". Redeploy the backend to Cloud Run or use "Switch to Upload From Device".`
        );
      }

      if (!parsedPost.isHtml && parsedPost.status !== 405 && parsedPost.status !== 302) {
        const codePrefix = (parsedPost.data as any)?.errorCode
          ? `[HTTP ${parsedPost.status} • ${(parsedPost.data as any).errorCode}] `
          : `[HTTP ${parsedPost.status}] `;
        throw new Error(
          `${codePrefix}Route "${ep}": ${parsedPost.error || (parsedPost.data as any)?.error || `${actionLabel} failed.`}`
        );
      }
      lastNetworkError = parsedPost.error || `HTTP ${parsedPost.status} on ${ep}`;
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.startsWith('[HTTP ')) {
        throw err;
      }
      lastNetworkError = msg || 'Network connection error';
    }
  }

  // Fallback attempt: GET with query parameters (without leaking auth token in URL)
  try {
    const query = new URLSearchParams({ url: cleanUrl, category, mediaType });
    const getRes = await apiFetch(`${endpointPath}?${query.toString()}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

    const parsedGet = await parseSafeJsonResponse<T>(getRes, actionLabel);
    if (parsedGet.success && parsedGet.data && parsedGet.data.success) {
      return parsedGet.data;
    }

    if (parsedGet.status === 404) {
      throw new Error(
        `[HTTP 404 • ROUTE_NOT_DEPLOYED] Backend route "${endpointPath}" returned 404 Not Found on "${targetUrl}". Redeploy the backend to Cloud Run or use "Switch to Upload From Device".`
      );
    }

    if (parsedGet.status === 401) {
      throw new Error(
        `[HTTP 401 • UNAUTHORIZED] Route "${endpointPath}": ${parsedGet.error || 'Admin session expired. Please sign in to the Admin Panel again.'}`
      );
    }

    const codePrefix = (parsedGet.data as any)?.errorCode
      ? `[HTTP ${parsedGet.status} • ${(parsedGet.data as any).errorCode}] `
      : `[HTTP ${parsedGet.status}] `;
    throw new Error(
      `${codePrefix}Route "${endpointPath}": ${parsedGet.error || (parsedGet.data as any)?.error || `${actionLabel} failed.`}`
    );
  } catch (err: any) {
    const msg = String(err?.message || '');
    if (msg.startsWith('[HTTP ')) {
      throw err;
    }
    const diagnosed = await diagnoseBackendNetworkFailure(
      endpointPath,
      targetUrl,
      msg || lastNetworkError
    );
    throw new Error(diagnosed);
  }
}

export async function previewDriveOrExternalMedia(
  url: string,
  mediaType: 'image' | 'video' | 'model3d' | 'any' = 'any'
): Promise<DriveMediaPreviewResult> {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) {
    throw new Error('[EMPTY_URL] Please paste a Google Drive sharing link or direct HTTPS URL.');
  }

  return callDriveMediaEndpoint<DriveMediaPreviewResult>(
    '/api/admin/drive-media/preview',
    cleanUrl,
    'Preview Google Drive / Media URL',
    'products',
    mediaType
  );
}

export async function importDriveOrExternalMediaToStorage(
  url: string,
  category = 'products',
  mediaType: 'image' | 'video' | 'model3d' | 'any' = 'any'
): Promise<DriveMediaImportResult> {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) {
    throw new Error('[EMPTY_URL] Please paste a Google Drive sharing link or direct HTTPS URL.');
  }

  const imported = await callDriveMediaEndpoint<DriveMediaImportResult>(
    '/api/admin/drive-media/import',
    cleanUrl,
    'Import Media to Google Drive Storage',
    category,
    mediaType
  );

  return {
    ...imported,
    url: resolveImageUrl(imported.url),
  };
}

export async function previewDriveOrExternalImage(url: string): Promise<DriveImagePreviewResult> {
  return previewDriveOrExternalMedia(url, 'image');
}

export async function importDriveOrExternalImageToStorage(url: string, category = 'products'): Promise<DriveImageImportResult> {
  return importDriveOrExternalMediaToStorage(url, category, 'image');
}

export const importDriveOrExternalImageToR2 = importDriveOrExternalImageToStorage;

export async function uploadVideo(
  file: File,
  onProgress?: (percent: number) => void,
  category = 'videos'
): Promise<{ url: string; fileId?: string; filename?: string; mimeType?: string; size?: number; storageType?: string }> {
  if (!file) {
    throw new Error('No video file provided for upload.');
  }

  if (file.size > 100 * 1024 * 1024) {
    throw new Error('Video file size exceeds 100 MB maximum limit.');
  }

  onProgress?.(8);
  const filename = resolveSafeUploadFilename(file, 'product_video');
  const videoEndpoints = ['/api/admin/bunny/upload', '/api/admin/upload-video'];
  let uploadResult = await uploadFileWithProgress(
    videoEndpoints[0],
    file,
    onProgress,
    240000,
    {
      folder: category || 'videos',
      category: category || 'videos',
      mediaType: 'video',
      description: `Admin video upload: ${filename}`,
    }
  );

  for (let i = 1; i < videoEndpoints.length; i++) {
    if (uploadResult.ok || (uploadResult.status !== 404 && uploadResult.errorCode !== 'ROUTE_NOT_DEPLOYED')) {
      break;
    }
    uploadResult = await uploadFileWithProgress(
      videoEndpoints[i],
      file,
      onProgress,
      240000,
      {
        folder: category || 'videos',
        category: category || 'videos',
        mediaType: 'video',
        description: `Admin video upload: ${filename}`,
      }
    );
  }

  if (!uploadResult.ok || !uploadResult.data?.url) {
    const codePrefix = uploadResult.errorCode ? `[${uploadResult.errorCode}] ` : '';
    throw new Error(`${codePrefix}${uploadResult.error || `Bunny Storage video upload failed (HTTP ${uploadResult.status})`}`);
  }

  onProgress?.(100);
  console.info(`[AdminUpload] Video uploaded via backend to ${uploadResult.data.storageType || 'bunny_storage'}: url=${uploadResult.data.url}`);

  return {
    url: uploadResult.data.url,
    fileId: uploadResult.data.fileId || uploadResult.data.storagePath,
    filename: uploadResult.data.name || uploadResult.data.filename || filename,
    mimeType: uploadResult.data.mimeType,
    size: uploadResult.data.size || file.size,
    storageType: uploadResult.data.storageType || 'bunny_storage',
  };
}

export async function upload3DModel(
  file: File,
  onProgress?: (percent: number) => void,
  category = 'models3d'
): Promise<{
  url: string;
  fileId?: string;
  filename: string;
  originalName: string;
  size: number;
  is3DModel: boolean;
  storageType?: string;
}> {
  if (!file) {
    throw new Error('No 3D model file provided for upload.');
  }

  onProgress?.(10);
  const isModelExt = /\.(glb|gltf)$/i.test(file.name || '');
  const targetFolder = isModelExt ? 'models3d' : category || 'models3d';
  const modelEndpoints = ['/api/admin/bunny/upload', '/api/admin/upload-model'];
  let uploadResult = await uploadFileWithProgress(
    modelEndpoints[0],
    file,
    onProgress,
    180000,
    { folder: targetFolder, category: targetFolder, mediaType: isModelExt ? 'model3d' : 'image' }
  );

  for (let i = 1; i < modelEndpoints.length; i++) {
    if (uploadResult.ok || (uploadResult.status !== 404 && uploadResult.errorCode !== 'ROUTE_NOT_DEPLOYED')) {
      break;
    }
    uploadResult = await uploadFileWithProgress(
      modelEndpoints[i],
      file,
      onProgress,
      180000,
      { folder: targetFolder, category: targetFolder, mediaType: isModelExt ? 'model3d' : 'image' }
    );
  }

  if (!uploadResult.ok || !uploadResult.data?.url) {
    const codePrefix = uploadResult.errorCode ? `[${uploadResult.errorCode}] ` : '';
    throw new Error(`${codePrefix}${uploadResult.error || '3D Model / Texture upload failed'}`);
  }

  onProgress?.(100);
  return {
    url: uploadResult.data.url,
    fileId: uploadResult.data.fileId || uploadResult.data.storagePath,
    filename: uploadResult.data.filename || file.name,
    originalName: uploadResult.data.originalName || file.name,
    size: uploadResult.data.size || file.size,
    is3DModel: Boolean(uploadResult.data.is3DModel ?? isModelExt),
    storageType: uploadResult.data.storageType || 'bunny_storage',
  };
}

export async function updateDoor3DConfig(
  doorId: string,
  model3d: import('../types.ts').DoorModel3DConfig
): Promise<Door> {
  return updateDoor(doorId, { model3d });
}

// ---------------- Admin Endpoints ----------------

export interface AdminLoginResponse {
  success: boolean;
  error?: string;
  source?: 'server' | 'firestore';
}

export async function adminLogin(
  emailOrPassword: string,
  password?: string
): Promise<AdminLoginResponse> {
  const email = password !== undefined ? emailOrPassword : 'shivshahidoors@gmail.com';
  const pass = password !== undefined ? password : emailOrPassword;
  const payload = { email, password: pass };

  let serverResponseFailed = false;
  let serverErrorMessage = '';

  // 1. Attempt primary backend HTTP endpoint
  try {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await res.json();
      if (res.ok && data.token) {
        setAdminToken(data.token);
        await ensureFirebaseAuthSession(email, pass);
        return { success: true, source: 'server' };
      }
      if (res.status === 401 || res.status === 400) {
        return { success: false, error: data.error || 'Invalid email or password.' };
      }
      serverErrorMessage = data.error || `Server returned HTTP ${res.status}`;
    } else {
      // Non-JSON response (e.g. 302 HTML redirect from Cloud Run / AI Studio preview proxy)
      serverResponseFailed = true;
      serverErrorMessage = `Authentication server returned non-JSON response (HTTP ${res.status})`;
    }
  } catch (err: any) {
    serverResponseFailed = true;
    serverErrorMessage = err.message || 'Server connection failed';
  }

  // 2. Resilient Fallback: Authoritative direct Firestore database verification
  // Crucial for installed Android APKs where external preview URL is cookie-protected
  try {
    const firestoreResult = await verifyAdminCredentialsViaFirestore(email, pass);
    if (firestoreResult.success) {
      setAdminToken('firestore_admin_token_' + Date.now());
      return { success: true, source: 'firestore' };
    }
    // If Firestore was contacted and rejected credentials (wrong password)
    if (firestoreResult.error) {
      return { success: false, error: firestoreResult.error };
    }
  } catch (fsErr: any) {
    console.warn('[AdminLogin] Direct Firestore fallback error:', fsErr.message);
  }

  // If both server and cloud store failed, report the detailed diagnostic error
  return {
    success: false,
    error: serverErrorMessage || 'Invalid email or password. Default admin password is admin123',
  };
}

export async function resetAdminDefaultPassword(): Promise<boolean> {
  try {
    const res = await apiFetch('/api/auth/reset-default-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function adminLogout(): Promise<void> {
  const token = getAdminToken();
  if (token) {
    try {
      await apiFetch('/api/auth/logout', {
        method: 'POST',
        headers: authHeaders(),
      });
    } catch {
      // ignore network errors on logout
    }
  }
  await adminLogoutViaFirebase();
  clearAdminToken();
}

export async function checkAdminAuth(): Promise<boolean> {
  const token = getAdminToken();
  if (!token) return false;
  try {
    const res = await apiFetch('/api/auth/verify', {
      headers: authHeaders(),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.authenticated) {
        ensureFirebaseAuthSession().catch(() => {});
        return true;
      }
      return false;
    }
  } catch {
    // If server unreachable, check if local token is valid
  }
  const isTokenValid = Boolean(token && token.length > 10);
  if (isTokenValid) {
    ensureFirebaseAuthSession().catch(() => {});
  }
  return isTokenValid;
}

const ADMIN_DATA_CACHE_KEY = 'shivshahi_admin_all_data_cache_v1';

export async function fetchAdminAllData(): Promise<{
  doors: Door[];
  categories: Category[];
  materials: DoorMaterial[];
  finishes: PolishFinish[];
  frames: ChaukhatFrame[];
  hardware: HardwareItem[];
  banners: HomeBanner[];
  articles: Article[];
  quotes: Quotation[];
  settings: BusinessSettings;
  teamMembers?: TeamMember[];
  deliveryStates?: IndiaDeliveryState[];
  deliveryStories?: DeliveryStory[];
}> {
  const isNative = isCapacitorOrNative();

  // Fast-path: On native Android APK, fetch directly from Cloud Firestore first (or instant local cache)
  if (isNative) {
    try {
      const cloudData = await fetchDirectFirestoreData();
      if (cloudData && Array.isArray(cloudData.doors)) {
        const result = {
          doors: cloudData.doors || [],
          categories: cloudData.categories || [],
          materials: cloudData.materials || [],
          finishes: cloudData.finishes || [],
          frames: cloudData.frames || [],
          hardware: cloudData.hardware || [],
          banners: cloudData.banners || [],
          articles: cloudData.articles || [],
          quotes: cloudData.quotes || [],
          settings: cloudData.settings || DEFAULT_SETTINGS,
          teamMembers: cloudData.teamMembers || [],
          deliveryStates: cloudData.deliveryStates || DEFAULT_INDIA_STATES,
          deliveryStories: cloudData.deliveryStories || DEFAULT_DELIVERY_STORIES,
        };
        try { localStorage.setItem(ADMIN_DATA_CACHE_KEY, JSON.stringify(result)); } catch {}
        return result;
      }
    } catch (fsErr: any) {
      console.warn('[AdminAPI] Native Firestore fetch warning:', fsErr.message);
    }
  }

  // 1. Server HTTP Endpoint
  try {
    const res = await apiFetch('/api/admin/all-data', {
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse<any>(res, 'Fetch Admin All Data');
    if (parsed.success && parsed.data && Array.isArray(parsed.data.doors)) {
      try { localStorage.setItem(ADMIN_DATA_CACHE_KEY, JSON.stringify(parsed.data)); } catch {}
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server /api/admin/all-data unreachable, trying cloud database fallback...', err.message);
  }

  // 2. Direct Firestore fallback
  const token = getAdminToken();
  if (token) {
    try {
      const cloudData = await fetchDirectFirestoreData();
      if (cloudData && Array.isArray(cloudData.doors)) {
        const result = {
          doors: cloudData.doors || [],
          categories: cloudData.categories || [],
          materials: cloudData.materials || [],
          finishes: cloudData.finishes || [],
          frames: cloudData.frames || [],
          hardware: cloudData.hardware || [],
          banners: cloudData.banners || [],
          articles: cloudData.articles || [],
          quotes: cloudData.quotes || [],
          settings: cloudData.settings || DEFAULT_SETTINGS,
          teamMembers: cloudData.teamMembers || [],
          deliveryStates: cloudData.deliveryStates || DEFAULT_INDIA_STATES,
          deliveryStories: cloudData.deliveryStories || DEFAULT_DELIVERY_STORIES,
        };
        try { localStorage.setItem(ADMIN_DATA_CACHE_KEY, JSON.stringify(result)); } catch {}
        return result;
      }
    } catch (fsErr: any) {
      console.warn('[AdminAPI] Firestore fallback error:', fsErr.message);
    }

    // Check cached admin data
    try {
      const cached = localStorage.getItem(ADMIN_DATA_CACHE_KEY);
      if (cached) {
        const parsedCache = JSON.parse(cached);
        if (parsedCache && Array.isArray(parsedCache.doors)) {
          return parsedCache;
        }
      }
    } catch {}

    // Guaranteed fallback dataset
    return {
      doors: DEFAULT_DOORS,
      categories: DEFAULT_CATEGORIES,
      materials: DEFAULT_MATERIALS,
      finishes: DEFAULT_FINISHES,
      frames: DEFAULT_FRAMES,
      hardware: DEFAULT_HARDWARE,
      banners: DEFAULT_BANNERS,
      articles: DEFAULT_ARTICLES,
      quotes: [],
      settings: DEFAULT_SETTINGS,
      teamMembers: [],
      deliveryStates: DEFAULT_INDIA_STATES,
      deliveryStories: DEFAULT_DELIVERY_STORIES,
    };
  }

  throw new Error('Unauthorized or failed to connect to admin data store.');
}

// ---------------- ALL INDIA DELIVERY API METHODS ----------------

/**
 * Public: Fetch active delivery states and published delivery stories.
 * Falls back to local default datasets if offline or backend is initializing.
 */
export async function fetchPublicDeliveryData(): Promise<{
  states: IndiaDeliveryState[];
  stories: DeliveryStory[];
}> {
  try {
    const res = await apiFetch('/api/delivery/states');
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = await res.json();
      return {
        states: Array.isArray(data.states) && data.states.length > 0 ? data.states : DEFAULT_INDIA_STATES,
        stories: Array.isArray(data.stories) ? data.stories : DEFAULT_DELIVERY_STORIES,
      };
    }
  } catch (err) {
    console.warn('Could not fetch delivery states from server, trying direct Firestore:', err);
  }

  try {
    const fsData = await fetchDirectFirestoreData();
    if (fsData) {
      return {
        states: Array.isArray(fsData.deliveryStates) && fsData.deliveryStates.length > 0 ? fsData.deliveryStates : DEFAULT_INDIA_STATES,
        stories: Array.isArray(fsData.deliveryStories) ? fsData.deliveryStories.filter((s: any) => s.active !== false) : DEFAULT_DELIVERY_STORIES,
      };
    }
  } catch {}

  return {
    states: DEFAULT_INDIA_STATES,
    stories: DEFAULT_DELIVERY_STORIES,
  };
}

export async function adminToggleStateDelivery(stateId: string): Promise<IndiaDeliveryState> {
  try {
    const res = await apiFetch('/api/admin/delivery/state/toggle', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ stateId }),
    });
    const parsed = await parseSafeJsonResponse<{ state: IndiaDeliveryState }>(res, 'Toggle State Delivery');
    if (parsed.success && parsed.data?.state) {
      return parsed.data.state;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server adminToggleStateDelivery failed, using Firestore fallback:', err.message);
  }
  return await toggleStateDeliveryDirectFirestore(stateId);
}

export async function adminUpdateStateDelivery(
  stateId: string,
  updates: Partial<IndiaDeliveryState>
): Promise<IndiaDeliveryState> {
  try {
    const res = await apiFetch(`/api/admin/delivery/state/${stateId}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(updates),
    });
    const parsed = await parseSafeJsonResponse<{ state: IndiaDeliveryState }>(res, 'Update State Delivery');
    if (parsed.success && parsed.data?.state) {
      return parsed.data.state;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server adminUpdateStateDelivery failed, using Firestore fallback:', err.message);
  }
  return await updateStateDeliveryDirectFirestore(stateId, updates);
}

export async function adminCreateDeliveryStory(
  story: Omit<DeliveryStory, 'id' | 'createdAt'>
): Promise<DeliveryStory> {
  try {
    const res = await apiFetch('/api/admin/delivery/stories', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(story),
    });
    const parsed = await parseSafeJsonResponse<{ story: DeliveryStory }>(res, 'Create Delivery Story');
    if (parsed.success && parsed.data?.story) {
      return parsed.data.story;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server adminCreateDeliveryStory failed, using Firestore fallback:', err.message);
  }
  return await createDeliveryStoryDirectFirestore(story);
}

export async function adminUpdateDeliveryStory(
  id: string,
  updates: Partial<DeliveryStory>
): Promise<DeliveryStory> {
  try {
    const res = await apiFetch(`/api/admin/delivery/stories/${id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(updates),
    });
    const parsed = await parseSafeJsonResponse<{ story: DeliveryStory }>(res, 'Update Delivery Story');
    if (parsed.success && parsed.data?.story) {
      return parsed.data.story;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server adminUpdateDeliveryStory failed, using Firestore fallback:', err.message);
  }
  return await updateDeliveryStoryDirectFirestore(id, updates);
}

export async function adminDeleteDeliveryStory(
  id: string
): Promise<{ deleted: string; cleanupWarning?: string }> {
  if (!isClientAdminAuthorized()) {
    throw new Error('Unauthorized: Administrator authorization required to delete delivery stories.');
  }
  const targetId = String(id || '').trim();
  if (!targetId) {
    throw new Error('Delivery story ID is required for deletion.');
  }

  invalidateLocalCatalogAndCalculatorCache();
  let serverSuccess = false;
  let serverError: string | null = null;
  let cleanupWarning: string | undefined;

  try {
    const res = await apiFetch(`/api/admin/delivery/stories/${encodeURIComponent(targetId)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse<any>(res, 'Delete Delivery Story');
    if (parsed.success) {
      serverSuccess = true;
      if (parsed.data?.cleanupWarning) {
        cleanupWarning = String(parsed.data.cleanupWarning);
      }
    } else {
      serverError = parsed.error || `HTTP ${res.status}`;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server adminDeleteDeliveryStory failed:', err.message);
    serverError = err.message || 'Server request failed';
  }

  // Always keep client Firestore & local override synchronized
  let firestoreSuccess = false;
  try {
    firestoreSuccess = await deleteDeliveryStoryDirectFirestore(targetId);
  } catch (fsErr: any) {
    if (!serverSuccess) {
      throw new Error(fsErr?.message || serverError || 'Failed to delete delivery story.');
    }
  }

  if (!serverSuccess && !firestoreSuccess) {
    throw new Error(serverError || `Failed to delete delivery story "${targetId}" from database.`);
  }

  return { deleted: targetId, ...(cleanupWarning ? { cleanupWarning } : {}) };
}

// Door CRUD
export async function createDoor(door: Partial<Door>): Promise<Door> {
  if (!isClientAdminAuthorized()) {
    throw new Error('Unauthorized: Administrator authorization required to add new door designs.');
  }

  let serverError: string | null = null;
  let serverReturnedHtml = false;
  const sanitizedDoor = cleanUndefined(door);

  // 1. Attempt backend API endpoint
  try {
    const res = await apiFetch('/api/admin/doors', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(sanitizedDoor),
    });

    const parsed = await parseSafeJsonResponse<Door>(res, 'Create Door Design');
    if (parsed.success && parsed.data) {
      updateLocalCatalogDoor(parsed.data);
      return parsed.data;
    }

    serverError = parsed.error || 'Server error';
    serverReturnedHtml = !!parsed.isHtml;
  } catch (err: any) {
    console.warn('[AdminAPI] Server createDoor request failed, utilizing Cloud Firestore:', err.message);
    serverError = err.message || 'Network request failed';
  }

  // 2. Resilient Fallback: Authoritative Cloud Firestore database persistence
  try {
    console.info('[AdminAPI] Saving door design directly to persistent Cloud Firestore...');
    const saved = await saveDoorDirectFirestore(sanitizedDoor);
    if (saved) {
      updateLocalCatalogDoor(saved);
      return saved;
    }
  } catch (fsErr: any) {
    console.error('[AdminAPI] Direct Firestore save error:', fsErr.message);
    throw new Error(fsErr.message || serverError || 'Failed to save door design');
  }

  if (serverReturnedHtml) {
    throw new Error('Server returned HTML response instead of JSON. Cloud persistence fallback failed.');
  }

  throw new Error(serverError || 'Failed to create door design');
}

export async function updateDoor(id: string, door: Partial<Door>): Promise<Door> {
  if (!isClientAdminAuthorized()) {
    throw new Error('Unauthorized: Administrator authorization required to modify door designs.');
  }

  let serverError: string | null = null;
  let serverReturnedHtml = false;
  const sanitizedDoor = cleanUndefined(door);

  // 1. Attempt backend API endpoint
  try {
    const res = await apiFetch(`/api/admin/doors/${id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(sanitizedDoor),
    });

    const parsed = await parseSafeJsonResponse<Door>(res, 'Update Door Design');
    if (parsed.success && parsed.data) {
      updateLocalCatalogDoor(parsed.data);
      return parsed.data;
    }

    serverError = parsed.error || 'Server error';
    serverReturnedHtml = !!parsed.isHtml;
  } catch (err: any) {
    console.warn('[AdminAPI] Server updateDoor request failed, utilizing Cloud Firestore:', err.message);
    serverError = err.message || 'Network request failed';
  }

  // 2. Resilient Fallback: Authoritative Cloud Firestore database persistence
  try {
    console.info('[AdminAPI] Updating door design directly in persistent Cloud Firestore...');
    const updated = await updateDoorDirectFirestore(id, sanitizedDoor);
    if (updated) {
      updateLocalCatalogDoor(updated);
      return updated;
    }
  } catch (fsErr: any) {
    console.error('[AdminAPI] Direct Firestore update error:', fsErr.message);
    throw new Error(fsErr.message || serverError || 'Failed to update door design');
  }

  if (serverReturnedHtml) {
    throw new Error('Server returned HTML response instead of JSON. Cloud persistence fallback failed.');
  }

  throw new Error(serverError || 'Failed to update door design');
}

export async function deleteDoor(id: string): Promise<void> {
  if (!isClientAdminAuthorized()) {
    throw new Error('Unauthorized: Administrator authorization required to delete door designs.');
  }

  let serverSuccess = false;
  try {
    const res = await apiFetch(`/api/admin/doors/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse(res, 'Delete Door Design');
    if (parsed.success) {
      serverSuccess = true;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server deleteDoor request failed:', err.message);
  }

  if (!serverSuccess) {
    try {
      await deleteDoorDirectFirestore(id);
    } catch (fsErr: any) {
      console.warn('[AdminAPI] Direct Firestore delete warning:', fsErr?.message || fsErr);
      throw new Error(fsErr?.message || 'Failed to delete door design from Cloud Firestore');
    }
  }

  removeLocalCatalogDoor(id);
}

// Material CRUD
export async function createMaterial(data: Partial<DoorMaterial>): Promise<DoorMaterial> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch('/api/admin/materials', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<DoorMaterial>(res, 'Create Material');
    if (parsed.success && parsed.data) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server createMaterial failed:', err.message);
  }

  // Direct Firestore fallback
  return await saveMaterialDirectFirestore(data);
}

export async function updateMaterial(id: string, data: Partial<DoorMaterial>): Promise<DoorMaterial> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch(`/api/admin/materials/${id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<DoorMaterial>(res, 'Update Material');
    if (parsed.success && parsed.data) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server updateMaterial failed:', err.message);
  }

  // Direct Firestore fallback
  return await updateMaterialDirectFirestore(id, data);
}

export async function deleteMaterial(id: string): Promise<void> {
  invalidateLocalCatalogAndCalculatorCache();
  let serverSuccess = false;
  try {
    const res = await apiFetch(`/api/admin/materials/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse(res, 'Delete Material');
    if (parsed.success) {
      serverSuccess = true;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server deleteMaterial failed:', err.message);
  }
  if (!serverSuccess) {
    await deleteMaterialDirectFirestore(id);
  }
}

// Finish CRUD
export async function createFinish(data: Partial<PolishFinish>): Promise<PolishFinish> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch('/api/admin/finishes', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<PolishFinish>(res, 'Create Finish');
    if (parsed.success && parsed.data) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server createFinish failed, using Firestore fallback:', err.message);
  }
  return await saveFinishDirectFirestore(data);
}

export async function updateFinish(id: string, data: Partial<PolishFinish>): Promise<PolishFinish> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch(`/api/admin/finishes/${id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<PolishFinish>(res, 'Update Finish');
    if (parsed.success && parsed.data) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server updateFinish failed, using Firestore fallback:', err.message);
  }
  return await updateFinishDirectFirestore(id, data);
}

export async function deleteFinish(id: string): Promise<void> {
  invalidateLocalCatalogAndCalculatorCache();
  let serverSuccess = false;
  try {
    const res = await apiFetch(`/api/admin/finishes/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse(res, 'Delete Finish');
    if (parsed.success) {
      serverSuccess = true;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server deleteFinish failed:', err.message);
  }
  if (!serverSuccess) {
    await deleteFinishDirectFirestore(id);
  }
}

// Frame CRUD
export async function createFrame(data: Partial<ChaukhatFrame>): Promise<ChaukhatFrame> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch('/api/admin/frames', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<ChaukhatFrame>(res, 'Create Frame');
    if (parsed.success && parsed.data) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server createFrame failed, using Firestore fallback:', err.message);
  }
  return await saveFrameDirectFirestore(data);
}

export async function updateFrame(id: string, data: Partial<ChaukhatFrame>): Promise<ChaukhatFrame> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch(`/api/admin/frames/${id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<ChaukhatFrame>(res, 'Update Frame');
    if (parsed.success && parsed.data) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server updateFrame failed, using Firestore fallback:', err.message);
  }
  return await updateFrameDirectFirestore(id, data);
}

export async function deleteFrame(id: string): Promise<void> {
  invalidateLocalCatalogAndCalculatorCache();
  let serverSuccess = false;
  try {
    const res = await apiFetch(`/api/admin/frames/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse(res, 'Delete Frame');
    if (parsed.success) {
      serverSuccess = true;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server deleteFrame failed:', err.message);
  }
  if (!serverSuccess) {
    await deleteFrameDirectFirestore(id);
  }
}

// Hardware CRUD
export async function createHardware(data: Partial<HardwareItem>): Promise<HardwareItem> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch('/api/admin/hardware', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<HardwareItem>(res, 'Create Hardware');
    if (parsed.success && parsed.data) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server createHardware failed, using Firestore fallback:', err.message);
  }
  return await saveHardwareDirectFirestore(data);
}

export async function updateHardware(id: string, data: Partial<HardwareItem>): Promise<HardwareItem> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch(`/api/admin/hardware/${id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<HardwareItem>(res, 'Update Hardware');
    if (parsed.success && parsed.data) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server updateHardware failed, using Firestore fallback:', err.message);
  }
  return await updateHardwareDirectFirestore(id, data);
}

export async function deleteHardware(id: string): Promise<void> {
  let serverSuccess = false;
  try {
    const res = await apiFetch(`/api/admin/hardware/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse(res, 'Delete Hardware');
    if (parsed.success) {
      serverSuccess = true;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server deleteHardware failed:', err.message);
  }
  if (!serverSuccess) {
    await deleteHardwareDirectFirestore(id);
  }
}

// Banner CRUD
export async function createBanner(data: Partial<HomeBanner>): Promise<HomeBanner> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch('/api/admin/banners', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<HomeBanner>(res, 'Create Banner');
    if (parsed.success && parsed.data) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server createBanner failed, using Firestore fallback:', err.message);
  }
  return await saveBannerDirectFirestore(data);
}

export async function updateBanner(id: string, data: Partial<HomeBanner>): Promise<HomeBanner> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch(`/api/admin/banners/${id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<HomeBanner>(res, 'Update Banner');
    if (parsed.success && parsed.data) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server updateBanner failed, using Firestore fallback:', err.message);
  }
  return await updateBannerDirectFirestore(id, data);
}

export async function deleteBanner(
  id: string
): Promise<{ deleted: string; cleanupWarning?: string }> {
  if (!isClientAdminAuthorized()) {
    throw new Error('Unauthorized: Administrator authorization required to delete banners.');
  }
  const targetId = String(id || '').trim();
  if (!targetId) {
    throw new Error('Banner ID is required for deletion.');
  }

  invalidateLocalCatalogAndCalculatorCache();
  let serverSuccess = false;
  let serverError: string | null = null;
  let cleanupWarning: string | undefined;

  try {
    const res = await apiFetch(`/api/admin/banners/${encodeURIComponent(targetId)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse<any>(res, 'Delete Banner');
    if (parsed.success) {
      serverSuccess = true;
      if (parsed.data?.cleanupWarning) {
        cleanupWarning = String(parsed.data.cleanupWarning);
      }
    } else {
      serverError = parsed.error || `HTTP ${res.status}`;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server deleteBanner failed:', err.message);
    serverError = err.message || 'Server request failed';
  }

  // Always keep client Firestore & local override synchronized
  let firestoreSuccess = false;
  try {
    firestoreSuccess = await deleteBannerDirectFirestore(targetId);
  } catch (fsErr: any) {
    if (!serverSuccess) {
      throw new Error(fsErr?.message || serverError || 'Failed to delete banner.');
    }
  }

  if (!serverSuccess && !firestoreSuccess) {
    throw new Error(serverError || `Failed to delete banner "${targetId}" from database.`);
  }

  return { deleted: targetId, ...(cleanupWarning ? { cleanupWarning } : {}) };
}

export async function createMainBanner(data: Partial<HomeBanner>): Promise<HomeBanner> {
  return createBanner({ ...data, bannerType: 'main', slot: 'hero' });
}

export async function createPromotionBanner(data: Partial<HomeBanner>): Promise<HomeBanner> {
  return createBanner({ ...data, bannerType: 'promotion' });
}

export async function updateSlotBanner(slotId: 'slot_1' | 'slot_2' | string, data: Partial<HomeBanner>): Promise<HomeBanner> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch(`/api/admin/banners/slot/${encodeURIComponent(slotId)}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<HomeBanner>(res, 'Update Slot Banner');
    if (parsed.success && parsed.data) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server updateSlotBanner failed, using Firestore fallback:', err.message);
  }
  return await updateBannerDirectFirestore(slotId, data);
}

export async function fetchMainBanners(): Promise<HomeBanner[]> {
  const token = getAdminToken();
  const endpoint = token ? '/api/admin/banners/main' : '/api/banners/main';
  try {
    const res = await apiFetch(endpoint, token ? { headers: authHeaders() } : undefined);
    const parsed = await parseSafeJsonResponse<HomeBanner[]>(res, 'Fetch Main Banners');
    if (parsed.success && Array.isArray(parsed.data)) {
      return parsed.data;
    }
  } catch {}

  try {
    const fsData = await fetchDirectFirestoreData();
    if (fsData && Array.isArray(fsData.banners)) {
      return fsData.banners
        .filter((b: HomeBanner) => (token ? true : b.active !== false) && (b.bannerType === 'main' || b.slot === 'hero' || b.slot === 'main'))
        .sort((a: HomeBanner, b: HomeBanner) => (a.order || 0) - (b.order || 0));
    }
  } catch {}
  return [];
}

export async function fetchPromotionBanners(): Promise<HomeBanner[]> {
  const token = getAdminToken();
  const endpoint = token ? '/api/admin/banners/promotion' : '/api/banners/promotion';
  try {
    const res = await apiFetch(endpoint, token ? { headers: authHeaders() } : undefined);
    const parsed = await parseSafeJsonResponse<HomeBanner[]>(res, 'Fetch Promotion Banners');
    if (parsed.success && Array.isArray(parsed.data)) {
      return parsed.data;
    }
  } catch {}

  try {
    const fsData = await fetchDirectFirestoreData();
    if (fsData && Array.isArray(fsData.banners)) {
      return fsData.banners
        .filter((b: HomeBanner) => (token ? true : b.active !== false) && (b.bannerType === 'promotion' || (b.slot && b.slot !== 'hero' && b.slot !== 'main')))
        .sort((a: HomeBanner, b: HomeBanner) => (a.order || 0) - (b.order || 0));
    }
  } catch {}
  return [];
}

// Article CRUD
export async function createArticle(data: Partial<Article>): Promise<Article> {
  try {
    const res = await apiFetch('/api/admin/articles', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<Article>(res, 'Create Article');
    if (parsed.success && parsed.data) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server createArticle failed, using Firestore fallback:', err.message);
  }
  return await saveArticleDirectFirestore(data);
}

export async function updateArticle(id: string, data: Partial<Article>): Promise<Article> {
  try {
    const res = await apiFetch(`/api/admin/articles/${id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<Article>(res, 'Update Article');
    if (parsed.success && parsed.data) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server updateArticle failed, using Firestore fallback:', err.message);
  }
  return await updateArticleDirectFirestore(id, data);
}

export async function deleteArticle(id: string): Promise<void> {
  let serverSuccess = false;
  try {
    const res = await apiFetch(`/api/admin/articles/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse(res, 'Delete Article');
    if (parsed.success) {
      serverSuccess = true;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server deleteArticle failed:', err.message);
  }
  if (!serverSuccess) {
    await deleteArticleDirectFirestore(id);
  }
}

// ---------------- Blog & Article Endpoints ----------------

// Fetch full articles with search, category, tag, sort
export async function fetchArticles(params?: {
  q?: string;
  category?: string;
  tag?: string;
  sort?: 'latest' | 'popular' | 'views' | 'likes';
}): Promise<{ articles: Article[]; total: number }> {
  const query = new URLSearchParams();
  if (params?.q) query.set('q', params.q);
  if (params?.category) query.set('category', params.category);
  if (params?.tag) query.set('tag', params.tag);
  if (params?.sort) query.set('sort', params.sort);

  const res = await apiFetch(`/api/articles?${query.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch articles');
  return res.json();
}

export async function fetchArticleCategories(): Promise<ArticleCategory[]> {
  const res = await apiFetch('/api/articles/categories');
  if (!res.ok) throw new Error('Failed to fetch article categories');
  const json = await res.json();
  return json.categories || [];
}

export async function fetchArticleDetails(slugOrId: string): Promise<{
  article: Article;
  comments: ArticleComment[];
  relatedDoors: Door[];
  relatedArticles: Article[];
}> {
  const res = await apiFetch(`/api/articles/${encodeURIComponent(slugOrId)}`);
  if (!res.ok) throw new Error('Failed to fetch article details');
  return res.json();
}

export async function registerArticleView(id: string, viewerHash?: string): Promise<{ views: number; counted: boolean }> {
  const res = await apiFetch(`/api/articles/${id}/view`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ viewerHash }),
  });
  if (!res.ok) return { views: 0, counted: false };
  return res.json();
}

export async function toggleArticleLike(id: string, likerHash?: string): Promise<{ liked: boolean; likes: number }> {
  const res = await apiFetch(`/api/articles/${id}/like`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ likerHash }),
  });
  if (!res.ok) throw new Error('Failed to toggle like');
  return res.json();
}

export async function registerArticleShare(id: string, platform?: string): Promise<{ shares: number }> {
  const res = await apiFetch(`/api/articles/${id}/share`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ platform }),
  });
  if (!res.ok) return { shares: 0 };
  return res.json();
}

export async function submitArticleComment(
  id: string,
  data: { authorName?: string; authorEmail?: string; content: string }
): Promise<{ success: boolean; comment: ArticleComment; message: string }> {
  const res = await apiFetch(`/api/articles/${id}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Failed to submit comment');
  return json;
}

export async function fetchArticleComments(id: string): Promise<ArticleComment[]> {
  const res = await apiFetch(`/api/articles/${id}/comments`);
  if (!res.ok) throw new Error('Failed to fetch comments');
  const json = await res.json();
  return json.comments || [];
}

// User Bookmarks (Article Favorites)
const GUEST_SAVED_ARTICLES_KEY = 'shivshahi_guest_saved_articles';

export function getGuestSavedArticles(): string[] {
  try {
    const raw = localStorage.getItem(GUEST_SAVED_ARTICLES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function toggleGuestSavedArticle(articleId: string): string[] {
  const current = getGuestSavedArticles();
  const exists = current.includes(articleId);
  const updated = exists ? current.filter(id => id !== articleId) : [...current, articleId];
  try {
    localStorage.setItem(GUEST_SAVED_ARTICLES_KEY, JSON.stringify(updated));
  } catch {}
  return updated;
}

export async function toggleUserArticleBookmark(articleId: string): Promise<{ isFavorite: boolean; favoriteArticleIds: string[] }> {
  const updated = toggleGuestSavedArticle(articleId);
  return { isFavorite: updated.includes(articleId), favoriteArticleIds: updated };
}

export async function fetchUserSavedArticles(): Promise<{ favoriteArticles: Article[]; favoriteArticleIds: string[] }> {
  const ids = getGuestSavedArticles();
  return { favoriteArticles: [], favoriteArticleIds: ids };
}

// Admin Article Management
export async function fetchAdminArticles(): Promise<Article[]> {
  const res = await apiFetch('/api/admin/articles', {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to load articles');
  return res.json();
}

export async function fetchAdminArticleComments(params?: {
  status?: string;
  articleId?: string;
}): Promise<{
  comments: (ArticleComment & { articleTitle?: string; articleSlug?: string })[];
  counts: { all: number; pending: number; approved: number; hidden: number; spam: number };
}> {
  const query = new URLSearchParams();
  if (params?.status) query.set('status', params.status);
  if (params?.articleId) query.set('articleId', params.articleId);

  const res = await apiFetch(`/api/admin/articles/comments?${query.toString()}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to load comments');
  return res.json();
}

export async function moderateArticleComment(commentId: string, status: string): Promise<ArticleComment> {
  const res = await apiFetch(`/api/admin/articles/comments/${commentId}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ status }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Failed to update comment status');
  return json.comment;
}

export async function replyToArticleComment(
  commentId: string,
  text: string,
  authorName?: string
): Promise<ArticleComment> {
  const res = await apiFetch(`/api/admin/articles/comments/${commentId}/reply`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ text, authorName }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Failed to reply to comment');
  return json.comment;
}

export async function deleteArticleComment(commentId: string): Promise<void> {
  const res = await apiFetch(`/api/admin/articles/comments/${commentId}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete comment');
}

export async function fetchArticleAnalytics(): Promise<ArticleAnalyticsSummary> {
  const res = await apiFetch('/api/admin/articles/analytics', {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to fetch analytics');
  const json = await res.json();
  return json.summary;
}

export async function fetchAdminArticleCategories(): Promise<ArticleCategory[]> {
  const res = await apiFetch('/api/admin/article-categories', {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to fetch categories');
  return res.json();
}

export async function createArticleCategory(data: Partial<ArticleCategory>): Promise<ArticleCategory> {
  const res = await apiFetch('/api/admin/article-categories', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to create category');
  return res.json();
}

export async function updateArticleCategory(id: string, data: Partial<ArticleCategory>): Promise<ArticleCategory> {
  const res = await apiFetch(`/api/admin/article-categories/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update category');
  return res.json();
}

export async function deleteArticleCategory(id: string): Promise<void> {
  const res = await apiFetch(`/api/admin/article-categories/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete category');
}

// Settings
export async function updateSettings(data: Partial<BusinessSettings> & { adminPassword?: string }): Promise<BusinessSettings> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch('/api/admin/settings', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<{ settings: BusinessSettings }>(res, 'Update Business Settings');
    if (parsed.success && parsed.data?.settings) {
      return parsed.data.settings;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server updateSettings failed:', err.message);
  }

  // Direct Firestore fallback
  return await updateSettingsDirectFirestore(data);
}

// Quotes
export async function fetchQuotes(): Promise<Quotation[]> {
  const res = await apiFetch('/api/admin/quotes', {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to fetch quotes');
  return res.json();
}

export async function deleteQuote(id: string): Promise<void> {
  const res = await apiFetch(`/api/admin/quotes/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete quote');
}

// ---------------- Database Backup & Restore Endpoints ----------------

export interface BackupSummary {
  filename: string;
  timestamp: string;
  sizeBytes: number;
  doorCount: number;
  articleCount: number;
  teamCount: number;
}

export async function exportDatabaseBackup(): Promise<Blob> {
  const res = await apiFetch('/api/admin/backup/export', {
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to export backup');
  }
  return res.blob();
}

export async function importDatabaseBackup(backupData: any): Promise<{ success: boolean; message: string; doorCount: number }> {
  const res = await apiFetch('/api/admin/backup/import', {
    method: 'POST',
    headers: {
      ...authHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(backupData),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to restore backup');
  }
  return res.json();
}

export async function fetchBackupsList(): Promise<BackupSummary[]> {
  const res = await apiFetch('/api/admin/backup/list', {
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to fetch backups list');
  }
  const data = await res.json();
  return data.backups || [];
}

export async function restoreLocalBackup(filename: string): Promise<{ success: boolean; message: string; doorCount: number }> {
  const res = await apiFetch('/api/admin/backup/restore-local', {
    method: 'POST',
    headers: {
      ...authHeaders(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ filename }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to restore snapshot');
  }
  return res.json();
}

// Protected reset defaults (deprecated - protected on server)
export async function resetDatabase(): Promise<void> {
  const res = await apiFetch('/api/admin/reset-defaults', {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Direct factory reset is disabled in production to protect data');
  }
}

// ---------------- Push Notification Endpoints ----------------

export async function fetchNotificationConfig(): Promise<{
  isConfigured: boolean;
  projectId?: string;
  vapidKey: string | null;
  firebaseClientConfig: any | null;
}> {
  const res = await apiFetch('/api/notifications/config');
  if (!res.ok) throw new Error('Failed to fetch notification config');
  return res.json();
}

export async function registerDeviceToken(data: {
  token: string;
  deviceId: string;
  platform?: 'web' | 'android' | 'ios' | 'pwa';
  browser?: string;
  permission?: 'granted' | 'denied' | 'default';
  preferences?: Partial<NotificationPreferences>;
}): Promise<{ success: boolean; tokenRecord: NotificationTokenRecord }> {
  const res = await apiFetch('/api/notifications/register-token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to register notification token');
  }
  return res.json();
}

export async function fetchNotificationPreferences(deviceId?: string): Promise<{
  preferences: NotificationPreferences;
}> {
  const query = deviceId ? `?deviceId=${encodeURIComponent(deviceId)}` : '';
  const res = await apiFetch(`/api/notifications/preferences${query}`);
  if (!res.ok) throw new Error('Failed to fetch notification preferences');
  return res.json();
}

export async function updateNotificationPreferences(data: {
  deviceId?: string;
  token?: string;
  preferences: Partial<NotificationPreferences>;
}): Promise<{ success: boolean }> {
  const res = await apiFetch('/api/notifications/preferences', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update notification preferences');
  return res.json();
}

// Admin Notification Endpoints
export async function fetchAdminNotificationStats(): Promise<NotificationStats> {
  const res = await apiFetch('/api/admin/notifications/stats', {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to load notification statistics');
  return res.json();
}

export async function fetchAdminNotificationCampaigns(): Promise<NotificationCampaign[]> {
  const res = await apiFetch('/api/admin/notifications/campaigns', {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to load notification campaigns');
  return res.json();
}

export async function sendAdminNotification(data: {
  title: string;
  message: string;
  image?: string;
  category?: string;
  targetAudience?: string;
  deepLink?: string;
  doorId?: string;
  scheduleTime?: string;
}): Promise<{
  success: boolean;
  status: 'sent' | 'scheduled';
  message: string;
  result?: any;
  campaign: NotificationCampaign;
}> {
  const res = await apiFetch('/api/admin/notifications/send', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  const resJson = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(resJson.error || 'Unable to send notification. Please try again.');
  }
  return resJson;
}

export async function cancelAdminScheduledNotification(id: string): Promise<{ success: boolean; campaign: NotificationCampaign }> {
  const res = await apiFetch(`/api/admin/notifications/cancel-scheduled/${id}`, {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to cancel scheduled notification');
  return res.json();
}

export async function deleteAdminNotificationCampaign(id: string): Promise<void> {
  const res = await apiFetch(`/api/admin/notifications/campaign/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to delete notification campaign');
}

// ---------------- Team Management Endpoints ----------------

export async function fetchTeamMembers(): Promise<TeamMember[]> {
  try {
    const res = await apiFetch('/api/team-members');
    const parsed = await parseSafeJsonResponse<{ teamMembers: TeamMember[] }>(res, 'Fetch Team Members');
    if (parsed.success && Array.isArray(parsed.data?.teamMembers)) {
      return parsed.data.teamMembers;
    }
  } catch {}

  try {
    const fsData = await fetchDirectFirestoreData();
    if (fsData && Array.isArray(fsData.teamMembers)) {
      return fsData.teamMembers
        .filter((m: TeamMember) => m.active !== false)
        .sort((a: TeamMember, b: TeamMember) => (a.displayOrder || 0) - (b.displayOrder || 0));
    }
  } catch {}
  return [];
}

export async function fetchAdminTeamMembers(): Promise<TeamMember[]> {
  try {
    const res = await apiFetch('/api/admin/team-members', {
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse<{ teamMembers: TeamMember[] }>(res, 'Fetch Admin Team Members');
    if (parsed.success && Array.isArray(parsed.data?.teamMembers)) {
      return parsed.data.teamMembers;
    }
  } catch {}

  const fsData = await fetchDirectFirestoreData();
  if (fsData && Array.isArray(fsData.teamMembers)) {
    return [...fsData.teamMembers].sort((a: TeamMember, b: TeamMember) => (a.displayOrder || 0) - (b.displayOrder || 0));
  }
  return [];
}

export async function createTeamMember(data: Partial<TeamMember>): Promise<TeamMember> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch('/api/admin/team-members', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<{ member: TeamMember }>(res, 'Create Team Member');
    if (parsed.success && parsed.data?.member) {
      return parsed.data.member;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server createTeamMember failed, using Firestore fallback:', err.message);
  }
  return await saveTeamMemberDirectFirestore(data);
}

export async function updateTeamMember(id: string, data: Partial<TeamMember>): Promise<TeamMember> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch(`/api/admin/team-members/${id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    const parsed = await parseSafeJsonResponse<{ member: TeamMember }>(res, 'Update Team Member');
    if (parsed.success && parsed.data?.member) {
      return parsed.data.member;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server updateTeamMember failed, using Firestore fallback:', err.message);
  }
  return await updateTeamMemberDirectFirestore(id, data);
}

export async function toggleTeamMemberActive(id: string): Promise<{ success: boolean; active: boolean; member: TeamMember }> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch(`/api/admin/team-members/${id}/toggle-active`, {
      method: 'PATCH',
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse<{ success: boolean; active: boolean; member: TeamMember }>(res, 'Toggle Team Member Active');
    if (parsed.success && parsed.data?.member) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server toggleTeamMemberActive failed, using Firestore fallback:', err.message);
  }
  return await toggleTeamMemberDirectFirestore(id);
}

export async function reorderTeamMembers(orderList: { id: string; displayOrder: number }[]): Promise<TeamMember[]> {
  invalidateLocalCatalogAndCalculatorCache();
  try {
    const res = await apiFetch('/api/admin/team-members-reorder', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ orderList }),
    });
    const parsed = await parseSafeJsonResponse<{ teamMembers: TeamMember[] }>(res, 'Reorder Team Members');
    if (parsed.success && Array.isArray(parsed.data?.teamMembers)) {
      return parsed.data.teamMembers;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server reorderTeamMembers failed, using Firestore fallback:', err.message);
  }
  return await reorderTeamMembersDirectFirestore(orderList);
}

export async function deleteTeamMember(id: string): Promise<void> {
  invalidateLocalCatalogAndCalculatorCache();
  let serverSuccess = false;
  try {
    const res = await apiFetch(`/api/admin/team-members/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse(res, 'Delete Team Member');
    if (parsed.success) {
      serverSuccess = true;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server deleteTeamMember failed:', err.message);
  }
  if (!serverSuccess) {
    await deleteTeamMemberDirectFirestore(id);
  }
}

// ---------------- Customer Enquiries & Contact Us Endpoints ----------------

export async function submitCustomerEnquiry(data: {
  name: string;
  phone: string;
  email?: string;
  city?: string;
  enquiryType?: string;
  doorId?: string;
  doorName?: string;
  message: string;
}): Promise<{ success: boolean; enquiry: { id: string; name: string }; message: string }> {
  const res = await apiFetch('/api/enquiries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to submit enquiry. Please try again.');
  }
  return res.json();
}

export async function fetchAdminEnquiries(): Promise<CustomerEnquiry[]> {
  const res = await apiFetch('/api/admin/enquiries', {
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to fetch customer enquiries');
  }
  const json = await res.json();
  return json.enquiries || [];
}

export async function updateAdminEnquiryStatus(
  id: string,
  status: 'new' | 'contacted' | 'resolved'
): Promise<CustomerEnquiry> {
  const res = await apiFetch(`/api/admin/enquiries/${id}/status`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update enquiry status');
  }
  const json = await res.json();
  return json.enquiry;
}

export async function deleteAdminEnquiry(id: string): Promise<void> {
  const res = await apiFetch(`/api/admin/enquiries/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to delete enquiry');
  }
}

// =========================================================================
// AI WOOD DETECTOR API CLIENT
// =========================================================================

/**
 * Sends one or more door photos to server-side Gemini AI for wood identification.
 * Supports multi-image analysis: Full Door, Grain Close-up, Unpolished Edge, and End-Grain.
 * Privacy safe: Image is processed in memory and never stored on disk.
 * Supports primary same-origin /api/wood-analysis with /api/ai/detect-wood fallback.
 */
export async function detectWoodFromImage(
  data:
    | {
        image?: string;
        additionalImages?: string[];
        slots?: {
          fullDoor?: string;
          grainCloseup?: string;
          unpolishedEdge?: string;
          endGrain?: string;
        };
        imageRoles?: string[];
      }
    | FormData,
  signal?: AbortSignal
): Promise<AIWoodAnalysisResult> {
  const primaryUrl = resolveApiUrl('/api/wood-analysis');
  const backupProdUrl = `${PRODUCTION_API_BASE_URL}/api/wood-analysis`;
  const endpoints = primaryUrl === backupProdUrl ? [primaryUrl] : [primaryUrl, backupProdUrl];

  let lastError: Error | null = null;

  for (let i = 0; i < endpoints.length; i++) {
    const endpoint = endpoints[i];
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45000); // 45s client timeout for AI multi-modal processing
    const combinedSignal = signal || controller.signal;

    try {
      let response: Response;

      if (data instanceof FormData) {
        response = await fetch(endpoint, {
          method: 'POST',
          credentials: 'include',
          headers: buildCustomerCalcHeaders(false),
          body: data,
          signal: combinedSignal,
        });
      } else {
        response = await fetch(endpoint, {
          method: 'POST',
          credentials: 'include',
          headers: buildCustomerCalcHeaders(true),
          body: JSON.stringify(data),
          signal: combinedSignal,
        });
      }

      clearTimeout(timeoutId);

      // Only attempt backup endpoint if primary route returned 404
      if (response.status === 404 && i === 0) {
        console.warn(`Primary endpoint ${endpoint} returned 404, attempting backup route...`);
        continue;
      }

      const contentType = response.headers.get('content-type') || '';
      if (!response.ok) {
        let errMessage = 'Lakdi scan karne mein samasya aayi. Kripya punah prayas karein.';
        let errCode: string | undefined;
        try {
          if (contentType.includes('application/json')) {
            const errJson = await response.json();
            errMessage = errJson.error || errJson.message || errMessage;
            errCode = errJson.errorCode;
          } else if (response.status === 413) {
            errMessage = 'Photo size bohot bada hai. Kripya compressed ya normal camera photo use karein.';
          } else if (response.status === 502 || response.status === 503 || response.status === 504) {
            errMessage = 'AI service par temporary load hai. Kripya kuch second baad Retry karein.';
          }
        } catch {
          // ignore parsing error
        }
        const err = new Error(
          response.status === 401
            ? errMessage || 'Please login with your mobile number to view your calculation results.'
            : errMessage
        ) as Error & { status?: number; code?: string; errorCode?: string };
        err.status = response.status;
        err.errorCode = errCode;
        if (
          response.status === 401 ||
          errCode === 'CUSTOMER_AUTH_REQUIRED' ||
          errCode === 'CUSTOMER_SESSION_EXPIRED'
        ) {
          err.code = 'CUSTOMER_AUTH_REQUIRED';
        }
        throw err;
      }

      if (!contentType.includes('application/json')) {
        throw new Error('Server se asafal response prapt hua. Kripya internet ya server status check karein.');
      }

      const json = await response.json();
      if (!json.success || !json.result) {
        throw new Error(json.error || 'Asafal response: Lakdi ka vishleshan poora nahi ho saka.');
      }

      return json.result;
    } catch (err: any) {
      clearTimeout(timeoutId);
      lastError = err;

      if (err.name === 'AbortError') {
        throw new Error('Analysis request timed out (Server response delay). Kripya dobara Retry karein.');
      }

      if (err?.code === 'CUSTOMER_AUTH_REQUIRED' || err?.status === 401) {
        throw err;
      }

      // If it's not a 404, don't repeat the identical request
      if (err.message && !err.message.includes('404')) {
        break;
      }
    }
  }

  const originalMessage = lastError?.message || '';
  if (originalMessage.toLowerCase().includes('failed to fetch') || originalMessage.toLowerCase().includes('networkerror')) {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(CUSTOM_API_URL_KEY);
        localStorage.removeItem(CACHED_PROD_URL_KEY);
      } catch {}
    }
    throw new Error(
      'Server se connect nahi ho saka (Network / Server Unreachable). Kripya apna internet connection check karein, ya Settings se Production Server URL check karein.'
    );
  }

  throw lastError || new Error('Lakdi pehchanne mein samasya aayi. Kripya punah prayas karein.');
}

/**
 * Fetch AI Wood Detector usage stats and activity logs (Admin only)
 */
export async function fetchWoodDetectorStats(): Promise<AIWoodDetectorStats> {
  const res = await apiFetch('/api/ai/wood-detector/stats', {
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to fetch AI Wood Detector stats');
  }
  const json = await res.json();
  return json.stats;
}

/**
 * Update AI Wood Detector configuration (Admin only)
 */
export async function updateWoodDetectorConfig(
  settings: Partial<AIWoodDetectorSettings>
): Promise<AIWoodDetectorSettings> {
  const res = await apiFetch('/api/ai/wood-detector/settings', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(settings),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update AI Wood Detector settings');
  }
  const json = await res.json();
  return json.settings;
}

/**
 * Fetch botanical timber comparison guide profiles
 */
export async function fetchWoodSpeciesGuide(): Promise<Record<string, any>> {
  const res = await apiFetch('/api/wood-species-guide');
  if (!res.ok) {
    throw new Error('Failed to load wood species guide');
  }
  const json = await res.json();
  return json.profiles || {};
}

/**
 * Fetch verified wood reference library samples
 */
export async function fetchWoodReferences(verifiedOnly: boolean = false): Promise<WoodReferenceSample[]> {
  const res = await apiFetch(`/api/ai/wood-detector/references?verified=${verifiedOnly ? 'true' : 'false'}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to fetch wood references');
  }
  const json = await res.json();
  return json.references || [];
}

/**
 * Add a new Wood Reference Sample (Admin only)
 */
export async function createWoodReference(
  sample: Omit<WoodReferenceSample, 'id' | 'createdAt' | 'updatedAt'>
): Promise<WoodReferenceSample> {
  const res = await apiFetch('/api/ai/wood-detector/references', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(sample),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to add wood reference sample');
  }
  const json = await res.json();
  return json.reference;
}

/**
 * Update a Wood Reference Sample (Admin only)
 */
export async function updateWoodReferenceAPI(
  id: string,
  updates: Partial<WoodReferenceSample>
): Promise<WoodReferenceSample> {
  const res = await apiFetch(`/api/ai/wood-detector/references/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update reference sample');
  }
  const json = await res.json();
  return json.reference;
}

/**
 * Delete a Wood Reference Sample (Admin only)
 */
export async function deleteWoodReferenceAPI(id: string): Promise<boolean> {
  const res = await apiFetch(`/api/ai/wood-detector/references/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to delete reference sample');
  }
  const json = await res.json();
  return Boolean(json.deleted);
}

/**
 * Toggle verification status of a sample (Admin only)
 */
export async function toggleVerifyWoodReferenceAPI(id: string): Promise<WoodReferenceSample> {
  const res = await apiFetch(`/api/ai/wood-detector/references/${id}/toggle-verify`, {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to toggle reference verification status');
  }
  const json = await res.json();
  return json.reference;
}

/**
 * Run isolated Wood Accuracy Benchmark test against documented specimens (Admin only)
 */
export async function runWoodBenchmarkAPI(): Promise<WoodAccuracyBenchmarkResult> {
  const res = await apiFetch('/api/ai/wood-detector/evaluate', {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Benchmark evaluation failed');
  }
  const json = await res.json();
  return json.benchmark;
}

// ============================================================================
// Order Tracking & Manufacturing Progress Client APIs
// ============================================================================

/**
 * Public: Fetch customer order tracking view by Tracking ID
 * No authentication required
 */
export async function fetchPublicTracking(trackingId: string): Promise<PublicTrackingView> {
  const cleanId = encodeURIComponent((trackingId || '').trim());
  const res = await apiFetch(`/api/tracking/${cleanId}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to find tracking details. Please check your Tracking ID.');
  }
  const json = await res.json();
  return json.tracking;
}

/**
 * Admin: List and filter all tracking orders
 */
export async function fetchAdminTrackingOrders(filters?: {
  search?: string;
  status?: string;
  stage?: string;
}): Promise<TrackingOrder[]> {
  const params = new URLSearchParams();
  if (filters?.search) params.set('search', filters.search);
  if (filters?.status) params.set('status', filters.status);
  if (filters?.stage) params.set('stage', filters.stage);

  const qs = params.toString() ? `?${params.toString()}` : '';
  const res = await apiFetch(`/api/admin/tracking-orders${qs}`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to fetch tracking orders');
  }
  const json = await res.json();
  return json.orders || [];
}

/**
 * Admin: Get single full tracking order by internal id or trackingId
 */
export async function fetchAdminTrackingOrder(id: string): Promise<TrackingOrder> {
  const res = await apiFetch(`/api/admin/tracking-orders/${encodeURIComponent(id)}`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to fetch tracking order details');
  }
  const json = await res.json();
  return json.order;
}

/**
 * Admin: Create a new trackable order
 */
export async function createAdminTrackingOrder(data: Partial<TrackingOrder>): Promise<TrackingOrder> {
  const res = await apiFetch('/api/admin/tracking-orders', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to create tracking order');
  }
  const json = await res.json();
  return json.order;
}

/**
 * Admin: Update general tracking order details
 */
export async function updateAdminTrackingOrder(
  id: string,
  data: Partial<TrackingOrder>
): Promise<TrackingOrder> {
  const res = await apiFetch(`/api/admin/tracking-orders/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update tracking order');
  }
  const json = await res.json();
  return json.order;
}

/**
 * Admin: Update status, notes, or advance stage
 */
export async function updateAdminTrackingStage(
  orderId: string,
  stageData: {
    stageId: TrackingStageId;
    status: StageStatus;
    customerNote?: string;
    adminNote?: string;
    notApplicableReason?: string;
    moveNext?: boolean;
  }
): Promise<TrackingOrder> {
  const res = await apiFetch(`/api/admin/tracking-orders/${encodeURIComponent(orderId)}/stage`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(stageData),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update stage progress');
  }
  const json = await res.json();
  return json.order;
}

/**
 * Admin: Upload stage photo or video
 */
export async function uploadAdminTrackingMedia(
  orderId: string,
  file: File | null,
  meta: {
    stageId: TrackingStageId;
    caption?: string;
    isCustomerVisible?: boolean;
    mediaUrl?: string;
    mediaType?: 'image' | 'video';
  }
): Promise<{ media: TrackingMediaItem; order: TrackingOrder }> {
  const token = getAdminToken();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let body: any;

  if (file) {
    const formData = new FormData();
    const safeName = resolveSafeUploadFilename(file, 'tracking_proof');
    formData.append('file', file, safeName);
    formData.append('stageId', meta.stageId);
    if (meta.caption) formData.append('caption', meta.caption);
    if (meta.isCustomerVisible !== undefined) {
      formData.append('isCustomerVisible', String(meta.isCustomerVisible));
    }
    body = formData;
  } else if (meta.mediaUrl) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify({
      stageId: meta.stageId,
      caption: meta.caption,
      isCustomerVisible: meta.isCustomerVisible,
      mediaUrl: meta.mediaUrl,
      mediaType: meta.mediaType,
    });
  } else {
    throw new Error('Please select a file or provide a Google Drive / media URL');
  }

  const res = await apiFetch(`/api/admin/tracking-orders/${encodeURIComponent(orderId)}/media`, {
    method: 'POST',
    headers,
    body,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to upload stage media');
  }
  const json = await res.json();
  return { media: json.media, order: json.order };
}

/**
 * Admin: Delete stage media
 */
export async function deleteAdminTrackingMedia(orderId: string, mediaId: string): Promise<TrackingOrder> {
  const res = await apiFetch(
    `/api/admin/tracking-orders/${encodeURIComponent(orderId)}/media/${encodeURIComponent(mediaId)}`,
    {
      method: 'DELETE',
      headers: authHeaders(),
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to delete media');
  }
  const json = await res.json();
  return json.order;
}

/**
 * Admin: Update delivery partner and dispatch info
 */
export async function updateAdminTrackingDelivery(
  orderId: string,
  deliveryData: Partial<TrackingDeliveryInfo>
): Promise<TrackingOrder> {
  const res = await apiFetch(`/api/admin/tracking-orders/${encodeURIComponent(orderId)}/delivery`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(deliveryData),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update delivery information');
  }
  const json = await res.json();
  return json.order;
}

/**
 * Admin: Mark order as Delivered
 */
export async function deliverAdminTrackingOrder(orderId: string, deliveryNotes?: string): Promise<TrackingOrder> {
  const res = await apiFetch(`/api/admin/tracking-orders/${encodeURIComponent(orderId)}/deliver`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ deliveryNotes }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to mark order as delivered');
  }
  const json = await res.json();
  return json.order;
}

/**
 * Admin: Cancel an order with required reason
 */
export async function cancelAdminTrackingOrder(orderId: string, reason: string): Promise<TrackingOrder> {
  const res = await apiFetch(`/api/admin/tracking-orders/${encodeURIComponent(orderId)}/cancel`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to cancel order');
  }
  const json = await res.json();
  return json.order;
}

/**
 * Admin: Delete an order permanently
 */
export async function deleteAdminTrackingOrder(orderId: string): Promise<void> {
  const res = await apiFetch(`/api/admin/tracking-orders/${encodeURIComponent(orderId)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to delete order');
  }
}

// ==========================================
// CHAUKHAT & FRAME MANAGEMENT API
// ==========================================

export interface ChaukhatConfigResponse {
  woodTypes: ChaukhatWoodType[];
  sectionSizes: ChaukhatSectionSize[];
  dimensionPresets: ChaukhatDimensionPreset[];
  designs: ChaukhatDesignCard[];
  products: ChaukhatProduct[];
}

export async function fetchChaukhatConfig(): Promise<ChaukhatConfigResponse> {
  try {
    const res = await apiFetch('/api/chaukhat/config');
    const parsed = await parseSafeJsonResponse<ChaukhatConfigResponse>(res, 'Fetch Chaukhat Config');
    if (parsed.success && parsed.data && Array.isArray(parsed.data.products)) {
      return parsed.data;
    }
  } catch (err) {
    console.warn('Could not fetch Chaukhat config from server, trying Firestore:', err);
  }

  try {
    const fsData = await fetchDirectFirestoreData();
    if (fsData) {
      return {
        woodTypes: Array.isArray(fsData.chaukhatWoodTypes) && fsData.chaukhatWoodTypes.length > 0 ? fsData.chaukhatWoodTypes : DEFAULT_CHAUKHAT_WOOD_TYPES,
        sectionSizes: Array.isArray(fsData.chaukhatSectionSizes) && fsData.chaukhatSectionSizes.length > 0 ? fsData.chaukhatSectionSizes : DEFAULT_CHAUKHAT_SECTION_SIZES,
        dimensionPresets: Array.isArray(fsData.chaukhatDimensionPresets) && fsData.chaukhatDimensionPresets.length > 0 ? fsData.chaukhatDimensionPresets : DEFAULT_CHAUKHAT_DIMENSION_PRESETS,
        designs: Array.isArray(fsData.chaukhatDesigns) && fsData.chaukhatDesigns.length > 0 ? fsData.chaukhatDesigns : DEFAULT_CHAUKHAT_DESIGNS,
        products: Array.isArray(fsData.chaukhatProducts) && fsData.chaukhatProducts.length > 0
          ? fsData.chaukhatProducts.filter((p: any) => p.active !== false).sort((a: any, b: any) => (a.displayOrder || 0) - (b.displayOrder || 0))
          : [DEFAULT_CHAUKHAT_PRODUCT],
      };
    }
  } catch {}

  return {
    woodTypes: DEFAULT_CHAUKHAT_WOOD_TYPES,
    sectionSizes: DEFAULT_CHAUKHAT_SECTION_SIZES,
    dimensionPresets: DEFAULT_CHAUKHAT_DIMENSION_PRESETS,
    designs: DEFAULT_CHAUKHAT_DESIGNS,
    products: [DEFAULT_CHAUKHAT_PRODUCT],
  };
}

export async function calculateChaukhatApi(data: {
  woodTypeId: string;
  sectionSizeId: string;
  customWidthInch?: number;
  customDepthInch?: number;
  heightFt: number;
  widthFt: number;
  designId: 'plain' | 'diamond' | 'hand_carved';
  productId?: string;
}): Promise<ChaukhatCalculationResult> {
  const res = await apiFetch('/api/chaukhat/calculate', {
    method: 'POST',
    credentials: 'include',
    headers: buildCustomerCalcHeaders(true),
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({}));
    const err = new Error(
      errPayload?.error ||
        (res.status === 401
          ? 'Please login with your mobile number to view your calculation results.'
          : 'Failed to calculate Chaukhat price')
    ) as Error & { status?: number; code?: string; errorCode?: string };
    err.status = res.status;
    err.errorCode = errPayload?.errorCode;
    if (
      res.status === 401 ||
      errPayload?.errorCode === 'CUSTOMER_AUTH_REQUIRED' ||
      errPayload?.errorCode === 'CUSTOMER_SESSION_EXPIRED'
    ) {
      err.code = 'CUSTOMER_AUTH_REQUIRED';
    }
    throw err;
  }
  return await res.json();
}

export async function fetchAdminChaukhatAll(): Promise<{
  products: ChaukhatProduct[];
  sectionSizes: ChaukhatSectionSize[];
  dimensionPresets: ChaukhatDimensionPreset[];
  woodTypes: ChaukhatWoodType[];
}> {
  try {
    const res = await apiFetch('/api/admin/chaukhat/all', {
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse<{
      products: ChaukhatProduct[];
      sectionSizes: ChaukhatSectionSize[];
      dimensionPresets: ChaukhatDimensionPreset[];
      woodTypes: ChaukhatWoodType[];
    }>(res, 'Fetch Admin Chaukhat All');
    if (parsed.success && parsed.data) {
      return parsed.data;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server fetchAdminChaukhatAll failed, using Firestore fallback:', err.message);
  }

  const fsData = await fetchDirectFirestoreData();
  return {
    products: Array.isArray(fsData?.chaukhatProducts) && fsData.chaukhatProducts.length > 0 ? fsData.chaukhatProducts : [DEFAULT_CHAUKHAT_PRODUCT],
    sectionSizes: Array.isArray(fsData?.chaukhatSectionSizes) && fsData.chaukhatSectionSizes.length > 0 ? fsData.chaukhatSectionSizes : DEFAULT_CHAUKHAT_SECTION_SIZES,
    dimensionPresets: Array.isArray(fsData?.chaukhatDimensionPresets) && fsData.chaukhatDimensionPresets.length > 0 ? fsData.chaukhatDimensionPresets : DEFAULT_CHAUKHAT_DIMENSION_PRESETS,
    woodTypes: Array.isArray(fsData?.chaukhatWoodTypes) && fsData.chaukhatWoodTypes.length > 0 ? fsData.chaukhatWoodTypes : DEFAULT_CHAUKHAT_WOOD_TYPES,
  };
}

export async function saveAdminChaukhatProduct(product: Partial<ChaukhatProduct>): Promise<ChaukhatProduct> {
  try {
    const method = product.id ? 'PUT' : 'POST';
    const url = product.id
      ? `/api/admin/chaukhat/products/${encodeURIComponent(product.id)}`
      : '/api/admin/chaukhat/products';

    const res = await apiFetch(url, {
      method,
      headers: authHeaders(),
      body: JSON.stringify(product),
    });
    const parsed = await parseSafeJsonResponse<{ product: ChaukhatProduct }>(res, 'Save Chaukhat Product');
    if (parsed.success && parsed.data?.product) {
      return parsed.data.product;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server saveAdminChaukhatProduct failed, using Firestore fallback:', err.message);
  }
  return await saveChaukhatProductDirectFirestore(product);
}

export async function deleteAdminChaukhatProduct(id: string): Promise<void> {
  let serverSuccess = false;
  try {
    const res = await apiFetch(`/api/admin/chaukhat/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse(res, 'Delete Chaukhat Product');
    if (parsed.success) {
      serverSuccess = true;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server deleteAdminChaukhatProduct failed:', err.message);
  }
  if (!serverSuccess) {
    await deleteChaukhatProductDirectFirestore(id);
  }
}

export async function saveAdminChaukhatSectionSize(section: Partial<ChaukhatSectionSize>): Promise<ChaukhatSectionSize> {
  try {
    const method = section.id ? 'PUT' : 'POST';
    const url = section.id
      ? `/api/admin/chaukhat/section-sizes/${encodeURIComponent(section.id)}`
      : '/api/admin/chaukhat/section-sizes';

    const res = await apiFetch(url, {
      method,
      headers: authHeaders(),
      body: JSON.stringify(section),
    });
    const parsed = await parseSafeJsonResponse<{ sectionSize: ChaukhatSectionSize }>(res, 'Save Section Size');
    if (parsed.success && parsed.data?.sectionSize) {
      return parsed.data.sectionSize;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server saveAdminChaukhatSectionSize failed, using Firestore fallback:', err.message);
  }
  return await saveChaukhatSectionSizeDirectFirestore(section);
}

export async function deleteAdminChaukhatSectionSize(id: string): Promise<void> {
  let serverSuccess = false;
  try {
    const res = await apiFetch(`/api/admin/chaukhat/section-sizes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse(res, 'Delete Section Size');
    if (parsed.success) {
      serverSuccess = true;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server deleteAdminChaukhatSectionSize failed:', err.message);
  }
  if (!serverSuccess) {
    await deleteChaukhatSectionSizeDirectFirestore(id);
  }
}

export async function reorderAdminChaukhatProducts(ids: string[]): Promise<void> {
  let serverSuccess = false;
  try {
    const res = await apiFetch('/api/admin/chaukhat/reorder', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ ids }),
    });
    const parsed = await parseSafeJsonResponse(res, 'Reorder Chaukhat Products');
    if (parsed.success) {
      serverSuccess = true;
    }
  } catch (err: any) {
    console.warn('[AdminAPI] Server reorderAdminChaukhatProducts failed:', err.message);
  }
  if (!serverSuccess) {
    await reorderChaukhatProductsDirectFirestore(ids);
  }
}

export interface BunnyStatusInfo {
  configured: boolean;
  connected: boolean;
  readable: boolean;
  writable: boolean;
  zone: string;
  region: string;
  endpointConfigured: boolean;
  endpointHost: string;
  cdnUrlConfigured: boolean;
  cdnUrl: string;
  missingVars: string[];
  statusMessage: string;
}

export interface BunnyFileItem {
  fileId: string;
  objectPath: string;
  folder: string;
  name: string;
  mimeType: string;
  size: number;
  url: string;
  proxyUrl: string;
  cdnUrl?: string;
  createdAt: string;
  isVideo: boolean;
  is3DModel: boolean;
}

export interface StorageStatusResponse {
  storage?: {
    provider: 'bunny_storage' | 'firebase_storage';
    configured: boolean;
    connected: boolean;
    readable: boolean;
    writable: boolean;
    bucket: string;
    statusMessage: string;
    firebaseStorageReady: boolean;
    bunnyStorageReady?: boolean;
    setupInstructionsRequired?: boolean;
  };
  bunny?: BunnyStatusInfo;
  r2: {
    configured: boolean;
    connected: boolean;
    readable: boolean;
    writable: boolean;
    bucket: string;
    endpointConfigured: boolean;
    missingVars: string[];
    tokenPermissionIssue?: boolean;
    statusMessage: string;
    tokenGuidance?: string;
  };
  stats?: {
    r2ObjectCount: number;
    r2TotalBytes: number;
    r2FormattedSize: string;
    localFilesCount: number;
    localTotalBytes: number;
    localFormattedSize: string;
    pendingSyncCount: number;
  };
  activeMode: string;
  firestoreMediaPreserved: boolean;
}

export async function fetchBunnyStorageStatus(): Promise<{ success: boolean; status?: BunnyStatusInfo; error?: string }> {
  try {
    const res = await apiFetch('/api/admin/bunny/status', { headers: authHeaders() });
    const parsed = await parseSafeJsonResponse<any>(res, 'Bunny Storage Status');
    if (!parsed.success) return { success: false, error: parsed.error };
    return { success: true, status: parsed.data?.status };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to check Bunny Storage status' };
  }
}

export async function fetchBunnyStorageFiles(folder = 'products'): Promise<{ success: boolean; files: BunnyFileItem[]; error?: string }> {
  try {
    const res = await apiFetch(`/api/admin/bunny/files?folder=${encodeURIComponent(folder)}`, {
      headers: authHeaders(),
    });
    const parsed = await parseSafeJsonResponse<any>(res, 'List Bunny Storage Files');
    if (!parsed.success) return { success: false, files: [], error: parsed.error };
    return { success: true, files: parsed.data?.files || [] };
  } catch (err: any) {
    return { success: false, files: [], error: err?.message || 'Failed to load Bunny Storage files' };
  }
}

export async function deleteBunnyStorageFile(
  objectPathOrUrl: string,
  force = false
): Promise<{ success: boolean; deleted?: boolean; inUse?: boolean; objectPath?: string; error?: string }> {
  try {
    const res = await apiFetch('/api/admin/bunny/delete', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ objectPath: objectPathOrUrl, url: objectPathOrUrl, force }),
    });
    const parsed = await parseSafeJsonResponse<any>(res, 'Delete Bunny Storage File');
    if (!parsed.success) {
      return {
        success: false,
        inUse: Boolean(parsed.data?.inUse || parsed.status === 409),
        error: parsed.error || parsed.data?.error,
      };
    }
    return {
      success: Boolean(parsed.data?.success),
      deleted: Boolean(parsed.data?.deleted),
      objectPath: parsed.data?.objectPath,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to delete file from Bunny Storage' };
  }
}

export async function fetchStorageStatus(): Promise<StorageStatusResponse | null> {
  try {
    const res = await apiFetch('/api/admin/storage-status', {
      headers: authHeaders(),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err: any) {
    console.warn('[StorageAPI] Failed to fetch storage status:', err.message);
  }
  return null;
}

export async function triggerStorageSyncPending(): Promise<{ success: boolean; message: string; error?: string }> {
  try {
    const res = await apiFetch('/api/admin/storage/sync-pending', {
      method: 'POST',
      headers: authHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      return { success: false, message: data.error || 'Sync request failed', error: data.error };
    }
    return { success: data.success, message: data.message || 'Sync completed successfully' };
  } catch (err: any) {
    return { success: false, message: err.message || 'Network error triggering sync', error: err.message };
  }
}

export const triggerR2SyncPending = triggerStorageSyncPending;

export async function deleteMediaAsset(url: string, force = false): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await apiFetch('/api/admin/media/delete', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ url, force }),
    });
    const data = await res.json();
    return { success: data.success || data.deleted, error: data.error };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}








