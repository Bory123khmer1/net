import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileArchive,
  LogOut,
  MessageSquareHeart,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  ActivityLogRecord,
  DashboardStatistics,
  GuestCategory,
  GuestRecord,
  IntegrationStatus,
  RsvpRecord,
  ScheduleItem,
  WeddingSettings,
  WeddingWishRecord,
} from '../types/wedding.ts';
import {
  downloadBulkGuestQrZip,
  downloadSingleGuestQr,
  generateGuestQrDataUrl,
  getGuestShareLinks,
} from '../utils/qrCodeGenerator.ts';
import { KhmerRoyalCrest } from './KhmerOrnaments.tsx';

type AdminTab = 'overview' | 'guests' | 'qr' | 'wishes' | 'settings' | 'integration';

const SESSION_STORAGE_KEY = 'kheng_sila_sueng_phanet_admin_token';

const GUEST_CATEGORIES: GuestCategory[] = [
  'VIP',
  'Family',
  'Relatives',
  'Friends',
  'Colleagues',
  'Other',
];

export function AdminDashboardPage() {
  const [sessionToken, setSessionToken] = useState<string>(
    () => sessionStorage.getItem(SESSION_STORAGE_KEY) || ''
  );
  const [adminUsername, setAdminUsername] = useState<string>('');
  const [authChecking, setAuthChecking] = useState(true);
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);

  // Login / Bootstrap Form
  const [usernameInput, setUsernameInput] = useState('admin');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard Data
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [statistics, setStatistics] = useState<DashboardStatistics | null>(null);
  const [settings, setSettings] = useState<WeddingSettings | null>(null);
  const [guests, setGuests] = useState<GuestRecord[]>([]);
  const [rsvps, setRsvps] = useState<RsvpRecord[]>([]);
  const [wishes, setWishes] = useState<WeddingWishRecord[]>([]);
  const [logs, setLogs] = useState<ActivityLogRecord[]>([]);
  const [integration, setIntegration] = useState<IntegrationStatus | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Guest Management State
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [rsvpFilter, setRsvpFilter] = useState<string>('ALL');
  const [editingGuest, setEditingGuest] = useState<GuestRecord | null>(null);
  const [newKhmerName, setNewKhmerName] = useState('');
  const [newEnglishName, setNewEnglishName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCategory, setNewCategory] = useState<GuestCategory>('Friends');
  const [newAllowedAttendees, setNewAllowedAttendees] = useState<number>(2);
  const [newCustomSlug, setNewCustomSlug] = useState('');
  const [copiedGuestId, setCopiedGuestId] = useState<string | null>(null);

  // QR Code Previews & Print State
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [zipDownloading, setZipDownloading] = useState(false);
  const [printingGuest, setPrintingGuest] = useState<GuestRecord | null>(null);

  // Integration Form State
  const [gasUrlInput, setGasUrlInput] = useState('');
  const [gasSecretInput, setGasSecretInput] = useState('');
  const [tgBotTokenInput, setTgBotTokenInput] = useState('');
  const [tgChatIdInput, setTgChatIdInput] = useState('');
  const [tgEnabledInput, setTgEnabledInput] = useState(true);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [savingIntegration, setSavingIntegration] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const authHeaders = useMemo(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${sessionToken}`,
    }),
    [sessionToken]
  );

  const fetchDashboard = useCallback(
    async (tokenOverride?: string) => {
      const tokenToUse = tokenOverride ?? sessionToken;
      if (!tokenToUse) return;
      setLoadingDashboard(true);
      try {
        const res = await fetch('/api/admin/dashboard', {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenToUse}`,
          },
        });
        if (res.status === 401) {
          sessionStorage.removeItem(SESSION_STORAGE_KEY);
          setSessionToken('');
          return;
        }
        const data = await res.json();
        if (data.ok) {
          setStatistics(data.statistics);
          setSettings(data.settings);
          setGuests(data.guests || []);
          setRsvps(data.rsvps || []);
          setWishes(data.wishes || []);
          setLogs(data.logs || []);
          setIntegration(data.integration || null);
          setTgEnabledInput(Boolean(data.settings?.telegramNotificationsEnabled));
        }
      } catch {
        // Ignore transient network errors
      } finally {
        setLoadingDashboard(false);
      }
    },
    [sessionToken]
  );

  useEffect(() => {
    async function verifyStatus() {
      setAuthChecking(true);
      try {
        const statusRes = await fetch('/api/admin/status');
        const statusData = await statusRes.json();
        if (statusData.ok) {
          setNeedsInitialSetup(Boolean(statusData.needsInitialAdminSetup));
          setIntegration(statusData.integration || null);
        }

        if (sessionToken) {
          const sesRes = await fetch('/api/admin/session', {
            headers: { Authorization: `Bearer ${sessionToken}` },
          });
          const sesData = await sesRes.json();
          if (sesRes.ok && sesData.ok) {
            setAdminUsername(sesData.username);
            await fetchDashboard(sessionToken);
          } else {
            sessionStorage.removeItem(SESSION_STORAGE_KEY);
            setSessionToken('');
          }
        }
      } catch {
        // Ignore
      } finally {
        setAuthChecking(false);
      }
    }
    verifyStatus();
  }, [sessionToken, fetchDashboard]);

  // Generate QR Code Data URLs for guests
  useEffect(() => {
    let active = true;
    async function buildQrs() {
      const baseUrl = window.location.origin;
      const nextMap: Record<string, string> = {};
      for (const g of guests) {
        const url = `${baseUrl}/invitation/${g.slug}`;
        try {
          nextMap[g.guestId] = await generateGuestQrDataUrl(url);
        } catch {
          // Ignore individual QR error
        }
      }
      if (active) setQrMap(nextMap);
    }
    if (guests.length > 0) {
      buildQrs();
    } else {
      setQrMap({});
    }
    return () => {
      active = false;
    };
  }, [guests]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);

    try {
      const endpoint = needsInitialSetup ? '/api/admin/bootstrap' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: usernameInput.trim(),
          password: passwordInput,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.sessionToken) {
        sessionStorage.setItem(SESSION_STORAGE_KEY, data.sessionToken);
        setSessionToken(data.sessionToken);
        setAdminUsername(data.username);
        setNeedsInitialSetup(false);
        setPasswordInput('');
        await fetchDashboard(data.sessionToken);
      } else {
        if (data.needsInitialAdminSetup) {
          setNeedsInitialSetup(true);
        }
        setAuthError(data.error || 'Authentication failed.');
      }
    } catch {
      setAuthError('Network error during authentication.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST', headers: authHeaders });
    } catch {
      // Ignore
    }
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    setSessionToken('');
    setAdminUsername('');
  };

  const handleSaveGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);

    try {
      if (editingGuest) {
        const res = await fetch(`/api/admin/guests/${editingGuest.guestId}`, {
          method: 'PUT',
          headers: authHeaders,
          body: JSON.stringify({
            khmerName: newKhmerName,
            englishName: newEnglishName,
            phoneNumber: newPhone,
            category: newCategory,
            allowedAttendees: newAllowedAttendees,
            slug: newCustomSlug || editingGuest.slug,
          }),
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          setEditingGuest(null);
          resetGuestForm();
          await fetchDashboard();
          setStatusBanner({
            type: 'success',
            text: 'បានធ្វើបច្ចុប្បន្នភាពព័ត៌មានភ្ញៀវដោយជោគជ័យ · Guest updated successfully.',
          });
        } else {
          setStatusBanner({ type: 'error', text: data.error || 'Failed to update guest.' });
        }
      } else {
        const res = await fetch('/api/admin/guests', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            khmerName: newKhmerName,
            englishName: newEnglishName,
            phoneNumber: newPhone,
            category: newCategory,
            allowedAttendees: newAllowedAttendees,
            customSlug: newCustomSlug,
          }),
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          resetGuestForm();
          await fetchDashboard();
          setStatusBanner({
            type: 'success',
            text: `បានបង្កើតលិខិតអញ្ជើញ និង QR Code សម្រាប់ ${data.guest.khmerName || data.guest.englishName} ដោយជោគជ័យ!`,
          });
        } else {
          setStatusBanner({ type: 'error', text: data.error || 'Failed to create guest.' });
        }
      }
    } catch {
      setStatusBanner({ type: 'error', text: 'Network error while saving guest.' });
    }
  };

  const resetGuestForm = () => {
    setNewKhmerName('');
    setNewEnglishName('');
    setNewPhone('');
    setNewCategory('Friends');
    setNewAllowedAttendees(2);
    setNewCustomSlug('');
    setEditingGuest(null);
  };

  const startEditGuest = (g: GuestRecord) => {
    setEditingGuest(g);
    setNewKhmerName(g.khmerName);
    setNewEnglishName(g.englishName);
    setNewPhone(g.phoneNumber);
    setNewCategory(g.category);
    setNewAllowedAttendees(g.allowedAttendees);
    setNewCustomSlug(g.slug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteGuest = async (guestId: string) => {
    try {
      const res = await fetch(`/api/admin/guests/${guestId}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (res.ok) {
        await fetchDashboard();
        setStatusBanner({ type: 'success', text: 'លុបឈ្មោះភ្ញៀវរួចរាល់ · Guest deleted.' });
      }
    } catch {
      setStatusBanner({ type: 'error', text: 'Failed to delete guest.' });
    }
  };

  const handleRegenerateToken = async (guestId: string) => {
    try {
      const res = await fetch(`/api/admin/guests/${guestId}/regenerate-token`, {
        method: 'POST',
        headers: authHeaders,
      });
      if (res.ok) {
        await fetchDashboard();
        setStatusBanner({
          type: 'success',
          text: 'បង្កើតកូដសម្ងាត់ថ្មីសម្រាប់ភ្ញៀវរួចរាល់ · Regenerated guest security token.',
        });
      }
    } catch {
      // Ignore
    }
  };

  const handleCopyGuestLink = async (g: GuestRecord) => {
    const url = `${window.location.origin}/invitation/${g.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedGuestId(g.guestId);
      if (g.invitationStatus === 'Created') {
        await fetch(`/api/admin/guests/${g.guestId}`, {
          method: 'PUT',
          headers: authHeaders,
          body: JSON.stringify({ invitationStatus: 'Sent' }),
        });
        await fetchDashboard();
      }
      window.setTimeout(() => setCopiedGuestId(null), 2500);
    } catch {
      // Fallback
    }
  };

  const handleDownloadBulkZip = async () => {
    if (guests.length === 0) return;
    setZipDownloading(true);
    try {
      await downloadBulkGuestQrZip(guests, window.location.origin);
    } finally {
      setZipDownloading(false);
    }
  };

  const handlePrintGuestInvitation = (g: GuestRecord) => {
    setPrintingGuest(g);
    window.setTimeout(() => {
      window.print();
    }, 250);
  };

  const handleModerateWish = async (wishId: string, action: 'Approved' | 'Hidden' | 'Delete') => {
    try {
      const res = await fetch(`/api/admin/wishes/${wishId}/moderate`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setWishes(data.wishes || []);
        setStatistics(data.statistics || null);
      }
    } catch {
      // Ignore
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    setStatusBanner(null);

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ settings }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setSettings(data.settings);
        setIntegration(data.integration || null);
        setStatusBanner({
          type: 'success',
          text: 'រក្សាទុកការកំណត់ពិធីមង្គលការដោយជោគជ័យ! / Wedding settings saved.',
        });
      } else {
        setStatusBanner({ type: 'error', text: data.error || 'Could not save settings.' });
      }
    } catch {
      setStatusBanner({ type: 'error', text: 'Network error while saving settings.' });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveIntegration = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingIntegration(true);
    setStatusBanner(null);

    try {
      const res = await fetch('/api/admin/integration', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          gasWebAppUrl: gasUrlInput.trim() || undefined,
          gasApiSecret: gasSecretInput.trim() || undefined,
          telegramBotToken: tgBotTokenInput.trim() || undefined,
          telegramChatId: tgChatIdInput.trim() || undefined,
          telegramNotificationsEnabled: tgEnabledInput,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setIntegration(data.integration);
        if (data.logs) setLogs(data.logs);
        setTgBotTokenInput(''); // Clear sensitive input field immediately
        if (settings) {
          setSettings({
            ...settings,
            telegramNotificationsEnabled: tgEnabledInput,
          });
        }
        const gasRes = data.gasVerificationResult;
        if (gasRes && !gasRes.ok) {
          setStatusBanner({
            type: 'error',
            text: `Saved settings, but Google Apps Script verification returned: ${gasRes.error}`,
          });
        } else {
          setStatusBanner({
            type: 'success',
            text: 'រក្សាទុកការភ្ជាប់ Google Sheets & Telegram Bot រួចរាល់ · Integration settings updated.',
          });
        }
      }
    } catch {
      setStatusBanner({ type: 'error', text: 'Network error updating integration.' });
    } finally {
      setSavingIntegration(false);
    }
  };

  const handleTestTelegram = async () => {
    setTestingTelegram(true);
    setStatusBanner(null);
    try {
      const res = await fetch('/api/admin/telegram/test', {
        method: 'POST',
        headers: authHeaders,
      });
      const data = await res.json();
      if (data.logs) setLogs(data.logs);
      if (data.integration) setIntegration(data.integration);
      if (res.ok && data.ok) {
        setStatusBanner({
          type: 'success',
          text: 'ផ្ញើសារសាកល្បងទៅកាន់ Telegram ដោយជោគជ័យ! សូមពិនិត្យមើល Telegram របស់អ្នក។ / Test Telegram notification delivered!',
        });
      } else {
        setStatusBanner({
          type: 'error',
          text:
            data.error ||
            'Could not send Telegram notification. Verify your Bot Token and Chat ID first.',
        });
      }
    } catch {
      setStatusBanner({ type: 'error', text: 'Network error testing Telegram.' });
    } finally {
      setTestingTelegram(false);
    }
  };

  const filteredGuests = useMemo(() => {
    return guests.filter((g) => {
      const matchesCategory = categoryFilter === 'ALL' || g.category === categoryFilter;
      const matchesRsvp = rsvpFilter === 'ALL' || g.rsvpStatus === rsvpFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        g.khmerName.toLowerCase().includes(q) ||
        g.englishName.toLowerCase().includes(q) ||
        g.slug.toLowerCase().includes(q) ||
        g.guestId.toLowerCase().includes(q) ||
        g.phoneNumber.toLowerCase().includes(q);
      return matchesCategory && matchesRsvp && matchesSearch;
    });
  }, [guests, categoryFilter, rsvpFilter, searchQuery]);

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FBF8F1]">
        <p className="text-sm text-[#6E5626]">កំពុងពិនិត្យសិទ្ធិគ្រប់គ្រង · Verifying Admin session...</p>
      </div>
    );
  }

  // Server-Side Login / Initial Admin Setup Screen
  if (!sessionToken) {
    return (
      <div className="min-h-screen flex flex-col justify-center items-center bg-[#FBF8F1] px-4 py-10">
        <div className="w-full max-w-md rounded-2xl bg-[#FBF8F1] border border-[#B88928]/40 p-8 shadow-lg">
          <div className="text-center mb-6">
            <KhmerRoyalCrest className="w-20 h-20 mx-auto mb-2" />
            <h1 className="font-khmer-title text-xl text-[#8B6514]">
              ខេង សីលា &amp; សុឹង ផាណេត
            </h1>
            <p className="font-en-display text-xs tracking-[0.2em] text-[#6E5626] mt-1">
              {needsInitialSetup
                ? 'INITIAL ADMIN ACCOUNT SETUP'
                : 'SERVER-VERIFIED ADMIN LOGIN'}
            </p>
          </div>

          {needsInitialSetup && (
            <div className="mb-5 p-3.5 rounded-lg bg-[#F5ECDA] border border-[#B88928]/35 text-xs text-[#5C4414] leading-relaxed">
              <strong>Initial Security Setup:</strong> No hardcoded frontend password is used. Create your primary Admin username and password below—it will be hashed with PBKDF2-SHA512 on the server and saved in the <code className="font-mono">Admins</code> table.
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#2A2118] mb-1">
                ឈ្មោះគណនី · Admin Username
              </label>
              <input
                type="text"
                required
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3.5 py-2.5 text-sm text-[#2A2118] focus:outline-none focus:ring-2 focus:ring-[#8B6514]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2A2118] mb-1">
                ពាក្យសម្ងាត់ · Password {needsInitialSetup ? '(យ៉ាងតិច ៦ តួអក្សរ / min 6 chars)' : ''}
              </label>
              <input
                type="password"
                required
                minLength={needsInitialSetup ? 6 : 1}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3.5 py-2.5 text-sm text-[#2A2118] focus:outline-none focus:ring-2 focus:ring-[#8B6514]"
              />
            </div>

            {authError && (
              <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3 px-4 rounded-lg bg-[#8B6514] hover:bg-[#73520F] text-[#FFFDF9] font-khmer-body font-medium text-sm transition-colors cursor-pointer"
            >
              {authSubmitting
                ? 'កំពុងផ្ទៀងផ្ទាត់...'
                : needsInitialSetup
                ? 'បង្កើតគណនី Admin និងចូលគ្រប់គ្រង · Initialize Admin'
                : 'ចូលផ្ទាំងគ្រប់គ្រង · Sign In'}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-[#B88928]/20 flex items-center justify-between text-xs text-[#6E5626]">
            <Link to="/" className="hover:text-[#2A2118] underline">
              &larr; ទំព័រលិខិតអញ្ជើញ
            </Link>
            <Link to="/setup" className="hover:text-[#2A2118] underline">
              ការណែនាំភ្ជាប់ប្រព័ន្ធ (Setup Guide)
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F3EA] text-[#2A2118]">
      {/* Printable Single/Selected Guest Invitation Sheet (Visible only when printing) */}
      {printingGuest && (
        <div className="hidden print-only p-10 text-center bg-white text-[#2A2118]">
          <div className="max-w-lg mx-auto border-2 border-[#B88928] rounded-2xl p-10">
            <KhmerRoyalCrest className="w-24 h-24 mx-auto mb-3" />
            <p className="font-khmer-title text-xl text-[#8B6514]">សិរីមង្គលអាពាហ៍ពិពាហ៍</p>
            <h1 className="font-khmer-title text-3xl text-[#2A2118] my-3">
              {settings?.groomNameKm || 'ខេង សីលា'} &amp; {settings?.brideNameKm || 'សុឹង ផាណេត'}
            </h1>
            <p className="font-en-display text-sm tracking-[0.2em] text-[#5C4414] font-semibold">
              {settings?.coupleNameEn || 'KHENG SILA & SUENG PHANET'}
            </p>
            <p className="font-khmer-body text-sm text-[#4A3B28] mt-2">
              {settings?.weddingDateDisplayKm || 'ថ្ងៃសុក្រ ទី០៤ ខែធ្នូ ឆ្នាំ២០២៦'} ·{' '}
              {settings?.weddingTimeDisplayKm || 'ម៉ោង ៥:០០ ល្ងាច'}
            </p>
            <div className="my-6 py-4 px-6 border-y border-[#B88928]/40">
              <p className="text-xs text-[#6E5626]">សូមគោរពអញ្ជើញភ្ញៀវកិត្តិយស · Honored Guest</p>
              <p className="font-khmer-title text-2xl text-[#2A2118] mt-1">
                {printingGuest.khmerName || printingGuest.englishName}
              </p>
            </div>
            {qrMap[printingGuest.guestId] && (
              <div className="flex flex-col items-center my-4">
                {/* Strictly QR graphic alone without guest name label inside or beside it */}
                <img
                  src={qrMap[printingGuest.guestId]}
                  alt="Invitation QR Code"
                  className="w-44 h-44 border border-[#B88928]/30 p-2 rounded-lg"
                />
                <p className="text-xs text-[#6E5626] mt-3 font-khmer-body">
                  សូមស្កេន QR Code ដើម្បីបើកលិខិតអញ្ជើញឌីជីថល និងបញ្ជាក់ការចូលរួម (RSVP)
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="no-print flex items-center justify-between gap-8 px-6 py-3.5 bg-[#FBF8F1] border-b border-[#B88928]/25">
        <Link
          to="/"
          className="font-khmer-title text-sm sm:text-base text-[#8B6514] whitespace-nowrap shrink-0"
        >
          ខេង សីលា &amp; សុឹង ផាណេត — Admin
        </Link>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#5C4414]">
          <Link to="/" className="hover:text-[#8B6514] whitespace-nowrap shrink-0">
            មើលលិខិតអញ្ជើញ · Live Website
          </Link>
          <Link to="/setup" className="hover:text-[#8B6514] whitespace-nowrap shrink-0">
            ការណែនាំភ្ជាប់ប្រព័ន្ធ · Setup Guide
          </Link>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#5C4414] bg-[#F3E9D6] hover:bg-[#E6D5B8] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>ចាកចេញ · Logout ({adminUsername})</span>
          </button>
        </div>
      </header>

      <div className="no-print max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Integration Status Notice if GAS or Telegram is not yet configured */}
        {integration && (!integration.gasWebAppConnected || !integration.telegramConfigured) && (
          <div className="mb-6 rounded-xl bg-[#FDF6E7] border border-[#D97706]/40 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-[#4A3B28]">
                <p className="font-semibold text-[#92400E]">
                  ការភ្ជាប់ Google Sheets Web App ឬ Telegram Bot មិនទាន់បានបញ្ចប់ពេញលេញទេ · External Integration Setup Pending
                </p>
                <p className="mt-0.5 text-xs text-[#6E5626]">
                  Google Sheets Web App:{' '}
                  <strong>
                    {integration.gasWebAppConnected ? 'Connected' : 'Not Connected Yet'}
                  </strong>{' '}
                  · Telegram Bot:{' '}
                  <strong>
                    {integration.telegramConfigured ? 'Configured' : 'Not Configured Yet'}
                  </strong>
                  . All data is safely saved on the server; configure your credentials in the Integration tab or view the step-by-step Setup Guide.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('integration')}
                className="px-3.5 py-2 rounded-lg bg-[#8B6514] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                កំណត់ការភ្ជាប់ · Configure Now
              </button>
              <Link
                to="/setup"
                className="px-3.5 py-2 rounded-lg bg-white border border-[#B88928]/40 text-[#5C4414] text-xs font-medium whitespace-nowrap"
              >
                Setup Guide
              </Link>
            </div>
          </div>
        )}

        {/* Segmented Admin Workspace Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#EFE6D5] border border-[#B88928]/25">
            {[
              { id: 'overview', label: 'ទិដ្ឋភាពទូទៅ · Overview', icon: Activity },
              { id: 'guests', label: 'បញ្ជីភ្ញៀវ · Guests', icon: Users },
              { id: 'qr', label: 'QR Codes & ZIP', icon: QrCode },
              { id: 'wishes', label: 'សារជូនពរ · Wishes', icon: MessageSquareHeart },
              { id: 'settings', label: 'កំណត់ព័ត៌មាន · Wedding Settings', icon: Settings },
              { id: 'integration', label: 'Google Sheets & Telegram', icon: Send },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as AdminTab)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#8B6514] text-[#FFFDF9] shadow-xs'
                      : 'text-[#5C4414] hover:bg-[#E5D7BE]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => fetchDashboard()}
            disabled={loadingDashboard}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FBF8F1] border border-[#B88928]/35 text-xs font-medium text-[#5C4414] hover:bg-[#F3E9D6] cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingDashboard ? 'animate-spin' : ''}`} />
            <span>ផ្ទុកទិន្នន័យឡើងវិញ · Refresh</span>
          </button>
        </div>

        {statusBanner && (
          <div
            className={`mb-6 p-4 rounded-xl text-xs sm:text-sm flex items-center justify-between ${
              statusBanner.type === 'success'
                ? 'bg-[#ECFDF3] text-[#166534] border border-[#BBF7D0]'
                : 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
            }`}
          >
            <span>{statusBanner.text}</span>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-xs underline ml-4 cursor-pointer"
            >
              បិទ
            </button>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 1: OVERVIEW & STATISTICS                                        */}
        {/* =================================================================== */}
        {activeTab === 'overview' && statistics && (
          <div className="space-y-8">
            {/* 6 Core Metric Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                {
                  titleKm: 'ភ្ញៀវអញ្ជើញសរុប',
                  titleEn: 'Total Invited Guests',
                  val: statistics.totalInvitedGuests,
                  sub: `${statistics.invitationsOpenedCount} opened link`,
                },
                {
                  titleKm: 'យល់ព្រមចូលរួម',
                  titleEn: 'Confirmed Guests',
                  val: statistics.confirmedGuests,
                  sub: 'Confirmed RSVP',
                },
                {
                  titleKm: 'មិនអាចចូលរួម',
                  titleEn: 'Declined Guests',
                  val: statistics.declinedGuests,
                  sub: 'Declined RSVP',
                },
                {
                  titleKm: 'រង់ចាំការឆ្លើយតប',
                  titleEn: 'Pending Responses',
                  val: statistics.pendingResponses,
                  sub: 'Awaiting RSVP',
                },
                {
                  titleKm: 'ចំនួនអ្នកចូលរួមរំពឹងទុក',
                  titleEn: 'Expected Attendees',
                  val: statistics.expectedAttendees,
                  sub: `of ${statistics.totalAllowedCapacity} max seats`,
                },
                {
                  titleKm: 'សារជូនពរសរុប',
                  titleEn: 'Total Wedding Wishes',
                  val: statistics.totalWeddingWishes,
                  sub: `${statistics.approvedWishesCount} approved`,
                },
              ].map((stat) => (
                <div
                  key={stat.titleEn}
                  className="rounded-xl bg-[#FBF8F1] border border-[#B88928]/30 p-4"
                >
                  <p className="font-khmer-body text-xs text-[#6E5626]">{stat.titleKm}</p>
                  <p className="text-[11px] text-[#7A6B58]">{stat.titleEn}</p>
                  <p className="font-en-display text-2xl sm:text-3xl font-semibold text-[#2A2118] mt-2 tabular-nums">
                    {stat.val}
                  </p>
                  <p className="text-[11px] text-[#8B6514] mt-1 tabular-nums">{stat.sub}</p>
                </div>
              ))}
            </div>

            {/* RSVP Visual Chart & Recent Activity Logs */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* RSVP Statistics Chart */}
              <div className="lg:col-span-5 rounded-xl bg-[#FBF8F1] border border-[#B88928]/30 p-6 space-y-5">
                <div>
                  <h2 className="font-khmer-title text-base text-[#8B6514]">
                    ស្ថិតិការឆ្លើយតប RSVP · RSVP Breakdown Chart
                  </h2>
                  <p className="text-xs text-[#6E5626] mt-0.5">
                    Real-time attendance distribution across {statistics.totalInvitedGuests} invited guests
                  </p>
                </div>

                {statistics.totalInvitedGuests === 0 ? (
                  <div className="py-10 text-center space-y-3">
                    <p className="text-sm text-[#6E5626]">
                      មិនទាន់មានឈ្មោះភ្ញៀវនៅឡើយទេ · No guests added yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('guests')}
                      className="px-4 py-2 rounded-lg bg-[#8B6514] text-white text-xs font-medium cursor-pointer"
                    >
                      + បន្ថែមភ្ញៀវដំបូង · Add First Guest
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {[
                      {
                        label: 'Confirmed · យល់ព្រមចូលរួម',
                        count: statistics.confirmedGuests,
                        color: 'bg-[#166534]',
                      },
                      {
                        label: 'Pending · រង់ចាំការឆ្លើយតប',
                        count: statistics.pendingResponses,
                        color: 'bg-[#B88928]',
                      },
                      {
                        label: 'Declined · មិនអាចចូលរួម',
                        count: statistics.declinedGuests,
                        color: 'bg-[#991B1B]',
                      },
                    ].map((row) => {
                      const pct =
                        statistics.totalInvitedGuests > 0
                          ? Math.round((row.count / statistics.totalInvitedGuests) * 100)
                          : 0;
                      return (
                        <div key={row.label} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[#2A2118]">{row.label}</span>
                            <span className="font-mono tabular-nums text-[#6E5626]">
                              {row.count} ({pct}%)
                            </span>
                          </div>
                          <div className="w-full h-2.5 rounded-full bg-[#EFE6D5] overflow-hidden">
                            <div
                              className={`h-full ${row.color} transition-all duration-300`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}

                    <div className="pt-4 border-t border-[#B88928]/20">
                      <p className="text-xs font-semibold text-[#5C4414] mb-2">
                        ភ្ញៀវតាមប្រភេទ · Guests by Category
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                        {GUEST_CATEGORIES.map((cat) => (
                          <div
                            key={cat}
                            className="p-2 rounded bg-[#F5ECDA]/70 flex items-center justify-between"
                          >
                            <span className="text-[#4A3B28]">{cat}</span>
                            <span className="font-mono font-semibold text-[#8B6514] tabular-nums">
                              {statistics.categoryBreakdown[cat] || 0}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Recent Activity Logs (`ActivityLogs` sheet) */}
              <div className="lg:col-span-7 rounded-xl bg-[#FBF8F1] border border-[#B88928]/30 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="font-khmer-title text-base text-[#8B6514]">
                      កំណត់ហេតុសកម្មភាព · ActivityLogs (Google Sheets &amp; Telegram)
                    </h2>
                    <p className="text-xs text-[#6E5626] mt-0.5">
                      Tracks guest invitations opened, RSVPs, wedding wishes, and Telegram delivery logs
                    </p>
                  </div>
                </div>

                {logs.length === 0 ? (
                  <p className="text-xs text-[#6E5626] py-8 text-center">
                    មិនទាន់មានកំណត់ហេតុសកម្មភាពនៅឡើយទេ · No activity logs recorded yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto max-h-80">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#B88928]/25 text-[#6E5626]">
                          <th className="py-2 pr-3 font-medium">Time</th>
                          <th className="py-2 px-3 font-medium">Action</th>
                          <th className="py-2 px-3 font-medium">Status</th>
                          <th className="py-2 pl-3 font-medium">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#B88928]/15">
                        {logs.slice(0, 25).map((log) => (
                          <tr key={log.logId} className="hover:bg-[#F5ECDA]/40">
                            <td className="py-2.5 pr-3 font-mono tabular-nums text-[#6E5626] whitespace-nowrap">
                              {new Date(log.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-medium text-[#2A2118] whitespace-nowrap">
                              {log.action}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={
                                  log.status === 'SUCCESS'
                                    ? 'text-[#166534] font-semibold'
                                    : log.status === 'WARNING'
                                    ? 'text-[#B45309] font-semibold'
                                    : 'text-[#991B1B] font-semibold'
                                }
                              >
                                {log.status}
                              </span>
                            </td>
                            <td className="py-2.5 pl-3 text-[#4A3B28]">{log.details}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 2: GUEST MANAGEMENT                                             */}
        {/* =================================================================== */}
        {activeTab === 'guests' && (
          <div className="space-y-8">
            {/* Add / Edit Guest Form */}
            <div className="rounded-xl bg-[#FBF8F1] border border-[#B88928]/35 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-khmer-title text-base sm:text-lg text-[#8B6514]">
                  {editingGuest
                    ? `កែប្រែព័ត៌មានភ្ញៀវ · Edit Guest (${editingGuest.guestId})`
                    : 'បន្ថែមភ្ញៀវកិត្តិយសថ្មី · Add Invited Guest'}
                </h2>
                {editingGuest && (
                  <button
                    type="button"
                    onClick={resetGuestForm}
                    className="text-xs text-[#6E5626] underline cursor-pointer"
                  >
                    បោះបង់ការកែប្រែ · Cancel Edit
                  </button>
                )}
              </div>

              <form
                onSubmit={handleSaveGuest}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end"
              >
                <div className="lg:col-span-1">
                  <label className="block text-xs font-khmer-body font-medium text-[#2A2118] mb-1">
                    ឈ្មោះភាសាខ្មែរ · Khmer Name *
                  </label>
                  <input
                    type="text"
                    value={newKhmerName}
                    onChange={(e) => setNewKhmerName(e.target.value)}
                    placeholder="ឧ. សុខ ដារ៉ា"
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm text-[#2A2118]"
                  />
                </div>

                <div className="lg:col-span-1">
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    English Name
                  </label>
                  <input
                    type="text"
                    value={newEnglishName}
                    onChange={(e) => setNewEnglishName(e.target.value)}
                    placeholder="e.g. Sok Dara"
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm text-[#2A2118]"
                  />
                </div>

                <div className="lg:col-span-1">
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    Custom URL Slug (Optional)
                  </label>
                  <input
                    type="text"
                    value={newCustomSlug}
                    onChange={(e) => setNewCustomSlug(e.target.value)}
                    placeholder="sok-dara"
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm text-[#2A2118]"
                  />
                </div>

                <div className="lg:col-span-1">
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    លេខទូរស័ព្ទ · Phone (Private)
                  </label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="012 345 678"
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm text-[#2A2118]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 lg:col-span-1">
                  <div>
                    <label className="block text-xs font-medium text-[#2A2118] mb-1">
                      Category
                    </label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as GuestCategory)}
                      className="w-full rounded-lg bg-white border border-[#B88928]/40 px-2.5 py-2 text-sm text-[#2A2118]"
                    >
                      {GUEST_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#2A2118] mb-1">
                      Seats
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={newAllowedAttendees}
                      onChange={(e) => setNewAllowedAttendees(Number(e.target.value))}
                      className="w-full rounded-lg bg-white border border-[#B88928]/40 px-2.5 py-2 text-sm text-[#2A2118]"
                    />
                  </div>
                </div>

                <div className="lg:col-span-1">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-[#8B6514] hover:bg-[#73520F] text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{editingGuest ? 'រក្សាទុក · Update' : 'បន្ថែមភ្ញៀវ · Add Guest'}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Search & Category Filter Bar */}
            <div className="rounded-xl bg-[#FBF8F1] border border-[#B88928]/35 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="relative flex-1 min-w-[240px]">
                  <Search className="w-4 h-4 text-[#7A6B58] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ស្វែងរកឈ្មោះភ្ញៀវ, Slug, លេខកូដ ឬលេខទូរស័ព្ទ · Search guests..."
                    className="w-full rounded-lg bg-white border border-[#B88928]/35 pl-10 pr-4 py-2 text-sm text-[#2A2118]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="rounded-lg bg-white border border-[#B88928]/35 px-3 py-2 text-xs font-medium text-[#2A2118]"
                  >
                    <option value="ALL">គ្រប់ប្រភេទ · All Categories</option>
                    {GUEST_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>

                  <select
                    value={rsvpFilter}
                    onChange={(e) => setRsvpFilter(e.target.value)}
                    className="rounded-lg bg-white border border-[#B88928]/35 px-3 py-2 text-xs font-medium text-[#2A2118]"
                  >
                    <option value="ALL">គ្រប់ស្ថានភាព · All RSVP Statuses</option>
                    <option value="Confirmed">Confirmed · យល់ព្រមចូលរួម</option>
                    <option value="Pending">Pending · រង់ចាំការឆ្លើយតប</option>
                    <option value="Declined">Declined · មិនអាចចូលរួម</option>
                  </select>
                </div>
              </div>

              {/* Guest Table */}
              {filteredGuests.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#6E5626]">
                  មិនមានឈ្មោះភ្ញៀវក្នុងបញ្ជីទេ សូមបន្ថែមភ្ញៀវនៅផ្នែកខាងលើ · No matching guests found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-[#B88928]/30 text-xs text-[#6E5626]">
                        <th className="py-3 pr-3 font-medium">Guest ID &amp; Name</th>
                        <th className="py-3 px-3 font-medium">Personalized Link &amp; Token</th>
                        <th className="py-3 px-3 font-medium">Category &amp; Phone</th>
                        <th className="py-3 px-3 font-medium text-right">Seats</th>
                        <th className="py-3 px-3 font-medium">Invite / RSVP</th>
                        <th className="py-3 pl-3 font-medium text-right">Actions &amp; Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#B88928]/15">
                      {filteredGuests.map((g) => {
                        const share = getGuestShareLinks(
                          g,
                          window.location.origin,
                          settings?.groomNameKm,
                          settings?.brideNameKm
                        );
                        return (
                          <tr key={g.guestId} className="hover:bg-[#F5ECDA]/40 align-middle">
                            <td className="py-3 pr-3">
                              <div className="font-mono text-[11px] text-[#7A6B58]">
                                {g.guestId}
                              </div>
                              <div className="font-khmer-body font-semibold text-[#2A2118]">
                                {g.khmerName || '—'}
                              </div>
                              {g.englishName && (
                                <div className="text-xs text-[#5C4414]">{g.englishName}</div>
                              )}
                            </td>

                            <td className="py-3 px-3">
                              <Link
                                to={`/invitation/${g.slug}`}
                                target="_blank"
                                className="inline-flex items-center gap-1 font-mono text-xs text-[#8B6514] hover:underline"
                              >
                                <span>/invitation/{g.slug}</span>
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                              <div className="text-[11px] font-mono text-[#7A6B58] mt-0.5">
                                Token: {g.invitationToken.slice(0, 10)}...
                              </div>
                            </td>

                            <td className="py-3 px-3 text-xs text-[#4A3B28]">
                              <div>{g.category}</div>
                              {g.phoneNumber && (
                                <div className="font-mono text-[11px] text-[#7A6B58] tabular-nums">
                                  {g.phoneNumber}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-3 text-right font-mono tabular-nums text-xs">
                              {g.rsvpStatus === 'Confirmed'
                                ? `${g.confirmedAttendees} / ${g.allowedAttendees}`
                                : `Max ${g.allowedAttendees}`}
                            </td>

                            <td className="py-3 px-3 text-xs">
                              <div className="text-[#5C4414]">Link: {g.invitationStatus}</div>
                              <div
                                className={
                                  g.rsvpStatus === 'Confirmed'
                                    ? 'text-[#166534] font-semibold'
                                    : g.rsvpStatus === 'Declined'
                                    ? 'text-[#991B1B] font-semibold'
                                    : 'text-[#B45309]'
                                }
                              >
                                RSVP: {g.rsvpStatus}
                              </div>
                            </td>

                            <td className="py-3 pl-3 text-right">
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCopyGuestLink(g)}
                                  title="Copy Invitation Link"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#F3E9D6] hover:bg-[#E5D5B5] text-[#5C4414] text-xs font-medium cursor-pointer"
                                >
                                  {copiedGuestId === g.guestId ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-[#166534]" />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5" />
                                      <span>Copy Link</span>
                                    </>
                                  )}
                                </button>

                                <a
                                  href={share.telegramUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2 py-1.5 rounded bg-[#0088cc]/10 hover:bg-[#0088cc]/20 text-[#006699] text-xs font-medium"
                                >
                                  Telegram
                                </a>

                                <a
                                  href={share.whatsappUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2 py-1.5 rounded bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#128C7E] text-xs font-medium"
                                >
                                  WhatsApp
                                </a>

                                <a
                                  href={share.messengerUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2 py-1.5 rounded bg-[#1877F2]/10 hover:bg-[#1877F2]/20 text-[#1877F2] text-xs font-medium"
                                >
                                  Messenger
                                </a>

                                <button
                                  type="button"
                                  onClick={() => downloadSingleGuestQr(g, window.location.origin)}
                                  title="Download QR PNG"
                                  className="p-1.5 rounded bg-[#F3E9D6] hover:bg-[#E5D5B5] text-[#5C4414] cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handlePrintGuestInvitation(g)}
                                  title="Print QR Invitation"
                                  className="p-1.5 rounded bg-[#F3E9D6] hover:bg-[#E5D5B5] text-[#5C4414] cursor-pointer"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => startEditGuest(g)}
                                  title="Edit Guest"
                                  className="p-1.5 rounded bg-[#F3E9D6] hover:bg-[#E5D5B5] text-[#5C4414] cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteGuest(g.guestId)}
                                  title="Delete Guest"
                                  className="p-1.5 rounded bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 3: QR CODE MANAGEMENT, BULK ZIP & PRINTING                      */}
        {/* =================================================================== */}
        {activeTab === 'qr' && (
          <div className="space-y-6">
            <div className="rounded-xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-khmer-title text-lg text-[#8B6514]">
                  គ្រប់គ្រង និងទាញយក QR Code ភ្ញៀវកិត្តិយស · Guest QR Code Studio
                </h2>
                <p className="text-xs text-[#6E5626] mt-1">
                  Each QR graphic encodes that guest&apos;s unique invitation link (<code className="font-mono">/invitation/slug</code>). Per your specification, the QR PNG graphic itself never prints the guest&apos;s name inside or beside the QR image.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  disabled={guests.length === 0 || zipDownloading}
                  onClick={handleDownloadBulkZip}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#8B6514] hover:bg-[#73520F] text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
                >
                  <FileArchive className="w-4 h-4" />
                  <span>
                    {zipDownloading
                      ? 'កំពុងបង្កើតឯកសារ ZIP...'
                      : `ទាញយក QR ទាំងអស់ជា ZIP (${guests.length})`}
                  </span>
                </button>
              </div>
            </div>

            {guests.length === 0 ? (
              <div className="rounded-xl bg-[#FBF8F1] border border-[#B88928]/30 p-12 text-center space-y-3">
                <QrCode className="w-10 h-10 text-[#8B6514] mx-auto" />
                <p className="text-sm text-[#5C4414]">
                  មិនទាន់មានឈ្មោះភ្ញៀវសម្រាប់បង្កើត QR Code នៅឡើយទេ។
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('guests')}
                  className="px-4 py-2 rounded-lg bg-[#8B6514] text-white text-xs font-medium cursor-pointer"
                >
                  + បន្ថែមឈ្មោះភ្ញៀវ · Add Guests First
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                {guests.map((g) => {
                  const share = getGuestShareLinks(
                    g,
                    window.location.origin,
                    settings?.groomNameKm,
                    settings?.brideNameKm
                  );
                  return (
                    <div
                      key={g.guestId}
                      className="rounded-xl bg-[#FBF8F1] border border-[#B88928]/35 p-5 flex flex-col justify-between gap-4"
                    >
                      {/* Clean unlabelled QR graphic container */}
                      <div className="flex items-center justify-center bg-white border border-[#B88928]/20 rounded-lg p-4">
                        {qrMap[g.guestId] ? (
                          <img
                            src={qrMap[g.guestId]}
                            alt="Invitation QR"
                            className="w-40 h-40 object-contain"
                          />
                        ) : (
                          <div className="w-40 h-40 flex items-center justify-center text-xs text-[#7A6B58]">
                            Generating QR...
                          </div>
                        )}
                      </div>

                      {/* Admin Reference & Actions */}
                      <div className="space-y-3 border-t border-[#B88928]/20 pt-3">
                        <div className="text-xs text-[#4A3B28]">
                          <span className="font-mono text-[11px] text-[#7A6B58]">{g.guestId}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="font-khmer-body font-semibold text-[#2A2118]">
                            {g.khmerName || g.englishName}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => downloadSingleGuestQr(g, window.location.origin)}
                            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#8B6514] hover:bg-[#73520F] text-white text-xs font-medium cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>PNG</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handlePrintGuestInvitation(g)}
                            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#F3E9D6] hover:bg-[#E5D5B5] text-[#5C4414] text-xs font-medium cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Print</span>
                          </button>
                        </div>

                        <div className="flex items-center justify-between text-[11px] pt-1 text-[#6E5626]">
                          <button
                            type="button"
                            onClick={() => handleCopyGuestLink(g)}
                            className="hover:underline cursor-pointer"
                          >
                            {copiedGuestId === g.guestId ? '✓ Copied URL' : 'Copy Link'}
                          </button>
                          <a
                            href={share.telegramUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:underline text-[#006699]"
                          >
                            Share Telegram
                          </a>
                          <button
                            type="button"
                            onClick={() => handleRegenerateToken(g.guestId)}
                            className="hover:underline cursor-pointer"
                            title="Rotate guest invitation token"
                          >
                            Rotate Token
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 4: WEDDING WISHES / GUESTBOOK MODERATION                        */}
        {/* =================================================================== */}
        {activeTab === 'wishes' && (
          <div className="rounded-xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-khmer-title text-lg text-[#8B6514]">
                  គ្រប់គ្រងសារជូនពរ · Wedding Wishes Moderation ({wishes.length})
                </h2>
                <p className="text-xs text-[#6E5626] mt-0.5">
                  Approve, hide, or delete wedding wishes submitted by guests.
                </p>
              </div>
            </div>

            {wishes.length === 0 ? (
              <p className="py-12 text-center text-sm text-[#6E5626]">
                មិនទាន់មានសារជូនពរនៅឡើយទេ · No wedding wishes submitted yet.
              </p>
            ) : (
              <div className="divide-y divide-[#B88928]/20">
                {wishes.map((w) => (
                  <div
                    key={w.wishId}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs text-[#6E5626]">
                        <span className="font-khmer-body font-semibold text-sm text-[#2A2118]">
                          {w.guestName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{w.guestId}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            w.status === 'Approved'
                              ? 'text-[#166534] font-semibold'
                              : 'text-[#B45309] font-semibold'
                          }
                        >
                          {w.status}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {new Date(w.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="font-khmer-body text-sm text-[#2A2118]">{w.message}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {w.status !== 'Approved' && (
                        <button
                          type="button"
                          onClick={() => handleModerateWish(w.wishId, 'Approved')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#ECFDF3] text-[#166534] border border-[#BBF7D0] text-xs font-medium cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                      )}
                      {w.status !== 'Hidden' && (
                        <button
                          type="button"
                          onClick={() => handleModerateWish(w.wishId, 'Hidden')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#FDF6E7] text-[#B45309] border border-[#FDE68A] text-xs font-medium cursor-pointer"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Hide</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleModerateWish(w.wishId, 'Delete')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs font-medium cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 5: WEDDING SETTINGS (NO-CODE EDITOR)                            */}
        {/* =================================================================== */}
        {activeTab === 'settings' && settings && (
          <form onSubmit={handleSaveSettings} className="space-y-6">
            {/* Couple Names & Date */}
            <div className="rounded-xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 space-y-4">
              <h2 className="font-khmer-title text-lg text-[#8B6514]">
                1. ព័ត៌មានកូនកំលោះ និងកូនក្រមុំ · Couple Names &amp; Wedding Date
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    ឈ្មោះកូនកំលោះ (Khmer)
                  </label>
                  <input
                    type="text"
                    value={settings.groomNameKm}
                    onChange={(e) => setSettings({ ...settings, groomNameKm: e.target.value })}
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    ឈ្មោះកូនក្រមុំ (Khmer)
                  </label>
                  <input
                    type="text"
                    value={settings.brideNameKm}
                    onChange={(e) => setSettings({ ...settings, brideNameKm: e.target.value })}
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    English Display Name
                  </label>
                  <input
                    type="text"
                    value={settings.coupleNameEn}
                    onChange={(e) => setSettings({ ...settings, coupleNameEn: e.target.value })}
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    កាលបរិច្ឆេទ (Khmer)
                  </label>
                  <input
                    type="text"
                    value={settings.weddingDateDisplayKm}
                    onChange={(e) =>
                      setSettings({ ...settings, weddingDateDisplayKm: e.target.value })
                    }
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    Wedding Date (English)
                  </label>
                  <input
                    type="text"
                    value={settings.weddingDateDisplayEn}
                    onChange={(e) =>
                      setSettings({ ...settings, weddingDateDisplayEn: e.target.value })
                    }
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    ម៉ោងពិធី (Khmer)
                  </label>
                  <input
                    type="text"
                    value={settings.weddingTimeDisplayKm}
                    onChange={(e) =>
                      setSettings({ ...settings, weddingTimeDisplayKm: e.target.value })
                    }
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    Wedding Time (English)
                  </label>
                  <input
                    type="text"
                    value={settings.weddingTimeDisplayEn}
                    onChange={(e) =>
                      setSettings({ ...settings, weddingTimeDisplayEn: e.target.value })
                    }
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Parents' Names (Editable; never invented) */}
            <div className="rounded-xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 space-y-4">
              <h2 className="font-khmer-title text-lg text-[#8B6514]">
                2. ឈ្មោះមាតាបិតាទាំងសងខាង · Parents&apos; Names
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    ឪពុកកូនកំលោះ (Khmer)
                  </label>
                  <input
                    type="text"
                    value={settings.groomFatherNameKm}
                    onChange={(e) =>
                      setSettings({ ...settings, groomFatherNameKm: e.target.value })
                    }
                    placeholder="លោក ..."
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    ម្តាយកូនកំលោះ (Khmer)
                  </label>
                  <input
                    type="text"
                    value={settings.groomMotherNameKm}
                    onChange={(e) =>
                      setSettings({ ...settings, groomMotherNameKm: e.target.value })
                    }
                    placeholder="លោកស្រី ..."
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    ឪពុកកូនក្រមុំ (Khmer)
                  </label>
                  <input
                    type="text"
                    value={settings.brideFatherNameKm}
                    onChange={(e) =>
                      setSettings({ ...settings, brideFatherNameKm: e.target.value })
                    }
                    placeholder="លោក ..."
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    ម្តាយកូនក្រមុំ (Khmer)
                  </label>
                  <input
                    type="text"
                    value={settings.brideMotherNameKm}
                    onChange={(e) =>
                      setSettings({ ...settings, brideMotherNameKm: e.target.value })
                    }
                    placeholder="លោកស្រី ..."
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Venue & Google Maps */}
            <div className="rounded-xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 space-y-4">
              <h2 className="font-khmer-title text-lg text-[#8B6514]">
                3. ទីតាំងពិធី និងផែនទី · Venue &amp; Google Maps
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    ឈ្មោះទីតាំងប្រារព្ធពិធី (Khmer)
                  </label>
                  <input
                    type="text"
                    value={settings.venueNameKm}
                    onChange={(e) => setSettings({ ...settings, venueNameKm: e.target.value })}
                    placeholder="បញ្ចូលឈ្មោះមជ្ឈមណ្ឌល ឬគេហដ្ឋាន..."
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    Venue Name (English)
                  </label>
                  <input
                    type="text"
                    value={settings.venueNameEn}
                    onChange={(e) => setSettings({ ...settings, venueNameEn: e.target.value })}
                    placeholder="Enter venue or hall name..."
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    អាសយដ្ឋានលម្អិត (Khmer)
                  </label>
                  <input
                    type="text"
                    value={settings.venueAddressKm}
                    onChange={(e) => setSettings({ ...settings, venueAddressKm: e.target.value })}
                    placeholder="បញ្ចូលអាសយដ្ឋាន..."
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    Venue Address (English)
                  </label>
                  <input
                    type="text"
                    value={settings.venueAddressEn}
                    onChange={(e) => setSettings({ ...settings, venueAddressEn: e.target.value })}
                    placeholder="Enter full street address..."
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    Google Maps Link URL
                  </label>
                  <input
                    type="url"
                    value={settings.googleMapsUrl}
                    onChange={(e) => setSettings({ ...settings, googleMapsUrl: e.target.value })}
                    placeholder="https://maps.app.goo.gl/..."
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    Google Maps Embed iframe URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={settings.googleMapsEmbedUrl}
                    onChange={(e) =>
                      setSettings({ ...settings, googleMapsEmbedUrl: e.target.value })
                    }
                    placeholder="https://www.google.com/maps/embed?pb=..."
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Invitation Message & Music */}
            <div className="rounded-xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 space-y-4">
              <h2 className="font-khmer-title text-lg text-[#8B6514]">
                4. ខ្លឹមសារលិខិតអញ្ជើញ និងភ្លេងប្រពៃណី · Invitation Message &amp; Audio
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    ខ្លឹមសារលិខិតអញ្ជើញ (Khmer)
                  </label>
                  <textarea
                    rows={4}
                    value={settings.invitationMessageKm}
                    onChange={(e) =>
                      setSettings({ ...settings, invitationMessageKm: e.target.value })
                    }
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    Invitation Message (English)
                  </label>
                  <textarea
                    rows={4}
                    value={settings.invitationMessageEn}
                    onChange={(e) =>
                      setSettings({ ...settings, invitationMessageEn: e.target.value })
                    }
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    Background Music MP3 URL (Optional — synthesizes Khmer chime melody when empty)
                  </label>
                  <input
                    type="text"
                    value={settings.backgroundMusicUrl}
                    onChange={(e) =>
                      setSettings({ ...settings, backgroundMusicUrl: e.target.value })
                    }
                    placeholder="https://example.com/khmer-wedding-music.mp3"
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    Hero Portrait Photo URL
                  </label>
                  <input
                    type="text"
                    value={settings.heroPhotoUrl}
                    onChange={(e) => setSettings({ ...settings, heroPhotoUrl: e.target.value })}
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#8B6514] hover:bg-[#73520F] text-white font-khmer-body font-medium text-sm cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>
                  {savingSettings
                    ? 'កំពុងរក្សាទុក...'
                    : 'រក្សាទុកការកំណត់ទាំងអស់ · Save Wedding Settings'}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* =================================================================== */}
        {/* TAB 6: GOOGLE SHEETS & TELEGRAM BOT INTEGRATION                     */}
        {/* =================================================================== */}
        {activeTab === 'integration' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSaveIntegration}
              className="lg:col-span-7 rounded-xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 space-y-5"
            >
              <div>
                <h2 className="font-khmer-title text-lg text-[#8B6514]">
                  ការភ្ជាប់ Google Apps Script (Google Sheets) និង Telegram Bot
                </h2>
                <p className="text-xs text-[#6E5626] mt-1">
                  All credentials are stored strictly server-side and in Google Apps Script{' '}
                  <code className="font-mono">ScriptProperties</code>. Your Telegram Bot Token is never returned in any public or admin API response.
                </p>
              </div>

              {/* Telegram Notification ON / OFF Toggle */}
              <div className="p-4 rounded-xl bg-[#F5ECDA] border border-[#B88928]/30 flex items-center justify-between gap-4">
                <div>
                  <p className="font-khmer-body font-semibold text-sm text-[#2A2118]">
                    ការជូនដំណឹងតាម Telegram · Telegram Notifications (ON / OFF)
                  </p>
                  <p className="text-xs text-[#6E5626]">
                    When ON, sends instant Telegram notifications for every new Wedding Wish (💌 NEW WEDDING WISH) and RSVP (💍 NEW RSVP).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTgEnabledInput((prev) => !prev)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    tgEnabledInput
                      ? 'bg-[#166534] text-white'
                      : 'bg-[#7A6B58] text-white'
                  }`}
                >
                  {tgEnabledInput ? 'ENABLED (ON)' : 'DISABLED (OFF)'}
                </button>
              </div>

              {/* Google Apps Script Web App URL */}
              <div>
                <label className="block text-xs font-medium text-[#2A2118] mb-1">
                  Google Apps Script Web App URL (<code className="font-mono">https://script.google.com/macros/s/.../exec</code>)
                </label>
                <input
                  type="url"
                  value={gasUrlInput}
                  onChange={(e) => setGasUrlInput(e.target.value)}
                  placeholder={
                    integration?.gasWebAppUrlMasked ||
                    'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec'
                  }
                  className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3.5 py-2.5 text-sm"
                />
                {integration?.gasWebAppUrlConfigured && (
                  <p className="text-[11px] text-[#6E5626] mt-1">
                    Current configured URL: <code className="font-mono">{integration.gasWebAppUrlMasked}</code>{' '}
                    ({integration.gasWebAppConnected ? '✓ Verified' : 'Needs verification'})
                  </p>
                )}
              </div>

              {/* Telegram Bot Token (Write-only) & Chat ID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    Telegram Bot Token (Write-Only, Never Exposed)
                  </label>
                  <input
                    type="password"
                    value={tgBotTokenInput}
                    onChange={(e) => setTgBotTokenInput(e.target.value)}
                    placeholder={
                      integration?.telegramConfigured
                        ? '•••••••••••••••••••• (Configured)'
                        : '123456789:ABCdefGHIjklMNO...'
                    }
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2A2118] mb-1">
                    Admin Telegram Chat ID
                  </label>
                  <input
                    type="text"
                    value={tgChatIdInput}
                    onChange={(e) => setTgChatIdInput(e.target.value)}
                    placeholder={integration?.telegramChatIdMasked || 'e.g. 987654321 or -100123456789'}
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="submit"
                  disabled={savingIntegration}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#8B6514] hover:bg-[#73520F] text-white text-xs sm:text-sm font-medium cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {savingIntegration
                      ? 'កំពុងរក្សាទុក និងផ្ទៀងផ្ទាត់...'
                      : 'រក្សាទុក និងផ្ទៀងផ្ទាត់ · Save & Verify'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={testingTelegram}
                  onClick={handleTestTelegram}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F3E9D6] hover:bg-[#E5D5B5] text-[#5C4414] border border-[#B88928]/35 text-xs sm:text-sm font-medium cursor-pointer"
                >
                  <Send className="w-4 h-4 text-[#8B6514]" />
                  <span>
                    {testingTelegram
                      ? 'កំពុងផ្ញើសារសាកល្បង...'
                      : 'សាកល្បងផ្ញើសារ Telegram · Send Test Telegram'}
                  </span>
                </button>
              </div>
            </form>

            {/* Right Column: Notification Preview & Setup Link */}
            <div className="lg:col-span-5 rounded-xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 space-y-4">
              <h3 className="font-en-display text-sm font-semibold uppercase tracking-wider text-[#8B6514]">
                Telegram Notification Formats
              </h3>
              <div className="rounded-lg bg-[#1E1B18] text-[#F5EFE6] p-4 text-xs font-mono space-y-3">
                <div>
                  <p className="text-[#C99E32] mb-1">When a guest submits a Wedding Wish:</p>
                  <pre className="whitespace-pre-wrap leading-relaxed">
{`💌 NEW WEDDING WISH

👤 Guest: សុខ ដារ៉ា
💬 Message: សូមជូនពរឱ្យគូស្វាមីភរិយាមានសុភមង្គល។
🕒 Time: 09:30 AM
📌 Event: KHENG SILA & SUENG PHANET`}
                  </pre>
                </div>
                <div className="border-t border-white/10 pt-3">
                  <p className="text-[#C99E32] mb-1">When a guest submits or updates RSVP:</p>
                  <pre className="whitespace-pre-wrap leading-relaxed">
{`💍 NEW RSVP

👤 Guest: សុខ ដារ៉ា
✅ Status: CONFIRMED
👥 Attendees: 2
🕒 Time: 09:30 AM`}
                  </pre>
                </div>
              </div>

              <div className="pt-2">
                <Link
                  to="/setup"
                  className="inline-flex items-center gap-2 text-xs font-medium text-[#8B6514] hover:underline"
                >
                  <span>បើកមើលកូដ Google Apps Script (Code.gs) ពេញលេញក្នុងទំព័រ Setup Guide &rarr;</span>
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
