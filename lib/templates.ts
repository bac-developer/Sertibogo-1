import { RecipientRole, TemplatePreset } from './types';

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  {
    id: 'academic',
    label: 'Klasik Akademik (Biru Navy & Emas)',
    category: 'Umum & Kurikulum Sekolah',
    primaryColor: '#162D4C',
    accentColor: '#A67C2E',
    inkColor: '#0F172A',
    defaultTitle: 'SERTIFIKAT PENGHARGAAN',
    defaultCitation:
      'Atas partisipasi aktif dan dedikasi luar biasa dalam mengikuti kegiatan pendidikan serta pengembangan kompetensi di lingkungan SD Bopkri Gondolayu Yogyakarta.',
  },
  {
    id: 'training',
    label: 'Pelatihan Eksekutif (Hijau Zamrud)',
    category: 'Workshop & Pelatihan Kompetensi',
    primaryColor: '#114B36',
    accentColor: '#B58938',
    inkColor: '#0F172A',
    defaultTitle: 'SERTIFIKAT PELATIHAN',
    defaultCitation:
      'Telah menyelesaikan seluruh rangkaian materi, praktik, dan evaluasi dalam kegiatan pelatihan yang diselenggarakan oleh SD Bopkri Gondolayu Yogyakarta.',
  },
  {
    id: 'achievement',
    label: 'Prestasi & Lomba (Marun & Laurel Emas)',
    category: 'Kejuaraan & Apresiasi Murid',
    primaryColor: '#6B1D2F',
    accentColor: '#A67C2E',
    inkColor: '#0F172A',
    defaultTitle: 'SERTIFIKAT PRESTASI',
    defaultCitation:
      'Diberikan sebagai bentuk apresiasi atas capaian prestasi, sportivitas, dan keunggulan yang membanggakan nama SD Bopkri Gondolayu Yogyakarta.',
  },
  {
    id: 'speaker',
    label: 'Narasumber & Pengisi (Arang & Kuningan)',
    category: 'Pengisi Pelatihan & Tamu Kehormatan',
    primaryColor: '#1E293B',
    accentColor: '#9A7B3E',
    inkColor: '#0F172A',
    defaultTitle: 'SERTIFIKAT APRESIASI NARASUMBER',
    defaultCitation:
      'Sebagai ucapan terima kasih yang tulus atas kontribusi ilmu, pengalaman, dan pengabdian sebagai pengisi pelatihan di SD Bopkri Gondolayu Yogyakarta.',
  },
];

export function getTemplateById(id: string): TemplatePreset {
  return TEMPLATE_PRESETS.find((t) => t.id === id) || TEMPLATE_PRESETS[0];
}

export function suggestTemplateLocally(title: string, role: RecipientRole): TemplatePreset {
  const lower = title.toLowerCase();
  if (
    role === 'Pengisi Pelatihan' ||
    lower.includes('narasumber') ||
    lower.includes('pembicara') ||
    lower.includes('pemateri')
  ) {
    return getTemplateById('speaker');
  }
  if (
    role === 'Murid' ||
    lower.includes('lomba') ||
    lower.includes('juara') ||
    lower.includes('prestasi') ||
    lower.includes('olimpiade') ||
    lower.includes('wisuda') ||
    lower.includes('murid') ||
    lower.includes('siswa')
  ) {
    return getTemplateById('achievement');
  }
  if (
    lower.includes('pelatihan') ||
    lower.includes('workshop') ||
    lower.includes('bimtek') ||
    lower.includes('diklat') ||
    lower.includes('seminar')
  ) {
    return getTemplateById('training');
  }
  return getTemplateById('academic');
}

export function formatIndonesianDate(isoDate: string): string {
  if (!isoDate) return '';
  const months = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const parts = isoDate.split('-');
  if (parts.length === 3) {
    const year = Number(parts[0]);
    const monthIdx = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    if (!Number.isNaN(year) && monthIdx >= 0 && monthIdx < 12 && !Number.isNaN(day)) {
      return `${day} ${months[monthIdx]} ${year}`;
    }
  }
  return isoDate;
}

export function generateCertificateNumber(sequenceOffset = 1): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const seq = String(sequenceOffset).padStart(4, '0');
  const suffix = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `SERTI/SDBG/${year}/${month}/${seq}-${suffix}`;
}
