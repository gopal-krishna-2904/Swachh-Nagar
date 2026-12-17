export enum ComplaintCategory {
  POTHOLE = 'pothole',
  GARBAGE = 'garbage',
  STREETLIGHT = 'streetlight',
  WATER = 'water',
  DRAINAGE = 'drainage',
  PARK = 'park',
  TRAFFIC = 'traffic',
  OTHER = 'other',
}

export enum ComplaintStatus {
  RECEIVED = 'received',
  VERIFIED = 'verified',
  IN_PROGRESS = 'in_progress',
  RESOLVED = 'resolved',
  REJECTED = 'rejected',
}

export enum UserRole {
  CITIZEN = 'citizen',
  OFFICER = 'officer',
  ADMIN = 'admin',
}

export type Language = 'en' | 'kn';
export type ThemeMode = 'light' | 'dark';
export type AppView = 'explore' | 'report' | 'track' | 'admin';

export interface CategoryMeta {
  id: ComplaintCategory;
  icon: string;
  labelEn: string;
  labelKn: string;
  department: string;
  slaHours: number;
}

export interface StatusLog {
  id: string;
  complaintId: string;
  oldStatus: ComplaintStatus | null;
  newStatus: ComplaintStatus;
  remark: string;
  changedBy: string;
  changedByRole: UserRole;
  createdAt: string;
}

export interface Complaint {
  id: string;
  userId: string;
  reporterName: string;
  reporterEmail?: string;
  reporterPhone?: string;
  title: string;
  category: ComplaintCategory;
  description: string;
  imageUrl?: string;
  afterImageUrl?: string;
  videoUrl?: string;
  latitude: number;
  longitude: number;
  approxLatitude: number;
  approxLongitude: number;
  address: string;
  approxAddress: string;
  city: string;
  ward: string;
  status: ComplaintStatus;
  upvotes: number;
  upvotedByMe?: boolean;
  isUrgent: boolean;
  isAnonymous: boolean;
  assignedDepartment?: string;
  assignedOfficer?: string;
  createdAt: string;
  updatedAt: string;
  statusLogs: StatusLog[];
}

export interface Department {
  id: string;
  name: string;
  headOfficer: string;
  cityScope: string;
  activeTickets: number;
}

export interface OfficerAccount {
  id: string;
  fullName: string;
  email: string;
  department: string;
  city: string;
  createdAt: string;
}

export interface UserSession {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: UserRole;
  department?: string;
  token: string;
}

export interface RoadmapSubtask {
  id: string;
  title: string;
  completed: boolean;
  owner: string;
}

export interface RoadmapStep {
  phase: string;
  title: string;
  department: string;
  estimatedDays: number;
  summary: string;
  subtasks: RoadmapSubtask[];
}

export interface AiRoadmap {
  complaintId?: string;
  topic: string;
  matchConfidence: number;
  estimatedTotalDays: number;
  priorityTier: string;
  rationale: string;
  steps: RoadmapStep[];
  source: 'gemini' | 'fallback';
}

export interface AiRecommendation {
  complaintId: string;
  matchScore: number;
  reason: string;
  urgencySignal: string;
}
