export type PaymentMethod = 'CASH' | 'INSTAPAY' | 'VODAFONE_CASH';
export type OwnershipType = 'ACADEMY_DIRECT' | 'COACH_AFFILIATED';
export type SubscriptionStatus = 'ACTIVE' | 'FROZEN' | 'EXPIRED' | 'COMPLETED' | 'CANCELLED';
export type BookingStatus = 'NEW' | 'CONTACTED' | 'SCHEDULED' | 'CONVERTED' | 'CANCELLED';
export type LeadStatus = 'NEW' | 'FOLLOW_UP' | 'ACCEPTED' | 'REJECTED' | 'CONVERTED';
export type LeadSource =
  | 'PHONE_CALL'
  | 'WHATSAPP'
  | 'WALK_IN'
  | 'INSTAGRAM'
  | 'FACEBOOK'
  | 'REFERRAL'
  | 'WEBSITE'
  | 'OTHER';
export type Discipline = string;

export interface SportCategory {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
  stats?: {
    totalTrainees: number;
    activeTrainees: number;
    coachesCount: number;
  };
  coaches?: Array<{
    id: string;
    nameAr: string;
    viaBase: boolean;
    trackNames: string[];
  }>;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  fullNameAr?: string | null;
  role: {
    id: string;
    key: string;
    systemKey: 'SUPER_ADMIN' | 'RECEPTIONIST' | 'COACH' | 'MEDIA' | 'CUSTOM';
    nameEn: string;
    nameAr: string;
  };
  permissions: string[];
  coachId?: string | null;
  coach?: {
    id: string;
    nameEn: string;
    nameAr: string;
    discipline: Discipline;
  } | null;
}

export type CoachCompensationType = 'COMMISSION' | 'SALARY' | 'BOTH' | 'PER_SESSION';

export interface CoachTrack {
  id: string;
  coachId: string;
  nameAr: string;
  nameEn?: string | null;
  discipline?: Discipline | null;
  compensationType: CoachCompensationType;
  commissionPercent: number | string;
  monthlySalary: number | string;
  sessionRate: number | string;
  unsettledSessionsCount: number;
  isActive: boolean;
}

export interface Coach {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  phone?: string;
  discipline: Discipline;
  compensationType: CoachCompensationType;
  commissionPercent: number | string;
  monthlySalary: number | string;
  sessionRate?: number | string;
  unsettledSessionsCount?: number;
  isActive: boolean;
  showOnWebsite: boolean;
  websiteOrder: number;
  isFounder: boolean;
  websiteTitleEn: string;
  websiteTitleAr: string;
  bioEn?: string;
  bioAr?: string;
  imageUrl?: string;
  videoUrl?: string;
  galleryJson?: string[];
  user?: { id: string; email: string; isActive: boolean } | null;
  tracks?: CoachTrack[];
  _count?: { trainees: number; subscriptions: number };
}

export interface Program {
  id: string;
  slug: string;
  discipline: Discipline;
  priority: number;
  isPublished: boolean;
  nameEn: string;
  nameAr: string;
  eyebrowEn: string;
  eyebrowAr: string;
  taglineEn: string;
  taglineAr: string;
  shortDescriptionEn: string;
  shortDescriptionAr: string;
  fullDescriptionEn: string;
  fullDescriptionAr: string;
  imageUrl?: string;
  videoUrl?: string;
  galleryJson?: string[];
  ageOrFocusEn?: string;
  ageOrFocusAr?: string;
  intensityEn?: string;
  intensityAr?: string;
  leadCoachId?: string;
  leadCoachLabelEn?: string;
  leadCoachLabelAr?: string;
  leadCoach?: { id: string; nameEn: string; nameAr: string } | null;
}

export interface Package {
  id: string;
  nameEn: string;
  nameAr: string;
  programId?: string;
  sessionCount: number;
  durationDays: number;
  priceEgp: number | string;
  isActive: boolean;
}

export interface SubscriptionCoachAllocation {
  id: string;
  subscriptionId: string;
  coachId: string;
  coach: { id: string; nameEn: string; nameAr: string };
  coachTrackId?: string | null;
  coachTrack?: { id: string; nameAr: string; nameEn?: string | null } | null;
  allocatedSessions: number;
  remainingSessions: number;
  commissionPercent: number | string;
}

export interface Subscription {
  id: string;
  traineeId: string;
  ownershipType: OwnershipType;
  coachId?: string | null;
  coach?: { id: string; nameEn: string; nameAr: string } | null;
  coachTrackId?: string | null;
  coachTrack?: { id: string; nameAr: string; nameEn?: string | null } | null;
  allocations?: SubscriptionCoachAllocation[];
  commissionPercent: number | string;
  totalSessions: number;
  remainingSessions: number;
  startDate: string;
  expiresAt: string;
  frozenDaysTotal: number;
  status: SubscriptionStatus;
  packagePrice: number | string;
  discountAmount: number | string;
  netTotal: number | string;
  totalPaid: number | string;
  remainingBalance: number | string;
  package?: { nameEn: string; nameAr: string } | null;
}

export interface Trainee {
  id: string;
  code: string;
  fullName: string;
  phone?: string | null;
  whatsappPhone?: string | null;
  discipline: Discipline;
  ownershipType: OwnershipType;
  coachId?: string | null;
  coach?: { id: string; nameEn: string; nameAr: string } | null;
  coachTrackId?: string | null;
  coachTrack?: { id: string; nameAr: string; nameEn?: string | null } | null;
  notes?: string;
  healthNotes?: string | null;
  isActive: boolean;
  subscriptions?: Subscription[];
}

export interface OwnerDashboardData {
  todayRevenue: number;
  todayByMethod: Record<PaymentMethod, number>;
  monthlyRevenue: number;
  monthlyExpenses?: number;
  monthlyNetProfit: number;
  activeTrainees: number;
  expiringSoonCount: number;
  newBookingsCount: number;
  topCoachesToday: Array<{
    coachId: string;
    coachNameAr: string;
    totalCollected: number;
    coachShare: number;
    academyShare: number;
    paymentsCount: number;
  }>;
  dailyCheckInsChart?: Array<{ label: string; count: number }>;
  monthlyTraineesChart?: Array<{ label: string; count: number }>;
}

export interface BookingRequest {
  id: string;
  athleteName: string;
  phone: string;
  programId?: string | null;
  programLabel: string;
  mode: 'TRIAL' | 'PRIVATE';
  notes?: string;
  status: BookingStatus;
  program?: {
    id: string;
    nameEn: string;
    nameAr: string;
    slug: string;
    discipline?: Discipline;
  } | null;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface LeadNote {
  id: string;
  leadId: string;
  content: string;
  createdAt: string;
  createdBy: {
    id: string;
    fullName: string;
    fullNameAr?: string | null;
  };
}

export interface Lead {
  id: string;
  fullName: string;
  phone: string;
  whatsappPhone?: string | null;
  discipline?: Discipline | null;
  source: LeadSource;
  status: LeadStatus;
  notes?: string | null;
  followUpAt?: string | null;
  lastContactedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: {
    id: string;
    fullName: string;
    fullNameAr?: string | null;
  };
  assignedTo?: {
    id: string;
    fullName: string;
    fullNameAr?: string | null;
  } | null;
  convertedTrainee?: {
    id: string;
    code: string;
    fullName: string;
  } | null;
  leadNotes?: LeadNote[];
}

export interface LeadStats {
  total: number;
  newCount: number;
  followUpCount: number;
  acceptedCount: number;
  rejectedCount: number;
  convertedCount: number;
  dueCount: number;
}
