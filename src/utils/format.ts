export function parseNominal(amount: unknown, fallback = 0): number {
  if (typeof amount === 'number') {
    return Number.isFinite(amount) ? amount : fallback;
  }
  const raw = String(amount ?? '').trim();
  if (!raw) return fallback;
  let cleaned = raw.replace(/[^0-9.,-]/g, '');
  if (!cleaned) return fallback;

  // Handle decimal suffix like ",00" or ".00" at the end
  cleaned = cleaned.replace(/[.,]\d{1,2}$/, (match) => {
    // Only strip if there's already another separator earlier OR if it's clearly cents (,00 / .00)
    const before = cleaned.slice(0, cleaned.length - match.length);
    if (before.includes('.') || before.includes(',') || match === ',00' || match === '.00') {
      return '';
    }
    return match;
  });

  // Strip remaining thousands separators (commas & dots)
  const digitsOnly = cleaned.replace(/[.,]/g, '');
  const parsed = Number(digitsOnly);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function formatRupiah(amount: number | string | undefined | null): string {
  const safe = parseNominal(amount, 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatTanggalId(input?: string): string {
  if (!input) return '-';
  const trimmed = String(input).trim();
  if (!trimmed) return '-';
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  }
  return trimmed;
}

export function formatWaktuSync(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '--:--:--';
  return d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function normalizePhoneForWa(phone?: string): string {
  if (!phone) return '';
  let digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('0')) {
    digits = '62' + digits.slice(1);
  } else if (digits.startsWith('8')) {
    digits = '62' + digits;
  }
  return digits;
}

export function predikatToArabic(predikat?: string): string {
  const s = String(predikat ?? '').trim().toLowerCase();
  if (s.includes('mumtaz')) return 'ممتاز';
  if (s.includes('jayyid jiddan')) return 'جيد جدا';
  if (s.includes('jayyid')) return 'جيد';
  if (s.includes('maqbul')) return 'مقبول';
  if (s.includes('ulang')) return 'إعادة';
  return 'جيد';
}

export function inferProgramFromText(
  program?: string,
  kelas?: string,
  halaqoh?: string,
): "I'dad Tahfizh" | 'Tahfizh Reguler' | 'Tahfizh Pagi' | 'Tahfizh Malam' {
  const combined = `${program ?? ''} ${kelas ?? ''} ${halaqoh ?? ''}`.toLowerCase();
  if (combined.includes('idad') || combined.includes("i'dad") || combined.includes('iqro')) {
    return "I'dad Tahfizh";
  }
  if (combined.includes('pagi')) return 'Tahfizh Pagi';
  if (combined.includes('malam')) return 'Tahfizh Malam';
  return 'Tahfizh Reguler';
}

export function isSameProgram(a?: string, b?: string): boolean {
  const norm = (v?: string) =>
    String(v ?? '')
      .toLowerCase()
      .replace(/['`\s_-]/g, '');
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  return inferProgramFromText(a) === inferProgramFromText(b);
}

export function buildHafalanWaUrl(params: {
  noWa?: string;
  namaSantri: string;
  halaqoh?: string;
  jenisSetoran: string;
  juz: number | string;
  namaSurat: string;
  suratAkhir?: string;
  ayatDari: number | string;
  ayatSampai: number | string;
  halaman?: string;
  jilid?: string;
  halamanAwal?: number | string;
  halamanAkhir?: number | string;
  nilai?: string | number;
  predikat: string;
  catatanMusyrif?: string;
  musyrif?: string;
}): string {
  const target = normalizePhoneForWa(params.noWa);
  const isIdad =
    params.jenisSetoran.toLowerCase().includes('idad') ||
    params.jenisSetoran.toLowerCase().includes("i'dad") ||
    Boolean(params.jilid);

  const surahRange =
    params.suratAkhir && params.suratAkhir !== params.namaSurat
      ? `QS. ${params.namaSurat} : ${params.ayatDari} s.d. QS. ${params.suratAkhir} : ${params.ayatSampai}`
      : `Juz ${params.juz} · QS. ${params.namaSurat} (Ayat ${params.ayatDari}–${params.ayatSampai})${
          params.halaman && params.halaman !== '-' ? ` · Hal. ${params.halaman}` : ''
        }`;

  const lines = [
    '*LAPORAN SETORAN - RUMAH TAHFIZH AL JAZARY (RTAJ)*',
    '',
    `Assalamu'alaikum warahmatullahi wabarakatuh Bapak/Ibu Wali dari Ananda *${params.namaSantri}*.`,
    'Berikut laporan setoran terbaru:',
    '',
    `• Jenis Setoran: *${params.jenisSetoran}*`,
    isIdad
      ? `• Bacaan / Jilid: *${params.jilid || params.namaSurat}* (Hal. ${params.halamanAwal ?? params.ayatDari}–${params.halamanAkhir ?? params.ayatSampai})`
      : `• Materi: *${surahRange}*`,
    params.nilai !== undefined && params.nilai !== '' ? `• Nilai: *${params.nilai}*` : '',
    `• Predikat: *${params.predikat}*`,
    params.catatanMusyrif ? `• Catatan Musyrif: _${params.catatanMusyrif}_` : '',
    params.musyrif ? `• Musyrif: ${params.musyrif}` : '',
    '',
    "Jazakumullahu khairan katsiran. Semoga Allah Subhanahu wa Ta'ala senantiasa memberkahi hafalan ananda.",
  ].filter(Boolean);

  const encoded = encodeURIComponent(lines.join('\n'));
  return target ? `https://wa.me/${target}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function extractDrivePreviewUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  const matchId =
    trimmed.match(/\/d\/([a-zA-Z0-9_-]{15,})/) ||
    trimmed.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
  if (matchId && matchId[1]) {
    return `https://drive.google.com/thumbnail?id=${matchId[1]}&sz=w1200`;
  }
  return trimmed;
}

export async function fileToCompressedBase64(file: File): Promise<{
  base64: string;
  dataUrl: string;
  mimeType: string;
  fileName: string;
}> {
  const readAsDataUrl = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      reader.readAsDataURL(blob);
    });

  // If image is small enough or non-canvas type, still normalize through canvas for JPEG compression when > 350KB
  const rawDataUrl = await readAsDataUrl(file);
  if (!file.type.startsWith('image/') || file.size <= 350 * 1024) {
    const [, base64 = ''] = rawDataUrl.split(',');
    return {
      base64,
      dataUrl: rawDataUrl,
      mimeType: file.type || 'image/jpeg',
      fileName: file.name,
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        const [, base64 = ''] = rawDataUrl.split(',');
        resolve({
          base64,
          dataUrl: rawDataUrl,
          mimeType: file.type,
          fileName: file.name,
        });
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.8);
      const [, base64 = ''] = compressedDataUrl.split(',');
      resolve({
        base64,
        dataUrl: compressedDataUrl,
        mimeType: 'image/jpeg',
        fileName: file.name.replace(/\.[^.]+$/, '') + '.jpg',
      });
    };
    img.onerror = () => {
      const [, base64 = ''] = rawDataUrl.split(',');
      resolve({
        base64,
        dataUrl: rawDataUrl,
        mimeType: file.type || 'image/jpeg',
        fileName: file.name,
      });
    };
    img.src = rawDataUrl;
  });
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number | undefined | null>>): void {
  const escapeCell = (cell: string | number | undefined | null) => {
    const str = String(cell ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildReminderInfaqWaUrl(params: {
  noWa?: string;
  namaWali: string;
  namaSantri: string;
  bulanList: string[];
  nominal: number;
  customTemplate?: string;
}): string {
  const target = normalizePhoneForWa(params.noWa);
  const bulanStr = params.bulanList.join(', ');
  const nominalStr = formatRupiah(params.nominal);

  let text = params.customTemplate
    ? params.customTemplate
        .replace(/\{nama_wali\}/gi, params.namaWali || 'Bapak/Ibu')
        .replace(/\{nama_santri\}/gi, params.namaSantri)
        .replace(/\{bulan\}/gi, bulanStr)
        .replace(/\{nominal\}/gi, nominalStr)
    : [
        '*PENGINGAT INFAQ BULANAN - RUMAH TAHFIZH AL JAZARY (RTAJ)*',
        '',
        `Assalamu'alaikum warahmatullahi wabarakatuh Bapak/Ibu *${params.namaWali || 'Wali Santri'}*.`,
        `Mengingatkan dengan penuh hormat kewajiban infaq bulanan Ananda *${params.namaSantri}* untuk periode: *${bulanStr}* sebesar *${nominalStr}*.`,
        '',
        'Apabila sudah melakukan transfer, mohon unggah bukti transfer melalui Portal Wali Santri RTAJ agar dapat segera kami verifikasi dan terbitkan kwitansinya.',
        '',
        "Jazakumullahu khairan katsiran. Semoga Allah Subhanahu wa Ta'ala melapangkan rezeki keluarga.",
      ].join('\n');

  if (!text.trim()) {
    text = `Assalamu'alaikum Bapak/Ibu ${params.namaWali}, mengingatkan infaq Ananda ${params.namaSantri} bulan ${bulanStr} (${nominalStr}).`;
  }

  const encoded = encodeURIComponent(text);
  return target ? `https://wa.me/${target}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildJadwalBroadcastText(params: {
  program: string;
  halaqoh: string;
  hari: string;
  jamMulai: string;
  jamSelesai: string;
  status: string;
  catatanPerubahan?: string;
  musyrif?: string;
}): string {
  return [
    '*INFO JADWAL KBM & HALAQOH - RUMAH TAHFIZH AL JAZARY (RTAJ)*',
    '',
    "Assalamu'alaikum warahmatullahi wabarakatuh Bapak/Ibu Wali Santri.",
    `Berikut informasi jadwal KBM terbaru untuk *${params.program}* (${params.halaqoh}):`,
    '',
    `• Status: *${params.status}*`,
    `• Hari: *${params.hari}*`,
    `• Waktu: *${params.jamMulai} – ${params.jamSelesai}*`,
    params.musyrif && params.musyrif !== '-' ? `• Musyrif: ${params.musyrif}` : '',
    params.catatanPerubahan ? `• Catatan: _${params.catatanPerubahan}_` : '',
    '',
    'Mohon kehadiran ananda tepat waktu. Jazakumullahu khairan katsiran.',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildWaUrlWithMessage(noWa: string | undefined, message: string): string {
  const target = normalizePhoneForWa(noWa);
  const encoded = encodeURIComponent(message);
  return target ? `https://wa.me/${target}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export async function fileToSignaturePngDataUrl(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file tanda tangan.'));
    reader.readAsDataURL(file);
  });

  if (!file.type.startsWith('image/')) {
    return rawDataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 480;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

