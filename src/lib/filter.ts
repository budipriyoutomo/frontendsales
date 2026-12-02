/**
 * Filter global dashboard (TODO 4.1) yang hidup di URL (TODO 4.8).
 *
 * Alasan menyimpannya di URL dan bukan di state React: laporan penjualan itu
 * sesuatu yang orang kirim ke orang lain ("lihat omzet OUT1 bulan Maret").
 * Kalau filter hanya di memori, tautannya tidak membawa apa-apa dan tombol
 * back tidak mengembalikan apa pun.
 */

export type Filter = {
  /** `yyyy-mm-dd` */
  start_date: string;
  /** `yyyy-mm-dd` */
  end_date: string;
  /** Tidak ada berarti semua outlet. */
  outlet?: string;
  /**
   * Kode brand — hanya outlet milik brand ini. Digabung AND dengan `outlet`
   * di backend, jadi outlet di luar brand menghasilkan data kosong.
   */
  brand?: string;
};

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

/**
 * `toISOString()` sengaja dihindari: fungsi itu mengubah ke UTC lebih dulu,
 * jadi jam 00:30 WIB akan tercatat sebagai tanggal kemarin.
 */
export function dateKeTanggal(d: Date): string {
  const bulan = String(d.getMonth() + 1).padStart(2, "0");
  const hari = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${bulan}-${hari}`;
}

/** Kebalikan `dateKeTanggal`: `yyyy-mm-dd` → `Date` lokal jam 00:00. */
export function tanggalKeDate(nilai: string): Date {
  const [tahun, bulan, hari] = nilai.split("-").map(Number);
  return new Date(tahun, bulan - 1, hari);
}

function tanggalSah(nilai: string | null): string | null {
  if (!nilai || !POLA_TANGGAL.test(nilai)) return null;

  // Pola saja tidak cukup — "2026-13-45" lolos regex tapi bukan tanggal.
  const [tahun, bulan, hari] = nilai.split("-").map(Number);
  const d = new Date(tahun, bulan - 1, hari);
  const cocok =
    d.getFullYear() === tahun &&
    d.getMonth() === bulan - 1 &&
    d.getDate() === hari;

  return cocok ? nilai : null;
}

/**
 * Sama dengan `REPORT_MAX_RANGE_DAYS` di backend: rentang lebih panjang
 * ditolak 422, karena query-nya memindai sebagian besar data penjualan.
 */
export const MAKS_HARI_RENTANG = 366;

const MS_SEHARI = 24 * 60 * 60 * 1000;

/** Selisih hari kalender `end_date - start_date`. */
export function panjangRentangHari(
  rentang: Pick<Filter, "start_date" | "end_date">,
): number {
  // Dihitung di UTC: tanggal lokal bisa melompat sejam saat pergantian DST.
  const keUtc = (nilai: string) => {
    const [tahun, bulan, hari] = nilai.split("-").map(Number);
    return Date.UTC(tahun, bulan - 1, hari);
  };
  return Math.round(
    (keUtc(rentang.end_date) - keUtc(rentang.start_date)) / MS_SEHARI,
  );
}

export function rentangDefault(hariIni: Date = new Date()): {
  start_date: string;
  end_date: string;
} {
  const mulai = new Date(
    hariIni.getFullYear(),
    hariIni.getMonth(),
    hariIni.getDate() - 29,
  );

  return {
    start_date: dateKeTanggal(mulai),
    end_date: dateKeTanggal(hariIni),
  };
}

/**
 * Periode pembanding (UI-18): panjangnya sama, berakhir sehari sebelum
 * rentang terpilih. Outlet dan brand ikut, supaya yang dibandingkan
 * irisan data yang sama.
 */
export function rentangSebelumnya(filter: Filter): Filter {
  const hari = panjangRentangHari(filter) + 1;
  const mulai = tanggalKeDate(filter.start_date);
  const akhirBaru = new Date(
    mulai.getFullYear(),
    mulai.getMonth(),
    mulai.getDate() - 1,
  );
  const mulaiBaru = new Date(
    mulai.getFullYear(),
    mulai.getMonth(),
    mulai.getDate() - hari,
  );
  return {
    ...filter,
    start_date: dateKeTanggal(mulaiBaru),
    end_date: dateKeTanggal(akhirBaru),
  };
}

/** Pilihan cepat rentang tanggal — "N hari terakhir", termasuk hari ini. */
export const PRESET_HARI = [7, 30, 90] as const;

export function rentangPreset(
  hari: number,
  hariIni: Date = new Date(),
): { start_date: string; end_date: string } {
  const mulai = new Date(
    hariIni.getFullYear(),
    hariIni.getMonth(),
    hariIni.getDate() - (hari - 1),
  );
  return { start_date: dateKeTanggal(mulai), end_date: dateKeTanggal(hariIni) };
}

/**
 * Preset yang persis menggambarkan rentang ini (UI-06), supaya tombolnya bisa
 * ditandai aktif. Harus berakhir hari ini — "7 hari minggu lalu" panjangnya
 * sama tapi bukan "7 hari terakhir".
 */
export function presetAktif(
  rentang: Pick<Filter, "start_date" | "end_date">,
  hariIni: Date = new Date(),
  daftar: readonly number[] = PRESET_HARI,
): number | undefined {
  if (rentang.end_date !== dateKeTanggal(hariIni)) return undefined;
  const panjang = panjangRentangHari(rentang) + 1;
  return daftar.find((hari) => hari === panjang);
}

export function bacaFilter(
  params: URLSearchParams,
  hariIni: Date = new Date(),
): Filter {
  const def = rentangDefault(hariIni);

  let start_date = tanggalSah(params.get("start_date")) ?? def.start_date;
  let end_date = tanggalSah(params.get("end_date")) ?? def.end_date;

  // Rentang terbalik akan selalu mengembalikan nol baris, dan user akan
  // mengira datanya yang hilang. Dibetulkan diam-diam.
  if (start_date > end_date) [start_date, end_date] = [end_date, start_date];

  const outlet = params.get("outlet")?.trim();
  const brand = params.get("brand")?.trim();

  return {
    start_date,
    end_date,
    outlet: outlet ? outlet : undefined,
    brand: brand ? brand : undefined,
  };
}

/**
 * `dasar` adalah URL yang sedang berlaku. Param di luar filter (mis. group
 * terpilih, 10.12) dibawa serta — tanpanya, mengganti tanggal diam-diam
 * mengosongkan pilihan lain di halaman.
 *
 * `offset` justru **dibuang**: halaman transaksi menyimpan nomor halaman di
 * URL, dan filter baru dengan offset lama membuka hasilnya di baris ke-101 —
 * tabel tampak kosong padahal datanya ada. Pemanggil yang memang sedang
 * berpindah halaman memasang `offset` sendiri setelah ini.
 */
export function filterKeSearchParams(
  filter: Filter,
  dasar?: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(dasar);
  params.set("start_date", filter.start_date);
  params.set("end_date", filter.end_date);
  if (filter.outlet) params.set("outlet", filter.outlet);
  else params.delete("outlet");
  if (filter.brand) params.set("brand", filter.brand);
  else params.delete("brand");
  params.delete("offset");
  return params;
}

/** Bentuk yang dipakai sebagai query string ke API. */
export function filterKeQuery(filter: Filter): Record<string, string> {
  const query: Record<string, string> = {
    start_date: filter.start_date,
    end_date: filter.end_date,
  };
  if (filter.outlet) query.outlet = filter.outlet;
  if (filter.brand) query.brand = filter.brand;
  return query;
}
