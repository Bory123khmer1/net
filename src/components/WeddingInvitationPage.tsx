import React, { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Heart,
  MapPin,
  RotateCcw,
  Send,
  Sparkles,
  Users,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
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

function getInitialChar(name: string): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return 'ភ';
  return Array.from(trimmed)[0].toUpperCase();
}

const GOLDEN_PETALS = [
  { id: 1, left: '7%', size: 12, duration: '13s', delay: '0s' },
  { id: 2, left: '18%', size: 9, duration: '16s', delay: '2.5s' },
  { id: 3, left: '31%', size: 14, duration: '14s', delay: '5s' },
  { id: 4, left: '46%', size: 10, duration: '17s', delay: '1.2s' },
  { id: 5, left: '61%', size: 13, duration: '15s', delay: '3.8s' },
  { id: 6, left: '74%', size: 9, duration: '12.5s', delay: '6.4s' },
  { id: 7, left: '86%', size: 12, duration: '15.5s', delay: '2s' },
  { id: 8, left: '93%', size: 10, duration: '14.5s', delay: '4.5s' },
];

function GoldenPetalsOverlay() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-20 no-print" aria-hidden="true">
      {GOLDEN_PETALS.map((p) => (
        <div
          key={p.id}
          className="golden-petal"
          style={{
            left: p.left,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDuration: p.duration,
            animationDelay: p.delay,
          }}
        >
          <svg viewBox="0 0 24 24" fill="none" className="w-full h-full">
            <path
              d="M12 2C15.5 6.5 18 10.5 18 14.5C18 18.5 15.3 21.5 12 22C8.7 21.5 6 18.5 6 14.5C6 10.5 8.5 6.5 12 2Z"
              fill="url(#petalGold)"
              fillOpacity="0.65"
            />
            <defs>
              <linearGradient id="petalGold" x1="0" y1="0" x2="24" y2="24">
                <stop offset="0%" stopColor="#F6E29A" />
                <stop offset="50%" stopColor="#D4A642" />
                <stop offset="100%" stopColor="#9B6F18" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      ))}
    </div>
  );
}

