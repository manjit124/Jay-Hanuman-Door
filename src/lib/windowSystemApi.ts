import {
  getAdminToken,
  getApiBaseUrl,
  getWorkspaceDeviceId,
} from './api.ts';
import {
  WINDOW_SYSTEM_CATEGORIES,
  createDefaultIndianWindowSystems,
} from '../data/indianWindowSystemsDefaults.ts';
import type {
  SavedWindowSystemCalculation,
  WindowSystemCalculationResult,
  WindowSystemDefinition,
} from '../types.ts';

function resolveUrl(path: string): string {
  const base = getApiBaseUrl();
  return base ? `${base}${path}` : path;
}

function adminHeaders(includeJson = true): Record<string, string> {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    Accept: 'application/json',
  };
  if (includeJson) headers['Content-Type'] = 'application/json';
  if (token) {
    headers.Authorization = `Bearer ${token}`;
    headers['X-Admin-Token'] = token;
  }
  return headers;
}

function workspaceHeaders(includeJson = true): Record<string, string> {
  const deviceId = getWorkspaceDeviceId();
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    Accept: 'application/json',
  };
  if (includeJson) headers['Content-Type'] = 'application/json';
  if (deviceId) {
    headers['X-Device-Id'] = deviceId;
  }
  return headers;
}

async function parseJsonSafe(res: Response): Promise<any> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Unexpected server response (HTTP ${res.status}).`);
  }
}

export async function fetchPublicWindowSystems(): Promise<{
  categories: typeof WINDOW_SYSTEM_CATEGORIES;
  systems: WindowSystemDefinition[];
}> {
  try {
    const res = await fetch(resolveUrl('/api/window-systems'), {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const data = await parseJsonSafe(res);
    if (res.ok && data?.success && Array.isArray(data.systems)) {
      return {
        categories: WINDOW_SYSTEM_CATEGORIES,
        systems: data.systems,
      };
    }
  } catch (err) {
    console.warn('Falling back to default window systems catalog:', err);
  }
  return {
    categories: WINDOW_SYSTEM_CATEGORIES,
    systems: createDefaultIndianWindowSystems(),
  };
}

function getLocalWindowSystemStorageKey(): string {
  const deviceId = (getWorkspaceDeviceId() || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `wcp_ws_saved_v1_${deviceId}`;
}

function readLocalSavedWindowSystemCalcs(): SavedWindowSystemCalculation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getLocalWindowSystemStorageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalSavedWindowSystemCalcs(items: SavedWindowSystemCalculation[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getLocalWindowSystemStorageKey(), JSON.stringify(items.slice(0, 100)));
  } catch {}
}

function mergeSavedWindowSystemCalcs(
  serverItems: SavedWindowSystemCalculation[],
  localItems: SavedWindowSystemCalculation[]
): SavedWindowSystemCalculation[] {
  const byId = new Map<string, SavedWindowSystemCalculation>();
  for (const item of localItems) {
    if (item?.id) byId.set(item.id, item);
  }
  for (const item of serverItems) {
    if (item?.id) byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}

export async function fetchSavedWindowSystemCalcs(): Promise<SavedWindowSystemCalculation[]> {
  const localItems = readLocalSavedWindowSystemCalcs();
  try {
    const url = resolveUrl('/api/window-systems/saved');
    const res = await fetch(url, {
      method: 'GET',
      credentials: url.startsWith('/') ? 'include' : 'omit',
      headers: workspaceHeaders(false),
    });
    const data = await parseJsonSafe(res);
    if (res.ok && data?.success && Array.isArray(data.savedCalculations)) {
      const merged = mergeSavedWindowSystemCalcs(data.savedCalculations, localItems);
      writeLocalSavedWindowSystemCalcs(merged);
      return merged;
    }
  } catch {
    // Fallback cleanly to local device workspace when backend is unavailable
  }
  return localItems;
}

export async function saveWindowSystemCalculation(payload: {
  projectName: string;
  customerName: string;
  result: WindowSystemCalculationResult;
}): Promise<SavedWindowSystemCalculation> {
  try {
    const url = resolveUrl('/api/window-systems/saved');
    const res = await fetch(url, {
      method: 'POST',
      credentials: url.startsWith('/') ? 'include' : 'omit',
      headers: workspaceHeaders(true),
      body: JSON.stringify(payload),
    });
    const data = await parseJsonSafe(res);
    if (res.ok && data?.success && data.savedCalculation) {
      const merged = mergeSavedWindowSystemCalcs([data.savedCalculation], readLocalSavedWindowSystemCalcs());
      writeLocalSavedWindowSystemCalcs(merged);
      return data.savedCalculation;
    }
  } catch {
    // Fall back to local device persistence below
  }

  const now = new Date().toISOString();
  const localRecord: SavedWindowSystemCalculation = {
    id: `wsc-local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    customerId: `guest:${getWorkspaceDeviceId()}`,
    systemId: payload.result.systemId,
    systemName: payload.result.systemName,
    categoryId: payload.result.categoryId,
    projectName: payload.projectName,
    customerName: payload.customerName,
    result: payload.result,
    createdAt: now,
    updatedAt: now,
  };
  const next = [localRecord, ...readLocalSavedWindowSystemCalcs().filter(i => i.id !== localRecord.id)];
  writeLocalSavedWindowSystemCalcs(next);
  return localRecord;
}

export async function deleteSavedWindowSystemCalc(id: string): Promise<void> {
  const next = readLocalSavedWindowSystemCalcs().filter(i => i.id !== id);
  writeLocalSavedWindowSystemCalcs(next);
  if (id.startsWith('wsc-local-')) return;
  try {
    const url = resolveUrl(`/api/window-systems/saved/${encodeURIComponent(id)}`);
    await fetch(url, {
      method: 'DELETE',
      credentials: url.startsWith('/') ? 'include' : 'omit',
      headers: workspaceHeaders(false),
    });
  } catch {
    // Local deletion already succeeded
  }
}

export async function fetchAdminWindowSystems(): Promise<WindowSystemDefinition[]> {
  const res = await fetch(resolveUrl('/api/admin/window-systems'), {
    method: 'GET',
    credentials: 'include',
    headers: adminHeaders(false),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to fetch admin window systems.');
  }
  return Array.isArray(data.systems) ? data.systems : [];
}

export async function createAdminWindowSystem(
  payload: Partial<WindowSystemDefinition>
): Promise<WindowSystemDefinition> {
  const res = await fetch(resolveUrl('/api/admin/window-systems'), {
    method: 'POST',
    credentials: 'include',
    headers: adminHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to add window system.');
  }
  return data.system;
}

export async function updateAdminWindowSystem(
  id: string,
  payload: Partial<WindowSystemDefinition>
): Promise<WindowSystemDefinition> {
  const res = await fetch(resolveUrl(`/api/admin/window-systems/${encodeURIComponent(id)}`), {
    method: 'PUT',
    credentials: 'include',
    headers: adminHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to update window system.');
  }
  return data.system;
}

export async function deleteAdminWindowSystem(id: string): Promise<void> {
  const res = await fetch(resolveUrl(`/api/admin/window-systems/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    credentials: 'include',
    headers: adminHeaders(false),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to delete window system.');
  }
}
