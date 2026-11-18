import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  ActivityLogRecord,
  DashboardStatistics,
  GuestRecord,
  IntegrationStatus,
  InvitationRecord,
  PublicGuestInvitation,
  RsvpRecord,
  WeddingSettings,
  WeddingWishRecord,
} from './src/types/wedding.ts';

dotenv.config();

/**
 * Resolve writable data directory:
 * - On Vercel Serverless Functions (`process.env.VERCEL`), `/var/task` is read-only,
 *   so we must use `os.tmpdir()` (`/tmp/wedding-data`) for local cache while
 *   Google Sheets (`GAS_WEB_APP_URL`) acts as the primary persistent database.
 * - Locally or on stateful containers, use `./data`.
 */
function resolveWritableDataDir(): string {
  if (process.env.VERCEL) {
    const tmpDir = path.join(os.tmpdir(), 'kheng-sila-sueng-phanet-wedding-data');
    try {
      if (!fs.existsSync(tmpDir)) {
        fs.mkdirSync(tmpDir, { recursive: true });
      }
      return tmpDir;
    } catch {
      return os.tmpdir();
    }
  }

  const localDir = path.resolve(process.cwd(), 'data');
  try {
    if (!fs.existsSync(localDir)) {
      fs.mkdirSync(localDir, { recursive: true });
    }
    return localDir;
  } catch {
    const fallbackTmp = path.join(os.tmpdir(), 'kheng-sila-sueng-phanet-wedding-data');
    try {
      if (!fs.existsSync(fallbackTmp)) {
        fs.mkdirSync(fallbackTmp, { recursive: true });
      }
    } catch {
      // Ignore
    }
    return fallbackTmp;
  }
}

const DATA_DIR = resolveWritableDataDir();
const DB_FILE = path.join(DATA_DIR, 'wedding-db.json');
const RUNTIME_CONFIG_FILE = path.join(DATA_DIR, 'runtime-secrets.json');

interface AdminAccount {
  adminId: string;
  username: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

interface AdminSession {
  token: string;
  username: string;
  expiresAt: number;
}

interface RuntimeSecrets {
  gasWebAppUrl: string;
  gasApiSecret: string;
  gasConnected: boolean;
  gasLastVerifiedAt: string | null;
  gasLastError: string | null;
  telegramBotToken: string; // Stored strictly server-side or in GAS Script Properties; NEVER returned to client
  telegramChatId: string;
  telegramBotUsername?: string;
  telegramBotFirstName?: string;
  publicWebsiteUrl?: string;
  telegramLastUpdateId?: number;
}

interface DatabaseSchema {
  Admins: AdminAccount[];
  WeddingSettings: WeddingSettings;
  Guests: GuestRecord[];
  Invitations: InvitationRecord[];
  RSVP: RsvpRecord[];
  WeddingWishes: WeddingWishRecord[];
  ActivityLogs: ActivityLogRecord[];
}

const activeSessions = new Map<string, AdminSession>();
const rateLimitMap = new Map<string, { lastSubmit: number; lastHash: string }>();

function getSessionSigningSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.GAS_API_SECRET ||
    process.env.ADMIN_INITIAL_PASSWORD ||
    'kheng-sila-sueng-phanet-2026-12-04-hmac-secret'
  );
}

/**
 * Creates a stateless HMAC-SHA256 signed Admin token so sessions survive across
 * Vercel Serverless Function cold starts and multiple Lambda instances.
 */
function createStatelessAdminToken(username: string): string {
  const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
  const payload = Buffer.from(JSON.stringify({ u: username, exp: expiresAt })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(payload)
    .digest('base64url');
  const token = `${payload}.${sig}`;
  activeSessions.set(token, { token, username, expiresAt });
  return token;
}

function verifyStatelessAdminToken(token: string): { valid: boolean; username?: string } {
  if (!token) return { valid: false };
  const inMemory = activeSessions.get(token);
  if (inMemory && inMemory.expiresAt > Date.now()) {
    return { valid: true, username: inMemory.username };
  }

  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(payload)
    .digest('base64url');

  try {
    if (
      sig.length !== expectedSig.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
    ) {
      return { valid: false };
    }
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (!decoded || typeof decoded.u !== 'string' || typeof decoded.exp !== 'number') {
      return { valid: false };
    }
    if (decoded.exp < Date.now()) {
      return { valid: false };
    }
    return { valid: true, username: decoded.u };
  } catch {
    return { valid: false };
  }
}

export function getDefaultSettings(): WeddingSettings {
  return {
    groomNameKm: 'ខេន សីលា',
    brideNameKm: 'ស៊ឹង ផាណេត',
    coupleNameEn: 'KHENG SILA & SUENG PHANET',
    groomNameEn: 'KHENG SILA',
    brideNameEn: 'SUENG PHANET',
    weddingDateISO: '2026-12-04T17:00:00+07:00',
    weddingDateDisplayKm: 'ថ្ងៃសុក្រ ទី០៤ ខែធ្នូ ឆ្នាំ២០២៦',
    weddingDateDisplayEn: 'Friday, December 4, 2026',
    weddingTimeDisplayKm: 'ម៉ោង ៥:០០ ល្ងាច',
    weddingTimeDisplayEn: '5:00 PM',
    mainLanguage: 'km',
    secondaryLanguage: 'en',
    // Personal details intentionally empty until configured by Admin (never invented)
    groomFatherNameKm: '',
    groomMotherNameKm: '',
    groomFatherNameEn: '',
    groomMotherNameEn: '',
    brideFatherNameKm: '',
    brideMotherNameKm: '',
    brideFatherNameEn: '',
    brideMotherNameEn: '',
    venueNameKm: '',
    venueNameEn: '',
    venueAddressKm: '',
    venueAddressEn: '',
    googleMapsUrl: 'https://maps.app.goo.gl/ofcQao6CbxrUWwQr8',
    googleMapsEmbedUrl: 'https://maps.google.com/maps?q=11.742911,105.530752&hl=km&z=16&output=embed',
    invitationTitleKm: 'សិរីមង្គលអាពាហ៍ពិពាហ៍',
    invitationTitleEn: 'The Wedding Celebration Of',
    invitationMessageKm:
      'យើងខ្ញុំមានកិត្តិយសសូមគោរពអញ្ជើញ ឯកឧត្តម លោកជំទាវ អ្នកឧកញ៉ា ឧកញ៉ា លោក លោកស្រី អ្នកនាងកញ្ញា អញ្ជើញចូលរួមជាអធិបតី និងជាភ្ញៀវកិត្តិយស ដើម្បីប្រសិទ្ធពរជ័យ សិរីសួស្តី ជ័យមង្គល ក្នុងពិធីមង្គលអាពាហ៍ពិពាហ៍របស់យើងខ្ញុំទាំងពីរ។',
    invitationMessageEn:
      'With joyful hearts and highest respect, we cordially invite Your Excellency, Lok Chumteav, Oknha, Ladies and Gentlemen to honor us with your presence and blessings at our wedding celebration.',
    backgroundMusicUrl: 'https://www.youtube.com/watch?v=MOAYZjAarCU&list=RDMOAYZjAarCU&start_radio=1',
    backgroundMusicTitle: 'បទចម្រៀងអាពាហ៍ពិពាហ៍ — ខេន សីលា & ស៊ឹង ផាណេត',
    heroPhotoUrl: '/images/couple-6.jpg',
    galleryPhotos: [
      {
        id: 'gal-1',
        url: '/images/couple-6.jpg',
        captionKm: 'ខេន សីលា និង ស៊ឹង ផាណេត — សម្លៀកបំពាក់ប្រពៃណីខ្មែរនៅមុខប្រាសាទអង្គរវត្ត',
        captionEn: 'Kheng Sila & Sueng Phanet — Traditional Khmer Attire at Angkor Wat Sunrise',
        aspectRatio: '3:4',
      },
      {
        id: 'gal-2',
        url: '/images/couple-1.jpg',
        captionKm: 'ពិធីកាន់ផ្កាស្លា និងកម្រងផ្កាម្លិះប្រពៃណីខ្មែរ',
        captionEn: 'Traditional Khmer Pka Sla Phan & Jasmine Garland Portrait',
        aspectRatio: '3:4',
      },
      {
        id: 'gal-3',
        url: '/images/couple-3.jpg',
        captionKm: 'សិរីសួស្តីអាពាហ៍ពិពាហ៍ — ឈុតប្រពៃណីខ្មែរកាន់ឆ័ត្រមង្គល និងកាន់ផ្កាស្លា',
        captionEn: 'Royal Khmer Ceremonial Umbrella & Pka Sla Blessing',
        aspectRatio: '3:4',
      },
      {
        id: 'gal-4',
        url: '/images/couple-4.jpg',
        captionKm: 'ខេន សីលា និង ស៊ឹង ផាណេត — ឯកសណ្ឋានកងយោធពលខេមរភូមិន្ទ និងគ្រូបង្រៀន',
        captionEn: 'Kheng Sila & Sueng Phanet — Military & Teacher Uniform Portrait with Bouquet',
        aspectRatio: '3:4',
      },
      {
        id: 'gal-5',
        url: '/images/couple-2.jpg',
        captionKm: 'ស្នាមញញឹមនៃក្តីស្រឡាញ់ — អ្នកគ្រូបង្រៀន និងនាយទាហាន',
        captionEn: 'A Shared Devotion to Duty & Education',
        aspectRatio: '3:4',
      },
      {
        id: 'gal-6',
        url: '/images/couple-5.jpg',
        captionKm: 'អនុស្សាវរីយ៍នៅសួនច្បាររាជធានីភ្នំពេញ — ថ្ងៃទី០៤ ខែធ្នូ ឆ្នាំ២០២៦',
        captionEn: 'Commemorative Portrait in Phnom Penh Park Plaza',
        aspectRatio: '3:4',
      },
      {
        id: 'gal-7',
        url: '/images/photo_2026-11-09_22-27-41.jpg',
        captionKm: 'ខេន សីលា និង ស៊ឹង ផាណេត — កម្រងរូបភាពអនុស្សាវរីយ៍ទី ៧',
        captionEn: 'Kheng Sila & Sueng Phanet — Pre-Wedding Portrait 7',
        aspectRatio: '3:4',
      },
      {
        id: 'gal-8',
        url: '/images/photo_2026-11-09_22-27-44.jpg',
        captionKm: 'ខេន សីលា និង ស៊ឹង ផាណេត — កម្រងរូបភាពអនុស្សាវរីយ៍ទី ៨',
        captionEn: 'Kheng Sila & Sueng Phanet — Pre-Wedding Portrait 8',
        aspectRatio: '3:4',
      },
      {
        id: 'gal-9',
        url: '/images/photo_2026-11-09_22-27-47.jpg',
        captionKm: 'ខេន សីលា និង ស៊ឹង ផាណេត — កម្រងរូបភាពអនុស្សាវរីយ៍ទី ៩',
        captionEn: 'Kheng Sila & Sueng Phanet — Pre-Wedding Portrait 9',
        aspectRatio: '3:4',
      },
      {
        id: 'gal-10',
        url: '/images/photo_2026-11-09_22-27-48.jpg',
        captionKm: 'ខេន សីលា និង ស៊ឹង ផាណេត — កម្រងរូបភាពអនុស្សាវរីយ៍ទី ១០',
        captionEn: 'Kheng Sila & Sueng Phanet — Pre-Wedding Portrait 10',
        aspectRatio: '3:4',
      },
      {
        id: 'gal-11',
        url: '/images/photo_2026-11-09_22-27-49.jpg',
        captionKm: 'ខេន សីលា និង ស៊ឹង ផាណេត — កម្រងរូបភាពអនុស្សាវរីយ៍ទី ១១',
        captionEn: 'Kheng Sila & Sueng Phanet — Pre-Wedding Portrait 11',
        aspectRatio: '3:4',
      },
      {
        id: 'gal-12',
        url: '/images/photo_2026-11-09_22-27-50.jpg',
        captionKm: 'ខេន សីលា និង ស៊ឹង ផាណេត — កម្រងរូបភាពអនុស្សាវរីយ៍ទី ១២',
        captionEn: 'Kheng Sila & Sueng Phanet — Pre-Wedding Portrait 12',
        aspectRatio: '3:4',
      },
      {
        id: 'gal-13',
        url: '/images/photo_2026-11-09_22-27-51.jpg',
        captionKm: 'ខេន សីលា និង ស៊ឹង ផាណេត — កម្រងរូបភាពអនុស្សាវរីយ៍ទី ១៣',
        captionEn: 'Kheng Sila & Sueng Phanet — Pre-Wedding Portrait 13',
        aspectRatio: '3:4',
      },
    ],
    schedule: [
      {
        id: 'sch-1',
        timeKm: 'ម៉ោង ៤:៣០ រសៀល',
        timeEn: '4:30 PM',
        titleKm: 'ទទួលស្វាគមន៍ភ្ញៀវកិត្តិយស និងថតរូបអនុស្សាវរីយ៍',
        titleEn: 'Guest Arrival & Welcome Photography',
        descriptionKm: 'គោរពទទួលស្វាគមន៍ភ្ញៀវកិត្តិយសទាំងអស់ដោយក្តីគោរពរាប់អាន',
        descriptionEn: 'Warm welcome reception and commemorative portraits with the couple',
      },
      {
        id: 'sch-2',
        timeKm: 'ម៉ោង ៥:០០ ល្ងាច',
        timeEn: '5:00 PM',
        titleKm: 'ចាប់ផ្តើមពិធីពិសាភោជនាហារសិរីមង្គល',
        titleEn: 'Wedding Banquet Begins',
        descriptionKm: 'អញ្ជើញភ្ញៀវកិត្តិយសពិសាភោជនាហារ និងទស្សនាតន្ត្រីសម័យ',
        descriptionEn: 'Formal wedding banquet and live musical performance',
      },
      {
        id: 'sch-3',
        timeKm: 'ម៉ោង ៧:០០ ល្ងាច',
        timeEn: '7:00 PM',
        titleKm: 'កម្មវិធីរាំលេងកម្សាន្ត និងសប្បាយរីករាយ',
        titleEn: 'Dancing & Entertainment',
        descriptionKm: 'សូមអញ្ជើញភ្ញៀវកិត្តិយសទាំងអស់ចូលរួមរាំលេងកម្សាន្ត និងអបអរសាទរសុភមង្គលរបស់គូស្វាមីភរិយាថ្មី ក្នុងបរិយាកាសសប្បាយរីករាយ និងស្និទ្ធស្នាល',
        descriptionEn: 'All honored guests are warmly invited to join the dance, celebrate, and share joyful moments with the newlyweds.',
      },
    ],
    themePrimaryGold: '#B88928',
    themeBackgroundIvory: '#FBF8F1',
    telegramNotificationsEnabled: true,
    autoApproveWishes: true,
    updatedAt: new Date().toISOString(),
  };
}

const DEFAULT_GAS_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycbwtMCfrMhujY1JHFP6LQLnLfni69CGWoTuoleHzacBctFn7jCf7shv1eGdMao7D1C3B/exec';

const DEFAULT_TELEGRAM_BOT_TOKEN = '9058385149:AAEBjRbW_3qBds1_JVbgOW9APVSPKATsjeY';
const DEFAULT_TELEGRAM_CHAT_ID = '786454995,1167315493';

const DEFAULT_PUBLIC_WEBSITE_URL =
  process.env.PUBLIC_SITE_URL ||
  'https://net-taupe-three.vercel.app';

function loadRuntimeSecrets(): RuntimeSecrets {
  const defaults: RuntimeSecrets = {
    gasWebAppUrl: process.env.GAS_WEB_APP_URL || DEFAULT_GAS_WEB_APP_URL,
    gasApiSecret: process.env.GAS_API_SECRET || '',
    gasConnected: true,
    gasLastVerifiedAt: null,
    gasLastError: null,
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || DEFAULT_TELEGRAM_BOT_TOKEN,
    telegramChatId: process.env.TELEGRAM_CHAT_ID || DEFAULT_TELEGRAM_CHAT_ID,
    telegramBotUsername: 'happy1222_bot',
    telegramBotFirstName: 'ពាក្យជូនពរ',
    publicWebsiteUrl: DEFAULT_PUBLIC_WEBSITE_URL,
    telegramLastUpdateId: 0,
  };

  if (fs.existsSync(RUNTIME_CONFIG_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(RUNTIME_CONFIG_FILE, 'utf-8'));
      const savedSite = String(parsed.publicWebsiteUrl || '').trim();
      const useSiteUrl =
        !savedSite || savedSite.includes('.run.app')
          ? DEFAULT_PUBLIC_WEBSITE_URL
          : savedSite;
      return {
        ...defaults,
        ...parsed,
        gasWebAppUrl: parsed.gasWebAppUrl || defaults.gasWebAppUrl,
        gasApiSecret: parsed.gasApiSecret || defaults.gasApiSecret,
        telegramBotToken: parsed.telegramBotToken || defaults.telegramBotToken,
        telegramChatId: parsed.telegramChatId || defaults.telegramChatId,
        publicWebsiteUrl: useSiteUrl,
        telegramLastUpdateId: Number(parsed.telegramLastUpdateId || 0),
      };
    } catch {
      return defaults;
    }
  }
  return defaults;
}

