import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  CIVIC_CATEGORIES,
  INITIAL_DEPARTMENTS,
  KARNATAKA_LOCATIONS,
  SEED_COMPLAINTS,
} from './src/data/seedComplaints.ts';
import type {
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  Department,
  OfficerAccount,
  UserRole,
} from './src/types/civic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

interface StoredUser {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
  passwordHash?: string;
  role: UserRole;
  department?: string;
  city?: string;
  createdAt: string;
}

interface SessionRecord {
  userId: string;
  role: UserRole;
  fullName: string;
  email?: string;
  phone?: string;
  department?: string;
  expiresAt: number;
}

interface OtpChallenge {
  phone: string;
  code: string;
  fullName: string;
  expiresAt: number;
}

// In-memory store seeded with 12 Karnataka civic reports
const complaints: Complaint[] = structuredClone(SEED_COMPLAINTS);
const departments: Department[] = structuredClone(INITIAL_DEPARTMENTS);
const users = new Map<string, StoredUser>();
const sessions = new Map<string, SessionRecord>();
const otpChallenges = new Map<string, OtpChallenge>();
const submissionTimestamps = new Map<string, number[]>();
const upvotedByToken = new Map<string, Set<string>>();

let claimedAdminPasswordHash: string | null = null;

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function createSession(user: StoredUser): { token: string; session: SessionRecord } {
  const token = crypto.randomBytes(32).toString('hex');
  const session: SessionRecord = {
    userId: user.id,
    role: user.role,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    department: user.department,
    expiresAt: Date.now() + 1000 * 60 * 60 * 12,
  };
  sessions.set(token, session);
  return { token, session };
}

