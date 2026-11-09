import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MailOpen, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { PublicGuestInvitation, WeddingSettings } from '../types/wedding.ts';
import { weddingAudio } from '../utils/weddingAudio.ts';
import { KhmerRoyalCrest } from './KhmerOrnaments.tsx';

interface EnvelopeOpeningProps {
  settings: WeddingSettings;
  guestInvitation: PublicGuestInvitation | null;
  isOpen: boolean;
  onOpenInvitation: (startMusic: boolean) => void;
}

/**
 * Botanical & Pavilion side artwork + Traditional Khmer Couple under Ceremonial Umbrella SVG
 * modeled directly on the uploaded physical "Save our Date" envelope (/assets/aistudio/photo_2026-11-09_08-13-36_2b83ccd5.jpg)
 */
function KhmerCoupleUmbrellaIllustration({ className = 'w-28 h-36' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 230"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Traditional Khmer Ceremonial Umbrella (ឆ័ត្រមង្គល) */}
      <path
        d="M95 22L36 52H154L95 22Z"
        fill="#E5E2D7"
        stroke="#4A4A42"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M95 12V22" stroke="#4A4A42" strokeWidth="2" strokeLinecap="round" />
      <path d="M42 52C65 47 125 47 148 52" stroke="#6E7065" strokeWidth="1.2" />
      <line x1="95" y1="52" x2="95" y2="128" stroke="#4A4A42" strokeWidth="1.8" />

      {/* Groom (Right) in Traditional Khmer White/Cream Raj Pattern Jacket & Olive-Gray Sampot */}
      <circle cx="122" cy="78" r="12" fill="#F2E5D5" stroke="#3A3832" strokeWidth="1.5" />
      {/* Groom Hair */}
      <path
        d="M110 75C110 66 134 66 134 75C130 70 114 70 110 75Z"
        fill="#2C2A26"
      />
      {/* Groom Jacket */}
      <path
        d="M104 95C108 91 136 91 140 95L144 140H102L104 95Z"
        fill="#F4F2EC"
        stroke="#3A3832"
        strokeWidth="1.5"
      />
      {/* Groom Arm holding Umbrella */}
      <path
        d="M104 100L95 112L95 96"
        stroke="#3A3832"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Groom Belt / Sash */}
      <rect x="105" y="132" width="35" height="7" rx="2" fill="#5A5D52" stroke="#3A3832" strokeWidth="1.2" />
      {/* Groom Sampot Chang Kben */}
      <path
        d="M106 139H139L136 198H124L122 162L119 198H108L106 139Z"
        fill="#6E7364"
        stroke="#3A3832"
        strokeWidth="1.5"
      />

      {/* Bride (Left) in Sage-Olive Sbai & Traditional Silk Skirt holding Jasmine Garland */}
      <circle cx="68" cy="86" r="11.5" fill="#F2E5D5" stroke="#3A3832" strokeWidth="1.5" />
      {/* Bride Hair */}
      <path
        d="M56 86C56 72 80 72 80 86C82 96 81 108 78 114H58C55 108 54 96 56 86Z"
        fill="#2C2A26"
      />
      {/* Bride Sbai Shawl */}
      <path
        d="M54 102C60 98 78 98 83 104L88 145H50L54 102Z"
        fill="#8A947E"
        stroke="#3A3832"
        strokeWidth="1.5"
      />
      {/* Bride Skirt (Sampot Hol) */}
      <path
        d="M53 142H85L87 204H51L53 142Z"
        fill="#6B7560"
        stroke="#3A3832"
        strokeWidth="1.5"
      />
      {/* Jasmine Garland in Bride's Hands */}
      <circle cx="63" cy="146" r="5" fill="#FAF8F2" stroke="#8B6514" strokeWidth="1.2" />
      <path d="M61 151V168M65 151V168" stroke="#FAF8F2" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Embossed Antique Bronze-Gold Wax Seal with Botanical Leaf Sprig
 */
function BotanicalWaxSeal({ isBreaking }: { isBreaking: boolean }) {
  return (
    <motion.div
      animate={
        isBreaking
          ? { scale: 1.18, opacity: 0, y: 18, rotate: 12 }
          : { scale: [1, 1.03, 1], opacity: 1, y: 0, rotate: 0 }
      }
      transition={
        isBreaking
          ? { duration: 0.42, ease: 'easeInOut' }
          : { duration: 3, repeat: Infinity, ease: 'easeInOut' }
      }
      className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center select-none"
    >
      <svg viewBox="0 0 140 140" className="w-full h-full drop-shadow-xl">
        <defs>
          <radialGradient id="waxGoldGrad" cx="38%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#B89B5E" />
            <stop offset="45%" stopColor="#7A6030" />
            <stop offset="80%" stopColor="#4F3C1B" />
            <stop offset="100%" stopColor="#36270F" />
          </radialGradient>
          <linearGradient id="waxRimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D4B875" />
            <stop offset="50%" stopColor="#6D5324" />
            <stop offset="100%" stopColor="#3B2B10" />
          </linearGradient>
        </defs>
        {/* Organic wavy wax outer rim */}
        <path
          d="M70 6C82 6 91 12 102 17C113 22 124 29 129 40C134 51 133 63 133 75C133 87 132 100 124 110C116 120 104 125 92 129C80 133 68 135 55 131C42 127 29 122 21 112C13 102 9 89 8 76C7 63 10 50 16 39C22 28 33 21 44 15C55 9 60 6 70 6Z"
          fill="url(#waxGoldGrad)"
          stroke="url(#waxRimGrad)"
          strokeWidth="2.5"
        />
        {/* Inner stamped recess ring */}
        <circle
          cx="70"
          cy="70"
          r="44"
          fill="none"
          stroke="#C8AA68"
          strokeOpacity="0.55"
          strokeWidth="1.8"
        />
        <circle
          cx="70"
          cy="70"
          r="40"
          fill="none"
          stroke="#2A1E0B"
          strokeOpacity="0.65"
          strokeWidth="1.2"
        />
        {/* Embossed Botanical Leaf Sprig (matching physical wax seal) */}
        <path
          d="M52 94C62 80 74 64 86 44"
          stroke="#C9AC6A"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M62 78C54 72 52 63 58 58C64 62 65 71 62 78Z"
          fill="#B69652"
          stroke="#E0C686"
          strokeWidth="0.9"
        />
        <path
          d="M71 66C64 59 63 50 70 46C75 51 75 60 71 66Z"
          fill="#B69652"
          stroke="#E0C686"
          strokeWidth="0.9"
        />
        <path
          d="M66 82C75 80 83 74 84 66C76 66 69 73 66 82Z"
          fill="#B69652"
          stroke="#E0C686"
          strokeWidth="0.9"
        />
        <path
          d="M76 69C85 67 91 61 92 53C84 54 78 60 76 69Z"
          fill="#B69652"
          stroke="#E0C686"
          strokeWidth="0.9"
        />
      </svg>
    </motion.div>
  );
}

export function EnvelopeOpening({
  settings,
  guestInvitation,
  isOpen,
  onOpenInvitation,
}: EnvelopeOpeningProps) {
  // 0 = closed, 1 = flap opening, 2 = inner card rising out, 3 = complete
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [playMusicOnOpen, setPlayMusicOnOpen] = useState(true);

  const handleOpenClick = () => {
    if (stage !== 0) return;

    // 1. Start music immediately on click gesture ("ពេល បើក ទៅ លឺតែម្ថង")
    if (playMusicOnOpen) {
      weddingAudio.play();
    }

    // 2. Stage 1: Break wax seal & flip 3D "Save our Date" triangular top flap open
    setStage(1);

    // 3. Stage 2: Slide the inner wedding card upward out of the envelope
    window.setTimeout(() => {
      setStage(2);
    }, 550);

    // 4. Reveal full website & trigger automatic smooth scroll down ("ពេលចុចបើក auto អូសចុះក្រោម")
    window.setTimeout(() => {
      onOpenInvitation(playMusicOnOpen);
    }, 1850);
  };

  return (
    <AnimatePresence>
      {!isOpen && (
        <motion.div
          key="envelope-3d-overlay"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: 1.04,
            transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] },
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#E8E2D5] px-3 py-4 sm:p-6 overflow-y-auto select-none"
        >
          {/* Subtle blurred real physical envelope texture in background */}
          <div
            className="pointer-events-none absolute inset-0 opacity-20 bg-cover bg-center blur-md"
            style={{
              backgroundImage: `url('/assets/aistudio/photo_2026-11-09_08-13-36_2b83ccd5.jpg')`,
            }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(251, 248, 241, 0.55) 0%, rgba(218, 210, 194, 0.92) 100%)',
            }}
          />

          {/* Top Kicker Header */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative z-20 text-center mb-3 sm:mb-5"
          >
            <p className="font-khmer-title text-base sm:text-xl text-[#7A5813]">
              {settings.invitationTitleKm || 'សិរីមង្គលអាពាហ៍ពិពាហ៍'} · {settings.groomNameKm} &amp;{' '}
              {settings.brideNameKm}
            </p>
            <p className="font-en-display text-[11px] sm:text-xs tracking-[0.25em] text-[#5C4414] uppercase mt-0.5">
              {settings.coupleNameEn} · {settings.weddingDateDisplayEn}
            </p>
          </motion.div>

          {/* 3D Interactive Physical Envelope Container */}
          <div
            className="relative z-10 w-full max-w-[680px] aspect-[4/3] sm:aspect-[16/11] mx-auto"
            style={{ perspective: '1600px' }}
          >
            {/* ENVELOPE BACK & BOTANICAL GARDEN BODY */}
            <div className="relative w-full h-full rounded-xl bg-[#F4F1E8] shadow-[0_25px_70px_rgba(42,33,24,0.28)] border border-[#C8C0AE] overflow-hidden">
              {/* Soft Botanical Foliage & Classical Garden Pavilion Left/Right Watermark */}
              <svg
                viewBox="0 0 800 550"
                className="pointer-events-none absolute inset-0 w-full h-full opacity-45"
                preserveAspectRatio="xMidYMid slice"
              >
                {/* Left Botanical Tree & Classical Pavilion */}
                <g stroke="#6D7664" fill="none">
                  {/* Left Pavilion */}
                  <path
                    d="M35 280 C55 245, 95 245, 115 280 Z"
                    fill="#D9DDD2"
                    strokeWidth="1.2"
                  />
                  <line x1="45" y1="280" x2="45" y2="355" strokeWidth="2" />
                  <line x1="65" y1="280" x2="65" y2="355" strokeWidth="2" />
                  <line x1="85" y1="280" x2="85" y2="355" strokeWidth="2" />
                  <line x1="105" y1="280" x2="105" y2="355" strokeWidth="2" />
                  {/* Right Pavilion */}
                  <path
                    d="M685 280 C705 245, 745 245, 765 280 Z"
                    fill="#D9DDD2"
                    strokeWidth="1.2"
                  />
                  <line x1="695" y1="280" x2="695" y2="355" strokeWidth="2" />
                  <line x1="715" y1="280" x2="715" y2="355" strokeWidth="2" />
                  <line x1="735" y1="280" x2="735" y2="355" strokeWidth="2" />
                  <line x1="755" y1="280" x2="755" y2="355" strokeWidth="2" />
                </g>
                {/* Bottom Left & Right Botanical Ferns */}
                <g fill="#7F8A73" opacity="0.55">
                  <circle cx="70" cy="490" r="55" fill="#B8C2C8" opacity="0.45" />
                  <circle cx="730" cy="490" r="55" fill="#B8C2C8" opacity="0.45" />
                  <path d="M0 550 Q80 450 180 550 Z" />
                  <path d="M620 550 Q720 450 800 550 Z" />
                  <path d="M0 0 Q120 80 60 220 L0 220 Z" opacity="0.4" />
                  <path d="M800 0 Q680 80 740 220 L800 220 Z" opacity="0.4" />
                </g>
              </svg>

              {/* INNER WEDDING INVITATION CARD (Slides UP out of the envelope pocket in Stage 2!) */}
              <motion.div
                initial={{ y: '18%', scale: 0.92, opacity: 0.4 }}
                animate={
                  stage === 0
                    ? { y: '18%', scale: 0.92, opacity: 0.4 }
                    : stage === 1
                    ? { y: '6%', scale: 0.96, opacity: 0.95 }
                    : { y: '-8%', scale: 1, opacity: 1 }
                }
                transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-x-6 sm:inset-x-14 top-6 bottom-8 z-15 rounded-xl bg-[#FBF8F1] border-2 border-[#B88928]/60 shadow-2xl p-4 sm:p-7 flex flex-col items-center justify-center text-center"
              >
                <KhmerRoyalCrest className="w-14 h-14 sm:w-16 sm:h-16 mx-auto mb-1" />
                <p className="font-khmer-title text-xs sm:text-sm text-[#8B6514]">
                  {settings.invitationTitleKm || 'សិរីមង្គលអាពាហ៍ពិពាហ៍'}
                </p>
                <h2 className="font-khmer-title text-lg sm:text-2xl text-[#2A2118] mt-1">
                  <span className="gold-gradient-text">{settings.groomNameKm}</span>
                  <span className="mx-2 text-[#B88928] font-en-serif italic">&amp;</span>
                  <span className="gold-gradient-text">{settings.brideNameKm}</span>
                </h2>
                <p className="font-en-display text-xs sm:text-sm tracking-[0.18em] text-[#5C4414] font-semibold mt-0.5">
                  {settings.coupleNameEn}
                </p>
                <p className="font-khmer-body text-xs text-[#6E5626] mt-1.5">
                  {settings.weddingDateDisplayKm} · {settings.weddingTimeDisplayKm}
                </p>

                {guestInvitation && (
                  <div className="mt-2.5 px-4 py-1.5 rounded-md bg-[#F5ECDA] border border-[#B88928]/35">
                    <p className="font-khmer-title text-xs sm:text-sm text-[#2A2118]">
                      សូមគោរពអញ្ជើញ៖ {guestInvitation.khmerName || guestInvitation.englishName}
                    </p>
                  </div>
                )}
              </motion.div>

              {/* ENVELOPE LEFT & RIGHT DIAGONAL POCKET FLAPS */}
              <div
                className="pointer-events-none absolute inset-0 z-20"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(235,231,220,0.95) 0%, rgba(244,241,232,0.85) 50%, rgba(230,225,212,0.95) 100%)',
                  clipPath: 'polygon(0 0, 48% 54%, 0 100%)',
                  boxShadow: 'inset -2px 0 8px rgba(0,0,0,0.08)',
                }}
              />
              <div
                className="pointer-events-none absolute inset-0 z-20"
                style={{
                  background:
                    'linear-gradient(225deg, rgba(235,231,220,0.95) 0%, rgba(244,241,232,0.85) 50%, rgba(230,225,212,0.95) 100%)',
                  clipPath: 'polygon(100% 0, 52% 54%, 100% 100%)',
                  boxShadow: 'inset 2px 0 8px rgba(0,0,0,0.08)',
                }}
              />

              {/* ENVELOPE BOTTOM POCKET FLAP */}
              <div
                className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-end items-center pb-3 sm:pb-4"
                style={{
                  background:
                    'linear-gradient(to top, #EFECE2 0%, #F5F2E9 75%, #FAF8F2 100%)',
                  clipPath: 'polygon(0 100%, 38% 52%, 62% 52%, 100% 100%)',
                  borderTop: '1px solid rgba(184,137,40,0.2)',
                }}
              />

              {/* Traditional Khmer Couple Under Umbrella Illustration (Bottom Right, matching physical envelope) */}
              <div className="pointer-events-none absolute right-5 sm:right-10 bottom-2 sm:bottom-3 z-25">
                <KhmerCoupleUmbrellaIllustration className="w-24 h-32 sm:w-36 sm:h-44" />
              </div>

              {/* Embossed Gold Foil Couple Insignia at Bottom Center (matching physical envelope bottom gold foil stamp) */}
              <div className="pointer-events-none absolute inset-x-0 bottom-2.5 sm:bottom-4 z-25 text-center">
                <p className="font-khmer-title text-xs sm:text-base gold-gradient-text drop-shadow-2xs tracking-wide">
                  {settings.groomNameKm} &amp; {settings.brideNameKm} — 04.12.2026
                </p>
                {guestInvitation && (
                  <p className="font-khmer-body text-[11px] sm:text-xs text-[#5C4414] font-semibold mt-0.5">
                    ភ្ញៀវកិត្តិយស៖ {guestInvitation.khmerName || guestInvitation.englishName}
                  </p>
                )}
              </div>

              {/* 3D TRIANGULAR TOP FLAP ("Save our Date" in Gold Foil Calligraphy) */}
              <motion.div
                initial={{ rotateX: 0 }}
                animate={
                  stage >= 1
                    ? { rotateX: 175, opacity: 0.15 }
                    : { rotateX: 0, opacity: 1 }
                }
                transition={{ duration: 0.8, ease: [0.4, 0, 0.2, 1] }}
                style={{
                  transformOrigin: 'top center',
                  transformStyle: 'preserve-3d',
                   zIndex: stage >= 2 ? 10 : 30,
                }}
                onClick={handleOpenClick}
                className="absolute inset-x-0 top-0 h-[66%] cursor-pointer"
              >
                {/* Triangular Flap Surface with Soft Rounded Tip */}
                <div
                  className="w-full h-full relative flex flex-col items-center pt-5 sm:pt-8"
                  style={{
                    background:
                      'linear-gradient(180deg, #ECE8DC 0%, #F6F3EB 45%, #F2EFE6 100%)',
                    clipPath: 'polygon(0 0, 100% 0, 53% 96%, 50% 100%, 47% 96%)',
                    filter: 'drop-shadow(0px 14px 16px rgba(28, 22, 14, 0.35))',
                  }}
                >
                  {/* Delicate Vintage Lace Trim along top edge */}
                  <div
                    className="w-2/3 h-3 border-b border-dashed border-[#8B8678]/45 mb-2 sm:mb-3"
                    aria-hidden="true"
                  />

                  {/* Gold Foil Speckles */}
                  <div
                    className="pointer-events-none absolute inset-x-16 top-4 h-24 opacity-45"
                    style={{
                      backgroundImage:
                        'radial-gradient(#B88928 1px, transparent 1px), radial-gradient(#8B6514 1px, transparent 1px)',
                      backgroundSize: '22px 22px',
                      backgroundPosition: '0 0, 11px 11px',
                    }}
                  />

                  {/* Gold Foil Script Calligraphy: "Save our Date" */}
                  <div className="relative text-center select-none leading-none mt-1 sm:mt-2">
                    <span
                      className="block text-4xl sm:text-6xl gold-gradient-text drop-shadow-xs"
                      style={{ fontFamily: "'Great Vibes', 'Pinyon Script', cursive" }}
                    >
                      Save
                    </span>
                    <span
                      className="block text-2xl sm:text-4xl gold-gradient-text -mt-2 sm:-mt-3"
                      style={{ fontFamily: "'Great Vibes', 'Pinyon Script', cursive" }}
                    >
                      our
                    </span>
                    <span
                      className="block text-4xl sm:text-6xl gold-gradient-text -mt-1 sm:-mt-2"
                      style={{ fontFamily: "'Great Vibes', 'Pinyon Script', cursive" }}
                    >
                      Date
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* BRONZE-GOLD BOTANICAL WAX SEAL AT THE FLAP VERTEX */}
              <div
                onClick={handleOpenClick}
                className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 z-35 cursor-pointer group"
                title="ចុចដើម្បីបើកសំបុត្រអញ្ជើញ / Click to unseal and open invitation"
              >
                <BotanicalWaxSeal isBreaking={stage >= 1} />
              </div>
            </div>
          </div>

          {/* Sarserei-Style Cover Salutation & Breathing Open Button Below Envelope */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative z-30 mt-4 sm:mt-5 flex flex-col items-center gap-3 text-center"
          >
            {/* Cover Salutation ("សូមគោរពអញ្ជើញ / You're Invited") */}
            <div className="flex flex-col items-center gap-0.5 text-center text-[#87522c] drop-shadow-2xs max-w-sm">
              <p className="font-khmer-title text-base sm:text-lg leading-[1.8]">
                សូមគោរពអញ្ជើញ
              </p>
              <p className="font-en-serif text-xs sm:text-sm uppercase tracking-[0.18em] text-[#6E5626]">
                You&rsquo;re Invited
              </p>
              <p className="font-khmer-title text-lg sm:text-xl tracking-wide text-[#2A2118] mt-0.5">
                {guestInvitation
                  ? guestInvitation.khmerName || guestInvitation.englishName
                  : 'ភ្ញៀវកិត្តិយស · Honored Guest'}
              </p>
            </div>

            <div className={stage === 0 ? 'cover-open-breathe' : ''}>
              <button
                type="button"
                onClick={handleOpenClick}
                disabled={stage !== 0}
                className="group inline-flex items-center justify-center gap-3 px-8 py-3.5 rounded-full bg-foil text-[#FFFDF9] font-khmer-body font-semibold text-base sm:text-lg shadow-foil hover:brightness-105 active:scale-[0.99] transition-all duration-150 cursor-pointer whitespace-nowrap border border-[#E6CFA0]/40"
              >
                <MailOpen className="w-5 h-5 shrink-0 transition-transform group-hover:-translate-y-0.5" />
                <span>
                  {stage === 0
                    ? 'បើកលិខិតអញ្ជើញ · Open Invitation'
                    : 'កំពុងបើកសំបុត្រអញ្ជើញ...'}
                </span>
                <Sparkles className="w-4 h-4 shrink-0 opacity-85" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPlayMusicOnOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 text-xs text-[#5C4414] hover:text-[#2A2118] transition-colors py-1 px-2 cursor-pointer"
            >
              {playMusicOnOpen ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#8B6514]" />
                  <span>បើកភ្លេង និងអូសមើលលិខិតដោយស្វ័យប្រវត្តិ · Auto-play song &amp; auto-scroll</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-[#7A6B58]" />
                  <span>បិទសំឡេងភ្លេង · Open without music</span>
                </>
              )}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
