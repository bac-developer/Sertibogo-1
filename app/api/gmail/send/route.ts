import { NextRequest, NextResponse } from 'next/server';

function encodeUtf8Subject(subject: string): string {
  const b64 = Buffer.from(subject, 'utf-8').toString('base64');
  return `=?UTF-8?B?${b64}?=`;
}

function wrapBase64(b64: string): string {
  return b64.replace(/(.{76})/g, '$1\r\n');
}

function toBase64Url(str: string): string {
  return Buffer.from(str, 'utf-8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Token otorisasi Gmail tidak ditemukan. Silakan masuk ulang dengan Google.' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const to = String(body?.to ?? '').trim();
    const recipientName = String(body?.recipientName ?? '').trim();
    const certificateNumber = String(body?.certificateNumber ?? '').trim();
    const certificateTitle = String(body?.certificateTitle ?? 'Sertifikat').trim();
    const activityType = String(body?.activityType ?? '').trim();
    const eventDate = String(body?.eventDate ?? '').trim();
    const principalName = String(
      body?.principalName ?? 'Fransiscus Xaverius Suhari Irawan, S.E'
    ).trim();
    const pdfBase64 = String(body?.pdfBase64 ?? '').trim();
    const fileName = String(body?.fileName ?? 'Sertifikat_Sertibogo.pdf').trim();

    if (!to || !to.includes('@')) {
      return NextResponse.json(
        { error: 'Alamat email penerima tidak valid.' },
        { status: 400 }
      );
    }
    if (!pdfBase64) {
      return NextResponse.json(
        { error: 'Lampiran PDF sertifikat tidak tersedia.' },
        { status: 400 }
      );
    }

    const boundary = `sertibogo_boundary_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const subject = `${certificateTitle} — ${activityType || 'SD Bopkri Gondolayu'} (${recipientName})`;

    const htmlBody = `
      <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; color: #0f172a; line-height: 1.6; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <p style="font-size: 12px; color: #475569; margin: 0 0 8px 0; letter-spacing: 0.04em; text-transform: uppercase;">SD Bopkri Gondolayu Yogyakarta</p>
        <h2 style="margin: 0 0 16px 0; color: #162d4c; font-size: 20px;">${certificateTitle}</h2>
        <p>Yth. <strong>${recipientName}</strong>,</p>
        <p>Terlampir kami sampaikan sertifikat resmi berformat PDF (ukuran A4 Landscape) untuk kegiatan:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background: #f8fafc; border: 1px solid #e2e8f0;">
          <tr>
            <td style="padding: 8px 12px; font-size: 13px; color: #475569; width: 140px;">Nomor Sertifikat</td>
            <td style="padding: 8px 12px; font-size: 13px; font-weight: 600;">${certificateNumber}</td>
          </tr>
          <tr>
            <td style="padding: 8px 12px; font-size: 13px; color: #475569;">Kegiatan</td>
            <td style="padding: 8px 12px; font-size: 13px;">${activityType}</td>
          </tr>
          <tr>
            <td style="padding: 8px 12px; font-size: 13px; color: #475569;">Tanggal</td>
            <td style="padding: 8px 12px; font-size: 13px;">${eventDate}</td>
          </tr>
          <tr>
            <td style="padding: 8px 12px; font-size: 13px; color: #475569;">Kepala Sekolah</td>
            <td style="padding: 8px 12px; font-size: 13px;">${principalName}</td>
          </tr>
        </table>
        <p style="font-size: 14px; color: #334155;">Terima kasih atas partisipasi dan dedikasi Anda bersama SD Bopkri Gondolayu.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="font-size: 12px; color: #64748b; margin: 0;">Dikirim melalui Portal Sertibogo — SD Bopkri Gondolayu Yogyakarta</p>
      </div>
    `;

    const mimeLines = [
      `To: ${to}`,
      `Subject: ${encodeUtf8Subject(subject)}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      wrapBase64(Buffer.from(htmlBody, 'utf-8').toString('base64')),
      '',
      `--${boundary}`,
      `Content-Type: application/pdf; name="${fileName}"`,
      'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${fileName}"`,
      '',
      wrapBase64(pdfBase64),
      '',
      `--${boundary}--`,
    ];

    const rawMessage = toBase64Url(mimeLines.join('\r\n'));

    const gmailResponse = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: rawMessage }),
      }
    );

    const gmailData = await gmailResponse.json();
    if (!gmailResponse.ok) {
      return NextResponse.json(
        {
          error:
            gmailData?.error?.message ||
            'Gagal mengirim email melalui Gmail API. Pastikan izin Gmail aktif.',
          status: gmailResponse.status,
        },
        { status: gmailResponse.status }
      );
    }

    return NextResponse.json({
      success: true,
      messageId: gmailData.id,
      threadId: gmailData.threadId,
    });
  } catch (error) {
    console.error('Gmail send error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Gagal mengirim email.' },
      { status: 500 }
    );
  }
}