export function WeddingInvitationPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams] = useSearchParams();
  const tokenParam = searchParams.get('token') || '';
  const queryGuestName =
    searchParams.get('name') || searchParams.get('guest') || '';

  const [settings, setSettings] = useState<WeddingSettings | null>(null);
  const [wishes, setWishes] = useState<WeddingWishRecord[]>([]);
  const [guestInvitation, setGuestInvitation] = useState<PublicGuestInvitation | null>(null);
  const [invitationError, setInvitationError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Envelope, Auto-Scroll & Language state
  const [envelopeOpened, setEnvelopeOpened] = useState(false);
  const [autoScrollActive, setAutoScrollActive] = useState(false);
  const [lang, setLang] = useState<Language>('km');

  // Countdown state
  const [countdown, setCountdown] = useState<CountdownState>(() =>
    computeCountdown('2026-12-04T17:00:00+07:00')
  );

  // RSVP form state (works for both personalized link & direct guests)
  const [rsvpGuestName, setRsvpGuestName] = useState('');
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

  // Lightbox index, zoom, pan & swipe state
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState<number>(1);
  const [lightboxPan, setLightboxPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [swipeOffsetX, setSwipeOffsetX] = useState<number>(0);
  const [isDraggingLightbox, setIsDraggingLightbox] = useState<boolean>(false);

  const gestureRef = useRef<{
    startX: number;
    startY: number;
    lastPanX: number;
    lastPanY: number;
    isPointerDown: boolean;
    initialPinchDistance: number | null;
    initialPinchZoom: number;
    lastTapTime: number;
  }>({
    startX: 0,
    startY: 0,
    lastPanX: 0,
    lastPanY: 0,
    isPointerDown: false,
    initialPinchDistance: null,
    initialPinchZoom: 1,
    lastTapTime: 0,
  });

  const resetLightboxTransform = () => {
    setLightboxZoom(1);
    setLightboxPan({ x: 0, y: 0 });
    setSwipeOffsetX(0);
    setIsDraggingLightbox(false);
  };

  const openLightboxAt = (index: number) => {
    resetLightboxTransform();
    setLightboxIndex(index);
  };

  const closeLightbox = () => {
    resetLightboxTransform();
    setLightboxIndex(null);
  };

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
          weddingAudio.setSourceUrl(data.settings?.backgroundMusicUrl || '');
        }

        if (slug || tokenParam || queryGuestName) {
          const identifier = slug || tokenParam || queryGuestName;
          const params = new URLSearchParams();
          if (tokenParam) params.set('token', tokenParam);
          if (queryGuestName) params.set('name', queryGuestName);
          const query = params.toString() ? `?${params.toString()}` : '';

          const invRes = await fetch(
            `/api/public/invitation/${encodeURIComponent(identifier)}${query}`
          );
          const invData = await invRes.json();
          if (mounted) {
            if (invRes.ok && invData.ok && invData.invitation) {
              const inv: PublicGuestInvitation = invData.invitation;
              setGuestInvitation(inv);
              setInvitationError(null);
              const defaultName = inv.khmerName || inv.englishName;
              setWishName(defaultName);
              setRsvpGuestName(defaultName);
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
              // Fallback: decode guest name directly from slug or query param
              const decodedName = (
                queryGuestName ||
                decodeURIComponent(identifier).replace(/[-_]+/g, ' ')
              )
                .replace(/\s+/g, ' ')
                .trim();
              if (decodedName) {
                const fallbackInv: PublicGuestInvitation = {
                  guestId: `GST-DIRECT`,
                  khmerName: decodedName,
                  englishName: '',
                  slug: identifier,
                  invitationToken: tokenParam,
                  category: 'Friends',
                  allowedAttendees: 2,
                  invitationStatus: 'Opened',
                  rsvpStatus: 'Pending',
                  existingRsvp: null,
                };
                setGuestInvitation(fallbackInv);
                setInvitationError(null);
                setWishName(decodedName);
                setRsvpGuestName(decodedName);
                setRsvpAttendees(2);
              } else {
                setInvitationError(invData.error || 'រកមិនឃើញលិខិតអញ្ជើញនេះទេ');
              }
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
  }, [slug, tokenParam, queryGuestName]);

  useEffect(() => {
    const targetIso = settings?.weddingDateISO || '2026-12-04T17:00:00+07:00';
    setCountdown(computeCountdown(targetIso));
    const timer = window.setInterval(() => {
      setCountdown(computeCountdown(targetIso));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [settings?.weddingDateISO]);

  // Smooth automatic downward scroll after opening envelope (pauses during touch or form typing)
  useEffect(() => {
    if (!envelopeOpened || !autoScrollActive || lightboxIndex !== null) return;

    let rafId: number;
    let lastTime = performance.now();
    let subPixelAccumulator = 0;
    let userPausedUntil = 0;
    let isInputFocused = false;
    const SCROLL_SPEED_PX_PER_SEC = 42;

    const checkFocus = () => {
      const el = document.activeElement;
      if (!el) {
        isInputFocused = false;
        return;
      }
      const tag = el.tagName.toLowerCase();
      isInputFocused = tag === 'input' || tag === 'textarea' || tag === 'select';
    };

    const pauseTemporarily = () => {
      userPausedUntil = performance.now() + 2800;
    };

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      if (!isInputFocused && now >= userPausedUntil) {
        const maxScroll =
          document.documentElement.scrollHeight - window.innerHeight;
        if (window.scrollY >= maxScroll - 2) {
          setAutoScrollActive(false);
          return;
        }

        subPixelAccumulator += SCROLL_SPEED_PX_PER_SEC * dt;
        if (subPixelAccumulator >= 1) {
          const wholePixels = Math.floor(subPixelAccumulator);
          subPixelAccumulator -= wholePixels;
          window.scrollBy(0, wholePixels);
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    window.addEventListener('touchstart', pauseTemporarily, { passive: true });
    window.addEventListener('touchmove', pauseTemporarily, { passive: true });
    window.addEventListener('wheel', pauseTemporarily, { passive: true });
    window.addEventListener('focusin', checkFocus);
    window.addEventListener('focusout', checkFocus);

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('touchstart', pauseTemporarily);
      window.removeEventListener('touchmove', pauseTemporarily);
      window.removeEventListener('wheel', pauseTemporarily);
      window.removeEventListener('focusin', checkFocus);
      window.removeEventListener('focusout', checkFocus);
    };
  }, [envelopeOpened, autoScrollActive, lightboxIndex]);

  const handleOpenEnvelope = async (startMusic: boolean) => {
    setEnvelopeOpened(true);
    if (startMusic) {
      await weddingAudio.play();
    }
    window.setTimeout(() => {
      setAutoScrollActive(true);
    }, 600);
  };

  const handleSubmitRsvp = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveName = (
      guestInvitation?.khmerName ||
      guestInvitation?.englishName ||
      rsvpGuestName
    ).trim();

    if (!guestInvitation && !effectiveName) {
      setRsvpFeedback({
        type: 'error',
        text: 'សូមបញ្ចូលឈ្មោះរបស់លោកអ្នក។',
      });
      return;
    }

    setRsvpSubmitting(true);
    setRsvpFeedback(null);

    try {
      const res = await fetch('/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invitationToken: guestInvitation?.invitationToken || '',
          slug: guestInvitation?.slug || '',
          guestName: effectiveName,
          status: rsvpStatusChoice,
          attendeeCount: rsvpStatusChoice === 'Confirmed' ? rsvpAttendees : 0,
          message: rsvpMessage,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        if (guestInvitation) {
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
        }
        setRsvpFeedback({
          type: 'success',
          text:
            rsvpStatusChoice === 'Confirmed'
              ? 'សូមអរគុណសម្រាប់ការជូនដំណឹងរបស់លោកអ្នក។'
              : 'សូមអរគុណសម្រាប់ការជូនដំណឹងរបស់លោកអ្នក។',
        });
      } else {
        setRsvpFeedback({
          type: 'error',
          text: data.error || 'មិនអាចរក្សាទុកការឆ្លើយតបបានទេ។',
        });
      }
    } catch {
      setRsvpFeedback({
        type: 'error',
        text: 'មានបញ្ហាក្នុងការភ្ជាប់ប្រព័ន្ធ សូមព្យាយាមម្តងទៀត។',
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
          text: 'សូមអរគុណសម្រាប់ពាក្យជូនពរដ៏មានអត្ថន័យរបស់លោកអ្នក!',
        });
      } else {
        setWishFeedback({
          type: 'error',
          text: data.error || 'មិនអាចផ្ញើសារជូនពរបានទេ។',
        });
      }
    } catch {
      setWishFeedback({
        type: 'error',
        text: 'មានបញ្ហាក្នុងការភ្ជាប់ប្រព័ន្ធ សូមព្យាយាមម្តងទៀត។',
      });
    } finally {
      setWishSubmitting(false);
    }
  };

  const galleryList =
    settings?.galleryPhotos && settings.galleryPhotos.length > 0
      ? settings.galleryPhotos
      : [
          {
            id: 'photo-1',
            url: '/images/couple-1.jpg',
            captionKm: 'ខេន សីលា & ស៊ឹង ផាណេត',
            captionEn: 'Kheng Sila & Sueng Phanet',
          },
        ];

  const goPrevPhoto = () => {
    if (lightboxIndex === null || galleryList.length === 0) return;
    resetLightboxTransform();
    setLightboxIndex((lightboxIndex - 1 + galleryList.length) % galleryList.length);
  };

  const goNextPhoto = () => {
    if (lightboxIndex === null || galleryList.length === 0) return;
    resetLightboxTransform();
    setLightboxIndex((lightboxIndex + 1) % galleryList.length);
  };

  const adjustZoom = (delta: number) => {
    setLightboxZoom((prev) => {
      const next = Math.min(3.5, Math.max(1, Number((prev + delta).toFixed(2))));
      if (next === 1) {
        setLightboxPan({ x: 0, y: 0 });
      }
      return next;
    });
  };

  const toggleDoubleTapZoom = () => {
    if (lightboxZoom > 1) {
      resetLightboxTransform();
    } else {
      setLightboxZoom(2.2);
      setLightboxPan({ x: 0, y: 0 });
    }
  };

  useEffect(() => {
    if (lightboxIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === 'ArrowLeft') {
        setLightboxZoom(1);
        setLightboxPan({ x: 0, y: 0 });
        setSwipeOffsetX(0);
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + galleryList.length) % galleryList.length
        );
      } else if (e.key === 'ArrowRight') {
        setLightboxZoom(1);
        setLightboxPan({ x: 0, y: 0 });
        setSwipeOffsetX(0);
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % galleryList.length
        );
      } else if (e.key === '+' || e.key === '=') {
        adjustZoom(0.5);
      } else if (e.key === '-') {
        adjustZoom(-0.5);
      } else if (e.key === '0') {
        resetLightboxTransform();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [lightboxIndex, galleryList.length]);

  if (loading || !settings) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF6F0] px-4 text-center">
        <KhmerRoyalCrest className="w-20 h-20 animate-pulse mb-3" />
        <p className="font-khmer-title text-lg text-[#87522C]">ខេន សីលា &amp; ស៊ឹង ផាណេត</p>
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
    settings.venueNameKm ||
      settings.venueNameEn ||
      settings.venueAddressKm ||
      settings.venueAddressEn ||
      settings.googleMapsUrl ||
      settings.googleMapsEmbedUrl
  );

  const calendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    `${settings.groomNameKm} & ${settings.brideNameKm} (${settings.coupleNameEn}) Wedding`
  )}&dates=20261204T100000Z/20261204T150000Z&details=${encodeURIComponent(
    `${settings.invitationTitleKm} — ${settings.coupleNameEn}\n${settings.weddingDateDisplayKm} (${settings.weddingTimeDisplayKm})\nទីតាំង: ${settings.googleMapsUrl || 'https://maps.app.goo.gl/ofcQao6CbxrUWwQr8'}`
  )}&location=${encodeURIComponent(
    settings.venueNameEn || settings.venueNameKm || settings.googleMapsUrl || 'https://maps.app.goo.gl/ofcQao6CbxrUWwQr8'
  )}`;

  const maxAttendeeOptions = guestInvitation ? Math.max(1, guestInvitation.allowedAttendees) : 5;

  return (
    <div className="min-h-screen bg-[#ECE5D8] text-[#2A2118] relative selection:bg-[#B88928]/20">
      {/* Floating Golden Petals & Sparkles Motion Overlay */}
      <GoldenPetalsOverlay />

      {/* Animated 3D Physical Envelope Opening Experience */}
      <EnvelopeOpening
        settings={settings}
        guestInvitation={guestInvitation}
        isOpen={envelopeOpened}
        onOpenInvitation={handleOpenEnvelope}
      />

      {/* CENTERED MOBILE-FIRST LUXURY INVITATION COLUMN (max-w-[34rem] / 544px) */}
      <main
        data-cine-col=""
        className="relative z-10 mx-auto max-w-[34rem] min-h-screen bg-[#FAF6F0] shadow-[0_0_50px_rgba(42,33,24,0.12)] border-x border-[#B88928]/25 overflow-x-clip pb-12"
      >
        {/* Sticky Top Header Bar */}
        <div className="sticky top-0 z-30 glass-panel border-b border-[#B88928]/20 px-3.5 py-2.5 flex items-center justify-between gap-2 no-print">
          <a
            href="#hero"
            className="font-khmer-title text-xs sm:text-sm text-[#87522C] shrink-0"
          >
            {settings.groomNameKm} &amp; {settings.brideNameKm}
          </a>

          <div className="flex items-center gap-2">
            <nav className="hidden sm:flex items-center gap-3 text-xs font-khmer-body text-[#6E5626]">
              <a href="#invitation" className="hover:text-[#87522C] transition-colors">
                {lang === 'km' ? 'លិខិតអញ្ជើញ' : 'Invite'}
              </a>
              <a href="#gallery" className="hover:text-[#87522C] transition-colors">
                {lang === 'km' ? 'រូបភាព' : 'Gallery'}
              </a>
              <a href="#schedule" className="hover:text-[#87522C] transition-colors">
                {lang === 'km' ? 'កម្មវិធី' : 'Schedule'}
              </a>
              <a href="#rsvp" className="hover:text-[#87522C] font-semibold transition-colors">
                RSVP
              </a>
              <a href="#wishes" className="hover:text-[#87522C] transition-colors">
                {lang === 'km' ? 'ជូនពរ' : 'Wishes'}
              </a>
            </nav>

            <div className="rounded-full bg-[#EFE6D5] p-0.5 flex items-center gap-0.5 border border-[#B88928]/25 shrink-0">
              <button
                type="button"
                onClick={() => setLang('km')}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-khmer-body transition-all cursor-pointer ${
                  lang === 'km'
                    ? 'bg-foil text-white font-semibold'
                    : 'text-[#5C4414] hover:text-[#2A2118]'
                }`}
              >
                ខ្មែរ
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-ui transition-all cursor-pointer ${
                  lang === 'en'
                    ? 'bg-foil text-white font-semibold'
                    : 'text-[#5C4414] hover:text-[#2A2118]'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>

        {/* 1. HERO COVER & PERSONALIZED GUEST SALUTATION */}
        <section id="hero" className="relative px-3.5 pt-4 pb-5 text-center khmer-card-paper">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.15 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="relative rounded-2xl border border-[#B88928]/35 bg-[#FAF6F0]/95 px-3.5 py-5 sm:p-7 shadow-card"
          >
            <KhmerCornerOrnament className="pointer-events-none absolute top-2 left-2 w-8 h-8 sm:w-11 sm:h-11" />
            <KhmerCornerOrnament className="pointer-events-none absolute top-2 right-2 w-8 h-8 sm:w-11 sm:h-11 scale-x-[-1]" />
            <KhmerCornerOrnament className="pointer-events-none absolute bottom-2 left-2 w-8 h-8 sm:w-11 sm:h-11 scale-y-[-1]" />
            <KhmerCornerOrnament className="pointer-events-none absolute bottom-2 right-2 w-8 h-8 sm:w-11 sm:h-11 scale-[-1]" />

            <div className="animate-crest-float">
              <KhmerRoyalCrest className="w-14 h-14 sm:w-18 sm:h-18 mx-auto mb-1.5" />
            </div>

            <p className="font-khmer-title text-base sm:text-xl text-[#87522C]">
              {lang === 'km'
                ? settings.invitationTitleKm || 'សិរីមង្គលអាពាហ៍ពិពាហ៍'
                : settings.invitationTitleEn || 'The Wedding Celebration Of'}
            </p>

            {/* Couple Names — Balanced single-line on phones with Shimmering Gold Foil */}
            <div className="my-3 sm:my-4 space-y-0.5">
              <h1 className="font-khmer-title text-xl sm:text-3xl text-[#2A2118] flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
                <span className="gold-gradient-text">{settings.groomNameKm}</span>
                <span className="font-en-serif italic text-lg sm:text-2xl text-[#B88928]">
                  &amp;
                </span>
                <span className="gold-gradient-text">{settings.brideNameKm}</span>
              </h1>
              <p className="font-en-display text-[11px] sm:text-sm tracking-[0.18em] text-[#5C4414] font-semibold">
                {settings.coupleNameEn}
              </p>
            </div>

            {/* Hero Couple Portrait Frame with Smooth Ken Burns Motion */}
            <div className="relative mx-auto max-w-xs sm:max-w-sm rounded-xl overflow-hidden border-2 border-[#B88928]/45 shadow-md aspect-[4/5] bg-[#EFE6D5]">
              <ResilientImage
                src={settings.heroPhotoUrl}
                alt={`${settings.groomNameKm} & ${settings.brideNameKm}`}
                className="w-full h-full object-cover object-top animate-hero-portrait"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent p-3.5 text-center">
                <p className="font-khmer-title text-xs sm:text-sm text-[#F7E7C4]">
                  {settings.groomNameKm} &amp; {settings.brideNameKm}
                </p>
                <p className="font-khmer-body text-[11px] text-[#E6CFA0] mt-0.5">
                  {lang === 'km'
                    ? `${settings.weddingDateDisplayKm} · ${settings.weddingTimeDisplayKm}`
                    : `${settings.weddingDateDisplayEn} · ${settings.weddingTimeDisplayEn}`}
                </p>
              </div>
            </div>

            {/* Personalized Guest Salutation Box */}
            <div className="mt-5 pt-4 border-t border-[#B88928]/25 flex flex-col items-center gap-1 text-center">
              <p className="font-khmer-title text-sm sm:text-base text-[#87522C]">
                {lang === 'km' ? 'សូមគោរពអញ្ជើញ' : "You're Cordially Invited"}
              </p>

              {invitationError ? (
                <p className="font-khmer-body text-xs sm:text-sm text-[#9A3412] mt-1">
                  {invitationError}
                </p>
              ) : guestInvitation ? (
                <div className="mt-0.5 space-y-0.5">
                  <h2 className="font-khmer-title text-lg sm:text-2xl text-[#2A2118]">
                    {guestInvitation.khmerName || guestInvitation.englishName}
                  </h2>
                  <p className="text-xs text-[#6E5626] font-khmer-body">
                    {lang === 'km'
                      ? `ចំនួនកៅអីអញ្ជើញ៖ ${guestInvitation.allowedAttendees} នាក់`
                      : `Reserved Seats: ${guestInvitation.allowedAttendees}`}
                  </p>
                </div>
              ) : (
                <h2 className="font-khmer-body font-semibold text-sm sm:text-base text-[#2A2118] mt-0.5 leading-relaxed px-2">
                  {lang === 'km'
                    ? 'ឯកឧត្តម លោកជំទាវ អ្នកឧកញ៉ា ឧកញ៉ា លោក លោកស្រី អ្នកនាងកញ្ញា'
                    : 'Your Excellency, Lok Chumteav, Oknha, Ladies & Gentlemen'}
                </h2>
              )}
            </div>
          </motion.div>
        </section>

        {/* 2. FORMAL WEDDING INVITATION PLATE & REAL-TIME COUNTDOWN */}
        <section id="invitation" className="px-3.5 py-4">
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.15 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="relative rounded-2xl bg-white/90 border border-[#B88928]/30 px-4 py-6 sm:p-8 text-center shadow-card"
          >
            <KhmerCornerOrnament className="pointer-events-none absolute top-2 left-2 w-8 h-8 sm:w-10 sm:h-10" />
            <KhmerCornerOrnament className="pointer-events-none absolute top-2 right-2 w-8 h-8 sm:w-10 sm:h-10 scale-x-[-1]" />
            <KhmerCornerOrnament className="pointer-events-none absolute bottom-2 left-2 w-8 h-8 sm:w-10 sm:h-10 scale-y-[-1]" />
            <KhmerCornerOrnament className="pointer-events-none absolute bottom-2 right-2 w-8 h-8 sm:w-10 sm:h-10 scale-[-1]" />

            <h2 className="font-khmer-title text-lg sm:text-2xl text-[#87522C]">
              {lang === 'km' ? 'សិរីមង្គលអាពាហ៍ពិពាហ៍' : 'Cordial Wedding Invitation'}
            </h2>

            {/* Parents' Names (Rendered only when configured in Admin Settings) */}
            {hasParentsConfigured && (
              <div className="grid grid-cols-2 gap-3 my-4 pt-4 border-t border-[#B88928]/20 text-xs sm:text-sm">
                <div className="space-y-0.5">
                  <p className="text-[11px] text-[#87522C] font-khmer-body font-medium">
                    មាតាបិតាកូនកំលោះ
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
                </div>
                <div className="space-y-0.5">
                  <p className="text-[11px] text-[#87522C] font-khmer-body font-medium">
                    មាតាបិតាកូនក្រមុំ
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
                </div>
              </div>
            )}

            <KhmerSectionDivider className="w-40 h-5 mx-auto my-3" />

            {/* Formal Invitation Message */}
            <p className="font-khmer-body text-sm sm:text-base text-[#2A2118] leading-[2.0] px-1">
              {lang === 'km' ? settings.invitationMessageKm : settings.invitationMessageEn}
            </p>

            {/* Groom & Bride Lockup — True 3-Column Traditional Khmer Card Layout on Phone & Desktop */}
            <div className="my-5 py-4 border-y border-[#B88928]/25 grid grid-cols-3 items-center gap-1.5 sm:gap-3">
              <div>
                <p className="text-[11px] sm:text-xs text-[#7A5C1D] font-khmer-body mb-0.5">
                  {lang === 'km' ? 'កូនប្រុសនាម' : 'Groom'}
                </p>
                <p className="font-khmer-title text-sm sm:text-xl text-[#87522C]">
                  {settings.groomNameKm}
                </p>
                <p className="font-en-display text-[9px] sm:text-[11px] tracking-wider text-[#5C4414] mt-0.5">
                  {settings.groomNameEn}
                </p>
              </div>

              <div className="flex flex-col items-center justify-center">
                <Heart className="w-4 h-4 sm:w-5 sm:h-5 text-[#B88928] fill-[#B88928]/25 animate-heart-beat" />
                <span className="font-khmer-body text-[10px] sm:text-[11px] text-[#7A5C1D] mt-0.5">
                  {lang === 'km' ? 'ជាគូនឹង' : 'United With'}
                </span>
              </div>

              <div>
                <p className="text-[11px] sm:text-xs text-[#7A5C1D] font-khmer-body mb-0.5">
                  {lang === 'km' ? 'កូនស្រីនាម' : 'Bride'}
                </p>
                <p className="font-khmer-title text-sm sm:text-xl text-[#87522C]">
                  {settings.brideNameKm}
                </p>
                <p className="font-en-display text-[9px] sm:text-[11px] tracking-wider text-[#5C4414] mt-0.5">
                  {settings.brideNameEn}
                </p>
              </div>
            </div>

            {/* Wedding Date & Time + Integrated Real-Time Smooth Countdown */}
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2.5 text-center">
                <div className="p-3 rounded-xl bg-[#FAF6F0] border border-[#B88928]/30">
                  <Calendar className="w-4 h-4 text-[#87522C] mx-auto mb-1" />
                  <p className="font-khmer-body font-semibold text-xs sm:text-sm text-[#2A2118]">
                    {lang === 'km'
                      ? settings.weddingDateDisplayKm
                      : settings.weddingDateDisplayEn}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#FAF6F0] border border-[#B88928]/30">
                  <Clock className="w-4 h-4 text-[#87522C] mx-auto mb-1" />
                  <p className="font-khmer-body font-semibold text-xs sm:text-sm text-[#2A2118]">
                    {lang === 'km'
                      ? settings.weddingTimeDisplayKm
                      : settings.weddingTimeDisplayEn}
                  </p>
                </div>
              </div>

              {/* Smooth Real-Time Countdown Card */}
              <div className="rounded-xl bg-gradient-to-b from-[#FAF6F0] to-[#F4ECE0] border border-[#B88928]/35 p-3.5 sm:p-4">
                <div className="flex items-center justify-center gap-2 mb-2.5">
                  <span className="size-2 rounded-full bg-[#B88928] animate-pulse" />
                  <p className="font-khmer-body text-xs sm:text-sm font-semibold text-[#87522C]">
                    {lang === 'km'
                      ? 'រាប់ថយក្រោយទៅកាន់ថ្ងៃមង្គលការ'
                      : 'Countdown to Our Wedding'}
                  </p>
                </div>

                {countdown.isPast ? (
                  <p className="font-khmer-title text-sm sm:text-base text-[#87522C] py-2">
                    {lang === 'km'
                      ? 'ពិធីមង្គលអាពាហ៍ពិពាហ៍បានមកដល់ហើយ'
                      : 'The Wedding Day Has Arrived!'}
                  </p>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { value: countdown.days, km: 'ថ្ងៃ', en: 'Days' },
                      { value: countdown.hours, km: 'ម៉ោង', en: 'Hours' },
                      { value: countdown.minutes, km: 'នាទី', en: 'Minutes' },
                      { value: countdown.seconds, km: 'វិនាទី', en: 'Seconds' },
                    ].map((unit) => {
                      const formatted = String(unit.value).padStart(2, '0');
                      return (
                        <div
                          key={`invite-cd-${unit.en}`}
                          className="rounded-xl bg-white border border-[#B88928]/25 py-2 px-1 flex flex-col items-center justify-center shadow-2xs"
                        >
                          <span
                            key={`${unit.en}-${formatted}`}
                            className="countdown-digit-tick font-en-serif text-2xl sm:text-3xl font-semibold tabular-nums tracking-tight gold-gradient-text"
                          >
                            {formatted}
                          </span>
                          <span className="font-khmer-body text-xs font-medium text-[#5C4414]">
                            {lang === 'km' ? unit.km : unit.en}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-3.5 flex justify-center">
                  <a
                    href={calendarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-lg bg-foil text-white font-khmer-body font-medium text-xs sm:text-sm shadow-foil hover:brightness-105 transition-all"
                  >
                    <Calendar className="size-3.5" />
                    <span>
                      {lang === 'km' ? 'កត់ទុកក្នុងប្រតិទិន' : 'Add to Calendar'}
                    </span>
                  </a>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* 3. COUPLE PHOTO GALLERY (#gallery) */}
        <section id="gallery" className="py-4">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.25 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="px-4 text-center mb-3"
          >
            <h2 className="font-khmer-title text-lg sm:text-2xl gold-gradient-text">
              {lang === 'km' ? 'កម្រងរូបភាពអនុស្សាវរីយ៍' : 'Pre-Wedding Portrait Gallery'}
            </h2>
            <KhmerSectionDivider className="w-36 h-5 mx-auto mt-1" />
          </motion.div>

          {/* 4-Row Continuous Horizontal Sliding Photo Marquee (No Static Grid Below) */}
          <div className="space-y-2.5">
            {[0, 1, 2, 3].map((rowIndex) => {
              const offset = (rowIndex * 3) % Math.max(galleryList.length, 1);
              const rotatedPhotos = [
                ...galleryList.slice(offset),
                ...galleryList.slice(0, offset),
              ].map((photo, i) => ({
                photo,
                originalIndex: (offset + i) % galleryList.length,
              }));
              const isReverseRow = rowIndex % 2 === 1;

              return (
                <div
                  key={`gallery-marquee-row-${rowIndex}`}
                  className="photo-marquee relative overflow-clip py-0.5"
                >
                  <div
                    className={
                      isReverseRow ? 'photo-marquee-track-rtl' : 'photo-marquee-track'
                    }
                  >
                    <ul className="flex">
                      {rotatedPhotos.map(({ photo, originalIndex }, idx) => (
                        <li
                          key={`marquee-row-${rowIndex}-a-${photo.id || idx}`}
                          className="mr-2.5 w-[44vw] sm:w-[13rem] max-w-[13rem] shrink-0"
                        >
                          <button
                            type="button"
                            onClick={() => openLightboxAt(originalIndex)}
                            aria-label={`Open gallery photo ${originalIndex + 1}`}
                            className="block w-full overflow-clip rounded-xl aspect-[4/5] border border-[#B88928]/35 shadow-sm group cursor-pointer bg-[#EFE6D5]"
                          >
                            <ResilientImage
                              src={photo.url}
                              alt={photo.captionKm}
                              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                            />
                          </button>
                        </li>
                      ))}
                    </ul>
                    <ul className="flex" aria-hidden="true">
                      {rotatedPhotos.map(({ photo, originalIndex }, idx) => (
                        <li
                          key={`marquee-row-${rowIndex}-b-${photo.id || idx}`}
                          className="mr-2.5 w-[44vw] sm:w-[13rem] max-w-[13rem] shrink-0"
                        >
                          <button
                            type="button"
                            tabIndex={-1}
                            onClick={() => openLightboxAt(originalIndex)}
                            className="block w-full overflow-clip rounded-xl aspect-[4/5] border border-[#B88928]/35 shadow-sm group cursor-pointer bg-[#EFE6D5]"
                          >
                            <ResilientImage
                              src={photo.url}
                              alt=""
                              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                            />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Full-Screen Interactive Lightbox Modal with Zoom, Pinch, Pan & Swipe */}
          {lightboxIndex !== null && galleryList[lightboxIndex] && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Photo gallery lightbox"
              onClick={closeLightbox}
              className="fixed inset-0 z-50 bg-[#140F0A]/95 backdrop-blur-md flex flex-col justify-between select-none touch-none"
            >
              {/* Top Control Bar: Counter + Zoom In / Out / Reset + Close */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative z-20 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/70 to-transparent"
              >
                <div className="flex items-center gap-2 text-[#FAF6F0]">
                  <span className="font-en-serif italic text-sm sm:text-base text-[#E6CFA0] font-semibold">
                    {lightboxIndex + 1} / {galleryList.length}
                  </span>
                  <span className="text-xs text-[#E6CFA0]/75 hidden sm:inline font-khmer-body">
                    · អូសឆ្វេង-ស្ដាំដើម្បីប្ដូររូប ឬ ចុចពីរដងដើម្បីពង្រីក
                  </span>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    aria-label="Zoom out"
                    disabled={lightboxZoom <= 1}
                    onClick={() => adjustZoom(-0.5)}
                    className="flex size-9 sm:size-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-[#FAF6F0] disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    <ZoomOut className="size-4 sm:size-5" />
                  </button>

                  <button
                    type="button"
                    aria-label="Reset zoom"
                    onClick={resetLightboxTransform}
                    className="px-2.5 h-9 sm:h-10 flex items-center justify-center gap-1 rounded-full bg-white/15 hover:bg-white/25 text-xs font-medium text-[#E6CFA0] transition-colors cursor-pointer"
                  >
                    <span>{Math.round(lightboxZoom * 100)}%</span>
                    {lightboxZoom > 1 && <RotateCcw className="size-3.5" />}
                  </button>

                  <button
                    type="button"
                    aria-label="Zoom in"
                    disabled={lightboxZoom >= 3.5}
                    onClick={() => adjustZoom(0.5)}
                    className="flex size-9 sm:size-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-[#FAF6F0] disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    <ZoomIn className="size-4 sm:size-5" />
                  </button>

                  <button
                    type="button"
                    aria-label="Close gallery"
                    onClick={closeLightbox}
                    className="ml-1 flex size-9 sm:size-10 items-center justify-center rounded-full bg-[#B88928]/80 hover:bg-[#B88928] text-white shadow-md transition-colors cursor-pointer"
                  >
                    <X className="size-5" />
                  </button>
                </div>
              </div>

              {/* Center Interactive Image Viewport (Swipe, Pinch-Zoom, Wheel-Zoom, Drag-Pan) */}
              <div
                onClick={(e) => e.stopPropagation()}
                onDoubleClick={toggleDoubleTapZoom}
                onWheel={(e) => {
                  e.preventDefault();
                  adjustZoom(e.deltaY < 0 ? 0.25 : -0.25);
                }}
                onTouchStart={(e) => {
                  if (e.touches.length === 2) {
                    const dx = e.touches[0].clientX - e.touches[1].clientX;
                    const dy = e.touches[0].clientY - e.touches[1].clientY;
                    gestureRef.current.initialPinchDistance = Math.hypot(dx, dy);
                    gestureRef.current.initialPinchZoom = lightboxZoom;
                    setIsDraggingLightbox(true);
                  } else if (e.touches.length === 1) {
                    const now = Date.now();
                    if (now - gestureRef.current.lastTapTime < 280) {
                      toggleDoubleTapZoom();
                      gestureRef.current.lastTapTime = 0;
                      return;
                    }
                    gestureRef.current.lastTapTime = now;
                    gestureRef.current.startX = e.touches[0].clientX;
                    gestureRef.current.startY = e.touches[0].clientY;
                    gestureRef.current.lastPanX = lightboxPan.x;
                    gestureRef.current.lastPanY = lightboxPan.y;
                    gestureRef.current.isPointerDown = true;
                    setIsDraggingLightbox(true);
                  }
                }}
                onTouchMove={(e) => {
                  if (
                    e.touches.length === 2 &&
                    gestureRef.current.initialPinchDistance !== null
                  ) {
                    const dx = e.touches[0].clientX - e.touches[1].clientX;
                    const dy = e.touches[0].clientY - e.touches[1].clientY;
                    const dist = Math.hypot(dx, dy);
                    const scaleRatio = dist / gestureRef.current.initialPinchDistance;
                    const nextZoom = Math.min(
                      3.5,
                      Math.max(1, Number((gestureRef.current.initialPinchZoom * scaleRatio).toFixed(2)))
                    );
                    setLightboxZoom(nextZoom);
                    if (nextZoom === 1) {
                      setLightboxPan({ x: 0, y: 0 });
                    }
                    return;
                  }

                  if (e.touches.length === 1 && gestureRef.current.isPointerDown) {
                    const dx = e.touches[0].clientX - gestureRef.current.startX;
                    const dy = e.touches[0].clientY - gestureRef.current.startY;
                    if (lightboxZoom > 1) {
                      setLightboxPan({
                        x: gestureRef.current.lastPanX + dx,
                        y: gestureRef.current.lastPanY + dy,
                      });
                    } else {
                      setSwipeOffsetX(dx);
                    }
                  }
                }}
                onTouchEnd={() => {
                  gestureRef.current.initialPinchDistance = null;
                  gestureRef.current.isPointerDown = false;
                  setIsDraggingLightbox(false);

                  if (lightboxZoom === 1) {
                    if (swipeOffsetX < -55) {
                      goNextPhoto();
                    } else if (swipeOffsetX > 55) {
                      goPrevPhoto();
                    } else {
                      setSwipeOffsetX(0);
                    }
                  }
                }}
                onMouseDown={(e) => {
                  gestureRef.current.startX = e.clientX;
                  gestureRef.current.startY = e.clientY;
                  gestureRef.current.lastPanX = lightboxPan.x;
                  gestureRef.current.lastPanY = lightboxPan.y;
                  gestureRef.current.isPointerDown = true;
                  setIsDraggingLightbox(true);
                }}
                onMouseMove={(e) => {
                  if (!gestureRef.current.isPointerDown) return;
                  const dx = e.clientX - gestureRef.current.startX;
                  const dy = e.clientY - gestureRef.current.startY;
                  if (lightboxZoom > 1) {
                    setLightboxPan({
                      x: gestureRef.current.lastPanX + dx,
                      y: gestureRef.current.lastPanY + dy,
                    });
                  } else {
                    setSwipeOffsetX(dx);
                  }
                }}
                onMouseUp={() => {
                  if (!gestureRef.current.isPointerDown) return;
                  gestureRef.current.isPointerDown = false;
                  setIsDraggingLightbox(false);

                  if (lightboxZoom === 1) {
                    if (swipeOffsetX < -60) {
                      goNextPhoto();
                    } else if (swipeOffsetX > 60) {
                      goPrevPhoto();
                    } else {
                      setSwipeOffsetX(0);
                    }
                  }
                }}
                onMouseLeave={() => {
                  if (!gestureRef.current.isPointerDown) return;
                  gestureRef.current.isPointerDown = false;
                  setIsDraggingLightbox(false);
                  setSwipeOffsetX(0);
                }}
                className={`relative flex-1 flex items-center justify-center overflow-hidden px-3 sm:px-14 ${
                  lightboxZoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
                }`}
              >
                {/* Previous Arrow Button */}
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={(e) => {
                    e.stopPropagation();
                    goPrevPhoto();
                  }}
                  className="glass-panel absolute left-3 top-1/2 -translate-y-1/2 z-20 flex size-10 sm:size-11 items-center justify-center rounded-full text-[#2A2118] shadow-lg hover:scale-105 transition-transform cursor-pointer"
                >
                  <ChevronLeft className="size-5" />
                </button>

                {/* Zoomable & Swipeable Image Wrapper */}
                <div
                  style={{
                    transform: `translate3d(${
                      lightboxZoom > 1 ? lightboxPan.x : swipeOffsetX
                    }px, ${lightboxZoom > 1 ? lightboxPan.y : 0}px, 0) scale(${lightboxZoom})`,
                    transition: isDraggingLightbox
                      ? 'none'
                      : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  className="max-w-full max-h-full flex items-center justify-center will-change-transform"
                >
                  <ResilientImage
                    src={galleryList[lightboxIndex].url}
                    alt={galleryList[lightboxIndex].captionKm}
                    className="max-h-[68vh] sm:max-h-[74vh] max-w-[92vw] w-auto rounded-xl border border-[#B88928]/55 shadow-2xl object-contain pointer-events-none select-none"
                  />
                </div>

                {/* Next Arrow Button */}
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={(e) => {
                    e.stopPropagation();
                    goNextPhoto();
                  }}
                  className="glass-panel absolute right-3 top-1/2 -translate-y-1/2 z-20 flex size-10 sm:size-11 items-center justify-center rounded-full text-[#2A2118] shadow-lg hover:scale-105 transition-transform cursor-pointer"
                >
                  <ChevronRight className="size-5" />
                </button>
              </div>

              {/* Bottom Caption & Thumbnail Strip */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative z-20 px-4 pb-4 pt-2 bg-gradient-to-t from-black/80 via-black/50 to-transparent"
              >
                <p className="font-khmer-body text-xs sm:text-sm text-[#FAF6F0] text-center mb-2.5 line-clamp-1">
                  {galleryList[lightboxIndex].captionKm}
                </p>

                <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto py-1 no-scrollbar">
                  {galleryList.map((thumb, idx) => (
                    <button
                      key={`thumb-${thumb.id || idx}`}
                      type="button"
                      onClick={() => openLightboxAt(idx)}
                      className={`relative w-11 h-14 sm:w-12 sm:h-16 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                        idx === lightboxIndex
                          ? 'border-[#E6CFA0] scale-105 shadow-md'
                          : 'border-white/20 opacity-55 hover:opacity-90'
                      }`}
                    >
                      <ResilientImage
                        src={thumb.url}
                        alt=""
                        className="w-full h-full object-cover object-top"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 4. WEDDING CEREMONY SCHEDULE TIMELINE (#schedule) */}
        <section id="schedule" className="px-3.5 py-4">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.15 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-2xl bg-white/90 border border-[#B88928]/30 p-5 sm:p-7 shadow-card"
          >
            <div className="text-center mb-5">
              <h2 className="font-khmer-title text-lg sm:text-2xl gold-gradient-text">
                {lang === 'km'
                  ? 'កម្មវិធីសិរីមង្គលអាពាហ៍ពិពាហ៍'
                  : 'Wedding Ceremony Schedule'}
              </h2>
              <KhmerSectionDivider className="w-36 h-5 mx-auto mt-1.5" />
            </div>

            <div className="relative pl-5 border-l-2 border-[#B88928]/35 space-y-5">
              {settings.schedule.map((item, idx) => (
                <motion.div
                  key={item.id || idx}
                  initial={{ opacity: 0, x: -16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: false, amount: 0.25 }}
                  transition={{
                    duration: 0.5,
                    delay: idx * 0.08,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="relative"
                >
                  <span className="absolute -left-[27px] top-1.5 w-3.5 h-3.5 rounded-full bg-foil border-2 border-[#FAF6F0] shadow-xs" />
                  <p className="font-khmer-body font-bold text-xs sm:text-sm text-[#87522C]">
                    {lang === 'km' ? item.timeKm : item.timeEn}
                  </p>
                  <h3 className="font-khmer-body font-semibold text-sm sm:text-base text-[#2A2118] mt-0.5">
                    {lang === 'km' ? item.titleKm : item.titleEn}
                  </h3>
                  {(item.descriptionKm || item.descriptionEn) && (
                    <p className="font-khmer-body text-xs text-[#6E5626] mt-0.5 leading-relaxed">
                      {lang === 'km'
                        ? item.descriptionKm || item.descriptionEn
                        : item.descriptionEn || item.descriptionKm}
                    </p>
                  )}
                </motion.div>
              ))}
            </div>
          </motion.div>
        </section>

        {/* 5. VENUE & GOOGLE MAPS DIRECTIONS (#venue) */}
        <section id="venue" className="px-3.5 py-4">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.15 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-2xl bg-white/90 border border-[#B88928]/30 p-5 sm:p-7 text-center shadow-card"
          >
            <MapPin className="w-6 h-6 text-[#87522C] mx-auto mb-1.5 animate-bounce" />
            <h2 className="font-khmer-title text-lg sm:text-2xl gold-gradient-text">
              {lang === 'km' ? 'ទីតាំងប្រារព្ធពិធីមង្គលការ' : 'Wedding Venue & Map'}
            </h2>
            <KhmerSectionDivider className="w-36 h-5 mx-auto my-2" />

            {hasVenueConfigured ? (
              <div className="space-y-3">
                {settings.venueNameKm && (
                  <h3 className="font-khmer-title text-base sm:text-lg text-[#2A2118]">
                    {lang === 'km'
                      ? settings.venueNameKm
                      : settings.venueNameEn || settings.venueNameKm}
                  </h3>
                )}
                {(settings.venueAddressKm || settings.venueAddressEn) && (
                  <p className="font-khmer-body text-xs sm:text-sm text-[#4A3B28]">
                    {lang === 'km'
                      ? settings.venueAddressKm || settings.venueAddressEn
                      : settings.venueAddressEn || settings.venueAddressKm}
                  </p>
                )}

                {settings.googleMapsEmbedUrl && (
                  <div className="mt-3 rounded-xl overflow-hidden border border-[#B88928]/30 h-56">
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
                  <div className="pt-1.5">
                    <a
                      href={settings.googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-lg bg-foil text-white font-khmer-body font-medium text-sm shadow-foil hover:brightness-105 transition-all"
                    >
                      <MapPin className="w-4 h-4" />
                      <span>{lang === 'km' ? 'មើលផែនទី' : 'Open in Google Maps'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <p className="font-khmer-body text-xs sm:text-sm text-[#4A3B28] py-2">
                ព័ត៌មានលម្អិតអំពីទីតាំងប្រារព្ធពិធី និងផែនទី Google Maps អាចកំណត់បាននៅក្នុងផ្នែកគ្រប់គ្រង។
              </p>
            )}
          </motion.div>
        </section>

        {/* 6. RSVP CONFIRMATION FORM (#rsvp — Direct Google Sheets Sync) */}
        <section id="rsvp" className="px-3.5 py-4">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.2 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="text-center mb-3.5"
          >
            <h2 className="font-khmer-title text-lg sm:text-2xl gold-gradient-text">
              {lang === 'km' ? 'បញ្ជាក់ការចូលរួម · RSVP' : 'RSVP Confirmation'}
            </h2>
            <p className="font-khmer-body text-xs sm:text-sm text-[#6E5626] mt-0.5">
              {lang === 'km'
                ? 'សូមមេត្តាឆ្លើយតបអំពីការចូលរួមរបស់លោកអ្នក'
                : 'Kindly confirm your attendance'}
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.15 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-2xl bg-white/90 border border-[#B88928]/30 shadow-card p-5 sm:p-6 space-y-4"
          >
            {guestInvitation && (
              <div className="text-center pb-3.5 border-b border-[#B88928]/20">
                <p className="font-khmer-title text-xs sm:text-sm text-[#87522C]">
                  សូមគោរពអញ្ជើញ
                </p>
                <p className="font-khmer-title text-base sm:text-xl text-[#2A2118] mt-0.5">
                  {guestInvitation.khmerName || guestInvitation.englishName}
                </p>
              </div>
            )}

            <form onSubmit={handleSubmitRsvp} className="space-y-4">
              {!guestInvitation && (
                <div className="grid gap-1.5">
                  <label className="text-xs sm:text-sm font-khmer-body font-medium text-[#2A2118]">
                    {lang === 'km' ? 'ឈ្មោះរបស់លោកអ្នក *' : 'Your Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={rsvpGuestName}
                    onChange={(e) => setRsvpGuestName(e.target.value)}
                    placeholder={
                      lang === 'km' ? 'សូមសរសេរឈ្មោះរបស់លោកអ្នក...' : 'Enter your full name...'
                    }
                    className="min-h-11 w-full rounded-xl border border-[#B88928]/35 bg-[#FAF6F0] px-3.5 py-2 text-sm font-khmer-body text-[#2A2118] outline-none focus:ring-2 focus:ring-[#87522C]"
                  />
                </div>
              )}

              {/* Attendance Choice */}
              <div className="grid gap-1.5">
                <label className="text-xs sm:text-sm font-khmer-body font-medium text-[#2A2118]">
                  {lang === 'km' ? 'តើលោកអ្នកនឹងអញ្ជើញចូលរួមទេ? *' : 'Will you attend? *'}
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRsvpStatusChoice('Confirmed')}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-khmer-body transition-all cursor-pointer ${
                      rsvpStatusChoice === 'Confirmed'
                        ? 'bg-foil text-white border-transparent shadow-foil font-semibold'
                        : 'border-[#B88928]/35 bg-[#FAF6F0] text-[#2A2118] hover:bg-[#EFE6D5]'
                    }`}
                  >
                    <CheckCircle2 className="size-4 shrink-0" />
                    <span>{lang === 'km' ? 'ចូលរួម' : 'Yes, Attending'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRsvpStatusChoice('Declined')}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-khmer-body transition-all cursor-pointer ${
                      rsvpStatusChoice === 'Declined'
                        ? 'bg-[#7A2E2E] text-white border-transparent shadow-sm font-semibold'
                        : 'border-[#B88928]/35 bg-[#FAF6F0] text-[#2A2118] hover:bg-[#EFE6D5]'
                    }`}
                  >
                    <XCircle className="size-4 shrink-0" />
                    <span>{lang === 'km' ? 'មិនបានចូលរួម' : 'Unable to Attend'}</span>
                  </button>
                </div>
              </div>

              {/* Attendee Count */}
              {rsvpStatusChoice === 'Confirmed' && (
                <div className="grid gap-1.5">
                  <label className="flex items-center gap-1.5 text-xs sm:text-sm font-khmer-body font-medium text-[#2A2118]">
                    <Users className="size-4 text-[#87522C]" />
                    <span>{lang === 'km' ? 'ចំនួនអ្នកចូលរួម' : 'Number of Attendees'}</span>
                  </label>
                  <select
                    value={rsvpAttendees}
                    onChange={(e) => setRsvpAttendees(Number(e.target.value))}
                    className="min-h-11 w-full rounded-xl border border-[#B88928]/35 bg-[#FAF6F0] px-3.5 py-2 text-sm font-khmer-body text-[#2A2118] outline-none focus:ring-2 focus:ring-[#87522C]"
                  >
                    {Array.from({ length: maxAttendeeOptions }, (_, i) => i + 1).map((num) => (
                      <option key={num} value={num}>
                        {lang === 'km' ? `${num} នាក់` : `${num} ${num === 1 ? 'Person' : 'People'}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Optional Note */}
              <div className="grid gap-1.5">
                <label className="text-xs sm:text-sm font-khmer-body font-medium text-[#2A2118]">
                  {lang === 'km' ? 'សារបន្ថែម' : 'Note (optional)'}
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={rsvpMessage}
                  onChange={(e) => setRsvpMessage(e.target.value)}
                  placeholder={lang === 'km' ? 'សរសេរសារខ្លីៗ...' : 'Optional message...'}
                  className="min-h-[72px] w-full rounded-xl border border-[#B88928]/35 bg-[#FAF6F0] px-3.5 py-2 text-sm font-khmer-body text-[#2A2118] outline-none focus:ring-2 focus:ring-[#87522C]"
                />
              </div>

              {rsvpFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-khmer-body ${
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
                className="inline-flex h-11 sm:h-12 w-full items-center justify-center gap-2 rounded-xl bg-foil px-6 text-sm sm:text-base font-khmer-body font-medium text-white shadow-foil hover:brightness-105 transition-all cursor-pointer disabled:opacity-50"
              >
                <Send className="size-4" />
                <span>
                  {rsvpSubmitting
                    ? 'កំពុងរក្សាទុក...'
                    : guestInvitation?.existingRsvp
                    ? 'ធ្វើបច្ចុប្បន្នភាពការឆ្លើយតប'
                    : 'ផ្ញើការឆ្លើយតប'}
                </span>
              </button>
            </form>
          </motion.div>
        </section>

        {/* 7. WEDDING WISHES / GUESTBOOK (#wishes) */}
        <section id="wishes" className="py-4">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.2 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="px-4 text-center mb-4"
          >
            <h2 className="font-khmer-title text-lg sm:text-2xl gold-gradient-text">
              {lang === 'km' ? 'សារជូនពរ' : 'Wedding Wishes'}
            </h2>
            <p className="font-khmer-body text-xs sm:text-sm text-[#6E5626] mt-0.5">
              {lang === 'km'
                ? 'ចែករំលែកក្ដីស្រឡាញ់ និងពាក្យជូនពរដល់គូស្វាមីភរិយាថ្មី'
                : 'Share your love and best wishes for the couple'}
            </p>
          </motion.div>

          {/* Continuous Scrolling Wishes Marquee Ticker */}
          {wishes.length > 0 && (
            <div className="wishes-marquee relative overflow-clip border-y border-[#2A2118]/[0.08] bg-white/60 py-3 mb-5">
              <div className="wishes-marquee-track">
                {[0, 1].map((cloneIdx) => (
                  <div
                    key={cloneIdx}
                    aria-hidden={cloneIdx === 1}
                    className="flex shrink-0 items-center"
                  >
                    {wishes.map((w) => (
                      <span
                        key={`${cloneIdx}-${w.wishId}`}
                        className="inline-flex shrink-0 items-baseline gap-2 px-5 text-xs sm:text-sm"
                      >
                        <span
                          aria-hidden="true"
                          className="font-en-serif text-xl leading-none text-[#87522C]/45 select-none"
                        >
                          &ldquo;
                        </span>
                        <span className="font-khmer-body text-[#2A2118]/90 max-w-xs">
                          {w.message}
                        </span>
                        <span className="font-khmer-body text-xs text-[#87522C] font-semibold">
                          — {w.guestName}
                        </span>
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Wish Form Card */}
          <div className="px-3.5">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: false, amount: 0.15 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-2xl bg-white/90 border border-[#B88928]/30 shadow-card p-5 sm:p-6"
            >
              <form onSubmit={handleSubmitWish} className="space-y-4">
                <div className="grid gap-1.5">
                  <label className="text-xs sm:text-sm font-khmer-body font-medium text-[#2A2118]">
                    {lang === 'km' ? 'សរសេរឈ្មោះ *' : 'Your Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={wishName}
                    onChange={(e) => setWishName(e.target.value)}
                    placeholder={
                      lang === 'km' ? 'សរសេរឈ្មោះរបស់អ្នក...' : 'Enter your name...'
                    }
                    className="min-h-11 w-full rounded-xl border border-[#B88928]/35 bg-[#FAF6F0] px-3.5 py-2 text-sm font-khmer-body text-[#2A2118] outline-none focus:ring-2 focus:ring-[#87522C]"
                  />
                </div>

                <div className="grid gap-1.5">
                  <label className="text-xs sm:text-sm font-khmer-body font-medium text-[#2A2118]">
                    {lang === 'km' ? 'សរសេរសារជូនពរ *' : 'Your Wedding Wish *'}
                  </label>
                  <textarea
                    rows={3}
                    required
                    maxLength={1000}
                    value={wishMessage}
                    onChange={(e) => setWishMessage(e.target.value)}
                    placeholder={
                      lang === 'km'
                        ? 'សូមសរសេរសារជូនពររបស់អ្នក...'
                        : 'Write your heartfelt blessing...'
                    }
                    className="min-h-[84px] w-full rounded-xl border border-[#B88928]/35 bg-[#FAF6F0] px-3.5 py-2 text-sm font-khmer-body text-[#2A2118] outline-none focus:ring-2 focus:ring-[#87522C]"
                  />
                </div>

                {wishFeedback && (
                  <div
                    className={`p-3 rounded-xl text-xs font-khmer-body ${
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
                  className="inline-flex h-11 sm:h-12 w-full items-center justify-center gap-2 rounded-xl bg-foil px-6 text-sm sm:text-base font-khmer-body font-medium text-white shadow-foil hover:brightness-105 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="size-4" />
                  <span>
                    {wishSubmitting
                      ? 'កំពុងផ្ញើសារ...'
                      : lang === 'km'
                      ? 'ផ្ញើសារជូនពរ'
                      : 'Send Wish'}
                  </span>
                </button>
              </form>
            </motion.div>

            {/* Approved Wishes Cards */}
            <div className="mt-4 space-y-2.5 max-h-[460px] overflow-y-auto pr-0.5">
              {wishes.map((w) => (
                <div
                  key={w.wishId}
                  className="rounded-xl bg-white/90 border border-[#B88928]/20 px-3.5 py-3 shadow-2xs"
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#87522C]/12 font-khmer-title text-xs text-[#87522C]"
                    >
                      {getInitialChar(w.guestName)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-[#2A2118] font-khmer-body break-words">
                          {w.guestName}
                        </span>
                        <span className="shrink-0 text-[11px] text-[#7A6B58] tabular-nums">
                          {new Date(w.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap break-words text-xs sm:text-sm leading-relaxed text-[#2A2118]/90 font-khmer-body">
                        {w.message}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 8. FOOTER WITH COUPLE NAMES */}
        <footer className="mt-6 border-t border-[#B88928]/25 pt-6 pb-4 px-4 text-center">
          <div className="animate-crest-float inline-block">
            <KhmerRoyalCrest className="w-14 h-14 mx-auto mb-1.5" />
          </div>
          <p className="font-khmer-title text-base sm:text-xl gold-gradient-text">
            {settings.groomNameKm} &amp; {settings.brideNameKm}
          </p>
          <p className="font-en-display text-xs tracking-[0.2em] text-[#5C4414] font-semibold mt-0.5">
            {settings.coupleNameEn}
          </p>
          <p className="text-xs text-[#6E5626] font-khmer-body mt-1">
            {settings.weddingDateDisplayKm} · {settings.weddingTimeDisplayKm}
          </p>
        </footer>
      </main>
    </div>
  );
}
