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
  return baris.filter((p) => kategoriKirim(p) === "siap");
}

/** Field alasan blokir dari `/api/closing-exports/status`; semua opsional (backend lama). */
type AlasanKirim = {
  can_send: boolean;
  status: string;
  menu_belum_dipetakan?: readonly unknown[] | null;
  produk_dobel?: readonly unknown[] | null;
  produk_colorplate_dipetakan?: readonly unknown[] | null;
  menu_tanpa_warna?: readonly unknown[] | null;
  produk_belum_master?: readonly unknown[] | null;
  colorplate_tanpa_closing?: readonly unknown[] | null;
  warna_tidak_lengkap?: readonly unknown[] | null;
  transaksi_tanpa_pembayaran?: number | null;
  pembayaran_tidak_sama?: readonly unknown[] | null;
  /** Keterangan, bukan masalah tersendiri: tidak pernah memblokir. */
  warna_beda_qty?: readonly unknown[] | null;
};

/**
 * Ringkasan satu baris per jenis masalah — untuk tabel. Rincian lengkapnya
 * (nama menu/produk, warna, nominal) ada di dialog penyebab.
 */
export function ringkasanMasalahKirim(p: AlasanKirim): string[] {
  const n = (x: readonly unknown[] | null | undefined) => x?.length ?? 0;
  const hasil: string[] = [];
  if (n(p.menu_belum_dipetakan))
    hasil.push(`${n(p.menu_belum_dipetakan)} menu belum dipetakan`);
  if (n(p.produk_dobel))
    hasil.push(
      `${n(p.produk_dobel)} ProductID dipetakan ke lebih dari satu menu`,
    );
  if (n(p.produk_colorplate_dipetakan))
    hasil.push(
      `${n(p.produk_colorplate_dipetakan)} produk colorplate dipetakan ke menu`,
    );
  if (n(p.menu_tanpa_warna))
    hasil.push(`${n(p.menu_tanpa_warna)} menu belum punya warna piring`);
  if (n(p.warna_tidak_lengkap))
    hasil.push(
      `${n(p.warna_tidak_lengkap)} warna piring hanya ada di closing atau POS`,
    );
  if (n(p.produk_belum_master))
    hasil.push(`${n(p.produk_belum_master)} produk POS belum punya master`);
  if (n(p.colorplate_tanpa_closing))
    hasil.push("Colorplate terjual tanpa closing report");
  if (p.transaksi_tanpa_pembayaran)
    hasil.push(
      `${p.transaksi_tanpa_pembayaran} transaksi belum punya data pembayaran`,
    );
  if (n(p.pembayaran_tidak_sama))
    hasil.push(
      n(p.warna_beda_qty)
        ? `Pembayaran tidak sama dengan grand total (${n(p.warna_beda_qty)} warna piring beda jumlah)`
        : "Pembayaran tidak sama dengan grand total",
    );
  return hasil;
}

export type KategoriKirim = "siap" | "terkirim" | "tidak_bisa";

/**
 * Kelompok filter tab Kirim. `tidak_bisa` = tombol Kirim mati: ada masalah,
 * atau kiriman sebelumnya masih berjalan. `terkirim` = bisa dikirim, tetapi
 * isinya sama dengan kiriman terakhir yang sampai.
 */
export function kategoriKirim(p: AlasanKirim): KategoriKirim {
  if (!p.can_send) return "tidak_bisa";
  return p.status === "terkirim" ? "terkirim" : "siap";
}

/** Pilihan filter "Tampilkan" di tab Kirim. */
export type PilihanTampilKirim = "semua" | KategoriKirim;

/** Query param URL untuk pilihan itu; "semua" = param tidak ada. */
export const PARAM_TAMPIL_KIRIM = "kirim";

const KATEGORI_KIRIM: readonly KategoriKirim[] = [
  "siap",
  "tidak_bisa",
  "terkirim",
];

/** Nilai dari URL → pilihan; nilai asing (link lama, salah ketik) = "semua". */
export function bacaTampilKirim(
  nilai: string | null | undefined,
): PilihanTampilKirim {
  return KATEGORI_KIRIM.includes(nilai as KategoriKirim)
    ? (nilai as KategoriKirim)
    : "semua";
}
