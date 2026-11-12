import React, { useState } from 'react';

export function KhmerCornerOrnament({ className = 'w-16 h-16' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8 8H68C52 8 42 18 38 30C48 26 60 28 66 36C54 36 44 44 40 56C28 44 20 54 20 66C12 60 10 48 14 38C2 42 -8 52 8 68V8Z"
        stroke="#B88928"
        strokeWidth="1.5"
        fill="rgba(184, 137, 40, 0.08)"
      />
      <path
        d="M4 4H92M4 4V92"
        stroke="#B88928"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M14 14H60M14 14V60"
        stroke="#B88928"
        strokeWidth="0.75"
        strokeDasharray="2 3"
      />
      <circle cx="14" cy="14" r="3" fill="#B88928" />
      <circle cx="34" cy="14" r="1.5" fill="#B88928" />
      <circle cx="14" cy="34" r="1.5" fill="#B88928" />
      <path
        d="M24 24C34 24 44 30 50 40C40 44 34 54 34 64C26 52 18 42 24 24Z"
        stroke="#B88928"
        strokeWidth="1.1"
        fill="rgba(184, 137, 40, 0.12)"
      />
    </svg>
  );
}

export function KhmerSectionDivider({ className = 'w-64 h-8 mx-auto' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <line x1="10" y1="18" x2="118" y2="18" stroke="#B88928" strokeOpacity="0.45" strokeWidth="1" />
      <line x1="202" y1="18" x2="310" y2="18" stroke="#B88928" strokeOpacity="0.45" strokeWidth="1" />
      <path
        d="M160 4L172 18L160 32L148 18L160 4Z"
        stroke="#B88928"
        strokeWidth="1.3"
        fill="rgba(184, 137, 40, 0.12)"
      />
      <path
        d="M132 18C138 11 144 11 148 18C144 25 138 25 132 18Z"
        stroke="#B88928"
        strokeWidth="1.1"
        fill="rgba(184, 137, 40, 0.08)"
      />
      <path
        d="M188 18C182 11 176 11 172 18C176 25 182 25 188 18Z"
        stroke="#B88928"
        strokeWidth="1.1"
        fill="rgba(184, 137, 40, 0.08)"
      />
      <circle cx="160" cy="18" r="2.5" fill="#B88928" />
      <circle cx="124" cy="18" r="1.8" fill="#B88928" />
      <circle cx="196" cy="18" r="1.8" fill="#B88928" />
    </svg>
  );
}

export function KhmerRoyalCrest({ className = 'w-28 h-28 mx-auto' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Outer ornate lotus halo */}
      <circle
        cx="80"
        cy="80"
        r="66"
        stroke="#B88928"
        strokeWidth="1.2"
        strokeDasharray="3 3"
      />
      <circle
        cx="80"
        cy="80"
        r="58"
        stroke="#B88928"
        strokeWidth="1.5"
        fill="rgba(184, 137, 40, 0.05)"
      />
      {/* Top Khmer Crown / Kbach Spire */}
      <path
        d="M80 6L87 22L96 16L93 30H67L64 16L73 22L80 6Z"
        stroke="#B88928"
        strokeWidth="1.3"
        fill="rgba(184, 137, 40, 0.16)"
      />
      {/* Bottom Floral Cradle */}
      <path
        d="M46 130C62 144 98 144 114 130C102 148 58 148 46 130Z"
        stroke="#B88928"
        strokeWidth="1.2"
        fill="rgba(184, 137, 40, 0.14)"
      />
      {/* Monogram Letters S & P */}
      <text
        x="80"
        y="83"
        textAnchor="middle"
        fill="#8B6514"
        fontFamily="Cinzel, Cormorant Garamond, serif"
        fontSize="26"
        fontWeight="600"
        letterSpacing="2"
      >
        S &amp; P
      </text>
      <text
        x="80"
        y="108"
        textAnchor="middle"
        fill="#A37A1E"
        fontFamily="Moul, serif"
        fontSize="13"
      >
        ស &amp; ផ
      </text>
    </svg>
  );
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'Kheng Sila & Sueng Phanet',
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F7F1E3] via-[#F2E6CC] to-[#E8D5B0] border border-[#B88928]/30 p-6 text-center ${className}`}
      >
        <KhmerRoyalCrest className="w-20 h-20 mb-3 opacity-85" />
        <p className="font-khmer-title text-sm text-[#8B6514]">ខេន សីលា &amp; ស៊ឹង ផាណេត</p>
        <p className="font-en-display text-xs tracking-widest text-[#6E5626] mt-1 uppercase">
          {fallbackTitle}
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
