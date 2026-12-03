import type { Filter } from "@/lib/filter";
import type { DailyRow } from "@/types/domain";

const MS_SEHARI = 24 * 60 * 60 * 1000;

function keUtc(tanggal: string): number {
  const [tahun, bulan, hari] = tanggal.split("-").map(Number);
  return Date.UTC(tahun, bulan - 1, hari);
}

function dariUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Melengkapi omzet harian dengan setiap tanggal di `start_date..end_date`
 * (UI-03). Backend hanya mengirim hari yang ada transaksinya; tanpa ini
 * grafik melompati hari kosong, sehingga outlet yang berhenti sync tidak
 * terlihat. Hari kosong diberi nilai 0.
 *
 * Dihitung di UTC supaya pergantian DST tidak membuat tanggal dobel/hilang.
 * Baris di luar rentang dipertahankan, lalu semuanya diurutkan per tanggal.
 */
export function isiHariKosong(
  data: DailyRow[],
  rentang: Pick<Filter, "start_date" | "end_date">,
): DailyRow[] {
  const mulai = keUtc(rentang.start_date);
  const akhir = keUtc(rentang.end_date);
  if (!Number.isFinite(mulai) || !Number.isFinite(akhir) || mulai > akhir)
    return data;

  const perTanggal = new Map<string, DailyRow>();
  for (const r of data) if (r.sale_date) perTanggal.set(r.sale_date, r);

  for (let ms = mulai; ms <= akhir; ms += MS_SEHARI) {
    const tanggal = dariUtc(ms);
    if (!perTanggal.has(tanggal))
      perTanggal.set(tanggal, {
        sale_date: tanggal,
        total_transactions: 0,
        total_amount: 0,
      });
  }

  return [...perTanggal.values()].sort((a, b) =>
    (a.sale_date ?? "").localeCompare(b.sale_date ?? ""),
  );
}
