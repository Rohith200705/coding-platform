const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
import type { User, Course, Challenge } from "@/types";

async function apiFetch<T>(path: string, options?: RequestInit, timeoutMs = 8000): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('abtalks_token') : null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options?.headers,
      },
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({ error: 'Request failed' }));
      if (res.status === 401 && typeof window !== 'undefined') {
        localStorage.removeItem('abtalks_token');
        window.location.href = '/login';
      }
      throw new Error(error.error || `HTTP ${res.status}`);
    }
    return res.json();
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('Server is not responding. Please make sure the backend is running on port 5000.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  get: <T>(path: string) => apiFetch<T>(path),
  post: <T>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  postLong: <T>(path: string, body: unknown, timeoutMs?: number) =>
    apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) }, timeoutMs ?? 30000),
};

// Specific API calls
export const challengesApi = {
  getAll: (params?: string) => api.get<{ challenges: Challenge[]; total: number }>(`/api/challenges${params ? `?${params}` : ''}`),
  getById: (id: string) => api.get<{ challenge: Challenge }>(`/api/challenges/${id}`),
  getByDay: (day: number, course?: string) => api.get<{ challenge: Challenge }>(`/api/challenges/day/${day}${course ? `?course=${course}` : ''}`),
  getCourses: () => api.get<{ courses: Course[] }>('/api/challenges/courses'),
  getByCourse: (course: string, params?: string) =>
    api.get<{ challenges: Challenge[]; total: number }>(`/api/challenges?course=${course}${params ? `&${params}` : ''}`),
};

export const codeApi = {
  run: (data: { code: string; language: string; challengeId: string }) =>
    api.postLong('/api/code/run', data),
  visualize: (data: { code: string; language: string; challengeSlug: string }) =>
    // C/C++ visualization compiles with gcc and traces under gdb first,
    // which needs more headroom than a plain execution.
    api.postLong('/api/code/visualize', data, 45000),
  console: (data: { code: string; language: string; input: string }) =>
    api.postLong('/api/code/console', data),
};

export const submissionsApi = {
  submit: (data: { challengeId: string; language: string; code: string }) =>
    // Submission compiles and runs every test case (C/C++ cold compiles can
    // take 10s+), so allow much more headroom than the default 8s timeout.
    api.postLong('/api/submissions/submit', data, 60000),
};

export const aiApi = {
  debug: (data: { challengeId: string; language: string; code: string; input?: string; expected?: string; actual?: string }) =>
    api.postLong<{ explanation: string }>('/api/ai/debug', data),
  hint: (data: { challengeId: string; language: string; code?: string; level: 1 | 2 | 3 }) =>
    api.postLong<{ hint: string; level: number }>('/api/ai/hint', data),
};

export const progressApi = {
  get: (course?: string) => api.get(`/api/progress${course ? `?course=${course}` : ''}`),
  getEnrolled: () => api.get<{ enrollments: import("@/types").Enrollment[] }>('/api/progress/enrolled'),
  enroll: (course: string) => api.post<{ progress: any }>('/api/progress/enroll', { course }),
};

export const userApi = {
  getProfile: () => api.get('/api/user/profile'),
  updateProfile: (data: { name?: string; bio?: string; college?: string; graduationYear?: number; avatar?: string }) =>
    api.patch<{ user: any }>('/api/user/profile', data),
};

export const achievementsApi = {
  getAll: () => api.get('/api/achievements'),
};

export const authApi = {
  login: (data: { identifier: string; password: string }) =>
    api.post<{ token: string; user: User }>('/api/auth/login', data),
  register: (data: {
    name: string;
    username: string;
    email: string;
    password: string;
  }) => api.post<{ token: string; user: User }>('/api/auth/register', data),
  me: () => api.get<{ user: User }>('/api/auth/me'),
};