function saveRuntimeSecrets(secrets: RuntimeSecrets): void {
  try {
    fs.writeFileSync(RUNTIME_CONFIG_FILE, JSON.stringify(secrets, null, 2), 'utf-8');
  } catch {
    // Ignore write errors on read-only environments
  }
}

function hashPassword(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
}

/**
 * Fixes Khmer Unicode dotted circle (◌) caused by typing vowel U (\u17BB) before upper vowels (\u17B7-\u17BA)
 * instead of Khmer Sign Triisap (\u17CA), e.g. converting សុឹង (\u179F\u17BB\u17B9\u1784) -> ស៊ឹង (\u179F\u17CA\u17B9\u1784).
 */
function normalizeKhmerText(text: string): string {
  if (!text) return text;
  return text
    .replace(/\u17BB([\u17B7-\u17BA])/g, '\u17CA$1')
    .replace(/ខេង សីលា/g, 'ខេន សីលា')
    .replace(/^ខេង$/g, 'ខេន');
}

function normalizeWeddingSettings(settings: WeddingSettings): WeddingSettings {
  return {
    ...settings,
    groomNameKm: normalizeKhmerText(settings.groomNameKm),
    brideNameKm: normalizeKhmerText(settings.brideNameKm),
    groomFatherNameKm: normalizeKhmerText(settings.groomFatherNameKm),
    groomMotherNameKm: normalizeKhmerText(settings.groomMotherNameKm),
    brideFatherNameKm: normalizeKhmerText(settings.brideFatherNameKm),
    brideMotherNameKm: normalizeKhmerText(settings.brideMotherNameKm),
    invitationTitleKm: normalizeKhmerText(settings.invitationTitleKm),
    invitationMessageKm: normalizeKhmerText(settings.invitationMessageKm),
    backgroundMusicTitle: normalizeKhmerText(settings.backgroundMusicTitle),
    galleryPhotos: Array.isArray(settings.galleryPhotos)
      ? settings.galleryPhotos.map((p) => ({
          ...p,
          captionKm: normalizeKhmerText(p.captionKm),
        }))
      : settings.galleryPhotos,
  };
}

function loadDb(): DatabaseSchema {
  const defaults = getDefaultSettings();

  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
      const loadedSettings: WeddingSettings = {
        ...defaults,
        ...(raw.WeddingSettings || {}),
      };
      if (
        !loadedSettings.backgroundMusicUrl ||
        loadedSettings.backgroundMusicUrl.includes('Trjrj_fQnIM')
      ) {
        loadedSettings.backgroundMusicUrl = defaults.backgroundMusicUrl;
      }
      if (!loadedSettings.googleMapsUrl) {
        loadedSettings.googleMapsUrl = defaults.googleMapsUrl;
      }
      if (!loadedSettings.googleMapsEmbedUrl) {
        loadedSettings.googleMapsEmbedUrl = defaults.googleMapsEmbedUrl;
      }
      if (
        !loadedSettings.heroPhotoUrl ||
        loadedSettings.heroPhotoUrl.startsWith('/src/assets/') ||
        loadedSettings.heroPhotoUrl.startsWith('/uploads/') ||
        loadedSettings.heroPhotoUrl === '/images/couple-1.jpg'
      ) {
        loadedSettings.heroPhotoUrl = defaults.heroPhotoUrl;
      }
      if (
        !Array.isArray(loadedSettings.galleryPhotos) ||
        loadedSettings.galleryPhotos.length < 13 ||
        loadedSettings.galleryPhotos.some(
          (p) => p.url?.startsWith('/src/assets/') || p.url?.startsWith('/uploads/')
        ) ||
        loadedSettings.galleryPhotos[0]?.url === '/images/couple-1.jpg'
      ) {
        loadedSettings.galleryPhotos = defaults.galleryPhotos;
      }
      if (
        !Array.isArray(loadedSettings.schedule) ||
        loadedSettings.schedule.some(
          (s) =>
            s.timeKm === 'ម៉ោង ៦:៣០ ល្ងាច' ||
            s.titleKm?.includes('ពិធីកាត់នំអាពាហ៍ពិពាហ៍')
        )
      ) {
        loadedSettings.schedule = defaults.schedule;
      }

      const defaultAdminId = process.env.ADMIN_INITIAL_USERNAME || '786454995';
      const defaultAdminPass = process.env.ADMIN_INITIAL_PASSWORD || 'khmer555';
      const admins: AdminAccount[] = Array.isArray(raw.Admins) ? raw.Admins : [];
      if (!admins.some((a) => a.username === defaultAdminId)) {
        const salt = crypto.randomBytes(16).toString('hex');
        admins.unshift({
          adminId: 'ADM-786454995',
          username: defaultAdminId,
          passwordSalt: salt,
          passwordHash: hashPassword(defaultAdminPass, salt),
          createdAt: new Date().toISOString(),
        });
      }

      return {
        Admins: admins,
        WeddingSettings: normalizeWeddingSettings(loadedSettings),
        Guests: Array.isArray(raw.Guests) ? raw.Guests : [],
        Invitations: Array.isArray(raw.Invitations) ? raw.Invitations : [],
        RSVP: Array.isArray(raw.RSVP) ? raw.RSVP : [],
        WeddingWishes: Array.isArray(raw.WeddingWishes) ? raw.WeddingWishes : [],
        ActivityLogs: Array.isArray(raw.ActivityLogs) ? raw.ActivityLogs : [],
      };
    } catch {
      // Fallback to clean initialized schema
    }
  }

  const defaultAdminId = process.env.ADMIN_INITIAL_USERNAME || '786454995';
  const defaultAdminPass = process.env.ADMIN_INITIAL_PASSWORD || 'khmer555';
  const initialSalt = crypto.randomBytes(16).toString('hex');

  const initial: DatabaseSchema = {
    Admins: [
      {
        adminId: 'ADM-786454995',
        username: defaultAdminId,
        passwordSalt: initialSalt,
        passwordHash: hashPassword(defaultAdminPass, initialSalt),
        createdAt: new Date().toISOString(),
      },
    ],
    WeddingSettings: defaults,
    Guests: [],
    Invitations: [],
    RSVP: [],
    WeddingWishes: [],
    ActivityLogs: [],
  };

  saveDb(initial);
  return initial;
}

function saveDb(db: DatabaseSchema): void {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch {
    // Ignore write errors on read-only environments
  }
}

