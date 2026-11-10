import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MailOpen, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { PublicGuestInvitation, WeddingSettings } from '../types/wedding.ts';
import { weddingAudio } from '../utils/weddingAudio.ts';
import {
  KhmerCornerOrnament,
  KhmerRoyalCrest,
  KhmerSectionDivider,
  ResilientImage,
} from './KhmerOrnaments.tsx';

interface EnvelopeOpeningProps {
  settings: WeddingSettings;
  guestInvitation: PublicGuestInvitation | null;
  isOpen: boolean;
  onOpenInvitation: (startMusic: boolean) => void;
}

/**
 * Embossed 24K Royal Khmer Gold Wax Seal with Monogram (ស & ផ / S & P)
 */
function RoyalKhmerWaxSeal({ isBreaking }: { isBreaking: boolean }) {
  return (
    <motion.div
      animate={
        isBreaking
          ? { scale: 1.22, opacity: 0, y: 14, rotate: 10 }
          : { scale: [1, 1.04, 1], opacity: 1, y: 0, rotate: 0 }
      }
      transition={
        isBreaking
          ? { duration: 0.45, ease: 'easeInOut' }
          : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
      }
      className="relative w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center select-none"
    >
      {/* Soft Golden Halo */}
      <div className="pointer-events-none absolute inset-1 rounded-full bg-[#C89B3C]/30 blur-md" />

      <svg viewBox="0 0 140 140" className="relative w-full h-full drop-shadow-[0_10px_18px_rgba(42,30,11,0.38)]">
        <defs>
          <radialGradient id="royalWaxGoldGrad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#F2DC9B" />
            <stop offset="35%" stopColor="#C89B3C" />
            <stop offset="75%" stopColor="#8C6218" />
            <stop offset="100%" stopColor="#52370A" />
          </radialGradient>
          <linearGradient id="royalWaxRimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FAE8B4" />
            <stop offset="50%" stopColor="#B88928" />
            <stop offset="100%" stopColor="#5A3D0C" />
          </linearGradient>
        </defs>

        {/* Organic Embossed Wax Outer Rim */}
        <path
          d="M70 6C82 6 92 11 103 17C114 23 124 30 129 41C134 52 134 64 133 76C132 88 130 100 122 110C114 120 103 126 91 130C79 134 67 135 54 131C41 127 29 121 21 111C13 101 8 88 7 75C6 62 10 49 16 38C22 27 33 20 44 14C55 8 60 6 70 6Z"
          fill="url(#royalWaxGoldGrad)"
          stroke="url(#royalWaxRimGrad)"
          strokeWidth="2.5"
        />

        {/* Inner Engraved Rings */}
        <circle
          cx="70"
          cy="70"
          r="48"
          fill="none"
          stroke="#FFF3CE"
          strokeOpacity="0.6"
          strokeWidth="1.4"
          strokeDasharray="3 2.5"
        />
        <circle
          cx="70"
          cy="70"
          r="43"
          fill="rgba(74, 49, 10, 0.28)"
          stroke="#4A310A"
          strokeOpacity="0.65"
          strokeWidth="1.4"
        />

        {/* Top Crown / Kbach Lotus Accent */}
        <path
          d="M70 31L75 41L82 37L79 46H61L58 37L65 41L70 31Z"
          fill="#FAE8B4"
          opacity="0.9"
        />

        {/* Couple Monogram */}
        <text
          x="70"
          y="74"
          textAnchor="middle"
          fill="#FFF8E7"
          fontFamily="Moul, serif"
          fontSize="16"
        >
          ស &amp; ផ
        </text>
        <text
          x="70"
          y="95"
          textAnchor="middle"
          fill="#F5DF9E"
          fontFamily="Cinzel, Cormorant Garamond, serif"
          fontSize="11"
          fontWeight="700"
          letterSpacing="2.5"
        >
          S &amp; P
        </text>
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
  // 0 = closed, 1 = wax seal breaks & top flap opens, 2 = inner card rises smoothly
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [playMusicOnOpen, setPlayMusicOnOpen] = useState(true);

  const handleOpenClick = () => {
    if (stage !== 0) return;

    if (playMusicOnOpen) {
      weddingAudio.play();
    }

    setStage(1);

    window.setTimeout(() => {
      setStage(2);
    }, 480);

    window.setTimeout(() => {
      onOpenInvitation(playMusicOnOpen);
    }, 1950);
  };

  const heroPortrait = settings.heroPhotoUrl || '/images/couple-6.jpg';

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
          className="fixed inset-0 z-50 flex flex-col items-center justify-between sm:justify-center bg-[#F6F0E2] px-4 py-5 sm:p-6 overflow-y-auto overflow-x-hidden select-none"
        >
          {/* Ambient Royal Silk Radial Backdrop */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, rgba(255, 252, 245, 0.96) 0%, rgba(242, 232, 212, 0.92) 58%, rgba(226, 211, 181, 0.98) 100%)',
            }}
          />

          {/* Decorative Outer Gold Frame & Corner Ornaments */}
          <div className="pointer-events-none fixed inset-2.5 sm:inset-5 border border-[#B88928]/30 rounded-2xl z-10">
            <KhmerCornerOrnament className="w-10 h-10 sm:w-14 sm:h-14 absolute top-1 left-1 opacity-80" />
            <KhmerCornerOrnament className="w-10 h-10 sm:w-14 sm:h-14 absolute top-1 right-1 -scale-x-100 opacity-80" />
            <KhmerCornerOrnament className="w-10 h-10 sm:w-14 sm:h-14 absolute bottom-1 left-1 -scale-y-100 opacity-80" />
            <KhmerCornerOrnament className="w-10 h-10 sm:w-14 sm:h-14 absolute bottom-1 right-1 -scale-x-100 -scale-y-100 opacity-80" />
          </div>

          {/* Top Royal Header */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative z-20 text-center pt-2 sm:pt-0 sm:mb-6"
          >
            <p className="font-khmer-title text-sm sm:text-lg text-[#8B6514] tracking-wide">
              {settings.invitationTitleKm || 'សិរីមង្គលអាពាហ៍ពិពាហ៍'}
            </p>
            <h1 className="font-khmer-title text-lg sm:text-2xl text-[#2A2118] mt-1">
              <span className="gold-gradient-text">{settings.groomNameKm}</span>
              <span className="mx-2 text-[#B88928] font-en-serif italic">&amp;</span>
              <span className="gold-gradient-text">{settings.brideNameKm}</span>
            </h1>
            <p className="font-en-display text-[10px] sm:text-xs tracking-[0.22em] text-[#6E5626] uppercase mt-0.5">
              {settings.coupleNameEn}
            </p>
          </motion.div>

          {/* 3D Interactive Luxury Envelope Stage (Allows card & flap to rise above envelope) */}
          <div
            className="relative z-20 w-full max-w-[370px] sm:max-w-[540px] h-[250px] sm:h-[340px] my-6 sm:my-4 mx-auto shrink-0"
            style={{ perspective: '1500px' }}
          >
            {/* Soft Drop Shadow Under Envelope */}
            <div className="pointer-events-none absolute -inset-x-3 -bottom-4 h-12 rounded-full bg-[#3A2A12]/20 blur-xl" />

            {/* 1. ENVELOPE BACK PANEL & DEEP GOLD INTERIOR LINING */}
            <div
              className="absolute inset-0 rounded-2xl border-2 border-[#C59B27]/65 shadow-[0_22px_50px_rgba(42,30,14,0.24)]"
              style={{
                background:
                  'linear-gradient(180deg, #6E4F16 0%, #8C6722 38%, #DECBA4 100%)',
              }}
            />

            {/* 2. INNER ROYAL WEDDING CARD (Hidden when closed, slides UP smoothly when opened) */}
            <motion.div
              initial={{ y: '10%', scale: 0.92, opacity: 0 }}
              animate={
                stage === 0
                  ? { y: '10%', scale: 0.92, opacity: 0 }
                  : stage === 1
                  ? { y: '-4%', scale: 0.96, opacity: 1 }
                  : { y: '-28%', scale: 1, opacity: 1 }
              }
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              style={{ zIndex: 20 }}
              className="absolute inset-x-3.5 sm:inset-x-8 top-3 bottom-3 rounded-xl bg-[#FFFDF8] border-2 border-[#C59B27]/80 shadow-[0_14px_35px_rgba(42,30,14,0.28)] px-3 py-3 sm:px-6 sm:py-5 flex flex-col items-center justify-center text-center"
            >
              {/* Inner Gold Filigree Frame */}
              <div className="pointer-events-none absolute inset-1.5 rounded-lg border border-[#C59B27]/35" />

              {/* Couple Circular Portrait */}
              <div className="relative w-14 h-14 sm:w-20 sm:h-20 rounded-full p-0.5 bg-gradient-to-tr from-[#9B6F18] via-[#E8CD82] to-[#B88928] shadow-md mb-1.5 sm:mb-2 shrink-0">
                <ResilientImage
                  src={heroPortrait}
                  alt={`${settings.groomNameKm} & ${settings.brideNameKm}`}
                  className="w-full h-full object-cover object-top rounded-full"
                />
              </div>

              <p className="font-khmer-title text-[11px] sm:text-xs text-[#8B6514]">
                {settings.invitationTitleKm || 'សិរីមង្គលអាពាហ៍ពិពាហ៍'}
              </p>
              <h2 className="font-khmer-title text-sm sm:text-xl text-[#2A2118] mt-0.5 leading-snug">
                <span className="gold-gradient-text">{settings.groomNameKm}</span>
                <span className="mx-1.5 text-[#B88928] font-en-serif italic">&amp;</span>
                <span className="gold-gradient-text">{settings.brideNameKm}</span>
              </h2>
              <p className="font-khmer-body text-[11px] sm:text-xs font-medium text-[#6E5626] mt-1">
                {settings.weddingDateDisplayKm} · {settings.weddingTimeDisplayKm}
              </p>
            </motion.div>

            {/* 3. ENVELOPE FRONT POCKET (Left, Right & Bottom Opaque Silk Folds) */}
            <div
              style={{ zIndex: 30 }}
              className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden"
            >
              {/* Left Diagonal Fold */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(135deg, #F5EFE0 0%, #EDE3CE 60%, #E2D4B7 100%)',
                  clipPath: 'polygon(0 0, 52% 55%, 0 100%)',
                }}
              />

              {/* Right Diagonal Fold */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(225deg, #F5EFE0 0%, #EDE3CE 60%, #E2D4B7 100%)',
                  clipPath: 'polygon(100% 0, 48% 55%, 100% 100%)',
                }}
              />

              {/* Bottom Trapezoid Pocket Fold */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(0deg, #EBE0C9 0%, #F5EFE2 62%, #FCF9F2 100%)',
                  clipPath: 'polygon(0 100%, 40% 52%, 60% 52%, 100% 100%)',
                }}
              />

              {/* Fine Gold Foil Trim Lines Along Envelope Folds */}
              <svg
                viewBox="0 0 540 340"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full"
                aria-hidden="true"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="220"
                  y2="180"
                  stroke="#C59B27"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                />
                <line
                  x1="540"
                  y1="0"
                  x2="320"
                  y2="180"
                  stroke="#C59B27"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                />
                <path
                  d="M0 340 L216 177 L324 177 L540 340"
                  fill="none"
                  stroke="#B88928"
                  strokeOpacity="0.6"
                  strokeWidth="1.5"
                />
                <path
                  d="M14 340 L222 184 L318 184 L526 340"
                  fill="none"
                  stroke="#B88928"
                  strokeOpacity="0.28"
                  strokeWidth="1"
                  strokeDasharray="4 3"
                />
              </svg>

              {/* Bottom Center Royal Gold Insignia */}
              <div className="absolute inset-x-0 bottom-2.5 sm:bottom-4 flex flex-col items-center justify-end text-center px-6">
                <KhmerSectionDivider className="w-36 sm:w-48 h-4 opacity-85" />
                <p className="font-khmer-title text-xs sm:text-sm text-[#7A5813] mt-0.5">
                  {settings.groomNameKm} &amp; {settings.brideNameKm}
                </p>
                <p className="font-khmer-body text-[10px] sm:text-xs text-[#6E5626] mt-0.5">
                  ០៤ . ១២ . ២០២៦
                </p>
              </div>
            </div>

            {/* 4. 3D TOP TRIANGULAR FLAP */}
            <motion.div
              initial={{ rotateX: 0 }}
              animate={
                stage >= 1
                  ? { rotateX: 180, opacity: 0.25 }
                  : { rotateX: 0, opacity: 1 }
              }
              transition={{ duration: 0.78, ease: [0.4, 0, 0.2, 1] }}
              style={{
                transformOrigin: 'top center',
                transformStyle: 'preserve-3d',
                zIndex: stage >= 2 ? 10 : 40,
              }}
              onClick={handleOpenClick}
              className="absolute inset-x-0 top-0 h-[58%] cursor-pointer"
            >
              <div
                className="w-full h-full relative flex flex-col items-center pt-2.5 sm:pt-4 rounded-t-2xl"
                style={{
                  background:
                    'linear-gradient(180deg, #FCF9F2 0%, #F4ECDC 65%, #E7D9BE 100%)',
                  clipPath: 'polygon(0 0, 100% 0, 53% 96%, 50% 100%, 47% 96%)',
                  filter: 'drop-shadow(0px 10px 14px rgba(42, 30, 14, 0.26))',
                }}
              >
                {/* Gold Foil V-Flap Trim */}
                <svg
                  viewBox="0 0 540 200"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 w-full h-full"
                  aria-hidden="true"
                >
                  <path
                    d="M2 2 L270 196 L538 2"
                    fill="none"
                    stroke="#B88928"
                    strokeOpacity="0.7"
                    strokeWidth="2"
                  />
                  <path
                    d="M18 8 L270 184 L522 8"
                    fill="none"
                    stroke="#B88928"
                    strokeOpacity="0.35"
                    strokeWidth="1"
                    strokeDasharray="4 3"
                  />
                </svg>

                {/* Top Flap Crest & Save Our Date */}
                <KhmerRoyalCrest className="w-9 h-9 sm:w-12 sm:h-12 opacity-90" />
                <span
                  className="block text-xl sm:text-3xl leading-tight text-[#8B6514] mt-0.5 select-none"
                  style={{ fontFamily: "'Great Vibes', 'Cormorant Garamond', cursive" }}
                >
                  Save Our Date
                </span>
              </div>
            </motion.div>

            {/* 5. 24K ROYAL KHMER GOLD WAX SEAL AT FLAP VERTEX */}
            <div
              onClick={handleOpenClick}
              style={{ zIndex: 50 }}
              className="absolute left-1/2 top-[54%] -translate-x-1/2 -translate-y-1/2 cursor-pointer group"
              title="ចុចដើម្បីបើកសំបុត្រអញ្ជើញ"
            >
              <RoyalKhmerWaxSeal isBreaking={stage >= 1} />
            </div>
          </div>

          {/* Guest Honorific Badge & Open Invitation Action Button */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative z-30 pb-1 sm:mt-4 flex flex-col items-center gap-2.5 text-center w-full max-w-xs mx-auto"
          >
            {/* Formal Khmer Guest Name Plaque */}
            <div className="w-full rounded-xl bg-[#FFFDF8]/90 border border-[#C59B27]/45 px-4 py-2.5 shadow-sm">
              <p className="font-khmer-title text-xs sm:text-sm text-[#8B6514]">
                សូមគោរពអញ្ជើញ
              </p>
              <p className="font-khmer-title text-base sm:text-lg text-[#2A2118] mt-0.5 break-words">
                {guestInvitation
                  ? guestInvitation.khmerName || guestInvitation.englishName
                  : 'ភ្ញៀវកិត្តិយស'}
              </p>
            </div>

            <div className={`w-full ${stage === 0 ? 'cover-open-breathe' : ''}`}>
              <button
                type="button"
                onClick={handleOpenClick}
                disabled={stage !== 0}
                className="group w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-foil text-[#FFFDF9] font-khmer-body font-semibold text-base shadow-foil hover:brightness-105 active:scale-[0.99] transition-all duration-150 cursor-pointer border border-[#E6CFA0]/50"
              >
                <MailOpen className="w-5 h-5 shrink-0" />
                <span>
                  {stage === 0
                    ? 'បើកលិខិតអញ្ជើញ'
                    : 'កំពុងបើកសំបុត្រអញ្ជើញ...'}
                </span>
                <Sparkles className="w-4 h-4 shrink-0 opacity-85" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPlayMusicOnOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-khmer-body text-[#5C4414] hover:text-[#2A2118] transition-colors py-1 px-2 cursor-pointer"
            >
              {playMusicOnOpen ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#8B6514]" />
                  <span>បើកសំឡេងភ្លេងដោយស្វ័យប្រវត្តិ</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-[#7A6B58]" />
                  <span>បិទសំឡេងភ្លេង</span>
                </>
              )}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
