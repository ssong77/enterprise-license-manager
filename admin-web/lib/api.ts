const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000/api';

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('admin_token');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  if (res.status === 401) {
    localStorage.removeItem('admin_token');
    window.location.href = '/login';
    throw new Error('Unauthorized');
  }

  const data = await res.json();

  if (!res.ok) {
    throw { ...data, statusCode: res.status };
  }

  return data as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ accessToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getLicenses: () => request<any[]>('/admin/licenses'),

  createLicense: (data: { userId?: string; maxDevices: number; expiresAt?: string }) =>
    request<any>('/admin/licenses', { method: 'POST', body: JSON.stringify(data) }),

  revokeLicense: (id: string) =>
    request<any>(`/admin/licenses/${id}/revoke`, { method: 'PATCH' }),

  getActivations: (licenseId?: string) => {
    const qs = licenseId ? `?licenseId=${licenseId}` : '';
    return request<any[]>(`/admin/activations${qs}`);
  },

  getUsers: () => request<any[]>('/admin/users'),
};