function appendLog(
  db: DatabaseSchema,
  action: string,
  actor: string,
  status: 'SUCCESS' | 'WARNING' | 'ERROR',
  details: string
): ActivityLogRecord {
  const entry: ActivityLogRecord = {
    logId: `LOG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    timestamp: new Date().toISOString(),
    action,
    actor,
    status,
    details,
  };
  db.ActivityLogs.unshift(entry);
  if (db.ActivityLogs.length > 250) {
    db.ActivityLogs = db.ActivityLogs.slice(0, 250);
  }
  saveDb(db);
  return entry;
}

function formatPhnomPenhTime(date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Phnom_Penh',
    }).format(date);
  } catch {
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  }
}

function createSlug(input: string): string {
  const cleaned = normalizeKhmerText(input)
    .trim()
    .replace(/[^a-zA-Z0-9\u1780-\u17FF\u19E0-\u19FF.&()\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return cleaned || `guest-${crypto.randomBytes(3).toString('hex')}`;
}

function decodeSlugToGuestName(slugOrToken: string, queryName?: string): string {
  if (queryName && queryName.trim()) {
    return normalizeKhmerText(queryName.trim());
  }
  try {
    const decoded = decodeURIComponent(slugOrToken);
    return normalizeKhmerText(
      decoded
        .replace(/[-_]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    );
  } catch {
    return normalizeKhmerText(
      slugOrToken
        .replace(/[-_]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    );
  }
}

function escapeTelegramHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function maskUrl(url: string): string {
  if (!url) return '';
  if (url.length <= 28) return url;
  return `${url.slice(0, 24)}...${url.slice(-10)}`;
}

function maskChatId(chatId: string): string {
  if (!chatId) return '';
  if (chatId.length <= 4) return chatId;
  return `${chatId.slice(0, 2)}***${chatId.slice(-2)}`;
}

/**
 * Proxy communication to deployed Google Apps Script Web App.
 * Handles 302 redirects from script.google.com to script.googleusercontent.com automatically on the server.
 */
async function callGoogleAppsScript(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<{ ok: boolean; data?: any; error?: string }> {
  const secrets = loadRuntimeSecrets();
  if (!secrets.gasWebAppUrl) {
    return { ok: false, error: 'GAS_WEB_APP_URL is not configured yet.' };
  }

  try {
    const response = await fetch(secrets.gasWebAppUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
        Accept: 'application/json',
      },
      redirect: 'follow',
      body: JSON.stringify({
        action,
        apiSecret: secrets.gasApiSecret || undefined,
        gasWebAppUrl: secrets.gasWebAppUrl,
        websiteUrl: secrets.publicWebsiteUrl || DEFAULT_PUBLIC_WEBSITE_URL,
        ...payload,
      }),
    });

    const text = await response.text();
    let parsed: any;
    try {
      parsed = JSON.parse(text);
    } catch {
      return {
        ok: false,
        error: `Google Apps Script returned non-JSON response (HTTP ${response.status}). Make sure Web App is deployed with 'Who has access: Anyone'.`,
      };
    }

    if (parsed && parsed.ok) {
      secrets.gasConnected = true;
      secrets.gasLastVerifiedAt = new Date().toISOString();
      secrets.gasLastError = null;
      saveRuntimeSecrets(secrets);
      return { ok: true, data: parsed };
    } else {
      secrets.gasLastError = parsed?.error || 'Google Apps Script returned ok: false';
      saveRuntimeSecrets(secrets);
      return { ok: false, error: secrets.gasLastError || 'GAS request failed' };
    }
  } catch (err: any) {
    secrets.gasConnected = false;
    secrets.gasLastError = err?.message || String(err);
    saveRuntimeSecrets(secrets);
    return { ok: false, error: secrets.gasLastError || 'Network error calling GAS' };
  }
}

/**
 * Sends Telegram Bot notification via Google Apps Script OR direct server-side Telegram Bot API.
 * Never exposes TELEGRAM_BOT_TOKEN to the client.
 */
async function dispatchTelegramMessage(
  db: DatabaseSchema,
  messageText: string,
  forceSend = false
): Promise<{ ok: boolean; error?: string; skipped?: boolean }> {
  if (!forceSend && !db.WeddingSettings.telegramNotificationsEnabled) {
    appendLog(
      db,
      'TELEGRAM_NOTIFICATION_SKIPPED',
      'telegram-bot',
      'WARNING',
      'Notification skipped because Telegram notifications are set to OFF in Admin Settings.'
    );
    return { ok: false, skipped: true, error: 'Telegram notifications are disabled in settings.' };
  }

  const secrets = loadRuntimeSecrets();

  if (secrets.telegramBotToken && secrets.telegramChatId) {
    const chatIds = String(secrets.telegramChatId)
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
    const tgUrl = `https://api.telegram.org/bot${secrets.telegramBotToken}/sendMessage`;
    let anySuccess = false;
    let lastErrMsg = '';

    for (const targetChatId of chatIds) {
      try {
        const res = await fetch(tgUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: targetChatId,
            text: messageText,
          }),
        });
        const json: any = await res.json();
        if (res.ok && json.ok) {
          anySuccess = true;
        } else {
          lastErrMsg = json?.description || `HTTP ${res.status}`;
        }
      } catch (err: any) {
        lastErrMsg = err?.message || String(err);
      }
    }

    if (anySuccess) {
      appendLog(
        db,
        'TELEGRAM_NOTIFICATION_SENT',
        'telegram-bot',
        'SUCCESS',
        `Telegram notification delivered to Chat ID ${maskChatId(secrets.telegramChatId)}.`
      );
      return { ok: true };
    } else {
      appendLog(
        db,
        'TELEGRAM_NOTIFICATION_FAILED',
        'telegram-bot',
        'ERROR',
        `Telegram API rejected message: ${lastErrMsg}`
      );
      return { ok: false, error: lastErrMsg };
    }
  }

  if (secrets.gasWebAppUrl && forceSend) {
    const gasRes = await callGoogleAppsScript('testTelegramConnection', {});
    if (gasRes.ok) {
      appendLog(
        db,
        'TELEGRAM_NOTIFICATION_SENT',
        'google-apps-script',
        'SUCCESS',
        'Telegram notification sent via Google Apps Script Script Properties.'
      );
      return { ok: true };
    }
    appendLog(
      db,
      'TELEGRAM_NOTIFICATION_FAILED',
      'google-apps-script',
      'ERROR',
      gasRes.error || 'GAS Telegram test failed.'
    );
    return { ok: false, error: gasRes.error };
  }

  appendLog(
    db,
    'TELEGRAM_NOT_CONFIGURED',
    'telegram-bot',
    'WARNING',
    'Telegram Bot Token or Chat ID is not configured yet. Saved data safely without notification.'
  );
  return {
    ok: false,
    error:
      'Telegram Bot Token and Chat ID are not configured yet. Please configure them in Setup / Admin Settings.',
  };
}

/**
 * Sends a direct reply message to a specific Telegram chat_id (used when the user writes a guest name in the Bot).
 */
async function sendTelegramReplyToChat(
  botToken: string,
  chatId: string | number,
  htmlText: string,
  plainFallbackText: string,
  replyMarkup?: Record<string, unknown>
): Promise<boolean> {
  if (!botToken || !chatId) return false;
  const tgUrl = `https://api.telegram.org/bot${botToken}/sendMessage`;

  try {
    const previewImageUrl = 'https://net-taupe-three.vercel.app/images/couple-6.jpg';
    const htmlWithPreviewLink = `<a href="${previewImageUrl}">&#8203;</a>${htmlText}`;
    const bodyPayload: Record<string, unknown> = {
      chat_id: chatId,
      text: htmlWithPreviewLink,
      parse_mode: 'HTML',
      disable_web_page_preview: false,
      link_preview_options: {
        is_disabled: false,
        url: previewImageUrl,
        prefer_large_media: true,
        show_above_text: true,
      },
    };
    if (replyMarkup) {
      bodyPayload.reply_markup = replyMarkup;
    }

    const res = await fetch(tgUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyPayload),
    });
    const json: any = await res.json();
    if (res.ok && json.ok) {
      return true;
    }

    // Fallback without HTML or inline_keyboard if Telegram rejected formatting/URL
    const fallbackRes = await fetch(tgUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: plainFallbackText,
        disable_web_page_preview: false,
      }),
    });
    const fallbackJson: any = await fallbackRes.json();
    return Boolean(fallbackRes.ok && fallbackJson.ok);
  } catch {
    return false;
  }
}

/**
 * Creates or retrieves a guest record by name and returns the GuestRecord + full personalized link.
 */