function getSessionFromRequest(req: Request): SessionRecord | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return session;
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  (req as Request & { userSession?: SessionRecord }).userSession = session;
  return next();
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function sanitizeComplaintForPublic(c: Complaint, viewerSession: SessionRecord | null): Complaint {
  const isStaff =
    viewerSession?.role === 'admin' || viewerSession?.role === 'officer';
  const isOwner = viewerSession?.userId === c.userId;

  if (isStaff) {
    return c;
  }

  return {
    ...c,
    reporterName: c.isAnonymous ? 'Anonymous Citizen' : c.reporterName,
    reporterEmail: undefined,
    reporterPhone: undefined,
    latitude: isOwner ? c.latitude : c.approxLatitude,
    longitude: isOwner ? c.longitude : c.approxLongitude,
    address: isOwner ? c.address : c.approxAddress,
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Seed initial municipal officer directory
const initialOfficers: StoredUser[] = [
  {
    id: 'officer-pwd-1',
    fullName: 'Raghavendra Kulkarni',
    email: 'pwd.roads@municipality.gov.in',
    role: 'officer' as UserRole,
    department: 'PWD Roads & Infrastructure',
    city: 'Shivamogga',
    createdAt: new Date(Date.now() - 86400000 * 30).toISOString(),
  },
  {
    id: 'officer-swm-1',
    fullName: 'Kavitha Deshpande',
    email: 'swm.east@municipality.gov.in',
    role: 'officer' as UserRole,
    department: 'Solid Waste Management',
    city: 'Bengaluru',
    createdAt: new Date(Date.now() - 86400000 * 22).toISOString(),
  },
  {
    id: 'officer-water-1',
    fullName: 'Manjunath Gowda',
    email: 'water.board@municipality.gov.in',
    role: 'officer' as UserRole,
    department: 'Water Supply & Pipeline Board',
    city: 'Bhadravati',
    createdAt: new Date(Date.now() - 86400000 * 15).toISOString(),
  },
];

for (const officer of initialOfficers) {
  users.set(officer.id, officer);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, complaintsCount: complaints.length });
  });

  // Admin claim status (never hardcodes passwords)
  app.get('/api/auth/admin-status', (_req, res) => {
    const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const requiresClaim = !envPasscodeSet && !claimedAdminPasswordHash;
    res.json({
      adminEmail: 'admin@municipality.gov.in',
      requiresClaim,
      envConfigured: envPasscodeSet,
    });
  });

  // First-run atomic admin password claim (only when env ADMIN_PASSCODE is unset and unclaimed)
  app.post('/api/auth/claim-admin', (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode || claimedAdminPasswordHash) {
      return res.status(409).json({
        error: 'Super Admin password is already configured. Please sign in.',
      });
    }
    const { password } = req.body as { password?: string };
    if (!password || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({
        error: 'Choose a strong password of at least 8 characters.',
      });
    }
    claimedAdminPasswordHash = hashPassword(password);
    const adminUser: StoredUser = {
      id: 'admin-super-1',
      fullName: 'Municipal Commissioner (Super Admin)',
      email: 'admin@municipality.gov.in',
      role: 'admin' as UserRole,
      department: 'Municipal Central Command',
      createdAt: new Date().toISOString(),
    };
    users.set(adminUser.id, adminUser);
    const { token, session } = createSession(adminUser);
    return res.json({
      user: {
        id: session.userId,
        fullName: session.fullName,
        email: session.email,
        role: session.role,
        department: session.department,
        token,
      },
    });
  });

  // Admin sign-in
  app.post('/api/auth/admin-login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    if (email.trim().toLowerCase() !== 'admin@municipality.gov.in') {
      return res.status(401).json({
        error: 'Invalid municipal Super Admin email. Use admin@municipality.gov.in.',
      });
    }
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      const a = Buffer.from(password);
      const b = Buffer.from(envPasscode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(401).json({ error: 'Invalid Super Admin password.' });
      }
    } else if (claimedAdminPasswordHash) {
      if (!verifyPassword(password, claimedAdminPasswordHash)) {
        return res.status(401).json({ error: 'Invalid Super Admin password.' });
      }
    } else {
      return res.status(403).json({
        error: 'Super Admin account has not been claimed yet.',
        requiresClaim: true,
      });
    }

    const adminUser: StoredUser = {
      id: 'admin-super-1',
      fullName: 'Municipal Commissioner (Super Admin)',
      email: 'admin@municipality.gov.in',
      role: 'admin' as UserRole,
      department: 'Municipal Central Command',
      createdAt: new Date().toISOString(),
    };
    users.set(adminUser.id, adminUser);
    const { token, session } = createSession(adminUser);
    return res.json({
      user: {
        id: session.userId,
        fullName: session.fullName,
        email: session.email,
        role: session.role,
        department: session.department,
        token,
      },
    });
  });

  // Citizen Email Registration
  app.post('/api/auth/register', (req, res) => {
    const { fullName, email, password, phone } = req.body as {
      fullName?: string;
      email?: string;
      password?: string;
      phone?: string;
    };
    if (!fullName?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail === 'admin@municipality.gov.in') {
      return res.status(403).json({ error: 'Reserved municipal admin address.' });
    }
    for (const u of users.values()) {
      if (u.email === normalizedEmail) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
    }

    const newUser: StoredUser = {
      id: `citizen-${crypto.randomUUID().slice(0, 8)}`,
      fullName: fullName.trim(),
      email: normalizedEmail,
      phone: phone?.trim() || undefined,
      passwordHash: hashPassword(password),
      role: 'citizen' as UserRole,
      createdAt: new Date().toISOString(),
    };
    users.set(newUser.id, newUser);
    const { token, session } = createSession(newUser);
    return res.status(201).json({
      user: {
        id: session.userId,
        fullName: session.fullName,
        email: session.email,
        phone: session.phone,
        role: session.role,
        token,
      },
    });
  });

  // Citizen / Officer Email Sign-In
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    let found: StoredUser | undefined;
    for (const u of users.values()) {
      if (u.email === normalizedEmail) {
        found = u;
        break;
      }
    }
    if (!found || !found.passwordHash || !verifyPassword(password, found.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const { token, session } = createSession(found);
    return res.json({
      user: {
        id: session.userId,
        fullName: session.fullName,
        email: session.email,
        phone: session.phone,
        role: session.role,
        department: session.department,
        token,
      },
    });
  });

  // Phone + OTP Request
  app.post('/api/auth/otp/request', (req, res) => {
    const { phone, fullName } = req.body as { phone?: string; fullName?: string };
    const cleanPhone = (phone || '').replace(/\s+/g, '');
    if (!/^\+?\d{10,13}$/.test(cleanPhone)) {
      return res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number.' });
    }
    const code = String(crypto.randomInt(100000, 999999));
    otpChallenges.set(cleanPhone, {
      phone: cleanPhone,
      code,
      fullName: fullName?.trim() || 'Citizen Reporter',
      expiresAt: Date.now() + 5 * 60 * 1000,
    });
    return res.json({
      sent: true,
      message: `One-time verification code generated for ${cleanPhone}.`,
      previewCode: code,
    });
  });

  // Phone + OTP Verify
  app.post('/api/auth/otp/verify', (req, res) => {
    const { phone, code } = req.body as { phone?: string; code?: string };
    const cleanPhone = (phone || '').replace(/\s+/g, '');
    const challenge = otpChallenges.get(cleanPhone);
    if (!challenge || Date.now() > challenge.expiresAt) {
      return res.status(400).json({ error: 'OTP expired or not requested.' });
    }
    if (challenge.code !== String(code || '').trim()) {
      return res.status(401).json({ error: 'Incorrect 6-digit OTP.' });
    }
    otpChallenges.delete(cleanPhone);

    let citizen: StoredUser | undefined;
    for (const u of users.values()) {
      if (u.phone === cleanPhone) {
        citizen = u;
        break;
      }
    }
    if (!citizen) {
      citizen = {
        id: `citizen-${crypto.randomUUID().slice(0, 8)}`,
        fullName: challenge.fullName,
        phone: cleanPhone,
        role: 'citizen' as UserRole,
        createdAt: new Date().toISOString(),
      };
      users.set(citizen.id, citizen);
    }
    const { token, session } = createSession(citizen);
    return res.json({
      user: {
        id: session.userId,
        fullName: session.fullName,
        phone: session.phone,
        role: session.role,
        token,
      },
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      sessions.delete(authHeader.slice(7).trim());
    }
    res.json({ ok: true });
  });

  // Public + Authenticated Complaints Feed
  app.get('/api/complaints', (req, res) => {
    const viewer = getSessionFromRequest(req);
    const { city, category, status, search } = req.query as Record<string, string | undefined>;
    let list = complaints.map((c) => sanitizeComplaintForPublic(c, viewer));

    if (city && city !== 'all') {
      list = list.filter((c) => c.city.toLowerCase() === city.toLowerCase());
    }
    if (category && category !== 'all') {
      list = list.filter((c) => c.category === category);
    }
    if (status && status !== 'all') {
      list = list.filter((c) => c.status === status);
    }
    if (search?.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.id.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.address.toLowerCase().includes(q) ||
          c.ward.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ complaints: list });
  });

  // Single Complaint Lookup
  app.get('/api/complaints/:id', (req, res) => {
    const viewer = getSessionFromRequest(req);
    const found = complaints.find(
      (c) => c.id.toLowerCase() === String(req.params.id).toLowerCase()
    );
    if (!found) {
      return res.status(404).json({ error: 'Complaint ID not found.' });
    }
    return res.json({ complaint: sanitizeComplaintForPublic(found, viewer) });
  });

  // Duplicate Detection Check (within 50m & 24h & same category)
  app.post('/api/complaints/check-duplicate', (req, res) => {
    const { latitude, longitude, category } = req.body as {
      latitude?: number;
      longitude?: number;
      category?: string;
    };
    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return res.json({ duplicate: null });
    }
    const cutoff = Date.now() - 24 * 3600 * 1000;
    const match = complaints.find((c) => {
      if (category && c.category !== category) return false;
      if (new Date(c.createdAt).getTime() < cutoff) return false;
      return haversineMeters(latitude, longitude, c.latitude, c.longitude) <= 50;
    });
    if (!match) {
      return res.json({ duplicate: null });
    }
    return res.json({
      duplicate: {
        id: match.id,
        title: match.title,
        status: match.status,
        upvotes: match.upvotes,
      },
    });
  });

  // Create Complaint (anti-spam rate limit 5/hr, 200-char min, file checks)
  app.post('/api/complaints', (req, res) => {
    const viewer = getSessionFromRequest(req);
    const rateKey = viewer?.userId || req.ip || 'anon';
    const oneHourAgo = Date.now() - 3600 * 1000;
    const recent = (submissionTimestamps.get(rateKey) || []).filter((t) => t > oneHourAgo);
    if (recent.length >= 5) {
      return res.status(429).json({
        error: 'Anti-spam limit reached: maximum 5 civic reports per hour.',
      });
    }

    const {
      title,
      category,
      description,
      imageDataUrl,
      latitude,
      longitude,
      address,
      city,
      ward,
      isUrgent,
      isAnonymous,
      reporterName,
    } = req.body as {
      title?: string;
      category?: ComplaintCategory;
      description?: string;
      imageDataUrl?: string;
      latitude?: number;
      longitude?: number;
      address?: string;
      city?: string;
      ward?: string;
      isUrgent?: boolean;
      isAnonymous?: boolean;
      reporterName?: string;
    };

    if (!title?.trim() || title.trim().length < 6) {
      return res.status(400).json({ error: 'Please provide a descriptive title.' });
    }
    if (!description?.trim() || description.trim().length < 200) {
      return res.status(400).json({
        error: 'Description must be at least 200 characters for municipal dispatch.',
      });
    }
    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return res.status(400).json({ error: 'Valid GPS or map pin coordinates are required.' });
    }
    if (imageDataUrl) {
      const validImage =
        imageDataUrl.startsWith('data:image/jpeg;base64,') ||
        imageDataUrl.startsWith('data:image/png;base64,') ||
        imageDataUrl.startsWith('data:image/webp;base64,') ||
        imageDataUrl.startsWith('data:video/mp4;base64,');
      if (!validImage) {
        return res.status(400).json({
          error: 'Only JPG, PNG, WEBP images or MP4 videos are permitted.',
        });
      }
      if (imageDataUrl.length > 14 * 1024 * 1024) {
        return res.status(400).json({ error: 'Attachment exceeds the 10MB limit.' });
      }
    }

    const catMeta = CIVIC_CATEGORIES.find((c) => c.id === category) || CIVIC_CATEGORIES[7];
    const id = `SN-2026-${1053 + complaints.length}`;
    const nowIso = new Date().toISOString();
    const resolvedCity = city || 'Bengaluru';
    const approxLat = Math.round(latitude * 1000) / 1000;
    const approxLon = Math.round(longitude * 1000) / 1000;
    const cleanAddress = address?.trim() || `${resolvedCity} Municipal Zone`;

    const newComplaint: Complaint = {
      id,
      userId: viewer?.userId || `guest-${crypto.randomUUID().slice(0, 6)}`,
      reporterName: isAnonymous
        ? 'Anonymous Citizen'
        : viewer?.fullName || reporterName?.trim() || 'Citizen Reporter',
      reporterEmail: viewer?.email,
      reporterPhone: viewer?.phone,
      title: title.trim(),
      category: catMeta.id,
      description: description.trim(),
      imageUrl: imageDataUrl && !imageDataUrl.startsWith('data:video/') ? imageDataUrl : undefined,
      videoUrl: imageDataUrl && imageDataUrl.startsWith('data:video/') ? imageDataUrl : undefined,
      latitude,
      longitude,
      approxLatitude: approxLat,
      approxLongitude: approxLon,
      address: cleanAddress,
      approxAddress: `${ward?.trim() || resolvedCity}, ${resolvedCity} (~100m zone)`,
      city: resolvedCity,
      ward: ward?.trim() || 'Ward 01 · Central',
      status: 'received' as ComplaintStatus,
      upvotes: 1,
      isUrgent: Boolean(isUrgent),
      isAnonymous: Boolean(isAnonymous),
      assignedDepartment: catMeta.department,
      createdAt: nowIso,
      updatedAt: nowIso,
      statusLogs: [
        {
          id: `log-${Date.now()}`,
          complaintId: id,
          oldStatus: null,
          newStatus: 'received' as ComplaintStatus,
          remark: 'Geo-tagged civic report logged and routed to municipal intake.',
          changedBy: 'System Intake',
          changedByRole: 'citizen' as UserRole,
          createdAt: nowIso,
        },
      ],
    };

    complaints.unshift(newComplaint);
    recent.push(Date.now());
    submissionTimestamps.set(rateKey, recent);

    return res.status(201).json({
      complaint: sanitizeComplaintForPublic(newComplaint, viewer),
    });
  });

  // Upvote toggle
  app.post('/api/complaints/:id/upvote', (req, res) => {
    const viewer = getSessionFromRequest(req);
    const voterKey = viewer?.userId || req.ip || 'guest';
    const found = complaints.find((c) => c.id === req.params.id);
    if (!found) {
      return res.status(404).json({ error: 'Complaint not found.' });
    }
    let set = upvotedByToken.get(voterKey);
    if (!set) {
      set = new Set();
      upvotedByToken.set(voterKey, set);
    }
    let upvotedByMe = false;
    if (set.has(found.id)) {
      set.delete(found.id);
      found.upvotes = Math.max(0, found.upvotes - 1);
      upvotedByMe = false;
    } else {
      set.add(found.id);
      found.upvotes += 1;
      upvotedByMe = true;
    }
    return res.json({ id: found.id, upvotes: found.upvotes, upvotedByMe });
  });

  // Citizen delete own complaint ONLY when status === 'received'
  app.delete('/api/complaints/:id', requireAuth, (req, res) => {
    const session = (req as Request & { userSession: SessionRecord }).userSession;
    const index = complaints.findIndex((c) => c.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Complaint not found.' });
    }
    const target = complaints[index];
    if (session.role !== 'admin') {
      if (target.userId !== session.userId) {
        return res.status(403).json({ error: 'You can only delete your own reports.' });
      }
      if (target.status !== 'received') {
        return res.status(409).json({
          error: 'Reports can only be withdrawn while status is Submitted.',
        });
      }
    }
    complaints.splice(index, 1);
    return res.json({ deleted: true, id: req.params.id });
  });

  // Admin: update status, assign dept/officer, upload resolution proof, record audit log
  app.patch('/api/admin/complaints/:id', requireAuth, (req, res) => {
    const session = (req as Request & { userSession: SessionRecord }).userSession;
    if (session.role !== 'admin' && session.role !== 'officer') {
      return res.status(403).json({ error: 'Municipal staff privileges required.' });
    }
    const found = complaints.find((c) => c.id === req.params.id);
    if (!found) {
      return res.status(404).json({ error: 'Complaint not found.' });
    }

    const { status, remark, assignedDepartment, assignedOfficer, afterImageDataUrl } = req.body as {
      status?: ComplaintStatus;
      remark?: string;
      assignedDepartment?: string;
      assignedOfficer?: string;
      afterImageDataUrl?: string;
    };

    const oldStatus = found.status;
    const nextStatus = status || found.status;

    if (afterImageDataUrl) {
      const validImage =
        afterImageDataUrl.startsWith('data:image/jpeg;base64,') ||
        afterImageDataUrl.startsWith('data:image/png;base64,') ||
        afterImageDataUrl.startsWith('data:image/webp;base64,');
      if (!validImage) {
        return res.status(400).json({ error: 'Invalid after-resolution photo format.' });
      }
      found.afterImageUrl = afterImageDataUrl;
    }

    if (assignedDepartment) found.assignedDepartment = assignedDepartment;
    if (assignedOfficer !== undefined) found.assignedOfficer = assignedOfficer;
    found.status = nextStatus;
    found.updatedAt = new Date().toISOString();

    found.statusLogs.push({
      id: `log-${Date.now()}`,
      complaintId: found.id,
      oldStatus,
      newStatus: nextStatus,
      remark:
        remark?.trim() ||
        `Status updated to ${nextStatus} by ${session.fullName}.`,
      changedBy: session.fullName,
      changedByRole: session.role,
      createdAt: found.updatedAt,
    });

    return res.json({ complaint: found });
  });

  // Admin: Departments & Officers
  app.get('/api/admin/meta', requireAuth, (req, res) => {
    const session = (req as Request & { userSession: SessionRecord }).userSession;
    if (session.role !== 'admin' && session.role !== 'officer') {
      return res.status(403).json({ error: 'Municipal staff privileges required.' });
    }
    const officers: OfficerAccount[] = [];
    for (const u of users.values()) {
      if (u.role === 'officer') {
        officers.push({
          id: u.id,
          fullName: u.fullName,
          email: u.email || '',
          department: u.department || 'General Municipal Cell',
          city: u.city || 'Bengaluru',
          createdAt: u.createdAt,
        });
      }
    }
    return res.json({ departments, officers });
  });

  app.post('/api/admin/officers', requireAuth, (req, res) => {
    const session = (req as Request & { userSession: SessionRecord }).userSession;
    if (session.role !== 'admin') {
      return res.status(403).json({ error: 'Super Admin privileges required.' });
    }
    const { fullName, email, password, department, city } = req.body as {
      fullName?: string;
      email?: string;
      password?: string;
      department?: string;
      city?: string;
    };
    if (!fullName?.trim() || !email?.trim() || !password || !department) {
      return res.status(400).json({ error: 'All officer account fields are required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Officer password must be at least 8 characters.' });
    }
    const cleanEmail = email.trim().toLowerCase();
    for (const u of users.values()) {
      if (u.email === cleanEmail) {
        return res.status(409).json({ error: 'An officer with this email already exists.' });
      }
    }

    const newOfficer: StoredUser = {
      id: `officer-${crypto.randomUUID().slice(0, 6)}`,
      fullName: fullName.trim(),
      email: cleanEmail,
      passwordHash: hashPassword(password),
      role: 'officer' as UserRole,
      department,
      city: city || 'Bengaluru',
      createdAt: new Date().toISOString(),
    };
    users.set(newOfficer.id, newOfficer);

    return res.status(201).json({
      officer: {
        id: newOfficer.id,
        fullName: newOfficer.fullName,
        email: newOfficer.email || '',
        department: newOfficer.department || '',
        city: newOfficer.city || 'Bengaluru',
        createdAt: newOfficer.createdAt,
      },
    });
  });

  // Gemini AI Proxy: Civic Assistant Chat (gemini-4-hydrogen)
  app.post('/api/ai/chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured in Settings > Secrets.',
        code: 'NO_API_KEY',
      });
    }

    const { message, history, language } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'model'; text: string }>;
      language?: 'en' | 'kn';
    };

    if (!message?.trim()) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }

    const citySummary = {
      total: complaints.length,
      resolved: complaints.filter((c) => c.status === 'resolved').length,
      urgent: complaints.filter((c) => c.isUrgent).length,
      cities: KARNATAKA_LOCATIONS.filter((l) => l.type === 'city').map((l) => l.name),
      villages: KARNATAKA_LOCATIONS.filter((l) => l.type === 'village').map((l) => l.name),
    };

    try {
      const chatContext = (history || [])
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'Citizen' : 'Assistant'}: ${m.text}`)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `${chatContext ? chatContext + '\n' : ''}Citizen: ${message.trim()}`,
        config: {
          systemInstruction: `You are the friendly Swachh Nagar Civic Assistant authorized by the Municipal Committee for cities and villages across Karnataka (${citySummary.cities.join(', ')}, and Gram Panchayats including ${citySummary.villages.join(', ')}).
