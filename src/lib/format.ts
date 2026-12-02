/**
 * Pemformatan tampilan, Indonesia / `id-ID` (keputusan 0.4).
 *
 * Dikumpulkan di satu berkas supaya "Rp 4.418.375" dan "12 Sep 2026" ditulis
 * dengan cara yang sama di seluruh aplikasi — bukan sepuluh `toLocaleString`
 * yang perlahan berbeda satu sama lain.
 */

const LOCALE = "id-ID";

const rupiah = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const angka = new Intl.NumberFormat(LOCALE);

const tanggalPendek = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const tanggalWaktu = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * `Intl` menyisipkan U+00A0 setelah "Rp". Diganti spasi biasa supaya pencarian
 * teks di test dan penyalinan oleh user tidak tersandung karakter tak terlihat.
 */
function rapikan(teks: string): string {
  return teks.replace(/ /g, " ");
}

export function formatRupiah(nilai: number | null | undefined): string {
  if (nilai === null || nilai === undefined || !Number.isFinite(nilai)) {
    // Lebih jujur daripada "Rp 0", yang terbaca seolah omzetnya memang nol.
    return "—";
  }
  return rapikan(rupiah.format(nilai));
}

/**
 * `desimal` memaksa jumlah digit di belakang koma — dipakai satu kolom
 * tabel supaya "2,00" dan "2,50" sejajar (UI-23). Tanpa itu id-ID bawaan
 * (maks 3 desimal, tanpa nol di belakang).
 */
export function formatAngka(
  nilai: number | null | undefined,
  desimal?: number,
): string {
  if (nilai === null || nilai === undefined || !Number.isFinite(nilai)) {
    return "—";
  }
  if (desimal === undefined) return rapikan(angka.format(nilai));
  return rapikan(
    new Intl.NumberFormat(LOCALE, {
      minimumFractionDigits: desimal,
      maximumFractionDigits: desimal,
    }).format(nilai),
  );
}

/** Desimal terbanyak di satu kolom angka, dibatasi `maks`. */
export function desimalKolom(nilai: readonly number[], maks = 2): number {
  let hasil = 0;
  for (const n of nilai) {
    if (!Number.isFinite(n)) continue;
    for (let d = 0; d <= maks; d++) {
      // Toleransi floating point: 1.25 * 100 bukan selalu 125 persis.
      if (Math.abs(n * 10 ** d - Math.round(n * 10 ** d)) < 1e-9) {
        hasil = Math.max(hasil, d);
        break;
      }
      if (d === maks) hasil = maks;
    }
  }
  return hasil;
}

function keTanggal(nilai: string | Date | null | undefined): Date | null {
  if (!nilai) return null;
  const d = nilai instanceof Date ? nilai : new Date(nilai);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatTanggal(nilai: string | Date | null | undefined): string {
  const d = keTanggal(nilai);
  // Outlet yang belum pernah sync tidak boleh merender tanggal kosong (7.5).
  return d ? rapikan(tanggalPendek.format(d)) : "—";
}

export function formatTanggalWaktu(
  nilai: string | Date | null | undefined,
): string {
  const d = keTanggal(nilai);
  return d ? rapikan(tanggalWaktu.format(d)) : "—";
}

/**
 * Untuk kolom backend yang menyimpan UTC tanpa zona — semua `created_at`,
 * `updated_at`, `last_synced_at`, `sent_at` diisi `utcnow()`.
 * `new Date("2026-10-02T15:15:00")` membacanya sebagai waktu LOKAL, jadi
 * 22:15 WIB akan tampil 15:15. Tanpa offset, ditambahkan "Z" dulu.
 *
 * BUKAN untuk waktu dari mesin POS (`paid_time`, `close_time`) — itu jam
 * lokal outlet.
 */
export function bacaWaktuUtc(nilai: string | null | undefined): Date | null {
  if (!nilai) return null;
  const berZona = /(Z|[+-]\d{2}:?\d{2})$/i.test(nilai);
  return keTanggal(berZona ? nilai : `${nilai}Z`);
}

export function formatTanggalWaktuUtc(
  nilai: string | null | undefined,
): string {
  return formatTanggalWaktu(bacaWaktuUtc(nilai));
}

/**
 * Lama tunggu dalam bahasa manusia, untuk pesan `429` (TODO 2.6).
 * "Coba lagi dalam 5 menit" jauh lebih berguna daripada "login gagal".
 */
export function formatDurasiTunggu(detik: number): string {
  const total = Math.max(0, Math.ceil(detik));

  if (total < 60) return `${total} detik`;

  const menit = Math.floor(total / 60);
  const sisa = total % 60;

  return sisa === 0 ? `${menit} menit` : `${menit} menit ${sisa} detik`;
}
