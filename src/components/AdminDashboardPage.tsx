import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Save,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import type { GuestRecord } from '../types/wedding.ts';
import { KhmerRoyalCrest } from './KhmerOrnaments.tsx';

const ADMIN_TOKEN_STORAGE_KEY = 'kheng_sila_admin_session_token';

export function AdminDashboardPage() {
  const [sessionToken, setSessionToken] = useState<string>(() => {
    try {
      return localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [adminUser, setAdminUser] = useState<string>('');

  // Login Form State
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Guest Management State
  const [guestName, setGuestName] = useState('');
  const [guests, setGuests] = useState<GuestRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const clearSession = useCallback(() => {
    try {
      localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
    setSessionToken('');
    setIsAuthenticated(false);
    setAdminUser('');
  }, []);

  const fetchGuests = useCallback(
    async (tokenToUse?: string) => {
      const activeToken = tokenToUse ?? sessionToken;
      if (!activeToken) return;
      setLoading(true);
      try {
        const res = await fetch('/api/guests', {
          headers: {
            Authorization: `Bearer ${activeToken}`,
          },
        });
        if (res.status === 401) {
          clearSession();
          return;
        }
        const data = await res.json();
        if (res.ok && data.ok && Array.isArray(data.guests)) {
          setGuests(data.guests);
        }
      } catch {
        // Ignore network error on initial load
      } finally {
        setLoading(false);
      }
    },
    [sessionToken, clearSession]
  );

  // Verify existing token on mount
  useEffect(() => {
    let cancelled = false;
    async function verifySession() {
      if (!sessionToken) {
        if (!cancelled) {
          setIsAuthenticated(false);
          setAuthChecking(false);
        }
        return;
      }

      try {
        const res = await fetch('/api/admin/session', {
          headers: {
            Authorization: `Bearer ${sessionToken}`,
          },
        });
        const data = await res.json();
        if (!cancelled) {
          if (res.ok && data.ok) {
            setIsAuthenticated(true);
            setAdminUser(data.username || '786454995');
            fetchGuests(sessionToken);
          } else {
            clearSession();
          }
        }
      } catch {
        if (!cancelled) {
          clearSession();
        }
      } finally {
        if (!cancelled) {
          setAuthChecking(false);
        }
      }
    }

    verifySession();
    return () => {
      cancelled = true;
    };
  }, [sessionToken, fetchGuests, clearSession]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = loginId.trim();
    if (!cleanId || !loginPassword) {
      setLoginError('សូមបញ្ចូលទាំង ID និង Password។');
      return;
    }

    setLoginLoading(true);
    setLoginError(null);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: cleanId,
          username: cleanId,
          password: loginPassword,
        }),
      });
      const data = await res.json();

      if (res.ok && data.ok && data.sessionToken) {
        try {
          localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, data.sessionToken);
        } catch {
          // Ignore storage error
        }
        setSessionToken(data.sessionToken);
        setAdminUser(data.username || cleanId);
        setIsAuthenticated(true);
        setLoginPassword('');
        fetchGuests(data.sessionToken);
      } else {
        setLoginError(
          data.error || 'ID ឬ Password មិនត្រឹមត្រូវទេ។ សូមពិនិត្យម្តងទៀត។'
        );
      }
    } catch {
      setLoginError('មានបញ្ហាក្នុងការភ្ជាប់ប្រព័ន្ធ សូមព្យាយាមម្តងទៀត។');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    if (sessionToken) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
          },
        });
      } catch {
        // Ignore network error
      }
    }
    clearSession();
  };

  const handleSaveGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guestName.trim();
    if (!trimmed || !sessionToken) return;

    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/guests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ guestName: trimmed }),
      });
      if (res.status === 401) {
        clearSession();
        return;
      }
      const data = await res.json();

      if (res.ok && data.ok) {
        setGuestName('');
        if (Array.isArray(data.guests)) {
          setGuests(data.guests);
        } else if (data.guest) {
          setGuests((prev) => [data.guest, ...prev]);
        }
        setFeedback({
          type: 'success',
          text: `បានរក្សាទុកឈ្មោះ «${trimmed}» ចូលក្នុង Google Sheets រួចរាល់!`,
        });
      } else {
        setFeedback({
          type: 'error',
          text: data.error || 'មិនអាចរក្សាទុកឈ្មោះភ្ញៀវបានទេ។',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        text: 'មានបញ្ហាក្នុងការភ្ជាប់ប្រព័ន្ធ សូមព្យាយាមម្តងទៀត។',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGuest = async (guestId: string, displayName: string) => {
    if (!sessionToken) return;
    try {
      const res = await fetch(`/api/guests/${encodeURIComponent(guestId)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${sessionToken}`,
        },
      });
      if (res.status === 401) {
        clearSession();
        return;
      }
      const data = await res.json();
      if (res.ok && data.ok) {
        setGuests((prev) => prev.filter((g) => g.guestId !== guestId));
        setFeedback({
          type: 'success',
          text: `បានលុបឈ្មោះ «${displayName}» ចេញពីបញ្ជី។`,
        });
      }
    } catch {
      // Ignore error
    }
  };

  const handleCopyInvitationLink = async (guest: GuestRecord) => {
    const url = `${window.location.origin}/invitation/${encodeURIComponent(guest.slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(guest.guestId);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === guest.guestId ? null : prev));
      }, 2000);
    } catch {
      // Fallback ignore
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] flex flex-col items-center justify-center p-6 text-center">
        <Loader2 className="size-8 animate-spin text-[#87522C] mb-3" />
        <p className="font-khmer-body text-sm text-[#6E5626]">
          កំពុងត្រួតពិនិត្យសិទ្ធិ Admin...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] text-[#2A2118] flex flex-col justify-center py-10 px-4">
        <div className="max-w-md w-full mx-auto space-y-6">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-khmer-body text-[#87522C] hover:text-[#5C4414] transition-colors"
            >
              <ArrowLeft className="size-4" />
              <span>ត្រឡប់ទៅលិខិតអញ្ជើញ · Back to Invitation</span>
            </Link>
          </div>

          <div className="rounded-2xl bg-white ring-1 ring-[#2A2118]/[0.08] shadow-card p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-1.5">
              <KhmerRoyalCrest className="w-16 h-16 mx-auto" />
              <h1 className="font-khmer-title text-lg sm:text-xl text-[#87522C]">
                ចូលប្រើប្រាស់ផ្នែក Admin
              </h1>
              <p className="font-khmer-body text-xs sm:text-sm text-[#6E5626]">
                ខេង សីលា &amp; ស៊ឹង ផាណេត · Admin Login
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-login-id"
                  className="block font-khmer-body font-semibold text-xs sm:text-sm text-[#5C4414] mb-1.5"
                >
                  Admin ID
                </label>
                <div className="relative">
                  <UserCheck className="size-4 text-[#87522C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-login-id"
                    type="text"
                    required
                    autoComplete="username"
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    placeholder="បញ្ចូល Admin ID"
                    className="min-h-11 w-full rounded-xl border border-[#B88928]/40 bg-[#FAF6F0] pl-10 pr-4 py-2.5 text-sm sm:text-base font-khmer-body text-[#2A2118] outline-none focus:ring-2 focus:ring-[#87522C]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-login-password"
                  className="block font-khmer-body font-semibold text-xs sm:text-sm text-[#5C4414] mb-1.5"
                >
                  Password · លេខសម្ងាត់
                </label>
                <div className="relative">
                  <KeyRound className="size-4 text-[#87522C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="បញ្ចូលលេខសម្ងាត់"
                    className="min-h-11 w-full rounded-xl border border-[#B88928]/40 bg-[#FAF6F0] pl-10 pr-10 py-2.5 text-sm sm:text-base font-khmer-body text-[#2A2118] outline-none focus:ring-2 focus:ring-[#87522C]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#87522C] hover:text-[#5C4414] p-1 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs sm:text-sm font-khmer-body">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={loginLoading || !loginId.trim() || !loginPassword}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-foil px-6 text-sm sm:text-base font-khmer-body font-semibold text-white shadow-foil hover:brightness-105 transition-all cursor-pointer disabled:opacity-50"
              >
                {loginLoading ? (
                  <>
                    <Loader2 className="size-5 animate-spin" />
                    <span>កំពុងផ្ទៀងផ្ទាត់...</span>
                  </>
                ) : (
                  <>
                    <Lock className="size-4" />
                    <span>ចូលជា Admin · Login</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#2A2118] py-8 px-4">
      <div className="max-w-xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-khmer-body text-[#87522C] hover:text-[#5C4414] transition-colors"
          >
            <ArrowLeft className="size-4" />
            <span>ត្រឡប់ទៅលិខិតអញ្ជើញ · Back to Invitation</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchGuests()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#B88928]/30 text-xs font-khmer-body text-[#5C4414] hover:bg-[#EFE6D5] transition-colors cursor-pointer"
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>ផ្ទុកឡើងវិញ</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#991B1B]/25 text-xs font-khmer-body text-[#991B1B] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
              title={`Logged in as ID: ${adminUser}`}
            >
              <LogOut className="size-3.5" />
              <span>ចាកចេញ · Logout</span>
            </button>
          </div>
        </div>

        {/* Simple Header */}
        <div className="text-center space-y-1">
          <KhmerRoyalCrest className="w-16 h-16 mx-auto" />
          <h1 className="font-khmer-title text-xl sm:text-2xl text-[#87522C]">
            ខេង សីលា &amp; ស៊ឹង ផាណេត
          </h1>
          <p className="font-khmer-body text-xs sm:text-sm text-[#6E5626]">
            ផ្នែកបញ្ចូលឈ្មោះភ្ញៀវកិត្តិយស (Admin ID: {adminUser})
          </p>
        </div>

        {/* 1. ប្រអប់សរសេរឈ្មោះភ្ញៀវ + ចុច Save ដើម្បីរក្សាទុក */}
        <div className="rounded-2xl bg-white ring-1 ring-[#2A2118]/[0.08] shadow-card p-6">
          <form onSubmit={handleSaveGuest} className="space-y-4">
            <div>
              <label
                htmlFor="guest-name-input"
                className="block font-khmer-title text-sm sm:text-base text-[#87522C] mb-2"
              >
                សរសេរឈ្មោះភ្ញៀវ · Guest Name
              </label>
              <input
                id="guest-name-input"
                type="text"
                required
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="ឧ. ឯកឧត្តម សុខ ដារ៉ា និង លោកជំទាវ..."
                className="min-h-12 w-full rounded-xl border border-[#B88928]/40 bg-[#FAF6F0] px-4 py-2.5 text-base font-khmer-body text-[#2A2118] outline-none focus:ring-2 focus:ring-[#87522C]"
              />
            </div>

            {feedback && (
              <div
                className={`p-3 rounded-xl text-xs sm:text-sm font-khmer-body ${
                  feedback.type === 'success'
                    ? 'bg-[#ECFDF3] text-[#166534] border border-[#BBF7D0]'
                    : 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={saving || !guestName.trim()}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-foil px-6 text-base font-khmer-body font-semibold text-white shadow-foil hover:brightness-105 transition-all cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="size-5 animate-spin" />
                  <span>កំពុងរក្សាទុកក្នុង Google Sheets...</span>
                </>
              ) : (
                <>
                  <Save className="size-5" />
                  <span>Save · រក្សាទុក</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* 2. បញ្ជីឈ្មោះភ្ញៀវដែលបានរក្សាទុកក្នុង Google Sheets */}
        <div className="rounded-2xl bg-white ring-1 ring-[#2A2118]/[0.08] shadow-card p-6">
          <div className="flex items-center justify-between border-b border-[#B88928]/20 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <Users className="size-5 text-[#87522C]" />
              <h2 className="font-khmer-title text-base sm:text-lg text-[#87522C]">
                បញ្ជីឈ្មោះភ្ញៀវដែលបានរក្សាទុក
              </h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#FAF6F0] border border-[#B88928]/30 text-xs font-semibold text-[#87522C]">
              {guests.length} នាក់
            </span>
          </div>

          {loading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-center text-[#6E5626]">
              <Loader2 className="size-6 animate-spin text-[#87522C]" />
              <p className="font-khmer-body text-xs sm:text-sm">
                កំពុងទាញយកបញ្ជីឈ្មោះភ្ញៀវពី Google Sheets...
              </p>
            </div>
          ) : guests.length === 0 ? (
            <div className="py-10 text-center space-y-1 text-[#6E5626]">
              <p className="font-khmer-body text-sm">
                មិនទាន់មានឈ្មោះភ្ញៀវនៅឡើយទេ។ សូមសរសេរឈ្មោះភ្ញៀវនៅប្រអប់ខាងលើ រួចចុច Save។
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#2A2118]/[0.08]">
              {guests.map((g, index) => {
                const displayName = g.khmerName || g.englishName || 'ភ្ញៀវកិត្តិយស';
                const invitePath = `/invitation/${encodeURIComponent(g.slug)}`;
                const isCopied = copiedId === g.guestId;

                return (
                  <li
                    key={g.guestId || index}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-xs font-semibold text-[#87522C] tabular-nums">
                          {index + 1}.
                        </span>
                        <p className="font-khmer-body font-semibold text-base text-[#2A2118] break-words">
                          {displayName}
                        </p>
                      </div>
                      <p className="text-xs text-[#6E5626] break-all mt-0.5 pl-4">
                        {window.location.origin}
                        {invitePath}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pl-4 sm:pl-0">
                      <button
                        type="button"
                        onClick={() => handleCopyInvitationLink(g)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF6F0] hover:bg-[#EFE6D5] border border-[#B88928]/35 text-xs font-khmer-body font-medium text-[#5C4414] transition-colors cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <Check className="size-3.5 text-[#166534]" />
                            <span className="text-[#166534]">បានចម្លង · Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="size-3.5 text-[#87522C]" />
                            <span>ចម្លងតំណ · Copy Link</span>
                          </>
                        )}
                      </button>

                      <Link
                        to={invitePath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF6F0] hover:bg-[#EFE6D5] border border-[#B88928]/35 text-xs font-khmer-body text-[#5C4414] transition-colors"
                        title="បើកមើលសំបុត្រអញ្ជើញ"
                      >
                        <ExternalLink className="size-3.5 text-[#87522C]" />
                        <span>បើក</span>
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleDeleteGuest(g.guestId, displayName)}
                        className="inline-flex items-center justify-center p-1.5 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                        title="លុបឈ្មោះភ្ញៀវ"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
