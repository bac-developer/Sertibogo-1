'use client';

import React from 'react';

export function OfficialStampSvg({ className = 'w-32 h-32' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 220"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Stempel Resmi SD Bopkri Gondolayu Yogyakarta"
    >
      <defs>
        <path id="stampTopArc" d="M 32,110 A 78,78 0 1,1 188,110" fill="none" />
        <path id="stampBottomArc" d="M 188,110 A 78,78 0 1,1 32,110" fill="none" />
      </defs>

      <circle cx="110" cy="110" r="102" fill="none" stroke="#1E3A8A" strokeWidth="3.2" opacity="0.88" />
      <circle cx="110" cy="110" r="96" fill="none" stroke="#1E3A8A" strokeWidth="1.2" opacity="0.82" />
      <circle cx="110" cy="110" r="62" fill="none" stroke="#1E3A8A" strokeWidth="2" opacity="0.86" />

      <text fill="#1E3A8A" fontSize="12.5" fontWeight="700" letterSpacing="2.2" fontFamily="serif" opacity="0.9">
        <textPath href="#stampTopArc" startOffset="50%" textAnchor="middle">
          YAYASAN BOPKRI YOGYAKARTA
        </textPath>
      </text>

      <text fill="#1E3A8A" fontSize="12" fontWeight="700" letterSpacing="2.4" fontFamily="serif" opacity="0.9">
        <textPath href="#stampBottomArc" startOffset="50%" textAnchor="middle">
          • SD BOPKRI GONDOLAYU •
        </textPath>
      </text>

      <line x1="54" y1="88" x2="166" y2="88" stroke="#1E3A8A" strokeWidth="1.4" opacity="0.82" />
      <line x1="54" y1="132" x2="166" y2="132" stroke="#1E3A8A" strokeWidth="1.4" opacity="0.82" />

      <text x="110" y="79" textAnchor="middle" fill="#1E3A8A" fontSize="10" fontWeight="700" letterSpacing="1.6" opacity="0.88">
        RESMI
      </text>
      <text x="110" y="108" textAnchor="middle" fill="#1E3A8A" fontSize="14.5" fontWeight="800" letterSpacing="1" fontFamily="serif" opacity="0.92">
        SD BOPKRI
      </text>
      <text x="110" y="124" textAnchor="middle" fill="#1E3A8A" fontSize="12" fontWeight="700" letterSpacing="1.4" fontFamily="serif" opacity="0.92">
        GONDOLAYU
      </text>
      <text x="110" y="147" textAnchor="middle" fill="#1E3A8A" fontSize="9.5" fontWeight="700" letterSpacing="1.8" opacity="0.88">
        YOGYAKARTA
      </text>
    </svg>
  );
}

export function PrincipalSignatureSvg({ className = 'w-44 h-16' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 80"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Tanda Tangan Kepala Sekolah"
    >
      <path
        d="M 22 52 C 32 18, 52 14, 58 34 C 63 50, 44 62, 36 52 C 28 42, 54 28, 76 32 C 88 34, 82 54, 94 52 C 106 50, 114 26, 126 30 C 134 33, 124 55, 138 50 C 150 46, 160 24, 170 30 C 178 35, 174 52, 192 44 C 204 39, 214 34, 224 36"
        fill="none"
        stroke="#0F172A"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 18 64 C 66 56, 138 54, 212 58"
        fill="none"
        stroke="#0F172A"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.78"
      />
    </svg>
  );
}

export function SchoolCrestSvg({
  color = '#162D4C',
  accent = '#A67C2E',
  className = 'w-12 h-12',
}: {
  color?: string;
  accent?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 64 64" className={className} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M32 6 L54 14 V31 C54 44.5 44.5 54 32 58 C19.5 54 10 44.5 10 31 V14 L32 6 Z" fill="none" stroke={color} strokeWidth="2.4" />
      <path d="M32 11 L49 17.5 V30.5 C49 41.2 41.5 49 32 52.5 C22.5 49 15 41.2 15 30.5 V17.5 L32 11 Z" fill="none" stroke={accent} strokeWidth="1.2" />
      <path d="M22 28 C25.5 26 29 26.5 32 29 C35 26.5 38.5 26 42 28 V40 C38.5 38.5 35 39 32 41 C29 39 25.5 38.5 22 40 Z" fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
      <line x1="32" y1="29" x2="32" y2="41" stroke={color} strokeWidth="1.5" />
      <circle cx="32" cy="20" r="2.5" fill={accent} />
    </svg>
  );
}
