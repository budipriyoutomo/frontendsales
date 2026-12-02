import { expect, test, type Page } from "@playwright/test";
import { masuk, type Peran } from "./helpers";

/**
 * UI-21 — buka setiap halaman dan setiap tab, pastikan tidak ada yang jatuh
 * ke error boundary atau menampilkan "rute tidak ada".
 *
 * Inilah yang luput saat UI-01: satu tab crash karena mock tertinggal dari
 * kontrak API, dan tidak ada test yang membuka tab itu.
 */

const HALAMAN: Record<Peran, string[]> = {
  admin: [
    "/dashboard",
    "/transaksi",
    "/status-sync",
    "/closing",
    "/closing?tab=laporan",
    "/closing?tab=kirim",
    "/produk",
    "/brand",
    "/product-group",
    "/product-group?tab=menu",
    "/closing-menu",
    "/closing-pesan",
    "/api-keys",
    "/pengguna",
    "/pengaturan",
  ],
  manager: [
    "/dashboard",
    "/transaksi",
    "/status-sync",
    "/closing",
    "/closing?tab=laporan",
  ],
  outlet: [
    "/dashboard",
    "/transaksi",
    "/status-sync",
    "/closing",
    "/closing?tab=laporan",
  ],
};

/** Teks yang hanya muncul kalau ada yang rusak. */
const TANDA_RUSAK = [
  "Halaman ini gagal dimuat",
  "Aplikasi gagal dimuat",
  // Pesan 404 dari KeadaanGagal (UI-05) — rute yang dipakai tidak ada.
  "Data atau fitur ini tidak ditemukan di server",
  "Tidak ada rute",
];

async function periksa(page: Page, jalur: string) {
  await page.goto(jalur);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Beri waktu query di halaman selesai; kartu yang gagal baru muncul
  // setelah request-nya dijawab.
  await page.waitForLoadState("networkidle");
  for (const teks of TANDA_RUSAK) {
    await expect(page.getByText(teks), `${jalur}: "${teks}"`).toHaveCount(0);
  }
}

for (const peran of Object.keys(HALAMAN) as Peran[]) {
  test.describe(`Smoke ${peran} (UI-21)`, () => {
    test("semua halaman dan tab termuat tanpa error", async ({ page }) => {
      test.setTimeout(120_000);
      await masuk(page, peran);
      for (const jalur of HALAMAN[peran]) {
        await periksa(page, jalur);
      }
    });
  });
}
