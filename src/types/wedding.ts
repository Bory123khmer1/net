export type Language = 'km' | 'en';

export type GuestCategory =
  | 'VIP'
  | 'Family'
  | 'Relatives'
  | 'Friends'
  | 'Colleagues'
  | 'Other';

export type InvitationStatus = 'Created' | 'Sent' | 'Opened';
export type RsvpStatus = 'Pending' | 'Confirmed' | 'Declined';
export type WishStatus = 'Approved' | 'Pending' | 'Hidden';

export interface ScheduleItem {
  id: string;
  timeKm: string;
  timeEn: string;
  titleKm: string;
  titleEn: string;
  descriptionKm: string;
  descriptionEn: string;
}

export interface GalleryPhoto {
  id: string;
  url: string;
  captionKm: string;
  captionEn: string;
  aspectRatio?: '3:4' | '4:3' | '16:9' | '1:1';
}

export interface WeddingSettings {
  groomNameKm: string;
  brideNameKm: string;
  coupleNameEn: string;
  groomNameEn: string;
  brideNameEn: string;
  weddingDateISO: string; // "2026-12-04T17:00:00+07:00"
  weddingDateDisplayKm: string;
  weddingDateDisplayEn: string;
  weddingTimeDisplayKm: string;
  weddingTimeDisplayEn: string;
  mainLanguage: Language;
  secondaryLanguage: Language;
  // Editable personal details (never invented—empty until configured by Admin)
  groomFatherNameKm: string;
  groomMotherNameKm: string;
  groomFatherNameEn: string;
  groomMotherNameEn: string;
  brideFatherNameKm: string;
  brideMotherNameKm: string;
  brideFatherNameEn: string;
  brideMotherNameEn: string;
  venueNameKm: string;
  venueNameEn: string;
  venueAddressKm: string;
  venueAddressEn: string;
  googleMapsUrl: string;
  googleMapsEmbedUrl: string;
  invitationTitleKm: string;
  invitationTitleEn: string;
  invitationMessageKm: string;
  invitationMessageEn: string;
  backgroundMusicUrl: string;
  backgroundMusicTitle: string;
  heroPhotoUrl: string;
  galleryPhotos: GalleryPhoto[];
  schedule: ScheduleItem[];
  themePrimaryGold: string;
  themeBackgroundIvory: string;
  telegramNotificationsEnabled: boolean;
  autoApproveWishes: boolean;
  updatedAt: string;
}

export interface GuestRecord {
  guestId: string;
  khmerName: string;
  englishName: string;
  slug: string;
  invitationToken: string;
  phoneNumber: string;
  category: GuestCategory;
  allowedAttendees: number;
  invitationStatus: InvitationStatus;
  rsvpStatus: RsvpStatus;
  confirmedAttendees: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicGuestInvitation {
  guestId: string;
  khmerName: string;
  englishName: string;
  slug: string;
  invitationToken: string;
  category: GuestCategory;
  allowedAttendees: number;
  invitationStatus: InvitationStatus;
  rsvpStatus: RsvpStatus;
  existingRsvp?: {
    status: RsvpStatus;
    attendeeCount: number;
    message: string;
    updatedAt: string;
  } | null;
}

export interface InvitationRecord {
  invitationId: string;
  guestId: string;
  slug: string;
  invitationToken: string;
  personalizedUrl: string;
  status: InvitationStatus;
  openedAt: string;
  sentAt: string;
  createdAt: string;
}

export interface RsvpRecord {
  rsvpId: string;
  guestId: string;
  guestNameKm: string;
  guestNameEn: string;
  status: RsvpStatus;
  attendeeCount: number;
  allowedAttendees: number;
  message: string;
  submittedAt: string;
  updatedAt: string;
}

export interface WeddingWishRecord {
  wishId: string;
  guestId: string;
  guestName: string;
  guestSlug?: string;
  message: string;
  status: WishStatus;
  createdAt: string;
}

export interface ActivityLogRecord {
  logId: string;
  timestamp: string;
  action: string;
  actor: string;
  status: 'SUCCESS' | 'WARNING' | 'ERROR';
  details: string;
}

export interface DashboardStatistics {
  totalInvitedGuests: number;
  confirmedGuests: number;
  declinedGuests: number;
  pendingResponses: number;
  expectedAttendees: number;
  totalAllowedCapacity: number;
  totalWeddingWishes: number;
  approvedWishesCount: number;
  pendingWishesCount: number;
  invitationsOpenedCount: number;
  invitationsSentCount: number;
  categoryBreakdown: Record<string, number>;
}

export interface IntegrationStatus {
  gasWebAppConnected: boolean;
  gasWebAppUrlConfigured: boolean;
  gasWebAppUrlMasked: string;
  gasLastVerifiedAt: string | null;
  gasLastError: string | null;
  telegramConfigured: boolean;
  telegramNotificationsEnabled: boolean;
  telegramChatIdMasked: string;
  adminAccountConfigured: boolean;
  storageMode: 'GOOGLE_SHEETS_GAS' | 'SETUP_REQUIRED_FALLBACK';
}
