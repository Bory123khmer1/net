import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Heart,
  ImagePlus,
  MapPin,
  MessageSquareHeart,
  Music,
  Pause,
  Send,
  Sparkles,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  IntegrationStatus,
  Language,
  PublicGuestInvitation,
  RsvpStatus,
  WeddingSettings,
  WeddingWishRecord,
} from '../types/wedding.ts';
import { weddingAudio } from '../utils/weddingAudio.ts';
import { EnvelopeOpening } from './EnvelopeOpening.tsx';
import {
  KhmerCornerOrnament,
  KhmerRoyalCrest,
  KhmerSectionDivider,
  ResilientImage,
} from './KhmerOrnaments.tsx';

interface CountdownState {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
}

function computeCountdown(targetIso: string): CountdownState {
  const targetMs = new Date(targetIso || '2026-12-04T17:00:00+07:00').getTime();
  const nowMs = Date.now();
  const diff = targetMs - nowMs;

  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  return { days, hours, minutes, seconds, isPast: false };
}

export function WeddingInvitationPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams] = useSearchParams();
  const tokenParam = searchParams.get('token') || '';

  const [settings, setSettings] = useState<WeddingSettings | null>(null);
  const [wishes, setWishes] = useState<WeddingWishRecord[]>([]);
  const [integration, setIntegration] = useState<IntegrationStatus | null>(null);
  const [guestInvitation, setGuestInvitation] = useState<PublicGuestInvitation | null>(null);
  const [invitationError, setInvitationError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Envelope & Audio state
  const [envelopeOpened, setEnvelopeOpened] = useState(false);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [lang, setLang] = useState<Language>('km');

  // Countdown state
  const [countdown, setCountdown] = useState<CountdownState>(() =>
    computeCountdown('2026-12-04T17:00:00+07:00')
  );

  // RSVP form state
  const [rsvpStatusChoice, setRsvpStatusChoice] = useState<'Confirmed' | 'Declined'>('Confirmed');
  const [rsvpAttendees, setRsvpAttendees] = useState<number>(1);
  const [rsvpMessage, setRsvpMessage] = useState('');
  const [rsvpSubmitting, setRsvpSubmitting] = useState(false);
  const [rsvpFeedback, setRsvpFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Wedding Wish form state
  const [wishName, setWishName] = useState('');
  const [wishMessage, setWishMessage] = useState('');
  const [wishSubmitting, setWishSubmitting] = useState(false);
  const [wishFeedback, setWishFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Selected gallery photo modal & upload state
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string | null>(null);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  const compressFileToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1400;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(String(reader.result));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.86));
        };
        img.onerror = reject;
        img.src = String(reader.result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const handleUploadCouplePhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setUploadingPhotos(true);
    try {
      const defaultCaptions = [
        {
          km: 'ខេង សីលា និង សុឹង ផាណេត — សម្លៀកបំពាក់ប្រពៃណីខ្មែរនៅមុខប្រាសាទអង្គរវត្ត',
          en: 'Kheng Sila & Sueng Phanet — Traditional Khmer Attire at Angkor Wat Sunrise',
        },
        {
          km: 'ពិធីកាន់พานផ្កាស្លា និងកម្រងផ្កាម្លិះប្រពៃណីខ្មែរ',
          en: 'Traditional Khmer Pka Sla Phan & Jasmine Garland Portrait',
        },
        {
          km: 'សិរីសួស្តីអាពាហ៍ពិពាហ៍ — ឈុតប្រពៃណីខ្មែរកាន់ឆ័ត្រមង្គល និងพานផ្កាស្លា',
          en: 'Royal Khmer Ceremonial Umbrella & Pka Sla Blessing',
        },
        {
          km: 'ខេង សីលា និង សុឹង ផាណេត — ឯកសណ្ឋានកងយោធពលខេមរភូមិន្ទ និងគ្រូបង្រៀន',
          en: 'Kheng Sila & Sueng Phanet — Military & Teacher Uniform Portrait with Bouquet',
        },
        {
          km: 'ស្នាមញញឹមនៃក្តីស្រឡាញ់ — អ្នកគ្រូបង្រៀន និងនាយទាហាន',
          en: 'A Shared Devotion to Duty & Education',
        },
        {
          km: 'អនុស្សាវរីយ៍នៅសួនច្បាររាជធានីភ្នំពេញ — ថ្ងៃទី០៤ ខែធ្នូ ឆ្នាំ២០២៦',
          en: 'Commemorative Portrait in Phnom Penh Park Plaza',
        },
      ];

      const filesPayload = [];
      for (let i = 0; i < fileList.length; i++) {
        const dataUrl = await compressFileToDataUrl(fileList[i]);
        const cap = defaultCaptions[i % defaultCaptions.length];
        filesPayload.push({
          dataUrl,
          captionKm: cap.km,
          captionEn: cap.en,
        });
      }

      const res = await fetch('/api/public/upload-couple-photos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files: filesPayload, setFirstAsHero: true }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.settings) {
        setSettings(data.settings);
      }
    } catch {
      // Ignore upload error
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  };

  useEffect(() => {
    const unsubscribe = weddingAudio.subscribe((playing) => {
      setIsMusicPlaying(playing);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let mounted = true;
    async function fetchAll() {
      setLoading(true);
      try {
        const res = await fetch('/api/public/wedding');
        const data = await res.json();
        if (mounted && data.ok) {
          setSettings(data.settings);
          setWishes(Array.isArray(data.wishes) ? data.wishes : []);
          setIntegration(data.integration || null);
          weddingAudio.setSourceUrl(data.settings?.backgroundMusicUrl || '');
        }

        if (slug || tokenParam) {
          const identifier = slug || tokenParam;
          const query = tokenParam ? `?token=${encodeURIComponent(tokenParam)}` : '';
          const invRes = await fetch(`/api/public/invitation/${encodeURIComponent(identifier)}${query}`);
          const invData = await invRes.json();
          if (mounted) {
            if (invRes.ok && invData.ok && invData.invitation) {
              const inv: PublicGuestInvitation = invData.invitation;
              setGuestInvitation(inv);
              setInvitationError(null);
              setWishName(inv.khmerName || inv.englishName);
              if (inv.existingRsvp) {
                setRsvpStatusChoice(
                  inv.existingRsvp.status === 'Declined' ? 'Declined' : 'Confirmed'
                );
                setRsvpAttendees(
                  inv.existingRsvp.attendeeCount > 0
                    ? inv.existingRsvp.attendeeCount
                    : Math.min(1, inv.allowedAttendees)
                );
                setRsvpMessage(inv.existingRsvp.message || '');
              } else {
                setRsvpAttendees(inv.allowedAttendees >= 2 ? 2 : 1);
              }
            } else {
              setInvitationError(
                invData.error || 'រកមិនឃើញលិខិតអញ្ជើញនេះទេ / Personalized invitation not found.'
              );
            }
          }
        }
      } catch {
        // Keep safe defaults
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchAll();
    return () => {
      mounted = false;
    };
  }, [slug, tokenParam]);

  useEffect(() => {
    const targetIso = settings?.weddingDateISO || '2026-12-04T17:00:00+07:00';
    setCountdown(computeCountdown(targetIso));
    const timer = window.setInterval(() => {
      setCountdown(computeCountdown(targetIso));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [settings?.weddingDateISO]);

  const handleOpenEnvelope = async (startMusic: boolean) => {
    setEnvelopeOpened(true);
    if (startMusic) {
      await weddingAudio.play();
    }
  };

  const handleToggleMusic = async () => {
    await weddingAudio.toggle();
  };

  const handleSubmitRsvp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestInvitation) return;
    setRsvpSubmitting(true);
    setRsvpFeedback(null);

    try {
      const res = await fetch('/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invitationToken: guestInvitation.invitationToken,
          slug: guestInvitation.slug,
          status: rsvpStatusChoice,
          attendeeCount: rsvpStatusChoice === 'Confirmed' ? rsvpAttendees : 0,
          message: rsvpMessage,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setGuestInvitation({
          ...guestInvitation,
          rsvpStatus: rsvpStatusChoice as RsvpStatus,
          existingRsvp: {
            status: rsvpStatusChoice as RsvpStatus,
            attendeeCount: rsvpStatusChoice === 'Confirmed' ? rsvpAttendees : 0,
            message: rsvpMessage,
            updatedAt: new Date().toISOString(),
          },
        });
        setRsvpFeedback({
          type: 'success',
          text:
            rsvpStatusChoice === 'Confirmed'
              ? 'សូមអរគុណ! ការបញ្ជាក់ចូលរួម (RSVP) របស់លោកអ្នកត្រូវបានរក្សាទុកដោយជោគជ័យ។ / Thank you! Your attendance confirmation has been saved.'
              : 'សូមអរគុណសម្រាប់ការជូនដំណឹងរបស់លោកអ្នក។ / Thank you for letting us know your response.',
        });
      } else {
        setRsvpFeedback({
          type: 'error',
          text: data.error || 'មិនអាចរក្សាទុកការឆ្លើយតបបានទេ។ / Could not save RSVP.',
        });
      }
    } catch {
      setRsvpFeedback({
        type: 'error',
        text: 'មានបញ្ហាក្នុងការភ្ជាប់ប្រព័ន្ធ សូមព្យាយាមម្តងទៀត។ / Network error, please try again.',
      });
    } finally {
      setRsvpSubmitting(false);
    }
  };

  const handleSubmitWish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wishName.trim() || !wishMessage.trim()) return;
    setWishSubmitting(true);
    setWishFeedback(null);

    try {
      const invitationUrl = guestInvitation
        ? `${window.location.origin}/invitation/${guestInvitation.slug}`
        : window.location.href;

      const res = await fetch('/api/public/wishes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestName: wishName.trim(),
          message: wishMessage.trim(),
          guestId: guestInvitation?.guestId || 'PUBLIC_VISITOR',
          guestSlug: guestInvitation?.slug || '',
          invitationUrl,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.wish) {
        if (data.wish.status === 'Approved') {
          setWishes((prev) => [data.wish, ...prev]);
        }
        setWishMessage('');
        setWishFeedback({
          type: 'success',
          text:
            data.wish.status === 'Approved'
              ? 'សូមអរគុណសម្រាប់ពាក្យជូនពរដ៏មានអត្ថន័យរបស់លោកអ្នក! / Thank you for your heartfelt wedding blessing!'
              : 'សូមអរគុណ! ពាក្យជូនពររបស់លោកអ្នកត្រូវបានរក្សាទុក និងរង់ចាំការអនុម័ត។ / Thank you! Your wedding wish has been saved.',
        });
      } else {
        setWishFeedback({
          type: 'error',
          text: data.error || 'មិនអាចផ្ញើសារជូនពរបានទេ។ / Could not submit wedding wish.',
        });
      }
    } catch {
      setWishFeedback({
        type: 'error',
        text: 'មានបញ្ហាក្នុងការភ្ជាប់ប្រព័ន្ធ សូមព្យាយាមម្តងទៀត។ / Network error, please try again.',
      });
    } finally {
      setWishSubmitting(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FBF8F1] px-4 text-center">
        <KhmerRoyalCrest className="w-24 h-24 animate-pulse mb-4" />
        <p className="font-khmer-title text-lg text-[#8B6514]">ខេង សីលា &amp; សុឹង ផាណេត</p>
        <p className="font-en-display text-xs tracking-[0.2em] text-[#6E5626] mt-1">
          KHENG SILA &amp; SUENG PHANET
        </p>
      </div>
    );
  }

  const hasParentsConfigured = Boolean(
    settings.groomFatherNameKm ||
      settings.groomMotherNameKm ||
      settings.brideFatherNameKm ||
      settings.brideMotherNameKm ||
      settings.groomFatherNameEn ||
      settings.brideFatherNameEn
  );

  const hasVenueConfigured = Boolean(
    settings.venueNameKm || settings.venueNameEn || settings.venueAddressKm || settings.venueAddressEn
  );

  return (
    <div className="min-h-screen bg-[#FBF8F1] text-[#2A2118] relative selection:bg-[#B88928]/20">
      {/* Animated Envelope Opening Experience */}
      <EnvelopeOpening
        settings={settings}
        guestInvitation={guestInvitation}
        isOpen={envelopeOpened}
        onOpenInvitation={handleOpenEnvelope}
      />

      {/* Top Bar Contract: 3-zone single-row header */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-8 px-6 py-3.5 bg-[#FBF8F1]/95 backdrop-blur-md border-b border-[#B88928]/25">
        {/* Zone 1: Brand Title (single text element wordmark) */}
        <a
          href="#hero"
          className="font-khmer-title text-sm sm:text-base text-[#8B6514] whitespace-nowrap shrink-0"
        >
          {settings.groomNameKm} &amp; {settings.brideNameKm}
        </a>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5C4414]">
          <a
            href="#invitation"
            className="hover:text-[#8B6514] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'km' ? 'លិខិតអញ្ជើញ' : 'Invitation'}
          </a>
          <a
            href="#schedule"
            className="hover:text-[#8B6514] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'km' ? 'កម្មវិធីបុណ្យ' : 'Schedule'}
          </a>
          <a
            href="#venue"
            className="hover:text-[#8B6514] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'km' ? 'ទីតាំងពិធី' : 'Venue'}
          </a>
          <a
            href="#gallery"
            className="hover:text-[#8B6514] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'km' ? 'កម្រងរូបភាព' : 'Gallery'}
          </a>
          <a
            href="#wishes"
            className="hover:text-[#8B6514] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'km' ? 'សៀវភៅជូនពរ' : 'Wishes'}
          </a>
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="#rsvp"
            className="px-4 py-2 text-xs sm:text-sm font-medium text-[#FFFDF9] bg-[#8B6514] hover:bg-[#73520F] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'km' ? 'បញ្ជាក់ការចូលរួម · RSVP' : 'Confirm RSVP'}
          </a>
        </div>
      </header>

      {/* Secondary Language & Audio Toolbar inside Hero (Respecting <15% mobile sticky cap) */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6E5626]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLang('km')}
            className={`px-3 py-1.5 rounded-md font-khmer-body transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              lang === 'km'
                ? 'bg-[#8B6514] text-[#FFFDF9] font-medium'
                : 'bg-[#F3E9D6] text-[#5C4414] hover:bg-[#E8D8BA]'
            }`}
          >
            ភាសាខ្មែរ (Khmer)
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`px-3 py-1.5 rounded-md font-ui transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              lang === 'en'
                ? 'bg-[#8B6514] text-[#FFFDF9] font-medium'
                : 'bg-[#F3E9D6] text-[#5C4414] hover:bg-[#E8D8BA]'
            }`}
          >
            English
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggleMusic}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md bg-[#F3E9D6] hover:bg-[#E8D8BA] text-[#5C4414] border border-[#B88928]/30 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isMusicPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 text-[#8B6514]" />
                <span>ផ្អាកភ្លេង · Pause Music</span>
              </>
            ) : (
              <>
                <Music className="w-3.5 h-3.5 text-[#8B6514]" />
                <span>បើកភ្លេងប្រពៃណី · Play Music</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* SECTION 1: HERO SECTION WITH COUPLE NAMES */}
      <section id="hero" className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-16 sm:py-14">
        <div className="relative rounded-2xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 sm:p-10 lg:p-14 shadow-sm khmer-card-paper">
          <KhmerCornerOrnament className="pointer-events-none absolute top-3 left-3 w-14 h-14 sm:w-20 sm:h-20" />
          <KhmerCornerOrnament className="pointer-events-none absolute top-3 right-3 w-14 h-14 sm:w-20 sm:h-20 scale-x-[-1]" />
          <KhmerCornerOrnament className="pointer-events-none absolute bottom-3 left-3 w-14 h-14 sm:w-20 sm:h-20 scale-y-[-1]" />
          <KhmerCornerOrnament className="pointer-events-none absolute bottom-3 right-3 w-14 h-14 sm:w-20 sm:h-20 scale-[-1]" />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Column: Formal Khmer Luxury Gold Typography */}
            <div className="lg:col-span-7 flex flex-col justify-center text-center lg:text-left py-4">
              <div className="flex justify-center lg:justify-start mb-4">
                <KhmerRoyalCrest className="w-24 h-24" />
              </div>

              <p className="font-khmer-title text-xl sm:text-2xl text-[#8B6514]">
                {settings.invitationTitleKm || 'សិរីមង្គលអាពាហ៍ពិពាហ៍'}
              </p>
              <p className="font-en-display text-xs sm:text-sm uppercase tracking-[0.28em] text-[#7A5C1D] mt-1">
                {settings.invitationTitleEn || 'The Wedding Celebration Of'}
              </p>

              <div className="my-6 space-y-3">
                <h1
                  className="font-khmer-title text-3xl sm:text-5xl text-[#2A2118] leading-relaxed"
                  style={{ textWrap: 'balance' }}
                >
                  <span className="gold-gradient-text">{settings.groomNameKm}</span>
                  <span className="mx-3 font-en-serif italic text-2xl sm:text-3xl text-[#B88928]">
                    &amp;
                  </span>
                  <span className="gold-gradient-text">{settings.brideNameKm}</span>
                </h1>
                <p className="font-en-display text-lg sm:text-2xl tracking-[0.2em] text-[#5C4414] font-semibold">
                  {settings.coupleNameEn}
                </p>
              </div>

              <div className="py-4 border-y border-[#B88928]/25 my-4 space-y-1.5">
                <p className="font-khmer-body text-base sm:text-lg font-semibold text-[#2A2118]">
                  {settings.weddingDateDisplayKm} · {settings.weddingTimeDisplayKm}
                </p>
                <p className="font-en-serif italic text-base sm:text-lg text-[#6E5626]">
                  {settings.weddingDateDisplayEn} at {settings.weddingTimeDisplayEn}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center lg:justify-start gap-4">
                <a
                  href="#rsvp"
                  className="px-6 py-3 rounded-lg bg-[#8B6514] hover:bg-[#73520F] text-[#FFFDF9] font-khmer-body font-medium text-sm sm:text-base transition-colors whitespace-nowrap shrink-0"
                >
                  បញ្ជាក់ការចូលរួម · Confirm RSVP
                </a>
                <a
                  href="#wishes"
                  className="px-6 py-3 rounded-lg bg-[#F5ECDA] hover:bg-[#EADBC0] text-[#5C4414] border border-[#B88928]/35 font-khmer-body font-medium text-sm sm:text-base transition-colors whitespace-nowrap shrink-0"
                >
                  ផ្ញើសារជូនពរ · Send Wedding Wish
                </a>
              </div>
            </div>

            {/* Right Column: Royal Khmer Portrait */}
            <div className="lg:col-span-5 flex">
              <div className="w-full rounded-xl overflow-hidden border-2 border-[#B88928]/40 shadow-lg bg-[#F4EBDC] p-2 flex flex-col">
                <div className="relative flex-1 min-h-[380px] sm:min-h-[440px] rounded-lg overflow-hidden">
                  <ResilientImage
                    src={settings.heroPhotoUrl}
                    alt={`${settings.groomNameKm} & ${settings.brideNameKm} — ${settings.coupleNameEn}`}
                    className="w-full h-full lg:h-full object-cover object-top"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-4 text-center">
                    <p className="font-khmer-title text-sm text-[#F7E7C4]">
                      {settings.groomNameKm} &amp; {settings.brideNameKm}
                    </p>
                    <p className="font-en-display text-[11px] tracking-[0.2em] text-[#E6CFA0] mt-0.5">
                      04 · 12 · 2026
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: PERSONALIZED GUEST GREETING */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 pb-14">
        <div className="rounded-xl bg-[#F6EFE2] border border-[#B88928]/35 p-6 sm:p-8 text-center">
          <p className="font-en-display text-xs uppercase tracking-[0.25em] text-[#8B6514]">
            សូមគោរពអញ្ជើញ · Personalized Guest Invitation
          </p>

          {invitationError ? (
            <div className="mt-4 space-y-2">
              <p className="font-khmer-body text-base text-[#9A3412] font-medium">
                {invitationError}
              </p>
              <p className="text-xs text-[#6E5626]">
                សូមពិនិត្យមើលតំណភ្ជាប់លិខិតអញ្ជើញរបស់លោកអ្នកម្តងទៀត ឬទាក់ទងម្ចាស់កម្មវិធី។
              </p>
            </div>
          ) : guestInvitation ? (
            <div className="mt-4 space-y-3">
              <p className="font-khmer-body text-sm text-[#5C4414]">
                យើងខ្ញុំមានកិត្តិយសសូមគោរពអញ្ជើញលោកអ្នកដោយក្តីគោរពរាប់អានដ៏ខ្ពង់ខ្ពស់បំផុត៖
              </p>
              <h2 className="font-khmer-title text-2xl sm:text-3xl text-[#2A2118]">
                {guestInvitation.khmerName || guestInvitation.englishName}
              </h2>
              {guestInvitation.khmerName && guestInvitation.englishName && (
                <p className="font-en-display text-sm sm:text-base tracking-[0.16em] text-[#6E5626] uppercase">
                  {guestInvitation.englishName}
                </p>
              )}
              <div className="pt-2 text-xs text-[#6E5626] font-khmer-body">
                <span>លេខកូដភ្ញៀវ · Guest ID: {guestInvitation.guestId}</span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>
                  ចំនួនកៅអីអញ្ជើញ · Reserved Seats: {guestInvitation.allowedAttendees}{' '}
                  {guestInvitation.allowedAttendees > 1 ? 'នាក់ / Guests' : 'នាក់ / Guest'}
                </span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>
                  ស្ថានភាព RSVP: {guestInvitation.rsvpStatus}
                </span>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              <h2 className="font-khmer-title text-xl sm:text-2xl text-[#2A2118]">
                ឯកឧត្តម លោកជំទាវ អ្នកឧកញ៉ា ឧកញ៉ា លោក លោកស្រី អ្នកនាងកញ្ញា
              </h2>
              <p className="font-en-serif italic text-base sm:text-lg text-[#5C4414]">
                Your Excellency, Lok Chumteav, Oknha, Ladies and Gentlemen
              </p>
              <p className="text-xs text-[#6E5626] pt-1">
                ប្រសិនបើលោកអ្នកទទួលបាន QR Code ឬតំណភ្ជាប់ផ្ទាល់ខ្លួន សូមបើកតាមតំណភ្ជាប់នោះដើម្បីបញ្ជាក់ការចូលរួម (RSVP)។
              </p>
            </div>
          )}
        </div>
      </section>

      {/* SECTION 3: WEDDING COUNTDOWN */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-16">
        <div className="text-center mb-8">
          <p className="font-khmer-title text-xl sm:text-2xl text-[#8B6514]">
            រាប់ថយក្រោយទៅកាន់ថ្ងៃមង្គលការ
          </p>
          <p className="font-en-display text-xs uppercase tracking-[0.24em] text-[#6E5626] mt-1">
            Countdown to Friday, December 4, 2026 · 5:00 PM
          </p>
          <KhmerSectionDivider className="w-56 h-7 mx-auto mt-3" />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
          {[
            { value: countdown.days, labelKm: 'ថ្ងៃ', labelEn: 'Days' },
            { value: countdown.hours, labelKm: 'ម៉ោង', labelEn: 'Hours' },
            { value: countdown.minutes, labelKm: 'នាទី', labelEn: 'Minutes' },
            { value: countdown.seconds, labelKm: 'វិនាទី', labelEn: 'Seconds' },
          ].map((item) => (
            <div
              key={item.labelEn}
              className="rounded-xl bg-[#FBF8F1] border border-[#B88928]/35 py-6 px-4 text-center shadow-xs"
            >
              <div className="font-en-display text-3xl sm:text-5xl font-semibold text-[#8B6514] tabular-nums">
                {String(item.value).padStart(2, '0')}
              </div>
              <div className="mt-2 font-khmer-body text-sm font-medium text-[#2A2118]">
                {item.labelKm}
                <span className="mx-1.5 text-[#B88928]" aria-hidden="true">·</span>
                <span className="font-en-display text-xs uppercase tracking-wider text-[#6E5626]">
                  {item.labelEn}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 4 & 5: WEDDING DATE, TIME, PARENTS & FORMAL INVITATION MESSAGE */}
      <section id="invitation" className="max-w-4xl mx-auto px-4 sm:px-6 pb-16">
        <div className="relative rounded-2xl bg-[#FBF8F1] border border-[#B88928]/40 p-6 sm:p-12 text-center khmer-card-paper">
          <KhmerCornerOrnament className="pointer-events-none absolute top-3 left-3 w-12 h-12 sm:w-16 sm:h-16" />
          <KhmerCornerOrnament className="pointer-events-none absolute top-3 right-3 w-12 h-12 sm:w-16 sm:h-16 scale-x-[-1]" />
          <KhmerCornerOrnament className="pointer-events-none absolute bottom-3 left-3 w-12 h-12 sm:w-16 sm:h-16 scale-y-[-1]" />
          <KhmerCornerOrnament className="pointer-events-none absolute bottom-3 right-3 w-12 h-12 sm:w-16 sm:h-16 scale-[-1]" />

          <KhmerRoyalCrest className="w-20 h-20 mx-auto mb-4" />

          <h2 className="font-khmer-title text-2xl sm:text-3xl text-[#8B6514]">
            សិរីមង្គលអាពាហ៍ពិពាហ៍
          </h2>
          <p className="font-en-display text-xs sm:text-sm uppercase tracking-[0.25em] text-[#6E5626] mt-1">
            Cordial Wedding Invitation
          </p>

          {/* Parents' Names (Rendered only when configured in Admin Settings; never invented) */}
          {hasParentsConfigured && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 my-8 pt-6 border-t border-[#B88928]/25 text-sm">
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-wider text-[#8B6514] font-medium">
                  មាតាបិតាកូនកំលោះ · Groom&apos;s Parents
                </p>
                {settings.groomFatherNameKm && (
                  <p className="font-khmer-body font-semibold text-[#2A2118]">
                    {settings.groomFatherNameKm}
                  </p>
                )}
                {settings.groomMotherNameKm && (
                  <p className="font-khmer-body font-semibold text-[#2A2118]">
                    {settings.groomMotherNameKm}
                  </p>
                )}
                {(settings.groomFatherNameEn || settings.groomMotherNameEn) && (
                  <p className="font-en-serif italic text-[#6E5626]">
                    {[settings.groomFatherNameEn, settings.groomMotherNameEn]
                      .filter(Boolean)
                      .join(' & ')}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-wider text-[#8B6514] font-medium">
                  មាតាបិតាកូនក្រមុំ · Bride&apos;s Parents
                </p>
                {settings.brideFatherNameKm && (
                  <p className="font-khmer-body font-semibold text-[#2A2118]">
                    {settings.brideFatherNameKm}
                  </p>
                )}
                {settings.brideMotherNameKm && (
                  <p className="font-khmer-body font-semibold text-[#2A2118]">
                    {settings.brideMotherNameKm}
                  </p>
                )}
                {(settings.brideFatherNameEn || settings.brideMotherNameEn) && (
                  <p className="font-en-serif italic text-[#6E5626]">
                    {[settings.brideFatherNameEn, settings.brideMotherNameEn]
                      .filter(Boolean)
                      .join(' & ')}
                  </p>
                )}
              </div>
            </div>
          )}

          <KhmerSectionDivider className="w-56 h-7 mx-auto my-6" />

          {/* Formal Invitation Message in Khmer & English */}
          <div className="max-w-2xl mx-auto space-y-5">
            <p className="font-khmer-body text-base sm:text-lg text-[#2A2118] leading-loose">
              {settings.invitationMessageKm}
            </p>
            <p className="font-en-serif italic text-base sm:text-lg text-[#5C4414] leading-relaxed">
              &ldquo;{settings.invitationMessageEn}&rdquo;
            </p>
          </div>

          {/* Couple Names Lockup */}
          <div className="my-8 py-6 border-y border-[#B88928]/30 grid grid-cols-1 sm:grid-cols-3 items-center gap-4">
            <div>
              <p className="text-xs text-[#7A5C1D] font-khmer-body mb-1">កូនប្រុសនាម · Groom</p>
              <p className="font-khmer-title text-xl sm:text-2xl text-[#8B6514]">
                {settings.groomNameKm}
              </p>
              <p className="font-en-display text-xs tracking-[0.18em] text-[#5C4414] mt-1">
                {settings.groomNameEn}
              </p>
            </div>

            <div className="flex flex-col items-center justify-center">
              <Heart className="w-6 h-6 text-[#B88928] fill-[#B88928]/20" />
              <span className="font-en-serif italic text-xs text-[#7A5C1D] mt-1">
                ជាគូនឹង · United With
              </span>
            </div>

            <div>
              <p className="text-xs text-[#7A5C1D] font-khmer-body mb-1">កូនស្រីនាម · Bride</p>
              <p className="font-khmer-title text-xl sm:text-2xl text-[#8B6514]">
                {settings.brideNameKm}
              </p>
              <p className="font-en-display text-xs tracking-[0.18em] text-[#5C4414] mt-1">
                {settings.brideNameEn}
              </p>
            </div>
          </div>

          {/* Date & Time Highlight */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl mx-auto text-center">
            <div className="p-4 rounded-xl bg-[#F5ECDA]/70 border border-[#B88928]/25">
              <Calendar className="w-5 h-5 text-[#8B6514] mx-auto mb-2" />
              <p className="font-khmer-body font-semibold text-base text-[#2A2118]">
                {settings.weddingDateDisplayKm}
              </p>
              <p className="font-en-display text-xs tracking-wider text-[#6E5626] mt-0.5 uppercase">
                {settings.weddingDateDisplayEn}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F5ECDA]/70 border border-[#B88928]/25">
              <Clock className="w-5 h-5 text-[#8B6514] mx-auto mb-2" />
              <p className="font-khmer-body font-semibold text-base text-[#2A2118]">
                {settings.weddingTimeDisplayKm}
              </p>
              <p className="font-en-display text-xs tracking-wider text-[#6E5626] mt-0.5 uppercase">
                {settings.weddingTimeDisplayEn}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6: WEDDING SCHEDULE */}
      <section id="schedule" className="max-w-4xl mx-auto px-4 sm:px-6 pb-16">
        <div className="text-center mb-10">
          <h2 className="font-khmer-title text-2xl sm:text-3xl text-[#8B6514]">
            កម្មវិធីសិរីមង្គលអាពាហ៍ពិពាហ៍
          </h2>
          <p className="font-en-display text-xs sm:text-sm uppercase tracking-[0.24em] text-[#6E5626] mt-1">
            Wedding Ceremony &amp; Reception Schedule
          </p>
          <KhmerSectionDivider className="w-56 h-7 mx-auto mt-3" />
        </div>

        <div className="rounded-2xl bg-[#FBF8F1] border border-[#B88928]/35 divide-y divide-[#B88928]/20">
          {settings.schedule.map((item, idx) => (
            <div
              key={item.id || idx}
              className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="sm:w-48 shrink-0">
                <p className="font-khmer-body font-semibold text-base text-[#8B6514]">
                  {item.timeKm}
                </p>
                <p className="font-en-display text-xs tracking-widest text-[#6E5626] uppercase tabular-nums">
                  {item.timeEn}
                </p>
              </div>
              <div className="flex-1 space-y-1">
                <h3 className="font-khmer-body font-semibold text-base sm:text-lg text-[#2A2118]">
                  {item.titleKm}
                </h3>
                <p className="font-en-serif italic text-base text-[#5C4414]">{item.titleEn}</p>
                {(item.descriptionKm || item.descriptionEn) && (
                  <p className="text-xs sm:text-sm text-[#6E5626] pt-1">
                    {lang === 'km'
                      ? item.descriptionKm || item.descriptionEn
                      : item.descriptionEn || item.descriptionKm}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 7: VENUE AND GOOGLE MAPS */}
      <section id="venue" className="max-w-4xl mx-auto px-4 sm:px-6 pb-16">
        <div className="text-center mb-8">
          <h2 className="font-khmer-title text-2xl sm:text-3xl text-[#8B6514]">
            ទីតាំងប្រារព្ធពិធីមង្គលការ
          </h2>
          <p className="font-en-display text-xs sm:text-sm uppercase tracking-[0.24em] text-[#6E5626] mt-1">
            Wedding Venue &amp; Google Maps Directions
          </p>
          <KhmerSectionDivider className="w-56 h-7 mx-auto mt-3" />
        </div>

        <div className="rounded-2xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 sm:p-10 text-center">
          <MapPin className="w-8 h-8 text-[#8B6514] mx-auto mb-3" />

          {hasVenueConfigured ? (
            <div className="space-y-4">
              {settings.venueNameKm && (
                <h3 className="font-khmer-title text-xl sm:text-2xl text-[#2A2118]">
                  {settings.venueNameKm}
                </h3>
              )}
              {settings.venueNameEn && (
                <p className="font-en-display text-sm sm:text-base tracking-wider text-[#5C4414] uppercase font-semibold">
                  {settings.venueNameEn}
                </p>
              )}
              {(settings.venueAddressKm || settings.venueAddressEn) && (
                <div className="max-w-xl mx-auto text-sm sm:text-base text-[#4A3B28] space-y-1">
                  {settings.venueAddressKm && (
                    <p className="font-khmer-body">{settings.venueAddressKm}</p>
                  )}
                  {settings.venueAddressEn && (
                    <p className="font-en-serif italic text-[#6E5626]">{settings.venueAddressEn}</p>
                  )}
                </div>
              )}

              {settings.googleMapsEmbedUrl && (
                <div className="mt-6 rounded-xl overflow-hidden border border-[#B88928]/30 h-72 sm:h-80">
                  <iframe
                    title="Wedding Venue Google Map"
                    src={settings.googleMapsEmbedUrl}
                    className="w-full h-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              )}

              {settings.googleMapsUrl && (
                <div className="pt-4">
                  <a
                    href={settings.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#8B6514] hover:bg-[#73520F] text-[#FFFDF9] font-khmer-body font-medium text-sm transition-colors"
                  >
                    <MapPin className="w-4 h-4" />
                    <span>បើកផែនទី Google Maps · Open in Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          ) : (
            <div className="max-w-xl mx-auto py-4 space-y-3">
              <p className="font-khmer-body text-base text-[#4A3B28]">
                ព័ត៌មានលម្អិតអំពីទីតាំងប្រារព្ធពិធី និងផែនទី Google Maps អាចកំណត់បាននៅក្នុងផ្នែកគ្រប់គ្រង (Admin Settings)។
              </p>
              <p className="font-en-serif italic text-sm text-[#6E5626]">
                Venue name, address, and Google Maps link are ready to be configured in Admin Settings so no personal details are ever guessed or fabricated.
              </p>
              <div className="pt-2">
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5ECDA] hover:bg-[#EADBC0] text-[#5C4414] border border-[#B88928]/35 text-xs font-medium transition-colors"
                >
                  <span>កំណត់ទីតាំងក្នុង Admin Settings · Configure Venue</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* SECTION 8: COUPLE PHOTO GALLERY */}
      <section id="gallery" className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        <div className="text-center mb-10">
          <h2 className="font-khmer-title text-2xl sm:text-3xl text-[#8B6514]">
            កម្រងរូបភាពអនុស្សាវរីយ៍
          </h2>
          <p className="font-en-display text-xs sm:text-sm uppercase tracking-[0.24em] text-[#6E5626] mt-1">
            Couple Portrait Gallery · {settings.coupleNameEn}
          </p>
          <KhmerSectionDivider className="w-56 h-7 mx-auto mt-3" />

          <div className="mt-4 flex justify-center">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5ECDA] hover:bg-[#EADBC0] text-[#5C4414] border border-[#B88928]/35 text-xs font-khmer-body font-medium transition-colors cursor-pointer">
              <ImagePlus className="w-4 h-4 text-[#8B6514]" />
              <span>
                {uploadingPhotos
                  ? 'កំពុងបញ្ចូលរូបភាព... / Uploading Photos...'
                  : 'ប្តូរ ឬបញ្ចូលរូបភាពដើមទាំង ៦ សន្លឹក · Upload Your Couple Photos'}
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleUploadCouplePhotos}
                disabled={uploadingPhotos}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {settings.galleryPhotos.map((photo, index) => (
            <div
              key={photo.id || index}
              onClick={() => setSelectedPhotoUrl(photo.url)}
              className="group cursor-pointer rounded-xl bg-[#FBF8F1] border border-[#B88928]/35 p-3 shadow-xs hover:shadow-md transition-all"
            >
              <div className="aspect-[3/4] rounded-lg overflow-hidden bg-[#F3E9D6]">
                <ResilientImage
                  src={photo.url}
                  alt={photo.captionEn || photo.captionKm}
                  className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="pt-3 px-1 text-center">
                <p className="font-khmer-body text-xs sm:text-sm font-medium text-[#2A2118] line-clamp-1">
                  {photo.captionKm}
                </p>
                <p className="font-en-serif italic text-xs text-[#6E5626] line-clamp-1 mt-0.5">
                  {photo.captionEn}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Lightbox Modal */}
        {selectedPhotoUrl && (
          <div
            onClick={() => setSelectedPhotoUrl(null)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl w-full rounded-xl overflow-hidden bg-[#FBF8F1] p-3 border border-[#B88928]"
            >
              <ResilientImage
                src={selectedPhotoUrl}
                alt="Couple Portrait"
                className="w-full max-h-[80vh] object-contain rounded-lg"
              />
              <div className="mt-3 flex items-center justify-between px-2">
                <span className="font-khmer-title text-xs text-[#8B6514]">
                  {settings.groomNameKm} &amp; {settings.brideNameKm}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedPhotoUrl(null)}
                  className="px-3 py-1 rounded bg-[#8B6514] text-white text-xs cursor-pointer"
                >
                  បិទ · Close
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 10: RSVP CONFIRMATION */}
      <section id="rsvp" className="max-w-4xl mx-auto px-4 sm:px-6 pb-16">
        <div className="rounded-2xl bg-[#FBF8F1] border border-[#B88928]/40 p-6 sm:p-10 khmer-card-paper">
          <div className="text-center mb-8">
            <UserCheck className="w-8 h-8 text-[#8B6514] mx-auto mb-2" />
            <h2 className="font-khmer-title text-2xl sm:text-3xl text-[#8B6514]">
              បញ្ជាក់ការចូលរួមកម្មវិធី (RSVP)
            </h2>
            <p className="font-en-display text-xs sm:text-sm uppercase tracking-[0.22em] text-[#6E5626] mt-1">
              Confirm Your Attendance
            </p>
            <KhmerSectionDivider className="w-56 h-7 mx-auto mt-3" />
          </div>

          {guestInvitation ? (
            <form onSubmit={handleSubmitRsvp} className="max-w-xl mx-auto space-y-6">
              <div className="p-4 rounded-xl bg-[#F5ECDA]/80 border border-[#B88928]/30 text-center">
                <p className="text-xs text-[#6E5626] font-khmer-body">
                  លិខិតអញ្ជើញផ្ទាល់ខ្លួនសម្រាប់ · Personal Invitation For
                </p>
                <p className="font-khmer-title text-lg sm:text-xl text-[#2A2118] mt-1">
                  {guestInvitation.khmerName || guestInvitation.englishName}
                </p>
                <p className="text-xs text-[#6E5626] mt-1">
                  ចំនួនអ្នកចូលរួមអតិបរមា · Allowed Attendees: 1 – {guestInvitation.allowedAttendees}{' '}
                  នាក់
                </p>
              </div>

              {/* Attendance Choice */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRsvpStatusChoice('Confirmed')}
                  className={`flex items-center justify-center gap-2.5 p-4 rounded-xl border text-sm font-khmer-body font-medium transition-all cursor-pointer ${
                    rsvpStatusChoice === 'Confirmed'
                      ? 'bg-[#8B6514] text-[#FFFDF9] border-[#8B6514] shadow-sm'
                      : 'bg-[#FBF8F1] text-[#2A2118] border-[#B88928]/35 hover:bg-[#F5ECDA]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>រីករាយនឹងចូលរួម · Will Attend</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRsvpStatusChoice('Declined')}
                  className={`flex items-center justify-center gap-2.5 p-4 rounded-xl border text-sm font-khmer-body font-medium transition-all cursor-pointer ${
                    rsvpStatusChoice === 'Declined'
                      ? 'bg-[#7A2E2E] text-[#FFFDF9] border-[#7A2E2E] shadow-sm'
                      : 'bg-[#FBF8F1] text-[#2A2118] border-[#B88928]/35 hover:bg-[#F5ECDA]'
                  }`}
                >
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>មិនអាចចូលរួមបាន · Unable to Attend</span>
                </button>
              </div>

              {/* Attendee Count Selector within guest's allowed limit */}
              {rsvpStatusChoice === 'Confirmed' && (
                <div>
                  <label className="block text-sm font-khmer-body font-medium text-[#2A2118] mb-2">
                    <Users className="w-4 h-4 inline mr-1.5 text-[#8B6514]" />
                    ចំនួនអ្នកចូលរួម · Number of Attendees (អតិបរមា {guestInvitation.allowedAttendees}{' '}
                    នាក់)
                  </label>
                  <select
                    value={rsvpAttendees}
                    onChange={(e) => setRsvpAttendees(Number(e.target.value))}
                    className="w-full rounded-lg bg-white border border-[#B88928]/40 px-4 py-2.5 text-sm text-[#2A2118] focus:outline-none focus:ring-2 focus:ring-[#8B6514]"
                  >
                    {Array.from(
                      { length: Math.max(1, guestInvitation.allowedAttendees) },
                      (_, i) => i + 1
                    ).map((num) => (
                      <option key={num} value={num}>
                        {num} {num === 1 ? 'នាក់ (1 Person)' : `នាក់ (${num} People)`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Optional RSVP Note */}
              <div>
                <label className="block text-sm font-khmer-body font-medium text-[#2A2118] mb-2">
                  សារបន្ថែមជូនម្ចាស់កម្មវិធី · Message / Dietary Note (Optional)
                </label>
                <textarea
                  rows={3}
                  value={rsvpMessage}
                  onChange={(e) => setRsvpMessage(e.target.value)}
                  placeholder="បញ្ជាក់ព័ត៌មានបន្ថែម ឬពាក្យជូនពរ..."
                  className="w-full rounded-lg bg-white border border-[#B88928]/40 px-4 py-2.5 text-sm text-[#2A2118] focus:outline-none focus:ring-2 focus:ring-[#8B6514]"
                />
              </div>

              {rsvpFeedback && (
                <div
                  className={`p-3.5 rounded-lg text-xs sm:text-sm font-khmer-body ${
                    rsvpFeedback.type === 'success'
                      ? 'bg-[#ECFDF3] text-[#166534] border border-[#BBF7D0]'
                      : 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                  }`}
                >
                  {rsvpFeedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={rsvpSubmitting}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-lg bg-[#8B6514] hover:bg-[#73520F] text-[#FFFDF9] font-khmer-body font-medium text-sm sm:text-base transition-colors cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>
                  {rsvpSubmitting
                    ? 'កំពុងរក្សាទុក... / Saving RSVP...'
                    : guestInvitation.existingRsvp
                    ? 'ធ្វើបច្ចុប្បន្នភាពការឆ្លើយតប · Update RSVP'
                    : 'បញ្ជូនការឆ្លើយតប · Submit RSVP'}
                </span>
              </button>
            </form>
          ) : (
            <div className="max-w-xl mx-auto text-center space-y-4 py-4">
              <p className="font-khmer-body text-sm sm:text-base text-[#4A3B28] leading-relaxed">
                ដើម្បីការពារឯកជនភាពរបស់ភ្ញៀវកិត្តិយសម្នាក់ៗ ការបញ្ជាក់ចូលរួម (RSVP) អាចធ្វើឡើងតាមរយៈតំណភ្ជាប់លិខិតអញ្ជើញផ្ទាល់ខ្លួន ឬការស្កេន QR Code របស់ភ្ញៀវម្នាក់ៗប៉ុណ្ណោះ។
              </p>
              <p className="font-en-serif italic text-sm text-[#6E5626]">
                For guest privacy and security, RSVP confirmation is unlocked exclusively when opening your personal invitation link (e.g., <code className="font-mono text-xs">/invitation/your-name</code>) or scanning your personal QR code.
              </p>
              <p className="text-xs text-[#7A5C1D]">
                ភ្ញៀវកិត្តិយសទាំងអស់នៅតែអាចផ្ញើសារជូនពរនៅក្នុងផ្នែក «សៀវភៅជូនពរ» ខាងក្រោមបានដោយសេរី!
              </p>
            </div>
          )}
        </div>
      </section>

      {/* SECTION 9: WEDDING WISHES / GUESTBOOK */}
      <section id="wishes" className="max-w-5xl mx-auto px-4 sm:px-6 pb-20">
        <div className="text-center mb-10">
          <MessageSquareHeart className="w-8 h-8 text-[#8B6514] mx-auto mb-2" />
          <h2 className="font-khmer-title text-2xl sm:text-3xl text-[#8B6514]">
            សៀវភៅជូនពរគូស្វាមីភរិយាថ្មី
          </h2>
          <p className="font-en-display text-xs sm:text-sm uppercase tracking-[0.24em] text-[#6E5626] mt-1">
            Wedding Wishes &amp; Guestbook
          </p>
          <KhmerSectionDivider className="w-56 h-7 mx-auto mt-3" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Guest Wish Form */}
          <div className="lg:col-span-5 rounded-2xl bg-[#FBF8F1] border border-[#B88928]/35 p-6 sm:p-8">
            <h3 className="font-khmer-title text-lg text-[#8B6514] mb-1">
              ផ្ញើពាក្យជូនពរ · Leave a Blessing
            </h3>
            <p className="text-xs text-[#6E5626] mb-5">
              រាល់សារជូនពរទាំងអស់នឹងត្រូវបានរក្សាទុកក្នុង Google Sheets និងផ្ញើដំណឹងទៅកាន់កូនកំលោះកូនក្រមុំតាម Telegram ភ្លាមៗ។
            </p>

            <form onSubmit={handleSubmitWish} className="space-y-4">
              <div>
                <label className="block text-xs sm:text-sm font-khmer-body font-medium text-[#2A2118] mb-1.5">
                  ឈ្មោះរបស់លោកអ្នក · Your Name *
                </label>
                <input
                  type="text"
                  required
                  value={wishName}
                  onChange={(e) => setWishName(e.target.value)}
                  placeholder="ឧ. សុខ ដារ៉ា / Sok Dara"
                  className="w-full rounded-lg bg-white border border-[#B88928]/40 px-4 py-2.5 text-sm text-[#2A2118] focus:outline-none focus:ring-2 focus:ring-[#8B6514]"
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-khmer-body font-medium text-[#2A2118] mb-1.5">
                  ពាក្យជូនពរ · Wedding Wish Message *
                </label>
                <textarea
                  rows={4}
                  required
                  value={wishMessage}
                  onChange={(e) => setWishMessage(e.target.value)}
                  placeholder="សូមជូនពរឱ្យគូស្វាមីភរិយាមានសុភមង្គល..."
                  className="w-full rounded-lg bg-white border border-[#B88928]/40 px-4 py-2.5 text-sm text-[#2A2118] focus:outline-none focus:ring-2 focus:ring-[#8B6514]"
                />
              </div>

              {wishFeedback && (
                <div
                  className={`p-3 rounded-lg text-xs font-khmer-body ${
                    wishFeedback.type === 'success'
                      ? 'bg-[#ECFDF3] text-[#166534] border border-[#BBF7D0]'
                      : 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                  }`}
                >
                  {wishFeedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={wishSubmitting}
                className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-lg bg-[#8B6514] hover:bg-[#73520F] text-[#FFFDF9] font-khmer-body font-medium text-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {wishSubmitting ? 'កំពុងផ្ញើជូនពរ... / Sending...' : 'ផ្ញើពាក្យជូនពរ · Submit Wish'}
                </span>
              </button>
            </form>
          </div>

          {/* Approved Wishes Feed */}
          <div className="lg:col-span-7 space-y-4">
            {wishes.length === 0 ? (
              <div className="rounded-2xl bg-[#F6EFE2]/70 border border-[#B88928]/25 p-10 text-center">
                <p className="font-khmer-body text-base text-[#5C4414]">
                  សូមធ្វើជាភ្ញៀវកិត្តិយសដំបូងគេដែលផ្ញើពាក្យជូនពរដល់គូស្វាមីភរិយាថ្មី!
                </p>
                <p className="font-en-serif italic text-sm text-[#6E5626] mt-1">
                  Be the first honored guest to leave a wedding blessing for {settings.coupleNameEn}.
                </p>
              </div>
            ) : (
              <div className="space-y-4 max-h-[540px] overflow-y-auto pr-1">
                {wishes.map((w) => (
                  <div
                    key={w.wishId}
                    className="rounded-xl bg-[#FBF8F1] border border-[#B88928]/30 p-5 shadow-2xs"
                  >
                    <div className="flex items-baseline justify-between gap-4 border-b border-[#B88928]/15 pb-2.5 mb-3">
                      <h4 className="font-khmer-body font-semibold text-base text-[#8B6514]">
                        {w.guestName}
                      </h4>
                      <span className="text-xs text-[#7A6B58] tabular-nums">
                        {new Date(w.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <p className="font-khmer-body text-sm sm:text-base text-[#2A2118] leading-relaxed whitespace-pre-line">
                      {w.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 11: FOOTER WITH COUPLE NAMES */}
      <footer className="border-t border-[#B88928]/30 bg-[#F4EBDC] py-12 px-4 sm:px-6 text-center">
        <div className="max-w-4xl mx-auto space-y-3">
          <KhmerRoyalCrest className="w-20 h-20 mx-auto" />
          <p className="font-khmer-title text-xl sm:text-2xl text-[#8B6514]">
            {settings.groomNameKm} &amp; {settings.brideNameKm}
          </p>
          <p className="font-en-display text-sm sm:text-base tracking-[0.22em] text-[#5C4414] font-semibold">
            {settings.coupleNameEn}
          </p>
          <p className="text-xs text-[#6E5626] font-khmer-body">
            {settings.weddingDateDisplayKm} · {settings.weddingDateDisplayEn} ({settings.weddingTimeDisplayEn})
          </p>

          <div className="pt-6 flex flex-wrap items-center justify-center gap-4 text-xs text-[#6E5626]">
            <Link to="/admin" className="hover:text-[#2A2118] underline underline-offset-4">
              គ្រប់គ្រងកម្មវិធី · Admin Dashboard
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/setup" className="hover:text-[#2A2118] underline underline-offset-4">
              ការភ្ជាប់ Google Sheets &amp; Telegram Bot · Integration Setup
              {integration && !integration.gasWebAppConnected ? ' (Setup Guide)' : ''}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
