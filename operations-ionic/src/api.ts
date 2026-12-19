export const API_URL = (import.meta as any).env?.VITE_API_URL ?? 'http://localhost:4000';

export function opsToken(): string {
  return localStorage.getItem('dropoo_ops_token') ?? '';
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
  localStorage.setItem('dropoo_ops_token', data.accessToken);
  localStorage.setItem('dropoo_ops_refresh', data.refreshToken);
  return data;
}
