export const API_URL = (import.meta as any).env?.VITE_API_URL ?? 'http://localhost:4000';

// Separate vendor and rider apps: token is sessionStorage only and scoped
// to the locked app role, so a vendor login can never appear in rider app.
export const APP_ROLE: 'vendor' | 'rider' =
  (import.meta as any).env?.VITE_DROPOO_APP_ROLE === 'rider' ? 'rider' : 'vendor';
const tokenKey = `dropoo_${APP_ROLE}_token`;
const refreshKey = `dropoo_${APP_ROLE}_refresh`;
export function opsToken(): string {
  return sessionStorage.getItem(tokenKey) ?? '';
}

export async function api(path: string, init: RequestInit = {}): Promise<any> {
  const token = opsToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.error?.message ?? `API ${response.status}`) as Error & { code?: string; status?: number };
    error.code = data?.error?.code;
    error.status = response.status;
    throw error;
  }
  return data;
}

/** True when the logged-in mobile is not linked to a vendor/rider record (403). */
export function isAccountNotLinked(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'ACCOUNT_NOT_LINKED';
}

export async function requestOtp(phone: string, role: 'vendor' | 'rider') {
  return api('/api/v1/auth/otp/request', {
    method: 'POST',
    body: JSON.stringify({ phone, role, purpose: 'login' }),
  });
}

export async function verifyOtp(phone: string, role: 'vendor' | 'rider', otp: string) {
  const data = await api('/api/v1/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify({ phone, role, purpose: 'login', otp }),
  });
  sessionStorage.setItem(tokenKey, data.accessToken);
  sessionStorage.setItem(refreshKey, data.refreshToken);
  return data;
}