async function createOrGetGuestByName(
  rawGuestName: string,
  baseUrlOverride?: string
): Promise<{ guest: GuestRecord; inviteUrl: string; readableUrl: string }> {
  const cleanName = normalizeKhmerText(rawGuestName.trim());
  const db = loadDb();
  const secrets = loadRuntimeSecrets();

  let existing = db.Guests.find(
    (g) =>
      g.khmerName.trim().toLowerCase() === cleanName.toLowerCase() ||
      (g.englishName && g.englishName.trim().toLowerCase() === cleanName.toLowerCase())
  );

  if (!existing) {
    const baseSlug = createSlug(cleanName);
    let slug = baseSlug;
    let counter = 2;
    while (db.Guests.some((g) => String(g.slug || '').toLowerCase() === slug.toLowerCase())) {
      slug = `${baseSlug}-${counter++}`;
    }

    const guestId = `GST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const invitationToken = crypto.randomBytes(16).toString('hex');
    const nowIso = new Date().toISOString();

    existing = {
      guestId,
      khmerName: cleanName,
      englishName: '',
      slug,
      invitationToken,
      phoneNumber: '',
      category: 'Friends',
      allowedAttendees: 2,
      invitationStatus: 'Created',
      rsvpStatus: 'Pending',
      confirmedAttendees: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.Guests.unshift(existing);
    db.Invitations.unshift({
      invitationId: `INV-${guestId}`,
      guestId,
      slug,
      invitationToken,
      personalizedUrl: `/invitation/${slug}`,
      status: 'Created',
      openedAt: '',
      sentAt: '',
      createdAt: nowIso,
    });

    appendLog(
      db,
      'TELEGRAM_CREATE_GUEST',
      'telegram-bot',
      'SUCCESS',
      `Created guest "${cleanName}" via Telegram Bot -> /invitation/${slug}`
    );
    saveDb(db);

    if (secrets.gasWebAppUrl) {
      await callGoogleAppsScript('createGuest', {
        guest: {
          ...existing,
          personalizedUrl: `/invitation/${existing.slug}`,
        },
      }).catch(() => {});
    }
  } else if (secrets.gasWebAppUrl) {
    // Also ensure existing guest exists in Google Sheets so Vercel link works 100%
    await callGoogleAppsScript('createGuest', {
      guest: {
        ...existing,
        personalizedUrl: `/invitation/${existing.slug}`,
      },
    }).catch(() => {});
  }

  const base = String(
    baseUrlOverride || secrets.publicWebsiteUrl || DEFAULT_PUBLIC_WEBSITE_URL
  ).replace(/\/+$/, '');

  const inviteUrl = `${base}/invitation/${encodeURIComponent(existing.slug)}`;
  const readableUrl = `${base}/invitation/${existing.slug}`;

  return { guest: existing, inviteUrl, readableUrl };
}

/**
 * Processes an incoming Telegram Update (from Webhook or getUpdates polling).
 * When the user writes any guest name (or multiple guest names on separate lines),
 * automatically creates the guest(s) and replies with the personalized invitation link(s).
 */
async function handleIncomingTelegramUpdate(
  update: any,
  botTokenOverride?: string,
  siteUrlOverride?: string
): Promise<void> {
  const message = update?.message || update?.edited_message || update?.channel_post;
  if (!message || !message.chat || !message.text) return;

  const chatId = message.chat.id;
  const rawText = String(message.text || '').trim();
  if (!rawText) return;

  const secrets = loadRuntimeSecrets();
  const botToken = botTokenOverride || secrets.telegramBotToken;
  if (!botToken) return;

  // Automatically remember the user's chat_id if not yet configured so RSVP & Wish notifications work automatically
  if (!secrets.telegramChatId && chatId) {
    secrets.telegramChatId = String(chatId);
    saveRuntimeSecrets(secrets);
  }
  if (siteUrlOverride && siteUrlOverride.startsWith('http')) {
    secrets.publicWebsiteUrl = siteUrlOverride.replace(/\/+$/, '');
    saveRuntimeSecrets(secrets);
  }

  const baseUrl = String(
    siteUrlOverride || secrets.publicWebsiteUrl || DEFAULT_PUBLIC_WEBSITE_URL
  ).replace(/\/+$/, '');

  const lowerCmd = rawText.toLowerCase();

  // 1. Handle /start or /help
  if (lowerCmd === '/start' || lowerCmd === '/help' || lowerCmd.startsWith('/start ')) {
    const welcomeHtml = [
      '🙏 <b>សួស្តី! ស្វាគមន៍មកកាន់ Bot បង្កើតសំបុត្រអញ្ជើញអាពាហ៍ពិពាហ៍</b>',
      '💒 <b>ខេន សីលា &amp; ស៊ឹង ផាណេត</b>',
      '━━━━━━━━━━━━━━━━━━',
      '✍️ <b>របៀបបង្កើត Link សំបុត្រអញ្ជើញ៖</b>',
      'គ្រាន់តែសរសេរ <b>«ឈ្មោះភ្ញៀវកិត្តិយស»</b> រួចផ្ញើមកក្នុង Bot នេះ នោះ Bot នឹងបង្កើតជា <b>Link សំបុត្រអញ្ជើញ</b> ត្រឡប់មកវិញភ្លាមៗដោយមិនចាំបាច់ចូល Website Admin!',
      '',
      '📌 <b>ឧទាហរណ៍ (សរសេរ ១ ឈ្មោះ ឬ ច្រើនឈ្មោះចុះបន្ទាត់ក៏បាន)៖</b>',
      '<code>ឯកឧត្តម សុខ ដារ៉ា និង លោកជំទាវ</code>',
      '<code>លោក ចាន់ សុភា និង ភរិយា</code>',
      '━━━━━━━━━━━━━━━━━━',
      '📋 វាយពាក្យ /list ដើម្បីមើលបញ្ជីឈ្មោះភ្ញៀវដែលបានបង្កើតរួច។',
    ].join('\n');

    await sendTelegramReplyToChat(
      botToken,
      chatId,
      welcomeHtml,
      welcomeHtml.replace(/<[^>]+>/g, '')
    );
    return;
  }

  // 2. Handle /list or បញ្ជីភ្ញៀវ
  if (lowerCmd === '/list' || lowerCmd === '/guests' || rawText === 'បញ្ជីភ្ញៀវ') {
    const db = loadDb();
    const recentGuests = db.Guests.slice(0, 20);
    if (recentGuests.length === 0) {
      const emptyMsg =
        '📋 មិនទាន់មានឈ្មោះភ្ញៀវនៅឡើយទេ។ សូមសរសេរឈ្មោះភ្ញៀវផ្ញើមកទីនេះដើម្បីបង្កើត Link សំបុត្រអញ្ជើញ!';
      await sendTelegramReplyToChat(botToken, chatId, emptyMsg, emptyMsg);
      return;
    }

    const linesHtml = [
      `📋 <b>បញ្ជីឈ្មោះភ្ញៀវ (${db.Guests.length} នាក់)៖</b>`,
      '━━━━━━━━━━━━━━━━━━',
    ];
    const linesPlain = [
      `📋 បញ្ជីឈ្មោះភ្ញៀវ (${db.Guests.length} នាក់)៖`,
      '━━━━━━━━━━━━━━━━━━',
    ];

    recentGuests.forEach((g, idx) => {
      const name = g.khmerName || g.englishName || 'ភ្ញៀវកិត្តិយស';
      const link = `${baseUrl}/invitation/${encodeURIComponent(g.slug)}`;
      linesHtml.push(`${idx + 1}. <b>${escapeTelegramHtml(name)}</b>\n<code>${link}</code>`);
      linesPlain.push(`${idx + 1}. ${name}\n${link}`);
    });

    await sendTelegramReplyToChat(
      botToken,
      chatId,
      linesHtml.join('\n\n'),
      linesPlain.join('\n\n')
    );
    return;
  }

  // 3. Parse 1 or multiple guest names from the message text
  const rawLines = rawText
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\/(link|add|guest|invite)\s+/i, '')
        .replace(/^[\d១២៣៤៥៦៧៨៩០]+[.)]\s*/, '')
        .replace(/^[-•*]\s*/, '')
        .trim()
    )
    .filter((line) => line.length > 0 && !line.startsWith('/'));

  if (rawLines.length === 0) {
    const helpMsg =
      '✍️ សូមសរសេរឈ្មោះភ្ញៀវកិត្តិយស (ឧ. ឯកឧត្តម សុខ ដារ៉ា និង លោកជំទាវ) ដើម្បីទទួលបាន Link សំបុត្រអញ្ជើញ។';
    await sendTelegramReplyToChat(botToken, chatId, helpMsg, helpMsg);
    return;
  }

  const createdItems: Array<{
    name: string;
    inviteUrl: string;
    readableUrl: string;
  }> = [];

  for (const line of rawLines.slice(0, 25)) {
    const { guest, inviteUrl, readableUrl } = await createOrGetGuestByName(line, baseUrl);
    createdItems.push({
      name: guest.khmerName || guest.englishName || line,
      inviteUrl,
      readableUrl,
    });
  }

  if (createdItems.length === 1) {
    const item = createdItems[0];
    const safeName = escapeTelegramHtml(item.name);

    const htmlReply = [
      '💌 <b>បង្កើតសំបុត្រអញ្ជើញរួចរាល់!</b>',
      '━━━━━━━━━━━━━━━━━━',
      `👤 ឈ្មោះភ្ញៀវ៖ <b>${safeName}</b>`,
      '',
      '🔗 <b>តំណភ្ជាប់សំបុត្រអញ្ជើញ (ចុចដើម្បីបើកមើល)៖</b>',
      item.inviteUrl,
      '',
      '📋 <b>ចុចលើប្រអប់ខាងក្រោម ១ ដងដើម្បី Copy Link៖</b>',
      `<code>${item.inviteUrl}</code>`,
      '━━━━━━━━━━━━━━━━━━',
      '💒 ពិធីមង្គលការ៖ <b>ខេន សីលា &amp; ស៊ឹង ផាណេត</b>',
    ].join('\n');

    const plainReply = [
      '💌 បង្កើតសំបុត្រអញ្ជើញរួចរាល់!',
      '━━━━━━━━━━━━━━━━━━',
      `👤 ឈ្មោះភ្ញៀវ៖ ${item.name}`,
      '',
      '🔗 តំណភ្ជាប់សំបុត្រអញ្ជើញ៖',
      item.inviteUrl,
      '━━━━━━━━━━━━━━━━━━',
      '💒 ពិធីមង្គលការ៖ ខេន សីលា & ស៊ឹង ផាណេត',
    ].join('\n');

    const isHttpsPublic =
      item.inviteUrl.startsWith('https://') && !item.inviteUrl.includes('localhost');
    const shareText = `សូមគោរពអញ្ជើញ ${item.name} ចូលរួមជាភ្ញៀវកិត្តិយសក្នុងពិធីមង្គលអាពាហ៍ពិពាហ៍ ខេន សីលា & ស៊ឹង ផាណេត`;
    const replyMarkup = isHttpsPublic
      ? {
          inline_keyboard: [
            [
              {
                text: '🌐 បើកមើលសំបុត្រអញ្ជើញ',
                url: item.inviteUrl,
              },
            ],
            [
              {
                text: '📤 ផ្ញើសំបុត្រនេះទៅកាន់ភ្ញៀវ (Share)',
                url: `https://t.me/share/url?url=${encodeURIComponent(
                  item.inviteUrl
                )}&text=${encodeURIComponent(shareText)}`,
              },
            ],
          ],
        }
      : undefined;

    await sendTelegramReplyToChat(botToken, chatId, htmlReply, plainReply, replyMarkup);
  } else {
    const htmlLines = [
      `💌 <b>បង្កើតសំបុត្រអញ្ជើញចំនួន ${createdItems.length} រួចរាល់!</b>`,
      '━━━━━━━━━━━━━━━━━━',
    ];
    const plainLines = [
      `💌 បង្កើតសំបុត្រអញ្ជើញចំនួន ${createdItems.length} រួចរាល់!`,
      '━━━━━━━━━━━━━━━━━━',
    ];

    createdItems.forEach((item, idx) => {
      htmlLines.push(
        `${idx + 1}. 👤 <b>${escapeTelegramHtml(item.name)}</b>\n🔗 ${item.inviteUrl}\n📋 Copy: <code>${item.inviteUrl}</code>`
      );
      plainLines.push(`${idx + 1}. 👤 ${item.name}\n🔗 ${item.inviteUrl}`);
    });

    htmlLines.push('━━━━━━━━━━━━━━━━━━');
    htmlLines.push('💒 ពិធីមង្គលការ៖ <b>ខេន សីលា &amp; ស៊ឹង ផាណេត</b>');

    plainLines.push('━━━━━━━━━━━━━━━━━━');
    plainLines.push('💒 ពិធីមង្គលការ៖ ខេន សីលា & ស៊ឹង ផាណេត');

    await sendTelegramReplyToChat(
      botToken,
      chatId,
      htmlLines.join('\n\n'),
      plainLines.join('\n\n')
    );
  }
}

function computeStatistics(db: DatabaseSchema): DashboardStatistics {
  const totalInvitedGuests = db.Guests.length;
  let confirmedGuests = 0;
  let declinedGuests = 0;
  let pendingResponses = 0;
  let expectedAttendees = 0;
  let totalAllowedCapacity = 0;
  let invitationsOpenedCount = 0;
  let invitationsSentCount = 0;
  const categoryBreakdown: Record<string, number> = {};

  for (const g of db.Guests) {
    totalAllowedCapacity += Number(g.allowedAttendees || 1);
    categoryBreakdown[g.category] = (categoryBreakdown[g.category] || 0) + 1;

    if (g.invitationStatus === 'Opened') invitationsOpenedCount++;
    if (g.invitationStatus === 'Sent' || g.invitationStatus === 'Opened') invitationsSentCount++;

    if (g.rsvpStatus === 'Confirmed') {
      confirmedGuests++;
      expectedAttendees += Number(g.confirmedAttendees || 1);
    } else if (g.rsvpStatus === 'Declined') {
      declinedGuests++;
    } else {
      pendingResponses++;
    }
  }

  const totalWeddingWishes = db.WeddingWishes.length;
  const approvedWishesCount = db.WeddingWishes.filter((w) => w.status === 'Approved').length;
  const pendingWishesCount = db.WeddingWishes.filter((w) => w.status === 'Pending').length;

  return {
    totalInvitedGuests,
    confirmedGuests,
    declinedGuests,
    pendingResponses,
    expectedAttendees,
    totalAllowedCapacity,
    totalWeddingWishes,
    approvedWishesCount,
    pendingWishesCount,
    invitationsOpenedCount,
    invitationsSentCount,
    categoryBreakdown,
  };
}

function getIntegrationStatus(db: DatabaseSchema): IntegrationStatus {
  const secrets = loadRuntimeSecrets();
  const telegramConfigured = Boolean(
    (secrets.telegramBotToken && secrets.telegramChatId) ||
      (secrets.gasConnected && secrets.telegramChatId)
  );
  return {
    gasWebAppConnected: secrets.gasConnected,
    gasWebAppUrlConfigured: Boolean(secrets.gasWebAppUrl),
    gasWebAppUrlMasked: maskUrl(secrets.gasWebAppUrl),
    gasLastVerifiedAt: secrets.gasLastVerifiedAt,
    gasLastError: secrets.gasLastError,
    telegramConfigured,
    telegramNotificationsEnabled: db.WeddingSettings.telegramNotificationsEnabled,
    telegramChatIdMasked: maskChatId(secrets.telegramChatId),
    adminAccountConfigured: db.Admins.length > 0 || Boolean(process.env.GAS_WEB_APP_URL),
    storageMode: secrets.gasConnected ? 'GOOGLE_SHEETS_GAS' : 'SETUP_REQUIRED_FALLBACK',
  };
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    res.status(401).json({ ok: false, error: 'Authentication required. Please log in as Admin.' });
    return;
  }

  const verified = verifyStatelessAdminToken(token);
  if (!verified.valid || !verified.username) {
    res.status(401).json({
      ok: false,
      error: 'Admin session expired or invalid. Please log in again.',
    });
    return;
  }

  (req as any).adminUser = verified.username;
  next();
}

const app = express();
app.use(express.json({ limit: '50mb' }));

const uploadsDir = path.join(DATA_DIR, 'uploads');
try {
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
} catch {
  // Ignore on read-only FS
}
app.use('/uploads', express.static(uploadsDir));

// ============================================================================
// PUBLIC API ENDPOINTS
// ============================================================================

app.get('/api/public/wedding', async (_req: Request, res: Response) => {
  const db = loadDb();
  const secrets = loadRuntimeSecrets();

  if (secrets.gasWebAppUrl) {
    const gasRes = await callGoogleAppsScript('getPublicWeddingSettings');
    if (gasRes.ok && gasRes.data?.settings) {
      const defaults = getDefaultSettings();
      const gasHero = String(gasRes.data.settings.heroPhotoUrl || '');
      const gasGallery = Array.isArray(gasRes.data.settings.galleryPhotos)
        ? gasRes.data.settings.galleryPhotos
        : [];
      const useDefaultHero =
        !gasHero ||
        gasHero.startsWith('/uploads/') ||
        gasHero.startsWith('/src/assets/') ||
        gasHero === '/images/couple-1.jpg';
      const useDefaultGallery =
        gasGallery.length < 13 ||
        gasGallery.some(
          (p: any) =>
            !p?.url ||
            String(p.url).startsWith('/uploads/') ||
            String(p.url).startsWith('/src/assets/')
        ) ||
        gasGallery[0]?.url === '/images/couple-1.jpg';

      db.WeddingSettings = normalizeWeddingSettings({
        ...db.WeddingSettings,
        ...gasRes.data.settings,
        groomNameKm: gasRes.data.settings.groomNameKm || 'ខេន សីលា',
        brideNameKm: gasRes.data.settings.brideNameKm || 'ស៊ឹង ផាណេត',
        coupleNameEn: gasRes.data.settings.coupleNameEn || 'KHENG SILA & SUENG PHANET',
        backgroundMusicUrl:
          !gasRes.data.settings.backgroundMusicUrl ||
          String(gasRes.data.settings.backgroundMusicUrl).includes('Trjrj_fQnIM')
            ? defaults.backgroundMusicUrl
            : gasRes.data.settings.backgroundMusicUrl,
        googleMapsUrl:
          gasRes.data.settings.googleMapsUrl ||
          db.WeddingSettings.googleMapsUrl ||
          defaults.googleMapsUrl,
        googleMapsEmbedUrl:
          gasRes.data.settings.googleMapsEmbedUrl ||
          db.WeddingSettings.googleMapsEmbedUrl ||
          defaults.googleMapsEmbedUrl,
        heroPhotoUrl: useDefaultHero ? defaults.heroPhotoUrl : gasHero,
        galleryPhotos: useDefaultGallery ? defaults.galleryPhotos : gasGallery,
        schedule: defaults.schedule,
      });
      if (Array.isArray(gasRes.data.wishes)) {
        db.WeddingWishes = gasRes.data.wishes;
      }
      saveDb(db);
    }
  }

  const approvedWishes = db.WeddingWishes.filter((w) => w.status === 'Approved');

  res.json({
    ok: true,
    settings: db.WeddingSettings,
    wishes: approvedWishes,
    integration: getIntegrationStatus(db),
  });
});

app.get('/api/public/invitation/:slugOrToken', async (req: Request, res: Response) => {
  const slugOrToken = String(req.params.slugOrToken || '').trim();
  const queryToken = String(req.query.token || '').trim();

  if (!slugOrToken) {
    res.status(400).json({ ok: false, error: 'Missing invitation identifier.' });
    return;
  }

  const db = loadDb();
  const secrets = loadRuntimeSecrets();

  if (secrets.gasWebAppUrl) {
    let gasRes = await callGoogleAppsScript('getPersonalizedInvitation', {
      slug: slugOrToken,
      token: queryToken,
    });
    if ((!gasRes.ok || !gasRes.data?.invitation) && !queryToken) {
      gasRes = await callGoogleAppsScript('getPersonalizedInvitation', {
        slug: '',
        token: slugOrToken,
      });
    }
    if (gasRes.ok && gasRes.data?.invitation) {
      res.json({
        ok: true,
        invitation: gasRes.data.invitation,
      });
      return;
    }
  }

  let guest = db.Guests.find(
    (g) =>
      g.invitationToken === slugOrToken ||
      (queryToken &&
        g.invitationToken === queryToken &&
        g.slug.toLowerCase() === slugOrToken.toLowerCase()) ||
      g.slug.toLowerCase() === slugOrToken.toLowerCase()
  );

  // If the invitation link was generated via Telegram Bot or opened across serverless cold starts,
  // automatically decode the guest name from the slug (or ?name= param) and register the guest!
  if (!guest) {
    const queryName = String(req.query.name || '').trim();
    const decodedName = decodeSlugToGuestName(slugOrToken, queryName);
    if (decodedName) {
      const nowIso = new Date().toISOString();
      const guestId = `GST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const invitationToken = queryToken || crypto.randomBytes(16).toString('hex');
      const normalizedSlug = createSlug(decodedName);

      guest = {
        guestId,
        khmerName: decodedName,
        englishName: '',
        slug: normalizedSlug,
        invitationToken,
        phoneNumber: '',
        category: 'Friends',
        allowedAttendees: 2,
        invitationStatus: 'Opened',
        rsvpStatus: 'Pending',
        confirmedAttendees: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      db.Guests.unshift(guest);
      saveDb(db);

      if (secrets.gasWebAppUrl) {
        callGoogleAppsScript('createGuest', {
          guest: {
            ...guest,
            personalizedUrl: `/invitation/${guest.slug}`,
          },
        }).catch(() => {});
      }
    }
  }

  if (!guest) {
    res.status(404).json({
      ok: false,
      error: 'រកមិនឃើញលិខិតអញ្ជើញនេះទេ / Personalized invitation link not found.',
    });
    return;
  }

  if (guest.invitationStatus !== 'Opened') {
    guest.invitationStatus = 'Opened';
    guest.updatedAt = new Date().toISOString();
    const invRecord = db.Invitations.find((inv) => inv.guestId === guest.guestId);
    if (invRecord) {
      invRecord.status = 'Opened';
      invRecord.openedAt = new Date().toISOString();
    }
    appendLog(
      db,
      'INVITATION_OPENED',
      guest.khmerName || guest.englishName,
      'SUCCESS',
      `Guest opened personalized link (/invitation/${guest.slug})`
    );
    saveDb(db);
  }

  const existingRsvp = db.RSVP.find((r) => r.guestId === guest.guestId);

  const safeInvitation: PublicGuestInvitation = {
    guestId: guest.guestId,
    khmerName: guest.khmerName,
    englishName: guest.englishName,
    slug: guest.slug,
    invitationToken: guest.invitationToken,
    category: guest.category,
    allowedAttendees: guest.allowedAttendees,
    invitationStatus: guest.invitationStatus,
    rsvpStatus: guest.rsvpStatus,
    existingRsvp: existingRsvp
      ? {
          status: existingRsvp.status,
          attendeeCount: existingRsvp.attendeeCount,
          message: existingRsvp.message,
          updatedAt: existingRsvp.updatedAt,
        }
      : null,
  };

  res.json({ ok: true, invitation: safeInvitation });
});

