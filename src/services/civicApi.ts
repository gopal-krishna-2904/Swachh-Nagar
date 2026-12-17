import {
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  Department,
  OfficerAccount,
  UserSession,
} from '../types/civic';

function authHeaders(token?: string): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json();
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || 'Request failed');
  }
  return data as T;
}

export async function fetchComplaints(
  filters?: { city?: string; category?: string; status?: string; search?: string },
  token?: string
): Promise<Complaint[]> {
  const params = new URLSearchParams();
  if (filters?.city && filters.city !== 'all') params.set('city', filters.city);
  if (filters?.category && filters.category !== 'all') params.set('category', filters.category);
  if (filters?.status && filters.status !== 'all') params.set('status', filters.status);
  if (filters?.search?.trim()) params.set('search', filters.search.trim());
  const qs = params.toString();
  const res = await fetch(`/api/complaints${qs ? `?${qs}` : ''}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  const data = await parseJson<{ complaints: Complaint[] }>(res);
  return data.complaints;
}

export async function fetchComplaintById(id: string, token?: string): Promise<Complaint> {
  const res = await fetch(`/api/complaints/${encodeURIComponent(id)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  const data = await parseJson<{ complaint: Complaint }>(res);
  return data.complaint;
}

export async function checkDuplicateComplaint(payload: {
  latitude: number;
  longitude: number;
  category: ComplaintCategory;
}): Promise<{ id: string; title: string; status: ComplaintStatus; upvotes: number } | null> {
  const res = await fetch('/api/complaints/check-duplicate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{
    duplicate: { id: string; title: string; status: ComplaintStatus; upvotes: number } | null;
  }>(res);
  return data.duplicate;
}

export async function createComplaint(
  payload: {
    title: string;
    category: ComplaintCategory;
    description: string;
    imageDataUrl?: string;
    latitude: number;
    longitude: number;
    address: string;
    city: string;
    ward: string;
    isUrgent: boolean;
    isAnonymous: boolean;
    reporterName?: string;
  },
  token?: string
): Promise<Complaint> {
  const res = await fetch('/api/complaints', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ complaint: Complaint }>(res);
  return data.complaint;
}

export async function toggleUpvote(
  id: string,
  token?: string
): Promise<{ id: string; upvotes: number; upvotedByMe: boolean }> {
  const res = await fetch(`/api/complaints/${encodeURIComponent(id)}/upvote`, {
    method: 'POST',
    headers: authHeaders(token),
  });
  return parseJson(res);
}

export async function deleteComplaint(id: string, token: string): Promise<void> {
  const res = await fetch(`/api/complaints/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  await parseJson(res);
}

export async function fetchAdminStatus(): Promise<{
  adminEmail: string;
  requiresClaim: boolean;
  envConfigured: boolean;
}> {
  const res = await fetch('/api/auth/admin-status');
  return parseJson(res);
}

export async function claimAdminPassword(password: string): Promise<UserSession> {
  const res = await fetch('/api/auth/claim-admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await parseJson<{ user: UserSession }>(res);
  return data.user;
}

export async function loginAdmin(email: string, password: string): Promise<UserSession> {
  const res = await fetch('/api/auth/admin-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await parseJson<{ user: UserSession }>(res);
  return data.user;
}

export async function registerCitizen(payload: {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}): Promise<UserSession> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ user: UserSession }>(res);
  return data.user;
}

export async function loginWithEmail(email: string, password: string): Promise<UserSession> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await parseJson<{ user: UserSession }>(res);
  return data.user;
}

export async function requestPhoneOtp(
  phone: string,
  fullName: string
): Promise<{ sent: boolean; message: string; previewCode?: string }> {
  const res = await fetch('/api/auth/otp/request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, fullName }),
  });
  return parseJson(res);
}

export async function verifyPhoneOtp(phone: string, code: string): Promise<UserSession> {
  const res = await fetch('/api/auth/otp/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, code }),
  });
  const data = await parseJson<{ user: UserSession }>(res);
  return data.user;
}

export async function logoutSession(token: string): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    headers: authHeaders(token),
  });
}

export async function adminUpdateComplaint(
  id: string,
  payload: {
    status: ComplaintStatus;
    remark: string;
    assignedDepartment?: string;
    assignedOfficer?: string;
    afterImageDataUrl?: string;
  },
  token: string
): Promise<Complaint> {
  const res = await fetch(`/api/admin/complaints/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ complaint: Complaint }>(res);
  return data.complaint;
}

export async function fetchAdminMeta(token: string): Promise<{
  departments: Department[];
  officers: OfficerAccount[];
}> {
  const res = await fetch('/api/admin/meta', {
    headers: authHeaders(token),
  });
  return parseJson(res);
}

export async function createSubOfficer(
  payload: {
    fullName: string;
    email: string;
    password: string;
    department: string;
    city: string;
  },
  token: string
): Promise<OfficerAccount> {
  const res = await fetch('/api/admin/officers', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ officer: OfficerAccount }>(res);
  return data.officer;
}
