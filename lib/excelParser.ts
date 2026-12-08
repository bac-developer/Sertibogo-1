import * as XLSX from 'xlsx';
import { RecipientEntry, RecipientRole } from './types';

function normalizeHeader(key: string): string {
  return key.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeRole(raw: unknown, fallbackRole: RecipientRole): RecipientRole {
  if (typeof raw !== 'string') return fallbackRole;
  const val = raw.trim().toLowerCase();
  if (
    val.includes('pengisi') ||
    val.includes('narasumber') ||
    val.includes('pemateri') ||
    val.includes('pembicara')
  ) {
    return 'Pengisi Pelatihan';
  }
  if (val.includes('murid') || val.includes('siswa') || val.includes('pelajar')) {
    return 'Murid';
  }
  if (val.includes('peserta')) {
    return 'Peserta Pelatihan';
  }
  return fallbackRole;
}

export async function parseRecipientsExcel(
  file: File,
  defaultRole: RecipientRole
): Promise<RecipientEntry[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('Berkas Excel tidak memiliki lembar kerja (sheet).');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  if (!rows.length) {
    throw new Error('Lembar kerja Excel kosong. Pastikan terdapat baris data.');
  }

  const parsed: RecipientEntry[] = [];

  rows.forEach((row, index) => {
    const entries = Object.entries(row);
    let nameVal = '';
    let emailVal = '';
    let roleVal: unknown = '';

    for (const [key, value] of entries) {
      const norm = normalizeHeader(key);
      const strVal = String(value ?? '').trim();
      if (
        !nameVal &&
        (norm === 'nama' ||
          norm === 'namalengkap' ||
          norm === 'name' ||
          norm === 'peserta' ||
          norm === 'murid' ||
          norm === 'penerima')
      ) {
        nameVal = strVal;
      } else if (
        !emailVal &&
        (norm === 'email' || norm === 'alamatemail' || norm === 'surel' || norm === 'mail')
      ) {
        emailVal = strVal;
      } else if (
        !roleVal &&
        (norm === 'peran' ||
          norm === 'kategori' ||
          norm === 'role' ||
          norm === 'sebagai' ||
          norm === 'status')
      ) {
        roleVal = strVal;
      }
    }

    if (!nameVal && entries.length >= 1) {
      nameVal = String(entries[0][1] ?? '').trim();
    }
    if (!emailVal && entries.length >= 2) {
      const candidate = String(entries[1][1] ?? '').trim();
      if (candidate.includes('@')) {
        emailVal = candidate;
      }
    }

    if (nameVal) {
      parsed.push({
        id: `row_${index + 1}_${Date.now()}`,
        name: nameVal.slice(0, 150),
        email: emailVal.slice(0, 200),
        role: normalizeRole(roleVal, defaultRole),
      });
    }
  });

  if (!parsed.length) {
    throw new Error('Tidak ada kolom nama yang valid ditemukan di berkas Excel.');
  }

  return parsed.slice(0, 500);
}

export function downloadSampleExcelTemplate(): void {
  const sampleData = [
    {
      Nama: 'Budi Santoso, S.Pd',
      Email: 'budi.santoso@contoh.id',
      Kategori: 'Peserta Pelatihan',
    },
    {
      Nama: 'Clarissa Putri Maharani',
      Email: 'clarissa.murid@contoh.id',
      Kategori: 'Murid',
    },
    {
      Nama: 'Dr. Yohanes Adi Nugroho',
      Email: 'yohanes.narasumber@contoh.id',
      Kategori: 'Pengisi Pelatihan',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);
  worksheet['!cols'] = [{ wch: 30 }, { wch: 30 }, { wch: 22 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Daftar_Penerima');
  XLSX.writeFile(workbook, 'Template_Daftar_Penerima_Sertibogo.xlsx');
}
