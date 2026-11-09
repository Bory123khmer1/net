import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  Save,
  Trash2,
  Users,
} from 'lucide-react';
import type { GuestRecord } from '../types/wedding.ts';
import { KhmerRoyalCrest } from './KhmerOrnaments.tsx';

export function AdminDashboardPage() {
  const [guestName, setGuestName] = useState('');
  const [guests, setGuests] = useState<GuestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const fetchGuests = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/guests');
      const data = await res.json();
      if (res.ok && data.ok && Array.isArray(data.guests)) {
        setGuests(data.guests);
      }
    } catch {
      // Ignore network error on initial load
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGuests();
  }, []);

  const handleSaveGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guestName.trim();
    if (!trimmed) return;

    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/guests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guestName: trimmed }),
      });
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
    try {
      const res = await fetch(`/api/guests/${encodeURIComponent(guestId)}`, {
        method: 'DELETE',
      });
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

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#2A2118] py-8 px-4">
      <div className="max-w-xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-khmer-body text-[#87522C] hover:text-[#5C4414] transition-colors"
          >
            <ArrowLeft className="size-4" />
            <span>ត្រឡប់ទៅលិខិតអញ្ជើញ · Back to Invitation</span>
          </Link>

          <button
            type="button"
            onClick={fetchGuests}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#B88928]/30 text-xs font-khmer-body text-[#5C4414] hover:bg-[#EFE6D5] transition-colors cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>ផ្ទុកឡើងវិញ · Refresh</span>
          </button>
        </div>

        {/* Simple Header */}
        <div className="text-center space-y-1">
          <KhmerRoyalCrest className="w-16 h-16 mx-auto" />
          <h1 className="font-khmer-title text-xl sm:text-2xl text-[#87522C]">
            ខេង សីលា &amp; សុឹង ផាណេត
          </h1>
          <p className="font-khmer-body text-xs sm:text-sm text-[#6E5626]">
            ផ្នែកបញ្ចូលឈ្មោះភ្ញៀវកិត្តិយស (ភ្ជាប់ផ្ទាល់ជាមួយ Google Sheets)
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
                      <p className="text-xs text-[#6E5626] truncate mt-0.5 pl-4">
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
