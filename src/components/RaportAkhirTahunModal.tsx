import { Printer, X } from 'lucide-react';
import type { LembagaSignatures, RaportMeta, Santri, SetoranHafalan } from '../types/rtaj';
import { predikatToArabic } from '../utils/format';
import { RTAJ_LOGO_SRC } from './RtajEmblem';

interface RaportAkhirTahunModalProps {
  santri: Santri;
  meta: RaportMeta;
  items: SetoranHafalan[];
  sakitJpl: number;
  izinJpl: number;
  alpaJpl: number;
  signatures?: LembagaSignatures;
  onClose: () => void;
}

function defaultNilaiForPredikat(predikat: string, isIdad: boolean): string {
  if (isIdad) {
    if (predikat === 'Mumtaz') return 'A';
    if (predikat === 'Jayyid Jiddan') return 'B';
    if (predikat === 'Jayyid') return 'B-';
    return 'C';
  }
  if (predikat === 'Mumtaz') return '95';
  if (predikat === 'Jayyid Jiddan') return '88';
  if (predikat === 'Jayyid') return '80';
  if (predikat === 'Maqbul') return '75';
  return '65';
}

export function RaportAkhirTahunModal({
  santri,
  meta,
  items,
  sakitJpl,
  izinJpl,
  alpaJpl,
  signatures,
  onClose,
}: RaportAkhirTahunModalProps) {
  const musyrifName = (meta.musyrifNama || santri.musyrif || '').trim();
  const musyrifSigMap = signatures?.musyrifSignatures ?? {};
  const matchedMusyrifKey = Object.keys(musyrifSigMap).find(
    (k) => k.trim().toLowerCase() === musyrifName.toLowerCase(),
  );
  const musyrifSigUrl = matchedMusyrifKey ? musyrifSigMap[matchedMusyrifKey] : '';
  const isIdad =
    meta.programLabel.toLowerCase().includes('idad') ||
    meta.programLabel.toLowerCase().includes("i'dad");

  // Pad to 25 rows like the official RTAJ PDF template
  const totalRows = Math.max(25, items.length);
  const paddedRows: Array<SetoranHafalan | null> = Array.from(
    { length: totalRows },
    (_, idx) => items[idx] ?? null,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/65 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="raport-akhir-tahun-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-[920px] overflow-hidden shadow-2xl flex flex-col max-h-[94vh]">
        {/* Top Modal Control Bar */}
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-4 no-print">
          <div>
            <h2
              id="raport-akhir-tahun-title"
              className="font-display text-sm font-semibold text-slate-900"
            >
              Pratinjau Rapor Resmi RTAJ — {santri.namaSantri}
            </h2>
            <p className="text-[11px] text-slate-500">
              Template {isIdad ? "Laporan I'dad Tahfizh" : "Laporan Hafalan Al-Qur'an"} (A4)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau rapor"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable A4 Raport Sheet */}
        <div className="overflow-y-auto bg-slate-100/80 p-3 sm:p-6">
          <div
            id="rtaj-print-area"
            className="mx-auto bg-white text-black shadow-sm border border-slate-200 w-full max-w-[794px] px-6 sm:px-9 py-6 font-serif"
          >
            {/* KOP SURAT RESMI RTAJ */}
            <div className="flex items-center gap-4 pb-2 border-b-[3px] border-double border-black">
              <img
                src={RTAJ_LOGO_SRC}
                alt="Logo Rumah Tahfizh Al-Jazary"
                className="w-16 h-16 sm:w-[72px] sm:h-[72px] object-contain shrink-0"
              />
              <div className="flex-1 text-center pr-4 sm:pr-8">
                <h3 className="text-lg sm:text-[21px] font-bold tracking-wide text-black leading-tight uppercase">
                  RUMAH TAHFIZH AL-JAZARY
                </h3>
                <p className="text-[10.5px] sm:text-[11px] font-bold text-black leading-snug mt-0.5">
                  Alamat: Jl. Pulo Asem Utara IX No.1, RT.12/RW.2,
                  <br />
                  Rawamangun, Kec. Pulo Gadung, Kota Jakarta Timur,
                  <br />
                  Daerah Khusus Ibukota Jakarta 13220
                </p>
              </div>
            </div>

            {/* JUDUL ARAB & INDONESIA */}
            <div className="text-center mt-2.5 space-y-0.5 leading-tight">
              <p className="text-[13px] font-bold" dir="rtl">
                {isIdad ? 'كشف إعداد التحفيظ' : 'كشف حفظ القرآن'}
              </p>
              <p className="text-[12px] font-bold" dir="rtl">
                في العام الدراسي : {meta.tahunPelajaranHijri} هـ / {meta.tahunPelajaranMasehi} م
              </p>
              <p className="text-[11.5px] font-bold uppercase tracking-tight pt-0.5">
                {isIdad
                  ? 'LAPORAN IDAD TAHFIZH RUMAH TAHFIZH AL-JAZARY'
                  : "LAPORAN HAFALAN AL-QUR'AN RUMAH TAHFIZH AL-JAZARY"}
              </p>
              <p className="text-[11.5px] font-bold">
                Tahun Pelajaran {meta.tahunPelajaranHijri} H / {meta.tahunPelajaranMasehi} M
              </p>
            </div>

            {/* IDENTITAS SANTRI */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-y-0.5 text-[11px] mt-3 mb-2">
              <div className="sm:col-span-6 space-y-0.5">
                <div className="flex">
                  <span className="w-20 font-bold shrink-0">Nama</span>
                  <span className="font-bold">: {santri.namaSantri}</span>
                </div>
                <div className="flex">
                  <span className="w-20 font-bold shrink-0">Program</span>
                  <span className="font-bold">: {meta.programLabel}</span>
                </div>
              </div>
              <div className="sm:col-span-6 flex items-end">
                <div className="flex">
                  <span className="w-28 font-bold shrink-0">
                    {isIdad ? 'Jumlah Bacaan' : 'Jumlah Hafalan'}
                  </span>
                  <span className="font-bold">: {meta.jumlahCapaian || '-'}</span>
                </div>
              </div>
            </div>

            {/* TABEL CAPAIAN */}
            <table className="w-full border-collapse border border-black text-[10.5px]">
              <thead>
                <tr
                  className={
                    isIdad
                      ? 'bg-[#e9d574] text-black font-bold text-center'
                      : 'bg-[#8ec152] text-black font-bold text-center'
                  }
                >
                  <th className="border border-black py-1 px-1.5 w-8">NO</th>
                  {isIdad ? (
                    <>
                      <th className="border border-black py-1 px-2">JILID</th>
                      <th className="border border-black py-1 px-2">HALAMAN AWAL</th>
                      <th className="border border-black py-1 px-2">HALAMAN AKHIR</th>
                    </>
                  ) : (
                    <>
                      <th className="border border-black py-1 px-1.5 w-11">JUZ</th>
                      <th className="border border-black py-1 px-2">AWAL SURAT, AYAT:</th>
                      <th className="border border-black py-1 px-2">AKHIR SURAT, AYAT:</th>
                    </>
                  )}
                  <th className="border border-black py-1 px-1.5 w-14">NILAI</th>
                  <th className="border border-black py-1 px-2 w-20">PREDIKAT</th>
                  <th className="border border-black py-1 px-2 w-24">KETERANGAN</th>
                </tr>
              </thead>
              <tbody>
                {paddedRows.map((row, idx) => {
                  if (!row) {
                    return (
                      <tr key={`empty-${idx}`} className="h-[19px]">
                        <td className="border border-black px-1.5 text-center tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="border border-black px-2" />
                        <td className="border border-black px-2" />
                        <td className="border border-black px-2" />
                        <td className="border border-black px-1.5" />
                        <td className="border border-black px-2" />
                        <td className="border border-black px-2" />
                      </tr>
                    );
                  }

                  const nilaiCell =
                    row.nilai !== undefined && row.nilai !== ''
                      ? String(row.nilai)
                      : defaultNilaiForPredikat(row.predikat, isIdad);
                  const ketCell = row.keterangan || (isIdad ? 'Disetorkan' : 'Diujikan');
                  const arabicPredikat = predikatToArabic(row.predikat);

                  if (isIdad) {
                    return (
                      <tr key={row.idSetoran} className="h-[19px]">
                        <td className="border border-black px-1.5 text-center tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="border border-black px-2 text-center">
                          {row.jilid || row.namaSurat || "IQRO'"}
                        </td>
                        <td className="border border-black px-2 text-center tabular-nums">
                          {row.halamanAwal ?? row.ayatDari}
                        </td>
                        <td className="border border-black px-2 text-center tabular-nums">
                          {row.halamanAkhir ?? row.ayatSampai}
                        </td>
                        <td className="border border-black px-1.5 text-center font-semibold">
                          {nilaiCell}
                        </td>
                        <td className="border border-black px-2 text-center" dir="rtl">
                          {arabicPredikat}
                        </td>
                        <td className="border border-black px-2 text-center">{ketCell}</td>
                      </tr>
                    );
                  }

                  const suratAwalStr = `${row.namaSurat} : ${row.ayatDari}`;
                  const suratAkhirName = row.suratAkhir || row.namaSurat;
                  const suratAkhirStr = `${suratAkhirName} : ${row.ayatSampai}`;

                  return (
                    <tr key={row.idSetoran} className="h-[19px]">
                      <td className="border border-black px-1.5 text-center tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-black px-1.5 text-center tabular-nums">
                        {row.juz}
                      </td>
                      <td className="border border-black px-2 text-center">{suratAwalStr}</td>
                      <td className="border border-black px-2 text-center">{suratAkhirStr}</td>
                      <td className="border border-black px-1.5 text-center tabular-nums">
                        {nilaiCell}
                      </td>
                      <td className="border border-black px-2 text-center" dir="rtl">
                        {arabicPredikat}
                      </td>
                      <td className="border border-black px-2 text-center">{ketCell}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* KOTAK CATATAN */}
            <div className="mt-3 border border-black text-[10.5px]">
              <div className="px-2 py-0.5 font-bold border-b border-black">Catatan :</div>
              <div className="px-3 py-2 text-center font-bold leading-snug">
                {meta.catatan}
              </div>
            </div>

            {/* KOTAK KETERANGAN & ABSENSI */}
            <div className="mt-3 border border-black text-[10.5px] grid grid-cols-12">
              {/* KETERANGAN LEFT */}
              <div className="col-span-8 border-r border-black flex flex-col">
                <div className="border-b border-black py-0.5 px-2 text-center font-bold">
                  KETERANGAN
                </div>
                <div className="border-b border-black px-2 py-0.5">
                  1. Dengan Mempertimbangkan hasil laporan di atas, maka santri ini ditetapkan* :
                </div>
                <div className="border-b border-black px-2 py-0.5 text-center font-bold">
                  {meta.keputusan || 'Lulus'}
                </div>
                <div className="border-b border-black px-2 py-0.5">2. Kedisiplinan :</div>
                <div className="px-2 py-0.5 text-center font-bold">
                  {meta.kedisiplinan || 'B'}
                </div>
              </div>

              {/* ABSENSI RIGHT */}
              <div className="col-span-4 flex flex-col">
                <div className="border-b border-black py-0.5 px-2 text-center font-bold">
                  ABSENSI
                </div>
                <div className="flex-1 grid grid-cols-3">
                  <div className="border-r border-b border-black px-2 py-1 text-center">Sakit</div>
                  <div className="border-r border-b border-black px-2 py-1 text-center tabular-nums font-bold">
                    {sakitJpl}
                  </div>
                  <div className="border-b border-black px-2 py-1 text-center">JPL**</div>

                  <div className="border-r border-b border-black px-2 py-1 text-center">Izin</div>
                  <div className="border-r border-b border-black px-2 py-1 text-center tabular-nums font-bold">
                    {izinJpl}
                  </div>
                  <div className="border-b border-black px-2 py-1 text-center">JPL</div>

                  <div className="border-r border-black px-2 py-1 text-center">Alpa</div>
                  <div className="border-r border-black px-2 py-1 text-center tabular-nums font-bold">
                    {alpaJpl}
                  </div>
                  <div className="px-2 py-1 text-center">JPL</div>
                </div>
              </div>
            </div>

            {/* CATATAN KAKI & TANGGAL */}
            <div className="mt-1.5 flex items-start justify-between text-[10px]">
              <div className="space-y-0.5">
                <p>*) Pilih Salah satu</p>
                <p>**) Jam Pelajaran</p>
              </div>
              <div className="text-center pr-4">
                <p>
                  Jakarta,{' '}
                  <span className="border-b border-black px-2 pb-0.5 inline-block">
                    {meta.tanggalHijri}
                  </span>
                </p>
                <p className="mt-0.5">{meta.tanggalMasehi}</p>
              </div>
            </div>

            {/* TANDA TANGAN 3 KOLOM */}
            <div className="mt-3 grid grid-cols-3 text-center text-[10.5px]">
              <div className="flex flex-col justify-between">
                <p className="mt-4">Wali Santri</p>
                <div className="h-14" />
                <p>…….…………………….</p>
              </div>
              <div className="relative flex flex-col justify-between items-center">
                <div>
                  <p>Mengetahui,</p>
                  <p>Ketua Rumah Tahfizh Al-Jazary</p>
                </div>
                <div className="h-14 w-full relative flex items-center justify-center">
                  {signatures?.stempelUrl && (
                    <img
                      src={signatures.stempelUrl}
                      alt="Stempel Resmi RTAJ"
                      className="h-14 object-contain opacity-80 -ml-10 pointer-events-none"
                    />
                  )}
                  {signatures?.ketuaSignatureUrl && (
                    <img
                      src={signatures.ketuaSignatureUrl}
                      alt="Tanda Tangan Ketua RTAJ"
                      className="h-12 object-contain"
                    />
                  )}
                </div>
                <p className="font-bold">{meta.ketuaNama}</p>
              </div>
              <div className="flex flex-col justify-between items-center">
                <p className="mt-4">Musyrif Halqoh</p>
                <div className="h-14 flex items-center justify-center">
                  {musyrifSigUrl && (
                    <img
                      src={musyrifSigUrl}
                      alt={`Tanda Tangan ${musyrifName}`}
                      className="h-12 object-contain"
                    />
                  )}
                </div>
                <p className="font-bold">{musyrifName || 'Musyrif Halqoh'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