Help citizens report civic issues accurately, understand problem hotspots, check SLA timelines, and draft polite municipal follow-ups.
Live portal summary: ${JSON.stringify(citySummary)}.
Keep responses friendly, clear, concise with bullet points when helpful, and respond in ${language === 'kn' ? 'Kannada (with English department terms where useful)' : 'clear English'}.`,
        },
      });

      return res.json({
        reply: response.text || 'I could not generate a response right now.',
        model: 'gemini-4-hydrogen',
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Gemini request failed.';
      return res.status(502).json({ error: errMsg });
    }
  });

  // Gemini AI Proxy: Predictive Search Suggestions
  app.post('/api/ai/search', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({ error: 'Gemini API key not configured.', code: 'NO_API_KEY' });
    }
    const { query } = req.body as { query?: string };
    if (!query?.trim()) {
      return res.json({ suggestions: [] });
    }
    const catalog = complaints.map((c) => ({
      id: c.id,
      title: c.title,
      city: c.city,
      category: c.category,
      status: c.status,
    }));

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `User search intent: "${query.trim()}". Available complaints: ${JSON.stringify(catalog)}`,
        config: {
          systemInstruction:
            'Return top matching complaint IDs and 1-sentence reason why each matches the user query.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                complaintId: { type: Type.STRING },
                relevanceNote: { type: Type.STRING },
              },
              required: ['complaintId', 'relevanceNote'],
            },
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '[]').trim());
      return res.json({ suggestions: Array.isArray(parsed) ? parsed.slice(0, 4) : [] });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Search AI failed.';
      return res.status(502).json({ error: errMsg });
    }
  });

  // Gemini AI Proxy: Interactive Resolution Roadmap Generator
  app.post('/api/ai/roadmap', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({ error: 'Gemini API key not configured.', code: 'NO_API_KEY' });
    }
    const { topic, city, category, complaintId } = req.body as {
      topic?: string;
      city?: string;
      category?: string;
      complaintId?: string;
    };
    if (!topic?.trim()) {
      return res.status(400).json({ error: 'Topic or complaint details are required.' });
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate an actionable municipal civic resolution roadmap for:
Issue: ${topic.trim()}
City: ${city || 'Karnataka Municipality'}
Category: ${category || 'Civic Infrastructure'}`,
        config: {
          systemInstruction:
            'Produce a realistic 4-phase municipal execution roadmap with department ownership, SLA estimates, and 2-3 concrete subtasks per phase.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matchConfidence: { type: Type.INTEGER },
              estimatedTotalDays: { type: Type.INTEGER },
              priorityTier: { type: Type.STRING },
              rationale: { type: Type.STRING },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    phase: { type: Type.STRING },
                    title: { type: Type.STRING },
                    department: { type: Type.STRING },
                    estimatedDays: { type: Type.INTEGER },
                    summary: { type: Type.STRING },
                    subtasks: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          id: { type: Type.STRING },
                          title: { type: Type.STRING },
                          completed: { type: Type.BOOLEAN },
                          owner: { type: Type.STRING },
                        },
                        required: ['id', 'title', 'completed', 'owner'],
                      },
                    },
                  },
                  required: ['phase', 'title', 'department', 'estimatedDays', 'summary', 'subtasks'],
                },
              },
            },
            required: ['matchConfidence', 'estimatedTotalDays', 'priorityTier', 'rationale', 'steps'],
          },
        },
      });
      const data = JSON.parse((response.text ?? '{}').trim());
      return res.json({
        roadmap: {
          ...data,
          complaintId,
          topic: topic.trim(),
          source: 'gemini',
        },
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Roadmap generation failed.';
      return res.status(502).json({ error: errMsg });
    }
  });

  // Gemini AI Proxy: Personalized Ward Match Scores
  app.post('/api/ai/recommendations', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({ error: 'Gemini API key not configured.', code: 'NO_API_KEY' });
    }
    const { city, focusCategory } = req.body as { city?: string; focusCategory?: string };
    const candidates = complaints
      .filter((c) => !city || city === 'all' || c.city === city)
      .slice(0, 6)
      .map((c) => ({
        id: c.id,
        title: c.title,
        city: c.city,
        category: c.category,
        upvotes: c.upvotes,
        isUrgent: c.isUrgent,
        status: c.status,
      }));

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Rank top 3 priority civic issues for citizen focus (City: ${city || 'All'}, Category focus: ${focusCategory || 'All'}). Candidates: ${JSON.stringify(candidates)}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                complaintId: { type: Type.STRING },
                matchScore: { type: Type.INTEGER },
                reason: { type: Type.STRING },
                urgencySignal: { type: Type.STRING },
              },
              required: ['complaintId', 'matchScore', 'reason', 'urgencySignal'],
            },
          },
        },
      });
      const items = JSON.parse((response.text ?? '[]').trim());
      return res.json({ recommendations: Array.isArray(items) ? items.slice(0, 3) : [] });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Recommendation scoring failed.';
      return res.status(502).json({ error: errMsg });
    }
  });

  // Vite dev middleware vs production static assets
  const distPath = path.resolve(__dirname, 'dist');
  if (process.env.NODE_ENV === 'production' && fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CleanCity - Swachh Nagar server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
