'use client';

import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

export interface GeneratedPdfResult {
  blob: Blob;
  base64: string;
  dataUrl: string;
}

export async function renderElementToA4LandscapeImage(element: HTMLElement): Promise<string> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }
  return toPng(element, {
    quality: 1,
    pixelRatio: 2,
    width: 1123,
    height: 794,
    cacheBust: true,
    backgroundColor: '#ffffff',
  });
}

export async function generateA4LandscapePdfFromElement(
  element: HTMLElement
): Promise<GeneratedPdfResult> {
  const dataUrl = await renderElementToA4LandscapeImage(element);
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  pdf.addImage(dataUrl, 'PNG', 0, 0, 297, 210, undefined, 'FAST');

  const blob = pdf.output('blob');
  const dataUri = pdf.output('datauristring');
  const base64 = dataUri.split(',')[1] || '';

  return {
    blob,
    base64,
    dataUrl,
  };
}

export function createMultiPageA4LandscapePdf(imageDataUrls: string[]): Blob {
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  imageDataUrls.forEach((dataUrl, idx) => {
    if (idx > 0) {
      pdf.addPage('a4', 'landscape');
    }
    pdf.addImage(dataUrl, 'PNG', 0, 0, 297, 210, undefined, 'FAST');
  });

  return pdf.output('blob');
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
