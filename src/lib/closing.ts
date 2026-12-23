import { formatAngka } from "@/lib/format";
import type { ClosingComparisonRow } from "@/types/domain";

/** Selisih bertanda: "+2", "−15" (tanda minus tipografis), "0", atau "—". */
export function formatSelisih(nilai: number | null | undefined): string {
  if (nilai === null || nilai === undefined || !Number.isFinite(nilai)) {
    return "—";
  }
  if (nilai === 0) return "0";
  const angka = formatAngka(Math.abs(nilai));
  return nilai > 0 ? `+${angka}` : `−${angka}`;
}

const rupiahBulat = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const rupiahPecahan = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Harga / nilai rupiah item closing v3. API mengirim string desimal 2 angka
 * (mis. "12500.50"). Berbeda dari `formatRupiah`, pecahan tidak dibulatkan ke
 * rupiah: nilainya harus sama persis dengan isi pesan pengirim.
 */
export function formatRupiahItem(nilai: string | null | undefined): string {
  if (nilai === null || nilai === undefined) return "—";
  const n = Number(nilai);
  if (nilai.trim() === "" || !Number.isFinite(n)) return "—";
  const format = Number.isInteger(n) ? rupiahBulat : rupiahPecahan;
  // `Intl` menyisipkan U+00A0 setelah "Rp"; diganti spasi biasa seperti formatRupiah.
  return format.format(n).replace(/ /g, " ");
}

export type TotalBaris = {
  sold: number;
  waste: number;
  adjustment: number;
  compensation: number;
};

/**
 * Kolom Total di perbandingan Colorplate vs POS: Total Sold = Colorplate
 * terjual + qty POS. POS tidak punya waste / adjustment / kompensasi, jadi
 * ketiganya dari Colorplate saja. Angka yang kosong (menu belum dipetakan,
 * atau baris yang hanya ada di POS) dihitung 0.
 */
export function totalBaris(baris: ClosingComparisonRow): TotalBaris {
  const n = (nilai: number | null | undefined) => nilai ?? 0;
  return {
    sold: n(baris.sold) + n(baris.pos_qty),
    waste: n(baris.waste),
    adjustment: n(baris.adjustment),
    compensation: n(baris.compensation),
  };
}

/**
 * Status log pesan RabbitMQ (`/api/closing-messages`, migrasi backend 013).
 * Semua selain `ditolak` sudah tersimpan dan di-ack; `ditolak` masuk DLQ.
 */
export const STATUS_PESAN = {
  baru: { label: "Baru", nada: "baik" },
  revisi: { label: "Revisi", nada: "baik" },
  revisi_lama: { label: "Revisi lama", nada: "peringatan" },
  duplikat: { label: "Duplikat", nada: "netral" },
  ditolak: { label: "Ditolak", nada: "buruk" },
} as const;

export type StatusPesan = keyof typeof STATUS_PESAN;

export const URUTAN_STATUS_PESAN: readonly StatusPesan[] = [
  "baru",
  "duplikat",
  "revisi",
  "revisi_lama",
  "ditolak",
];

/**
 * Status kirim rekap ke API eksternal per outlet × tanggal produksi
 * (`/api/closing-exports/status`, backend Fase 8) — dibanding kiriman
 * terakhir yang sampai.
 */
export const STATUS_KIRIM = {
  belum_dikirim: { label: "Belum dikirim", nada: "netral" },
  terkirim: { label: "Terkirim", nada: "baik" },
  perlu_kirim_ulang: { label: "Perlu kirim ulang", nada: "peringatan" },
} as const;

/** Status satu kiriman (`/api/closing-exports`). `duplikat` = sudah ada di API tujuan. */
export const STATUS_LOG_KIRIM = {
  mengirim: { label: "Mengirim", nada: "peringatan" },
  terkirim: { label: "Terkirim", nada: "baik" },
  duplikat: { label: "Sudah ada", nada: "baik" },
  gagal: { label: "Gagal", nada: "buruk" },
} as const;

/**
 * 409 stale_sequence: API tujuan sudah memegang versi lebih baru dan kiriman
 * ini TIDAK disimpan. Backend mencatatnya `gagal` + HTTP 409 (409 lain =
 * `duplikat`). Mengulangnya pasti ditolak lagi; yang benar kirim rekap baru.
 */
export function ditolakSequenceUsang(log: {
  status: string;
  http_status?: number | null;
}) {
  return log.status === "gagal" && log.http_status === 409;
}

/** Kiriman yang belum sampai bisa diulang dengan messageId yang sama. */
export function bisaDiulang(
  log: { status: string; http_status?: number | null } | null | undefined,
) {
  if (!log) return false;
  if (ditolakSequenceUsang(log)) return false;
  return log.status === "gagal" || log.status === "mengirim";
}

/** `["data", "items", 0, "sold"]` → `data.items[0].sold` (lokasi error Pydantic). */
export function formatLokasiError(loc: unknown): string {
  if (!Array.isArray(loc) || loc.length === 0) return "(pesan)";
  return loc
    .map((bagian, i) =>
      typeof bagian === "number"
        ? `[${bagian}]`
        : i === 0
          ? String(bagian)
          : `.${String(bagian)}`,
    )
    .join("");
}

export function formatJson(nilai: unknown): string {
  return JSON.stringify(nilai, null, 2);
}

/**
 * Peringatan consumer closing ditulis untuk log server. Yang punya padanan
 * untuk pengguna diterjemahkan (UI-16); sisanya tampil apa adanya.
 */
const PERINGATAN: Record<string, string> = {
  "outlet belum terdaftar di api_keys": "Outlet belum punya API key",
};

export function teksPeringatan(w: string): string {
  return PERINGATAN[w] ?? w;
}

/**
 * Rekap yang ikut "Kirim semua": tombol Kirim-nya aktif (`can_send` — tanpa
 * blokir dan tidak sedang dikirim) dan isinya belum ada di API tujuan.
 * `terkirim` dilewati: isinya sama dengan kiriman terakhir yang sampai.
 */
export function siapKirimMassal<
  T extends { can_send: boolean; status: string },
>(baris: readonly T[]): T[] {
  return baris.filter((p) => p.can_send && p.status !== "terkirim");
}
