'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CertificateDraft } from '@/lib/types';
import { CertificateCanvas } from './CertificateCanvas';

interface ScaledCertificatePreviewProps {
  draft: CertificateDraft;
}

export function ScaledCertificatePreview({ draft }: ScaledCertificatePreviewProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.55);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const updateScale = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setScale(Math.min(1, width / 1123));
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scaledHeight = Math.round(794 * scale);

  return (
    <div
      ref={wrapperRef}
      style={{ height: `${scaledHeight}px` }}
      className="w-full relative overflow-hidden bg-slate-100 border border-slate-200 rounded-lg"
    >
      <div
        style={{
          width: '1123px',
          height: '794px',
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        <CertificateCanvas draft={draft} />
      </div>
    </div>
  );
}
