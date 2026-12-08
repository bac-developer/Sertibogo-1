import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface GroundingChunkWeb {
  uri?: string;
  title?: string;
}

interface GroundingChunk {
  web?: GroundingChunkWeb;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const certificateTitle = String(body?.certificateTitle ?? '').trim().slice(0, 180);
    const activityType = String(body?.activityType ?? '').trim().slice(0, 150);
    const recipientRole = String(body?.recipientRole ?? 'Peserta Pelatihan').trim().slice(0, 60);

    if (!certificateTitle && !activityType) {
      return NextResponse.json(
        { error: 'Judul sertifikat atau jenis kegiatan harus diisi.' },
        { status: 400 }
      );
    }

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY belum tersedia di konfigurasi server.' },
        { status: 500 }
      );
    }

    const prompt = `Anda adalah desainer dokumen sertifikat resmi untuk SD Bopkri Gondolayu Yogyakarta.
Gunakan pencarian web untuk menemukan referensi estetika desain sertifikat resmi dan gaya penulisan sertifikat Indonesia yang paling sesuai untuk:
- Judul Sertifikat: "${certificateTitle || 'Sertifikat'}"
- Jenis Kegiatan: "${activityType || certificateTitle}"
- Kategori Penerima: "${recipientRole}"

Berdasarkan referensi desain sertifikat dari internet, pilih salah satu dari 4 tema bingkai yang paling cocok:
- "academic" (Biru Navy & Emas — formal kurikulum, acara sekolah, umum)
- "training" (Hijau Zamrud & Champagne — workshop, pelatihan kompetensi, diklat, seminar)
- "achievement" (Marun & Laurel Emas — kejuaraan, lomba, olimpiade, prestasi murid)
- "speaker" (Arang Slate & Kuningan — narasumber, pemateri, pengisi pelatihan, penghargaan khusus)

Kembalikan HANYA JSON valid (tanpa teks tambahan di luar JSON) dengan format persis berikut:
{
  "templateId": "academic" | "training" | "achievement" | "speaker",
  "formalHeading": "Judul resmi huruf kapital singkat (misal: SERTIFIKAT PELATIHAN)",
  "citationText": "Satu kalimat formal bahasa Indonesia yang elegan (maksimal 240 karakter) menjelaskan penghargaan/keikutsertaan di SD Bopkri Gondolayu Yogyakarta sesuai jenis kegiatan tersebut.",
  "primaryColor": "#HEX6DIGIT",
  "accentColor": "#HEX6DIGIT",
  "designRationale": "Penjelasan singkat 1 kalimat mengapa tema dan warna ini dipilih berdasarkan referensi desain sertifikat."
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const rawText = (response.text ?? '').trim();
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    let parsed: Record<string, string> = {};

    if (jsonMatch) {
      try {
        parsed = JSON.parse(jsonMatch[0]) as Record<string, string>;
      } catch {
        parsed = {};
      }
    }

    const validIds = ['academic', 'training', 'achievement', 'speaker'];
    const templateId = validIds.includes(parsed.templateId) ? parsed.templateId : 'academic';

    const chunks = (response.candidates?.[0]?.groundingMetadata?.groundingChunks ??
      []) as GroundingChunk[];
    const references = chunks
      .filter((c) => c.web?.uri && c.web?.title)
      .slice(0, 4)
      .map((c) => ({
        title: String(c.web?.title ?? 'Referensi Desain'),
        uri: String(c.web?.uri ?? ''),
      }));

    return NextResponse.json({
      templateId,
      formalHeading: parsed.formalHeading || certificateTitle.toUpperCase() || 'SERTIFIKAT PENGHARGAAN',
      citationText:
        parsed.citationText ||
        `Atas partisipasi dan kontribusi aktif sebagai ${recipientRole} dalam kegiatan ${activityType || certificateTitle} yang diselenggarakan oleh SD Bopkri Gondolayu Yogyakarta.`,
      primaryColor: /^#[0-9A-Fa-f]{6}$/.test(parsed.primaryColor || '')
        ? parsed.primaryColor
        : undefined,
      accentColor: /^#[0-9A-Fa-f]{6}$/.test(parsed.accentColor || '')
        ? parsed.accentColor
        : undefined,
      designRationale:
        parsed.designRationale ||
        'Disesuaikan otomatis berdasarkan kategori kegiatan dan referensi tata letak sertifikat resmi.',
      references,
    });
  } catch (error) {
    console.error('Template matching error:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Gagal mencari referensi template sertifikat dari internet.',
      },
      { status: 500 }
    );
  }
}