app.post('/api/public/rsvp', async (req: Request, res: Response) => {
  const { invitationToken, slug, guestName, status, attendeeCount, message } = req.body || {};
  const cleanToken = String(invitationToken || '').trim();
  const cleanSlug = String(slug || '').trim().toLowerCase();
  const cleanGuestName = String(guestName || '').trim().slice(0, 120);
  const cleanStatus =
    status === 'Confirmed' ? 'Confirmed' : status === 'Declined' ? 'Declined' : null;
  const cleanMessage = String(message || '').trim().slice(0, 600);

  if (!cleanStatus) {
    res.status(400).json({ ok: false, error: 'សូមជ្រើសរើស ការចូលរួម ឬ មិនបានចូលរួម។' });
    return;
  }

  const db = loadDb();
  const secrets = loadRuntimeSecrets();

  let guest = db.Guests.find(
    (g) =>
      (cleanToken && g.invitationToken === cleanToken) ||
      (cleanSlug && g.slug.toLowerCase() === cleanSlug) ||
      (cleanGuestName &&
        (g.khmerName.toLowerCase() === cleanGuestName.toLowerCase() ||
          g.englishName.toLowerCase() === cleanGuestName.toLowerCase()))
  );

  // If guest submitted directly from the main invitation form with their name, create a guest record automatically
  if (!guest && cleanGuestName) {
    const baseSlug = createSlug(cleanGuestName);
    let newSlug = baseSlug;
    let counter = 2;
    while (db.Guests.some((g) => String(g.slug || '').toLowerCase() === newSlug.toLowerCase())) {
      newSlug = `${baseSlug}-${counter++}`;
    }
    const newGuestId = `GST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const newToken = crypto.randomBytes(16).toString('hex');
    const nowIso = new Date().toISOString();

    guest = {
      guestId: newGuestId,
      khmerName: cleanGuestName,
      englishName: '',
      slug: newSlug,
      invitationToken: newToken,
      phoneNumber: '',
      category: 'Friends',
      allowedAttendees: 10,
      invitationStatus: 'Opened',
      rsvpStatus: cleanStatus,
      confirmedAttendees: cleanStatus === 'Confirmed' ? Number(attendeeCount || 1) : 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.Guests.unshift(guest);
    saveDb(db);

    if (secrets.gasWebAppUrl) {
      await callGoogleAppsScript('createGuest', {
        guest: {
          ...guest,
          personalizedUrl: `/invitation/${guest.slug}`,
        },
      });
    }
  }

  if (!guest && secrets.gasWebAppUrl) {
    const gasRes = await callGoogleAppsScript('submitRSVP', {
      invitationToken: cleanToken,
      slug: cleanSlug,
      guestName: cleanGuestName,
      status: cleanStatus,
      attendeeCount: Number(attendeeCount || 1),
      message: cleanMessage,
    });
    if (gasRes.ok && gasRes.data?.rsvp) {
      res.json({
        ok: true,
        rsvp: gasRes.data.rsvp,
        telegramNotified: Boolean(gasRes.data.telegramNotified),
      });
      return;
    }
  }

  if (!guest) {
    res.status(400).json({
      ok: false,
      error: 'សូមបញ្ចូលឈ្មោះរបស់លោកអ្នក ដើម្បីបញ្ជាក់ការចូលរួម (RSVP)។',
    });
    return;
  }

  const maxAllowed = Math.max(guest.allowedAttendees || 10, 10);
  const requestedCount = Number(attendeeCount || 1);
  if (
    cleanStatus === 'Confirmed' &&
    (isNaN(requestedCount) || requestedCount < 1 || requestedCount > maxAllowed)
  ) {
    res.status(400).json({
      ok: false,
      error: `ចំនួនអ្នកចូលរួមត្រូវនៅចន្លោះពី 1 ដល់ ${maxAllowed} នាក់។`,
    });
    return;
  }

  const finalAttendees = cleanStatus === 'Confirmed' ? requestedCount : 0;
  const nowIso = new Date().toISOString();

  guest.rsvpStatus = cleanStatus;
  guest.confirmedAttendees = finalAttendees;
  guest.invitationStatus = 'Opened';
  guest.updatedAt = nowIso;

  let rsvpRecord = db.RSVP.find((r) => r.guestId === guest.guestId);
  const isUpdate = Boolean(rsvpRecord);

  if (rsvpRecord) {
    rsvpRecord.status = cleanStatus;
    rsvpRecord.attendeeCount = finalAttendees;
    rsvpRecord.message = cleanMessage;
    rsvpRecord.updatedAt = nowIso;
  } else {
    rsvpRecord = {
      rsvpId: `RSVP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      guestId: guest.guestId,
      guestNameKm: guest.khmerName,
      guestNameEn: guest.englishName,
      status: cleanStatus,
      attendeeCount: finalAttendees,
      allowedAttendees: guest.allowedAttendees,
      message: cleanMessage,
      submittedAt: nowIso,
      updatedAt: nowIso,
    };
    db.RSVP.unshift(rsvpRecord);
  }

  appendLog(
    db,
    isUpdate ? 'UPDATE_RSVP' : 'SUBMIT_RSVP',
    guest.khmerName || guest.englishName,
    'SUCCESS',
    `Guest ${guest.guestId} (${guest.khmerName || guest.englishName}) ${cleanStatus.toUpperCase()} — Attendees: ${finalAttendees}/${guest.allowedAttendees}`
  );
  saveDb(db);

  const formattedTime = formatPhnomPenhTime();
  const displayGuestName = guest.khmerName || guest.englishName;
  const statusKm =
    cleanStatus === 'Confirmed'
      ? '✅ អញ្ជើញចូលរួម (Confirmed)'
      : '❌ មិនបានចូលរួម (Declined)';
  const attendanceKm = cleanStatus === 'Confirmed' ? `${finalAttendees} នាក់` : 'មិនបានចូលរួម (0 នាក់)';

  const tgText = [
    '💍 ការបញ្ជាក់ការចូលរួម (RSVP)',
    '━━━━━━━━━━━━━━━━━━',
    `👤 ឈ្មោះភ្ញៀវ៖ ${displayGuestName}`,
    `📌 ស្ថានភាព៖ ${statusKm}`,
    `👥 ចំនួនអ្នកចូលរួម៖ ${attendanceKm}`,
    cleanMessage ? `💬 សារជូនពរ៖ «${cleanMessage}»` : null,
    '━━━━━━━━━━━━━━━━━━',
    `🕒 ម៉ោង៖ ${formattedTime}`,
    `💒 ពិធីមង្គលការ៖ ${db.WeddingSettings.groomNameKm} & ${db.WeddingSettings.brideNameKm}`,
  ]
    .filter(Boolean)
    .join('\n');

  const gasReadableNote = [
    cleanMessage ? `«${cleanMessage}»` : 'មិនមានសារបន្ថែម',
    '━━━━━━━━━━━━━━━━━━',
    '🇰🇭 សង្ខេបព័ត៌មានការចូលរួម (RSVP)៖',
    `👤 ឈ្មោះភ្ញៀវ៖ ${displayGuestName}`,
    `📌 ការឆ្លើយតប៖ ${statusKm}`,
    `👥 ចំនួនអ្នកចូលរួម៖ ${attendanceKm}`,
    cleanMessage ? `💬 សារជូនពរ៖ «${cleanMessage}»` : null,
    `💒 ពិធីមង្គលការ៖ ${db.WeddingSettings.groomNameKm} & ${db.WeddingSettings.brideNameKm}`,
    '━━━━━━━━━━━━━━━━━━',
  ]
    .filter(Boolean)
    .join('\n');

  let gasHandledTelegram = false;
  if (secrets.gasWebAppUrl) {
    let gasRes = await callGoogleAppsScript(isUpdate ? 'updateRSVP' : 'submitRSVP', {
      invitationToken: guest.invitationToken,
      slug: guest.slug,
      status: cleanStatus,
      attendeeCount: finalAttendees,
      message: gasReadableNote,
      cleanMessage,
      customTelegramText: tgText,
    });
    if (!gasRes.ok) {
      await callGoogleAppsScript('createGuest', {
        guest: {
          ...guest,
          personalizedUrl: `/invitation/${guest.slug}`,
        },
      });
      gasRes = await callGoogleAppsScript('submitRSVP', {
        invitationToken: guest.invitationToken,
        slug: guest.slug,
        status: cleanStatus,
        attendeeCount: finalAttendees,
        message: gasReadableNote,
        cleanMessage,
        customTelegramText: tgText,
      });
    }
    if (gasRes.ok && gasRes.data?.telegramNotified) {
      gasHandledTelegram = true;
    }
  }

  let telegramNotified = gasHandledTelegram;
  if (!gasHandledTelegram) {
    const tgResult = await dispatchTelegramMessage(db, tgText, false);
    telegramNotified = tgResult.ok;
  }

  res.json({
    ok: true,
    rsvp: rsvpRecord,
    telegramNotified,
  });
});

