'use client';

import React from 'react';
import { formatIndonesianDate, getTemplateById } from '@/lib/templates';
import { CertificateDraft } from '@/lib/types';
import {
  OfficialStampSvg,
  PrincipalSignatureSvg,
  SchoolCrestSvg,
} from './OfficialStampSvg';
import { TemplateFrameSvg } from './TemplateFrames';

interface CertificateCanvasProps {
  draft: CertificateDraft;
  containerRef?: React.Ref<HTMLDivElement>;
}

export function CertificateCanvas({ draft, containerRef }: CertificateCanvasProps) {
  const preset = getTemplateById(draft.templateId);
  const customUrl = draft.customBgUrl.trim();
  const primaryColor = draft.primaryColor || preset.primaryColor;
  const accentColor = draft.accentColor || preset.accentColor;
  const formattedDate = formatIndonesianDate(draft.eventDate) || '7 Desember 2026';

  return (
    <div
      ref={containerRef}
      style={{
        width: '1123px',
        height: '794px',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: '#FFFFFF',
        color: '#0F172A',
      }}
      className="select-none"
    >
      {/* Background Frame: crisp vector frame OR optional custom URL */}
      {customUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={customUrl}
          alt={`Bingkai sertifikat ${preset.label}`}
          referrerPolicy="no-referrer"
          crossOrigin="anonymous"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            pointerEvents: 'none',
          }}
        />
      ) : (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
          }}
        >
          <TemplateFrameSvg
            templateId={preset.id}
            primaryColor={primaryColor}
            accentColor={accentColor}
          />
        </div>
      )}

      {/* Inner certificate typography panel */}
      <div
        style={{
          position: 'absolute',
          inset: '82px 96px',
          backgroundColor: customUrl ? 'rgba(255, 255, 255, 0.88)' : 'transparent',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '34px 52px 32px 52px',
          textAlign: 'center',
        }}
      >
        {/* Top Institutional Header */}
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-3 mb-2">
            <SchoolCrestSvg
              color={primaryColor}
              accent={accentColor}
              className="w-10 h-10"
            />
            <div className="text-left">
              <p
                style={{ color: primaryColor }}
                className="text-xs font-bold tracking-[0.2em] uppercase"
              >
                Yayasan BOPKRI Yogyakarta
              </p>
              <p className="text-sm font-bold tracking-[0.14em] text-slate-900 uppercase">
                SD Bopkri Gondolayu
              </p>
            </div>
          </div>

          <h1
            style={{ color: primaryColor }}
            className="font-serif text-[38px] font-bold tracking-[0.06em] leading-tight mt-2"
          >
            {(draft.certificateTitle || 'SERTIFIKAT PENGHARGAAN').toUpperCase()}
          </h1>

          <p className="font-mono text-xs tracking-[0.12em] text-slate-600 mt-1.5 tabular-nums">
            Nomor: {draft.certificateNumber || 'SERTI/SDBG/2026/0001'}
          </p>
        </div>

        {/* Center Recipient & Activity Citation */}
        <div className="flex flex-col items-center my-auto px-4">
          <p className="text-xs font-semibold tracking-[0.18em] text-slate-500 uppercase mb-2">
            Diberikan dengan hormat kepada
          </p>

          <p
            style={{ color: primaryColor }}
            className="font-serif text-[42px] font-bold leading-tight tracking-tight max-w-[820px] break-words"
          >
            {draft.recipientName.trim() || 'Nama Penerima Sertifikat'}
          </p>

          <div
            style={{ backgroundColor: accentColor }}
            className="w-48 h-[1.5px] my-3 opacity-80"
          />

          <p className="text-sm font-semibold tracking-[0.08em] text-slate-700 uppercase mb-2">
            Sebagai {draft.recipientRole || 'Peserta Pelatihan'}
          </p>

          <p className="text-[15px] text-slate-700 leading-relaxed max-w-[740px]">
            {draft.citationText || preset.defaultCitation}
          </p>

          <p
            style={{ color: primaryColor }}
            className="mt-2.5 text-lg font-bold tracking-tight max-w-[760px]"
          >
            &ldquo;{draft.activityType.trim() || 'Pelatihan & Pengembangan Kompetensi SD Bopkri Gondolayu'}&rdquo;
          </p>
        </div>

        {/* Bottom Signature & Official SD Bopkri Gondolayu Stamp */}
        <div className="flex items-end justify-between pt-2">
          <div className="text-left text-xs text-slate-500 max-w-[260px]">
            <p className="font-semibold text-slate-700">Terverifikasi Digital · Sertibogo</p>
            <p className="mt-0.5">
              SD Bopkri Gondolayu, Jl. Jend. Sudirman, Gondolayu, Yogyakarta
            </p>
          </div>

          <div className="relative flex flex-col items-center min-w-[300px]">
            <p className="text-xs text-slate-700 mb-1">
              Yogyakarta, {formattedDate}
            </p>
            <p className="text-xs font-semibold text-slate-800">
              Kepala SD Bopkri Gondolayu
            </p>

            <div className="relative w-56 h-20 flex items-center justify-center my-0.5">
              <PrincipalSignatureSvg className="w-44 h-16 z-10" />
              {draft.includeStamp && (
                <div
                  style={{
                    position: 'absolute',
                    left: '-18px',
                    top: '-16px',
                    transform: 'rotate(-9deg)',
                    mixBlendMode: 'multiply',
                    opacity: 0.85,
                  }}
                  className="pointer-events-none z-20"
                >
                  <OfficialStampSvg className="w-28 h-28" />
                </div>
              )}
            </div>

            <p className="text-sm font-bold text-slate-900 underline underline-offset-4 decoration-slate-400">
              {draft.principalName.trim() || 'Fransiscus Xaverius Suhari Irawan, S.E'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
