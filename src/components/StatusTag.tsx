import { AlertCircle, CheckCircle2, Clock, RotateCcw, XCircle } from 'lucide-react';

interface StatusTagProps {
  status: string;
}

export function StatusTag({ status }: StatusTagProps) {
  const normalized = status.trim().toLowerCase();

  if (
    normalized === 'approved' ||
    normalized === 'disetujui' ||
    normalized === 'mumtaz' ||
    normalized === 'aktif' ||
    normalized === 'lunas' ||
    normalized === 'pemasukan' ||
    normalized === 'hadir' ||
    normalized === 'lulus'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  if (normalized === 'jayyid jiddan' || normalized === 'jayyid') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  if (
    normalized === 'pending' ||
    normalized === 'menunggu' ||
    normalized === 'maqbul' ||
    normalized === 'izin' ||
    normalized === 'sakit' ||
    normalized === 'perubahan jadwal'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  if (normalized === 'mengulang') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 whitespace-nowrap">
        <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  if (
    normalized === 'rejected' ||
    normalized === 'ditolak' ||
    normalized === 'pengeluaran' ||
    normalized === 'nonaktif' ||
    normalized === 'alpa' ||
    normalized === 'libur'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