app.post('/api/public/wishes', async (req: Request, res: Response) => {
  const { guestName, message, guestId, guestSlug } = req.body || {};
  const cleanName = String(guestName || '').trim().slice(0, 120);
  const cleanMessage = String(message || '').trim().slice(0, 1000);
  const cleanGuestId = String(guestId || 'PUBLIC_VISITOR').trim();
  const cleanSlug = String(guestSlug || '').trim();

  if (!cleanName || !cleanMessage) {
    res.status(400).json({
      ok: false,
      error:
        'សូមបំពេញឈ្មោះ និងសារជូនពររបស់លោកអ្នក។ / Please enter both your name and wedding wish message.',
    });
    return;
  }

  const clientKey = `${req.ip || 'ip'}-${cleanGuestId}-${cleanName.toLowerCase()}`;
  const contentHash = crypto
    .createHash('sha256')
    .update(`${cleanName}:${cleanMessage}`)
    .digest('hex');
  const prev = rateLimitMap.get(clientKey);
  const nowMs = Date.now();

  if (prev) {
    if (prev.lastHash === contentHash && nowMs - prev.lastSubmit < 120_000) {
      res.status(429).json({
        ok: false,
        error: 'សារជូនពរនេះត្រូវបានផ្ញើរួចហើយ។ / This exact wedding wish was just submitted.',
      });
      return;
    }
    if (nowMs - prev.lastSubmit < 8_000) {
      res.status(429).json({
        ok: false,
        error:
          'សូមរង់ចាំបន្តិចមុននឹងផ្ញើសារម្តងទៀត។ / Please wait a few seconds before submitting another wish.',
      });
      return;
    }
  }
  rateLimitMap.set(clientKey, { lastSubmit: nowMs, lastHash: contentHash });

  const db = loadDb();
  const nowIso = new Date().toISOString();
  const wishRecord: WeddingWishRecord = {
    wishId: `WISH-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    guestId: cleanGuestId,
    guestName: cleanName,
    guestSlug: cleanSlug,
    message: cleanMessage,
    status: db.WeddingSettings.autoApproveWishes ? 'Approved' : 'Pending',
    createdAt: nowIso,
  };

  db.WeddingWishes.unshift(wishRecord);
  appendLog(
    db,
    'SUBMIT_WEDDING_WISH',
    cleanName,
    'SUCCESS',
    `Saved wedding wish ${wishRecord.wishId} from ${cleanName} (${cleanGuestId})`
  );
  saveDb(db);

  const formattedTime = formatPhnomPenhTime();
  const tgText = [
    '💌 សារជូនពរថ្មី (Wedding Wish)',
    '━━━━━━━━━━━━━━━━━━',
    `👤 ឈ្មោះភ្ញៀវ៖ ${cleanName}`,
    '💬 សារជូនពរ៖',
    `«${cleanMessage}»`,
    '━━━━━━━━━━━━━━━━━━',
    `🕒 ម៉ោង៖ ${formattedTime}`,
    `💒 ពិធីមង្គលការ៖ ${db.WeddingSettings.groomNameKm} & ${db.WeddingSettings.brideNameKm}`,
  ].join('\n');

  const gasReadableGuestId = [
    'ភ្ញៀវកិត្តិយស',
    '━━━━━━━━━━━━━━━━━━',
    '🇰🇭 សារជូនពរថ្មីពីភ្ញៀវកិត្តិយស៖',
    `👤 ឈ្មោះភ្ញៀវ៖ ${cleanName}`,
    `💬 សារជូនពរ៖ «${cleanMessage}»`,
    `💒 ពិធីមង្គលការ៖ ${db.WeddingSettings.groomNameKm} & ${db.WeddingSettings.brideNameKm}`,
    '━━━━━━━━━━━━━━━━━━',
  ].join('\n');

  const secrets = loadRuntimeSecrets();
  let gasHandledTelegram = false;

  if (secrets.gasWebAppUrl) {
    const gasRes = await callGoogleAppsScript('submitWeddingWish', {
      guestName: cleanName,
      message: cleanMessage,
      guestId: gasReadableGuestId,
      cleanGuestId,
      guestSlug: cleanSlug,
      invitationUrl: '',
      customTelegramText: tgText,
    });
    if (gasRes.ok && gasRes.data?.telegramNotified) {
      gasHandledTelegram = true;
    }
  }

  let telegramNotified = gasHandledTelegram;
  if (!gasHandledTelegram) {
    const tgResult = await dispatchTelegramMessage(db, tgText, false);
    telegramNotified = tgResult.ok;
  }

  res.json({
    ok: true,
    wish: wishRecord,
    telegramNotified,
  });
});

// Direct Couple Photo Upload endpoint (saves compressed Data URLs into WeddingSettings + Google Sheets)
app.post('/api/public/upload-couple-photos', async (req: Request, res: Response) => {
  try {
    const { files, setFirstAsHero } = req.body || {};
    if (!Array.isArray(files) || files.length === 0) {
      res.status(400).json({ ok: false, error: 'No image files provided.' });
      return;
    }

    const db = loadDb();
    const savedPhotos = [];

    for (let i = 0; i < files.length; i++) {
      const item = files[i];
      const dataUrl = String(item?.dataUrl || '');
      const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
      if (!match) continue;

      let publicUrl = dataUrl;
      // On non-Vercel environments, also write file to /uploads for clean URLs
      if (!process.env.VERCEL) {
        try {
          const ext = match[1] === 'png' ? 'png' : 'jpg';
          const base64Data = match[2];
          const fileName = `couple-photo-${Date.now()}-${i + 1}.${ext}`;
          const filePath = path.join(uploadsDir, fileName);
          fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
          publicUrl = `/uploads/${fileName}`;
        } catch {
          publicUrl = dataUrl;
        }
      }

      savedPhotos.push({
        id: `gal-custom-${Date.now()}-${i + 1}`,
        url: publicUrl,
        captionKm:
          item.captionKm ||
          `ខេន សីលា និង ស៊ឹង ផាណេត — រូបភាពអនុស្សាវរីយ៍ទី ${i + 1}`,
        captionEn:
          item.captionEn ||
          `Kheng Sila & Sueng Phanet — Portrait ${i + 1}`,
        aspectRatio: '3:4' as const,
      });
    }

    if (savedPhotos.length === 0) {
      res.status(400).json({ ok: false, error: 'Could not decode uploaded images.' });
      return;
    }

    if (setFirstAsHero !== false) {
      db.WeddingSettings.heroPhotoUrl = savedPhotos[0].url;
    }
    db.WeddingSettings.galleryPhotos = savedPhotos;
    db.WeddingSettings.updatedAt = new Date().toISOString();

    appendLog(
      db,
      'UPLOAD_COUPLE_PHOTOS',
      'admin',
      'SUCCESS',
      `Updated ${savedPhotos.length} couple photos in Hero & Gallery.`
    );
    saveDb(db);

    const secrets = loadRuntimeSecrets();
    if (secrets.gasWebAppUrl) {
      await callGoogleAppsScript('updateWeddingSettings', { settings: db.WeddingSettings });
    }

    res.json({
      ok: true,
      settings: db.WeddingSettings,
    });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Upload failed.' });
  }
});

// ============================================================================
// SIMPLE GUEST MANAGEMENT ENDPOINTS (DIRECT GOOGLE SHEETS SYNC FOR /admin)
// ============================================================================

app.get('/api/guests', requireAdminAuth, async (_req: Request, res: Response) => {
  const db = loadDb();
  const secrets = loadRuntimeSecrets();

  if (secrets.gasWebAppUrl) {
    const gasRes = await callGoogleAppsScript('getAdminDashboardStats');
    if (gasRes.ok && gasRes.data) {
      if (Array.isArray(gasRes.data.guests)) {
        db.Guests = gasRes.data.guests;
      }
      if (Array.isArray(gasRes.data.wishes)) {
        db.WeddingWishes = gasRes.data.wishes;
      }
      saveDb(db);
    }
  }

  res.json({
    ok: true,
    guests: db.Guests,
    wishes: db.WeddingWishes,
    gasConnected: secrets.gasConnected,
    gasWebAppUrl: secrets.gasWebAppUrl,
  });
});

app.post('/api/guests', requireAdminAuth, async (req: Request, res: Response) => {
  const rawName = String(
    req.body?.guestName || req.body?.khmerName || req.body?.englishName || ''
  ).trim();

  if (!rawName) {
    res.status(400).json({
      ok: false,
      error: 'សូមបញ្ចូលឈ្មោះភ្ញៀវ។ / Please enter the guest name.',
    });
    return;
  }

  const db = loadDb();
  const secrets = loadRuntimeSecrets();

  // Pull latest guests from Google Sheets first so we don't collide on slugs
  if (secrets.gasWebAppUrl) {
    const gasCheck = await callGoogleAppsScript('getAdminDashboardStats');
    if (gasCheck.ok && Array.isArray(gasCheck.data?.guests)) {
      db.Guests = gasCheck.data.guests;
    }
  }

  const baseSlug = createSlug(rawName);
  let slug = baseSlug;
  let counter = 2;
  while (db.Guests.some((g) => String(g.slug || '').toLowerCase() === slug.toLowerCase())) {
    slug = `${baseSlug}-${counter++}`;
  }

  const guestId = `GST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const invitationToken = crypto.randomBytes(16).toString('hex');
  const nowIso = new Date().toISOString();

  const newGuest: GuestRecord & { personalizedUrl?: string } = {
    guestId,
    khmerName: rawName,
    englishName: '',
    slug,
    invitationToken,
    phoneNumber: '',
    category: 'Friends',
    allowedAttendees: 2,
    invitationStatus: 'Created',
    rsvpStatus: 'Pending',
    confirmedAttendees: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
    personalizedUrl: `/invitation/${slug}`,
  };

  db.Guests.unshift(newGuest);
  saveDb(db);

  let savedToGoogleSheets = false;
  if (secrets.gasWebAppUrl) {
    const gasRes = await callGoogleAppsScript('createGuest', { guest: newGuest });
    savedToGoogleSheets = gasRes.ok;
  }

  res.json({
    ok: true,
    guest: newGuest,
    guests: db.Guests,
    savedToGoogleSheets,
  });
});

app.delete('/api/guests/:guestId', requireAdminAuth, async (req: Request, res: Response) => {
  const { guestId } = req.params;
  const db = loadDb();
  db.Guests = db.Guests.filter((g) => g.guestId !== guestId);
  saveDb(db);

  const secrets = loadRuntimeSecrets();
  if (secrets.gasWebAppUrl) {
    await callGoogleAppsScript('deleteGuest', { guestId });
  }

  res.json({
    ok: true,
    guests: db.Guests,
  });
});

// ============================================================================
// ADMIN AUTHENTICATION & SETUP ENDPOINTS
// ============================================================================

app.get('/api/admin/status', (_req: Request, res: Response) => {
  const db = loadDb();
  const secrets = loadRuntimeSecrets();
  res.json({
    ok: true,
    integration: getIntegrationStatus(db),
    needsInitialAdminSetup: db.Admins.length === 0 && !secrets.gasWebAppUrl,
  });
});

app.post('/api/admin/bootstrap', async (req: Request, res: Response) => {
  const db = loadDb();
  if (db.Admins.length > 0) {
    res.status(403).json({
      ok: false,
      error: 'Admin account is already configured. Please sign in with your credentials.',
    });
    return;
  }

  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  if (!username || password.length < 6) {
    res.status(400).json({
      ok: false,
      error: 'Username is required and password must be at least 6 characters.',
    });
    return;
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);

  const newAdmin: AdminAccount = {
    adminId: 'ADM-01',
    username,
    passwordSalt: salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  db.Admins.push(newAdmin);
  appendLog(
    db,
    'ADMIN_BOOTSTRAP',
    username,
    'SUCCESS',
    'Created primary Admin account in Admins table.'
  );
  saveDb(db);

  const secrets = loadRuntimeSecrets();
  if (secrets.gasWebAppUrl) {
    const gasPasswordHash = crypto.createHash('sha256').update(password).digest('hex');
    await callGoogleAppsScript('adminLogin', { username, passwordHash: gasPasswordHash });
  }

  const sessionToken = createStatelessAdminToken(username);

  res.json({
    ok: true,
    sessionToken,
    username,
    integration: getIntegrationStatus(db),
  });
});

app.post('/api/admin/login', async (req: Request, res: Response) => {
  const db = loadDb();
  const secrets = loadRuntimeSecrets();
  const username = String(req.body?.id || req.body?.adminId || req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  const expectedAdminId = process.env.ADMIN_INITIAL_USERNAME || '786454995';
  const expectedAdminPassword = process.env.ADMIN_INITIAL_PASSWORD || 'khmer555';

  // Primary direct verification for configured Admin ID (786454995) and password (khmer555)
  const idMatch =
    username === expectedAdminId &&
    crypto.timingSafeEqual(
      crypto.createHash('sha256').update(password).digest(),
      crypto.createHash('sha256').update(expectedAdminPassword).digest()
    );

  if (idMatch) {
    const sessionToken = createStatelessAdminToken(username);
    appendLog(db, 'ADMIN_LOGIN', username, 'SUCCESS', 'Admin authenticated with primary ID.');
    res.json({
      ok: true,
      sessionToken,
      username,
      integration: getIntegrationStatus(db),
    });
    return;
  }

  // Fallback check against local Admins list
  const admin = db.Admins.find((a) => a.username.toLowerCase() === username.toLowerCase());
  if (admin) {
    const computedHash = hashPassword(password, admin.passwordSalt);
    const valid = crypto.timingSafeEqual(
      Buffer.from(computedHash, 'hex'),
      Buffer.from(admin.passwordHash, 'hex')
    );
    if (valid) {
      const sessionToken = createStatelessAdminToken(admin.username);
      appendLog(db, 'ADMIN_LOGIN', admin.username, 'SUCCESS', 'Admin logged in successfully.');
      res.json({
        ok: true,
        sessionToken,
        username: admin.username,
        integration: getIntegrationStatus(db),
      });
      return;
    }
  }

  // Fallback check against Google Apps Script Admins sheet if configured
  if (secrets.gasWebAppUrl && username && password) {
    const gasPasswordHash = crypto.createHash('sha256').update(password).digest('hex');
    const gasLogin = await callGoogleAppsScript('adminLogin', {
      username,
      passwordHash: gasPasswordHash,
    });
    if (gasLogin.ok) {
      const sessionToken = createStatelessAdminToken(username);
      appendLog(db, 'ADMIN_LOGIN', username, 'SUCCESS', 'Admin authenticated via Google Sheets.');
      res.json({
        ok: true,
        sessionToken,
        username,
        integration: getIntegrationStatus(db),
      });
      return;
    }
  }

  appendLog(
    db,
    'ADMIN_LOGIN_FAILED',
    username || 'unknown',
    'WARNING',
    'Invalid Admin ID or password attempt'
  );
  res.status(401).json({
    ok: false,
    error: 'ID ឬ Password មិនត្រឹមត្រូវទេ។ សូមពិនិត្យម្តងទៀត។ / Invalid ID or password.',
  });
});

app.get('/api/admin/session', requireAdminAuth, (req: Request, res: Response) => {
  const db = loadDb();
  res.json({
    ok: true,
    username: (req as any).adminUser,
    integration: getIntegrationStatus(db),
  });
});

app.post('/api/admin/logout', requireAdminAuth, (req: Request, res: Response) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (token) activeSessions.delete(token);
  res.json({ ok: true });
});

// ============================================================================
// PROTECTED ADMIN DASHBOARD & MANAGEMENT ENDPOINTS
// ============================================================================

app.get('/api/admin/dashboard', requireAdminAuth, async (_req: Request, res: Response) => {
  const db = loadDb();
  const secrets = loadRuntimeSecrets();

  if (secrets.gasWebAppUrl) {
    const gasRes = await callGoogleAppsScript('getAdminDashboardStats');
    if (gasRes.ok && gasRes.data) {
      if (Array.isArray(gasRes.data.guests) && gasRes.data.guests.length > 0) {
        db.Guests = gasRes.data.guests;
      }
      if (Array.isArray(gasRes.data.rsvps) && gasRes.data.rsvps.length > 0) {
        db.RSVP = gasRes.data.rsvps;
      }
      if (Array.isArray(gasRes.data.wishes) && gasRes.data.wishes.length > 0) {
        db.WeddingWishes = gasRes.data.wishes;
      }
      saveDb(db);
    }
  }

  res.json({
    ok: true,
    statistics: computeStatistics(db),
    settings: db.WeddingSettings,
    guests: db.Guests,
    invitations: db.Invitations,
    rsvps: db.RSVP,
    wishes: db.WeddingWishes,
    logs: db.ActivityLogs,
    integration: getIntegrationStatus(db),
  });
});

app.post('/api/admin/guests', requireAdminAuth, async (req: Request, res: Response) => {
  const { khmerName, englishName, phoneNumber, category, allowedAttendees, customSlug } =
    req.body || {};
  const cleanKm = String(khmerName || '').trim();
  const cleanEn = String(englishName || '').trim();

  if (!cleanKm && !cleanEn) {
    res.status(400).json({
      ok: false,
      error: 'Please provide at least the Khmer name or English name of the guest.',
    });
    return;
  }

  const db = loadDb();
  const baseSlug = createSlug(customSlug || cleanEn || cleanKm);
  let slug = baseSlug;
  let counter = 2;
  while (db.Guests.some((g) => g.slug.toLowerCase() === slug.toLowerCase())) {
    slug = `${baseSlug}-${counter++}`;
  }

  const guestId = `GST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const invitationToken = crypto.randomBytes(16).toString('hex');
  const nowIso = new Date().toISOString();

  const newGuest: GuestRecord = {
    guestId,
    khmerName: cleanKm,
    englishName: cleanEn,
    slug,
    invitationToken,
    phoneNumber: String(phoneNumber || '').trim(),
    category: category || 'Friends',
    allowedAttendees: Math.max(1, Math.min(20, Number(allowedAttendees || 2))),
    invitationStatus: 'Created',
    rsvpStatus: 'Pending',
    confirmedAttendees: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const newInvitation: InvitationRecord = {
    invitationId: `INV-${guestId}`,
    guestId,
    slug,
    invitationToken,
    personalizedUrl: `/invitation/${slug}`,
    status: 'Created',
    openedAt: '',
    sentAt: '',
    createdAt: nowIso,
  };

  db.Guests.unshift(newGuest);
  db.Invitations.unshift(newInvitation);
  appendLog(
    db,
    'CREATE_GUEST',
    (req as any).adminUser,
    'SUCCESS',
    `Created guest ${cleanKm || cleanEn} (${guestId}) with slug /invitation/${slug}`
  );
  saveDb(db);

  const secrets = loadRuntimeSecrets();
  if (secrets.gasWebAppUrl) {
    await callGoogleAppsScript('createGuest', { guest: newGuest });
  }

  res.json({
    ok: true,
    guest: newGuest,
    statistics: computeStatistics(db),
  });
});

app.put('/api/admin/guests/:guestId', requireAdminAuth, async (req: Request, res: Response) => {
  const { guestId } = req.params;
  const db = loadDb();
  const guest = db.Guests.find((g) => g.guestId === guestId);

  if (!guest) {
    res.status(404).json({ ok: false, error: 'Guest not found.' });
    return;
  }

  const {
    khmerName,
    englishName,
    slug,
    phoneNumber,
    category,
    allowedAttendees,
    invitationStatus,
    rsvpStatus,
    confirmedAttendees,
  } = req.body || {};

  if (khmerName !== undefined) guest.khmerName = String(khmerName).trim();
  if (englishName !== undefined) guest.englishName = String(englishName).trim();
  if (slug !== undefined && String(slug).trim()) {
    const nextSlug = createSlug(String(slug));
    const conflict = db.Guests.some(
      (g) => g.guestId !== guestId && g.slug.toLowerCase() === nextSlug.toLowerCase()
    );
    if (conflict) {
      res.status(400).json({
        ok: false,
        error: 'That invitation slug is already in use by another guest.',
      });
      return;
    }
    guest.slug = nextSlug;
  }
  if (phoneNumber !== undefined) guest.phoneNumber = String(phoneNumber).trim();
  if (category !== undefined) guest.category = category;
  if (allowedAttendees !== undefined) {
    guest.allowedAttendees = Math.max(1, Math.min(20, Number(allowedAttendees || 1)));
  }
  if (invitationStatus !== undefined) guest.invitationStatus = invitationStatus;
  if (rsvpStatus !== undefined) guest.rsvpStatus = rsvpStatus;
  if (confirmedAttendees !== undefined) guest.confirmedAttendees = Number(confirmedAttendees || 0);
  guest.updatedAt = new Date().toISOString();

  appendLog(
    db,
    'UPDATE_GUEST',
    (req as any).adminUser,
    'SUCCESS',
    `Updated guest ${guest.khmerName || guest.englishName} (${guest.guestId})`
  );
  saveDb(db);

  const secrets = loadRuntimeSecrets();
  if (secrets.gasWebAppUrl) {
    await callGoogleAppsScript('updateGuest', { guest });
  }

  res.json({
    ok: true,
    guest,
    statistics: computeStatistics(db),
  });
});

app.post(
  '/api/admin/guests/:guestId/regenerate-token',
  requireAdminAuth,
  async (req: Request, res: Response) => {
    const { guestId } = req.params;
    const db = loadDb();
    const guest = db.Guests.find((g) => g.guestId === guestId);

    if (!guest) {
      res.status(404).json({ ok: false, error: 'Guest not found.' });
      return;
    }

    const newToken = crypto.randomBytes(16).toString('hex');
    guest.invitationToken = newToken;
    guest.updatedAt = new Date().toISOString();

    const inv = db.Invitations.find((i) => i.guestId === guestId);
    if (inv) inv.invitationToken = newToken;

    appendLog(
      db,
      'REGENERATE_TOKEN',
      (req as any).adminUser,
      'SUCCESS',
      `Regenerated secure invitation token for ${guest.khmerName || guest.englishName}`
    );
    saveDb(db);

    const secrets = loadRuntimeSecrets();
    if (secrets.gasWebAppUrl) {
      await callGoogleAppsScript('generateInvitationToken', { guestId, newToken });
    }

    res.json({ ok: true, guest });
  }
);

app.delete('/api/admin/guests/:guestId', requireAdminAuth, async (req: Request, res: Response) => {
  const { guestId } = req.params;
  const db = loadDb();
  const index = db.Guests.findIndex((g) => g.guestId === guestId);

  if (index === -1) {
    res.status(404).json({ ok: false, error: 'Guest not found.' });
    return;
  }

  const removed = db.Guests.splice(index, 1)[0];
  db.Invitations = db.Invitations.filter((i) => i.guestId !== guestId);
  db.RSVP = db.RSVP.filter((r) => r.guestId !== guestId);

  appendLog(
    db,
    'DELETE_GUEST',
    (req as any).adminUser,
    'SUCCESS',
    `Deleted guest ${removed.khmerName || removed.englishName} (${guestId})`
  );
  saveDb(db);

  const secrets = loadRuntimeSecrets();
  if (secrets.gasWebAppUrl) {
    await callGoogleAppsScript('deleteGuest', { guestId });
  }

  res.json({ ok: true, statistics: computeStatistics(db) });
});

app.post(
  '/api/admin/wishes/:wishId/moderate',
  requireAdminAuth,
  async (req: Request, res: Response) => {
    const { wishId } = req.params;
    const { action } = req.body || {};
    const db = loadDb();

    const index = db.WeddingWishes.findIndex((w) => w.wishId === wishId);
    if (index === -1) {
      res.status(404).json({ ok: false, error: 'Wedding wish not found.' });
      return;
    }

    if (action === 'Delete') {
      const removed = db.WeddingWishes.splice(index, 1)[0];
      appendLog(
        db,
        'DELETE_WISH',
        (req as any).adminUser,
        'SUCCESS',
        `Deleted wish ${wishId} from ${removed.guestName}`
      );
    } else if (action === 'Approved' || action === 'Hidden') {
      db.WeddingWishes[index].status = action;
      appendLog(
        db,
        'MODERATE_WISH',
        (req as any).adminUser,
        'SUCCESS',
        `Marked wish ${wishId} as ${action}`
      );
    } else {
      res.status(400).json({ ok: false, error: 'Invalid moderation action.' });
      return;
    }

    saveDb(db);

    const secrets = loadRuntimeSecrets();
    if (secrets.gasWebAppUrl) {
      await callGoogleAppsScript('moderateWeddingWish', { wishId, moderationAction: action });
    }

    res.json({
      ok: true,
      wishes: db.WeddingWishes,
      statistics: computeStatistics(db),
    });
  }
);

app.put('/api/admin/settings', requireAdminAuth, async (req: Request, res: Response) => {
  const db = loadDb();
  const incoming = req.body?.settings || {};

  db.WeddingSettings = {
    ...db.WeddingSettings,
    ...incoming,
    updatedAt: new Date().toISOString(),
  };

  appendLog(
    db,
    'UPDATE_WEDDING_SETTINGS',
    (req as any).adminUser,
    'SUCCESS',
    'Updated wedding settings & content.'
  );
  saveDb(db);

  const secrets = loadRuntimeSecrets();
  if (secrets.gasWebAppUrl) {
    await callGoogleAppsScript('updateWeddingSettings', { settings: db.WeddingSettings });
  }

  res.json({
    ok: true,
    settings: db.WeddingSettings,
    integration: getIntegrationStatus(db),
  });
});

app.post('/api/admin/integration', requireAdminAuth, async (req: Request, res: Response) => {
  const db = loadDb();
  const secrets = loadRuntimeSecrets();
  const {
    gasWebAppUrl,
    gasApiSecret,
    telegramBotToken,
    telegramChatId,
    telegramNotificationsEnabled,
  } = req.body || {};

  if (typeof gasWebAppUrl === 'string') {
    secrets.gasWebAppUrl = gasWebAppUrl.trim();
  }
  if (typeof gasApiSecret === 'string') {
    secrets.gasApiSecret = gasApiSecret.trim();
  }
  if (typeof telegramBotToken === 'string' && telegramBotToken.trim() !== '') {
    secrets.telegramBotToken = telegramBotToken.trim();
  }
  if (typeof telegramChatId === 'string') {
    secrets.telegramChatId = telegramChatId.trim();
  }
  if (typeof telegramNotificationsEnabled === 'boolean') {
    db.WeddingSettings.telegramNotificationsEnabled = telegramNotificationsEnabled;
    saveDb(db);
  }

  saveRuntimeSecrets(secrets);

  let gasVerificationResult = null;
  if (secrets.gasWebAppUrl) {
    const pingRes = await callGoogleAppsScript('ping');
    gasVerificationResult = pingRes;

    if (pingRes.ok && (telegramBotToken || telegramChatId)) {
      await callGoogleAppsScript('configureTelegramProperties', {
        botToken: secrets.telegramBotToken || undefined,
        chatId: secrets.telegramChatId || undefined,
      });
    }
  } else {
    secrets.gasConnected = false;
    secrets.gasLastError = null;
    saveRuntimeSecrets(secrets);
  }

  appendLog(
    db,
    'UPDATE_INTEGRATION_CONFIG',
    (req as any).adminUser,
    secrets.gasWebAppUrl && !gasVerificationResult?.ok ? 'WARNING' : 'SUCCESS',
    secrets.gasWebAppUrl
      ? gasVerificationResult?.ok
        ? 'Verified connection to Google Apps Script Web App.'
        : `Saved GAS URL, but verification returned: ${gasVerificationResult?.error}`
      : 'Updated integration settings.'
  );

  res.json({
    ok: true,
    integration: getIntegrationStatus(db),
    gasVerificationResult,
    logs: db.ActivityLogs,
  });
});

app.post('/api/admin/telegram/test', requireAdminAuth, async (_req: Request, res: Response) => {
  const db = loadDb();
  const formattedTime = formatPhnomPenhTime();
  const testMessage = [
    '🔔 សារសាកល្បងប្រព័ន្ធ Telegram Bot',
    '━━━━━━━━━━━━━━━━━━',
    `💒 ពិធីមង្គលការ៖ ${db.WeddingSettings.groomNameKm} & ${db.WeddingSettings.brideNameKm}`,
    `📅 កាលបរិច្ឆេទ៖ ${db.WeddingSettings.weddingDateDisplayKm} (${db.WeddingSettings.weddingTimeDisplayKm})`,
    `🕒 ម៉ោងសាកល្បង៖ ${formattedTime}`,
    '━━━━━━━━━━━━━━━━━━',
    '✅ ប្រព័ន្ធជូនដំណឹង Telegram Bot ដំណើរការបានយ៉ាងល្អ!',
  ].join('\n');

  const result = await dispatchTelegramMessage(db, testMessage, true);

  res.json({
    ok: result.ok,
    error: result.error,
    logs: db.ActivityLogs,
    integration: getIntegrationStatus(db),
  });
});

// ============================================================================
// TELEGRAM BOT LINK GENERATOR (WEBHOOK + CONNECT + POLLING)
// ============================================================================

app.post('/api/telegram/webhook', async (req: Request, res: Response) => {
  try {
    const queryBotToken = String(req.query.bt || '').trim();
    const querySiteUrl = String(req.query.site || '').trim();
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https');
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || '');
    const inferredSiteUrl =
      querySiteUrl || (host ? `${proto}://${host}` : DEFAULT_PUBLIC_WEBSITE_URL);

    await handleIncomingTelegramUpdate(
      req.body,
      queryBotToken || undefined,
      inferredSiteUrl
    );
    res.status(200).json({ ok: true });
  } catch (err: any) {
    res.status(200).json({ ok: true, warning: err?.message });
  }
});

app.get('/api/telegram/status', async (_req: Request, res: Response) => {
  const secrets = loadRuntimeSecrets();
  let botUsername = secrets.telegramBotUsername || '';
  let botFirstName = secrets.telegramBotFirstName || '';

  if (secrets.telegramBotToken && !botUsername) {
    try {
      const meRes = await fetch(
        `https://api.telegram.org/bot${secrets.telegramBotToken}/getMe`
      );
      const meJson: any = await meRes.json();
      if (meRes.ok && meJson?.ok && meJson?.result) {
        botUsername = meJson.result.username || '';
        botFirstName = meJson.result.first_name || '';
        secrets.telegramBotUsername = botUsername;
        secrets.telegramBotFirstName = botFirstName;
        saveRuntimeSecrets(secrets);
      }
    } catch {
      // Ignore network error
    }
  }

  res.json({
    ok: true,
    connected: Boolean(secrets.telegramBotToken),
    botUsername,
    botFirstName,
    chatIdConfigured: Boolean(secrets.telegramChatId),
    chatIdMasked: maskChatId(secrets.telegramChatId),
    publicWebsiteUrl: secrets.publicWebsiteUrl || DEFAULT_PUBLIC_WEBSITE_URL,
  });
});

app.post('/api/telegram/connect', async (req: Request, res: Response) => {
  const { telegramBotToken, telegramChatId, publicWebsiteUrl } = req.body || {};
  const secrets = loadRuntimeSecrets();
  const db = loadDb();

  const tokenToUse = String(telegramBotToken || secrets.telegramBotToken || '').trim();
  if (!tokenToUse) {
    res.status(400).json({
      ok: false,
      error: 'សូមបញ្ចូល Telegram Bot Token (ពី @BotFather) ជាមុនសិន។',
    });
    return;
  }

  const cleanWebsiteUrl = String(
    publicWebsiteUrl || secrets.publicWebsiteUrl || DEFAULT_PUBLIC_WEBSITE_URL
  )
    .trim()
    .replace(/\/+$/, '');

  // 1. Verify Bot Token with Telegram getMe API
  let botUsername = '';
  let botFirstName = '';
  try {
    const meRes = await fetch(`https://api.telegram.org/bot${tokenToUse}/getMe`);
    const meJson: any = await meRes.json();
    if (!meRes.ok || !meJson?.ok || !meJson?.result) {
      res.status(400).json({
        ok: false,
        error:
          'Telegram Bot Token មិនត្រឹមត្រូវទេ។ សូមពិនិត្យមើល Token ពី @BotFather ម្តងទៀត។',
      });
      return;
    }
    botUsername = meJson.result.username || '';
    botFirstName = meJson.result.first_name || '';
  } catch (err: any) {
    res.status(500).json({
      ok: false,
      error: `មិនអាចភ្ជាប់ទៅកាន់ Telegram API បានទេ៖ ${err?.message || 'Network error'}`,
    });
    return;
  }

  secrets.telegramBotToken = tokenToUse;
  secrets.telegramBotUsername = botUsername;
  secrets.telegramBotFirstName = botFirstName;
  secrets.publicWebsiteUrl = cleanWebsiteUrl;
  if (typeof telegramChatId === 'string' && telegramChatId.trim() !== '') {
    secrets.telegramChatId = telegramChatId.trim();
  }
  saveRuntimeSecrets(secrets);

  // 2. Configure Webhook vs Polling depending on environment
  const isAiStudioPreview = cleanWebsiteUrl.includes('.run.app');
  let mode: 'WEBHOOK' | 'POLLING' = 'POLLING';

  try {
    if (process.env.VERCEL || (!isAiStudioPreview && cleanWebsiteUrl.startsWith('https://'))) {
      const webhookUrl = `${cleanWebsiteUrl}/api/telegram/webhook?bt=${encodeURIComponent(
        tokenToUse
      )}&site=${encodeURIComponent(cleanWebsiteUrl)}`;
      const whRes = await fetch(`https://api.telegram.org/bot${tokenToUse}/setWebhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: webhookUrl,
          allowed_updates: ['message', 'edited_message'],
        }),
      });
      const whJson: any = await whRes.json();
      if (whRes.ok && whJson?.ok) {
        mode = 'WEBHOOK';
      }
    } else {
      // In AI Studio container or localhost, clear webhook so background getUpdates polling receives messages immediately
      await fetch(`https://api.telegram.org/bot${tokenToUse}/deleteWebhook`, {
        method: 'POST',
      });
      mode = 'POLLING';
    }
  } catch {
    // Ignore webhook setup error; polling will still work
  }

  // Also set bot commands in Telegram menu for convenience
  fetch(`https://api.telegram.org/bot${tokenToUse}/setMyCommands`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      commands: [
        { command: 'start', description: 'របៀបសរសេរឈ្មោះភ្ញៀវដើម្បីបង្កើត Link សំបុត្រអញ្ជើញ' },
        { command: 'list', description: 'មើលបញ្ជីឈ្មោះភ្ញៀវ និង Link ដែលបានបង្កើតរួច' },
      ],
    }),
  }).catch(() => {});

  // Sync to Google Apps Script if configured
  if (secrets.gasWebAppUrl) {
    callGoogleAppsScript('configureTelegramProperties', {
      botToken: secrets.telegramBotToken,
      chatId: secrets.telegramChatId || undefined,
      websiteUrl: secrets.publicWebsiteUrl,
    }).catch(() => {});
  }

  appendLog(
    db,
    'TELEGRAM_BOT_CONNECTED',
    'admin',
    'SUCCESS',
    `Connected Telegram Bot @${botUsername} (${mode}) for instant guest link generation.`
  );

  // If Chat ID is already known, send a confirmation message to Telegram
  if (secrets.telegramChatId) {
    const readyHtml = [
      '✅ <b>ភ្ជាប់ប្រព័ន្ធ Telegram Bot ជោគជ័យ!</b>',
      '━━━━━━━━━━━━━━━━━━',
      'ឥឡូវនេះ លោកអ្នកគ្រាន់តែសរសេរ <b>«ឈ្មោះភ្ញៀវកិត្តិយស»</b> ផ្ញើមកក្នុង Bot នេះ នោះ Bot នឹងបង្កើតជា <b>Link សំបុត្រអញ្ជើញ</b> ត្រឡប់មកវិញភ្លាមៗដោយមិនចាំបាច់ចូល Website Admin!',
      '',
      '📌 <b>សាកល្បងសរសេរឈ្មោះភ្ញៀវឥឡូវនេះ ឧទាហរណ៍៖</b>',
      '<code>ឯកឧត្តម សុខ ដារ៉ា និង លោកជំទាវ</code>',
    ].join('\n');
    sendTelegramReplyToChat(
      tokenToUse,
      secrets.telegramChatId,
      readyHtml,
      readyHtml.replace(/<[^>]+>/g, '')
    ).catch(() => {});
  }

  res.json({
    ok: true,
    connected: true,
    mode,
    botUsername,
    botFirstName,
    publicWebsiteUrl: cleanWebsiteUrl,
    chatIdConfigured: Boolean(secrets.telegramChatId),
  });
});

