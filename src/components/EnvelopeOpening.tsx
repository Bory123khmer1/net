import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MailOpen, Volume2, VolumeX } from 'lucide-react';
import type { PublicGuestInvitation, WeddingSettings } from '../types/wedding.ts';
import { weddingAudio } from '../utils/weddingAudio.ts';
import { KhmerCornerOrnament, KhmerRoyalCrest, KhmerSectionDivider } from './KhmerOrnaments.tsx';

interface EnvelopeOpeningProps {
  settings: WeddingSettings;
  guestInvitation: PublicGuestInvitation | null;
  isOpen: boolean;
  onOpenInvitation: (startMusic: boolean) => void;
}

export function EnvelopeOpening({
  settings,
  guestInvitation,
  isOpen,
  onOpenInvitation,
}: EnvelopeOpeningProps) {
  const [isOpeningAnim, setIsOpeningAnim] = useState(false);
  const [playMusicOnOpen, setPlayMusicOnOpen] = useState(true);

  const handleOpenClick = () => {
    if (isOpeningAnim) return;
    setIsOpeningAnim(true);
    if (playMusicOnOpen) {
      weddingAudio.play();
    }
    window.setTimeout(() => {
      onOpenInvitation(playMusicOnOpen);
    }, 850);
  };

  return (
    <AnimatePresence>
      {!isOpen && (
        <motion.div
          key="envelope-overlay"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] } }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#F6EFE2] px-4 py-6 overflow-y-auto"
        >
          {/* Ambient Golden Halo */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 35%, rgba(184, 137, 40, 0.16) 0%, rgba(251, 248, 241, 0.92) 68%)',
            }}
          />

          {/* Outer Luxury Envelope Frame */}
          <motion.div
            initial={{ scale: 0.96, opacity: 0, y: 12 }}
            animate={
              isOpeningAnim
                ? { scale: 1.03, y: -16, opacity: 0.95 }
                : { scale: 1, opacity: 1, y: 0 }
            }
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-2xl rounded-2xl bg-[#FBF8F1] border border-[#B88928]/40 shadow-2xl overflow-hidden p-6 sm:p-10 md:p-12 text-center"
          >
            {/* Traditional Khmer Corner Borders */}
            <KhmerCornerOrnament className="pointer-events-none absolute top-3 left-3 w-14 h-14 sm:w-20 sm:h-20" />
            <KhmerCornerOrnament className="pointer-events-none absolute top-3 right-3 w-14 h-14 sm:w-20 sm:h-20 scale-x-[-1]" />
            <KhmerCornerOrnament className="pointer-events-none absolute bottom-3 left-3 w-14 h-14 sm:w-20 sm:h-20 scale-y-[-1]" />
            <KhmerCornerOrnament className="pointer-events-none absolute bottom-3 right-3 w-14 h-14 sm:w-20 sm:h-20 scale-[-1]" />

            {/* Animated Top Envelope Flap */}
            <motion.div
              initial={{ rotateX: 0 }}
              animate={isOpeningAnim ? { rotateX: 165, opacity: 0 } : { rotateX: 0, opacity: 1 }}
              transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformOrigin: 'top center' }}
              className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#EFE3C8]/80 via-[#F7EFE0]/40 to-transparent border-b border-[#B88928]/25"
            />

            {/* Inner Hairline Gold Border */}
            <div className="relative z-10 border border-[#B88928]/30 rounded-xl px-4 py-8 sm:px-8 sm:py-10 bg-[#FBF8F1]/90">
              {/* Royal Crest Monogram */}
              <motion.div
                animate={isOpeningAnim ? { scale: 1.12, rotate: 6 } : { scale: 1, rotate: 0 }}
                transition={{ duration: 0.6 }}
              >
                <KhmerRoyalCrest className="w-24 h-24 sm:w-28 sm:h-28 mx-auto mb-3" />
              </motion.div>

              {/* Bilingual Wedding Title */}
              <p className="font-khmer-title text-lg sm:text-xl text-[#8B6514] tracking-wide">
                {settings.invitationTitleKm || 'សិរីមង្គលអាពាហ៍ពិពាហ៍'}
              </p>
              <p className="font-en-display text-xs sm:text-sm uppercase tracking-[0.25em] text-[#7A5C1D] mt-1">
                {settings.invitationTitleEn || 'The Wedding Celebration Of'}
              </p>

              <KhmerSectionDivider className="w-48 h-6 mx-auto my-4" />

              {/* Exact Couple Names in Khmer & English */}
              <div className="my-4 space-y-2">
                <h1 className="font-khmer-title text-2xl sm:text-4xl text-[#2A2118] leading-relaxed">
                  <span className="gold-gradient-text">{settings.groomNameKm}</span>
                  <span className="mx-3 text-xl sm:text-2xl text-[#B88928] font-en-serif italic">&amp;</span>
                  <span className="gold-gradient-text">{settings.brideNameKm}</span>
                </h1>
                <p className="font-en-display text-base sm:text-xl tracking-[0.18em] text-[#5C4414] font-semibold">
                  {settings.coupleNameEn}
                </p>
              </div>

              {/* Wedding Date & Time */}
              <div className="mt-4 mb-6 text-sm sm:text-base text-[#4A3B28] space-y-1">
                <p className="font-khmer-body font-medium">
                  {settings.weddingDateDisplayKm} · {settings.weddingTimeDisplayKm}
                </p>
                <p className="font-en-serif italic text-sm sm:text-base text-[#6E5626]">
                  {settings.weddingDateDisplayEn} at {settings.weddingTimeDisplayEn}
                </p>
              </div>

              {/* Personalized Guest Name Plate */}
              <div className="mx-auto max-w-md my-6 py-4 px-5 rounded-lg bg-[#F5ECDA]/80 border border-[#B88928]/35">
                <p className="font-khmer-body text-xs sm:text-sm text-[#7A5C1D]">
                  សូមគោរពអញ្ជើញភ្ញៀវកិត្តិយស · Cordially Invited Guest
                </p>
                {guestInvitation ? (
                  <div className="mt-2">
                    <p className="font-khmer-title text-xl sm:text-2xl text-[#2A2118]">
                      {guestInvitation.khmerName || guestInvitation.englishName}
                    </p>
                    {guestInvitation.khmerName && guestInvitation.englishName && (
                      <p className="font-en-display text-xs sm:text-sm tracking-[0.14em] text-[#6E5626] mt-0.5 uppercase">
                        {guestInvitation.englishName}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="mt-2">
                    <p className="font-khmer-body text-base sm:text-lg font-semibold text-[#2A2118]">
                      ឯកឧត្តម លោកជំទាវ លោក លោកស្រី អ្នកនាងកញ្ញា
                    </p>
                    <p className="font-en-serif italic text-xs sm:text-sm text-[#6E5626]">
                      Distinguished Guests &amp; Beloved Family
                    </p>
                  </div>
                )}
              </div>

              {/* Primary CTA Button: Open Invitation / បើកលិខិតអញ្ជើញ */}
              <div className="mt-6 flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={handleOpenClick}
                  disabled={isOpeningAnim}
                  className="group relative inline-flex items-center justify-center gap-3 px-8 py-3.5 rounded-lg bg-gradient-to-r from-[#8B6514] via-[#B88928] to-[#8B6514] text-[#FFFDF9] font-khmer-body font-semibold text-base sm:text-lg shadow-md hover:shadow-lg hover:brightness-105 active:scale-[0.99] transition-all duration-150 cursor-pointer whitespace-nowrap"
                >
                  <MailOpen className="w-5 h-5 shrink-0 transition-transform group-hover:-translate-y-0.5" />
                  <span>បើកលិខិតអញ្ជើញ / Open Invitation</span>
                </button>

                {/* Respectful Audio Consent Toggle before opening */}
                <button
                  type="button"
                  onClick={() => setPlayMusicOnOpen((prev) => !prev)}
                  className="inline-flex items-center gap-2 text-xs text-[#6E5626] hover:text-[#2A2118] transition-colors py-1 px-2 cursor-pointer"
                >
                  {playMusicOnOpen ? (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-[#8B6514]" />
                      <span>បើកភ្លេងប្រពៃណីពេលបើកលិខិត · Play background music on open</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-[#7A6B58]" />
                      <span>បិទសំឡេងភ្លេង · Open silently without music</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