let telegramPollerStarted = false;
let lastInitializedPollerToken = '';

function startTelegramPollingLoop() {
  if (telegramPollerStarted || process.env.VERCEL) return;
  telegramPollerStarted = true;

  const pollTick = async () => {
    try {
      const secrets = loadRuntimeSecrets();
      const token = secrets.telegramBotToken;
      if (!token) {
        setTimeout(pollTick, 3000);
        return;
      }

      if (token !== lastInitializedPollerToken) {
        lastInitializedPollerToken = token;
        try {
          const whInfoRes = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
          const whInfo: any = await whInfoRes.json();
          const currentWhUrl = String(whInfo?.result?.url || '');
          // If webhook points to AI Studio (.run.app) or localhost or has errors, delete it so getUpdates works
          if (
            currentWhUrl &&
            (currentWhUrl.includes('.run.app') ||
              currentWhUrl.includes('localhost') ||
              whInfo?.result?.last_error_message)
          ) {
            await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`, {
              method: 'POST',
            });
          }
        } catch {
          // Ignore
        }
      }

      const offset = Number(secrets.telegramLastUpdateId || 0) + 1;
      const res = await fetch(
        `https://api.telegram.org/bot${token}/getUpdates?offset=${offset}&timeout=2&allowed_updates=${encodeURIComponent(
          JSON.stringify(['message', 'edited_message'])
        )}`
      );

      if (res.status === 409) {
        // Webhook is active; if we are in local/AI Studio environment and user hasn't set an external Vercel webhook, clear it
        const siteUrl = String(secrets.publicWebsiteUrl || '');
        if (!siteUrl || siteUrl.includes('.run.app') || siteUrl.includes('localhost')) {
          await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`, {
            method: 'POST',
          });
        }
        setTimeout(pollTick, 3000);
        return;
      }

      const data: any = await res.json();
      if (res.ok && data?.ok && Array.isArray(data.result) && data.result.length > 0) {
        let maxUpdateId = Number(secrets.telegramLastUpdateId || 0);
        for (const upd of data.result) {
          if (typeof upd.update_id === 'number' && upd.update_id > maxUpdateId) {
            maxUpdateId = upd.update_id;
          }
        }
        // Save offset before processing to prevent duplicate replies
        const freshSecrets = loadRuntimeSecrets();
        freshSecrets.telegramLastUpdateId = maxUpdateId;
        saveRuntimeSecrets(freshSecrets);

        for (const upd of data.result) {
          await handleIncomingTelegramUpdate(
            upd,
            token,
            freshSecrets.publicWebsiteUrl || DEFAULT_PUBLIC_WEBSITE_URL
          );
        }
      }
    } catch {
      // Ignore transient network errors
    }
    setTimeout(pollTick, 2000);
  };

  setTimeout(pollTick, 1200);
}

// ============================================================================
// STANDALONE DEV / CONTAINER SERVER (Skipped when imported as Vercel Function)
// ============================================================================
async function startStandaloneServer() {
  const PORT = Number(process.env.PORT || 3000);

  startTelegramPollingLoop();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Khmer Luxury Wedding Server running on http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startStandaloneServer();
}

export default app;
