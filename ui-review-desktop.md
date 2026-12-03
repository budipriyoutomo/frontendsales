# UI/UX Review — Desktop

Repo: `frontendsales` (Maharasa Sync) · Tanggal review: 1 Des 2026
Scope: **desktop saja (≥1280px)**. Mobile ditunda ke review terpisah.

Metode: build lokal (`next dev`) dengan `e2e/mock-backend.mjs`, Chrome 1440×900,
login sebagai `admin` dan `outlet`, mode terang dan gelap, plus baca kode komponen
terkait.

Aturan repo tetap berlaku: **TDD wajib** — test merah dulu, baru perbaikan.

---

## Cakupan

| Halaman / elemen                            | Diperiksa | Catatan                                                       |
| ------------------------------------------- | :-------: | ------------------------------------------------------------- |
| Login                                       |    ✅     |                                                               |
| Dashboard (admin, outlet, dark)             |    ✅     |                                                               |
| Transaksi + dialog Detail transaksi         |    ✅     |                                                               |
| Status Sync                                 |    ✅     |                                                               |
| Closing — Perbandingan POS / Daftar laporan |    ✅     |                                                               |
| Closing — Kirim ke API                      |    ✅     | Crash sudah diperbaiki (UI-01)                                |
| Mapping Closing + dialog Atur mapping       |    ✅     |                                                               |
| Pesan RabbitMQ + dialog Detail pesan        |    ✅     |                                                               |
| API Key + dialog Cabut key                  |    ✅     |                                                               |
| Product Group                               |    ✅     | Tab "Menu satuan" dibuka smoke E2E (mock)                     |
| Brand                                       |    ⚠️     | Outlet per brand: tampil di mock, belum dicek ke backend asli |
| Produk                                      |    ⚠️     | Tampil di mock, belum dicek ke backend asli                   |
| Pengguna, Pengaturan, User menu             |    ✅     |                                                               |

> Produk, Outlet per brand, dan Pembayaran per jenis perlu dicek ulang ke backend
> sungguhan. Sekalian: **mock backend tertinggal dari kontrak API** (lihat UI-21).

---

## 🔴 P1 — Bug / salah informasi

### UI-01 · Tab "Kirim ke API" membuat seluruh halaman Closing crash ✅

> Selesai di `fix/ui-bug-cepat` (4ba5ff0). Crash hanya terjadi di mock: backend
> selalu mengirim semua array (wajib di `closing_schema.py`). Pemicunya mock
> `/api/closing-exports/status`, bukan `/api/sales/export`.

- **Gejala:** klik tab → seluruh halaman diganti "Halaman ini gagal dimuat".
- **Penyebab:** `TypeError: Cannot read properties of undefined (reading 'length')`
  di `AlasanBlokir` (`src/components/closing/closing-export-panel.tsx` ±L310–325).
  Salah satu array (`tanpaMaster`, `tanpaClosing`, `warnaTidakLengkap`,
  `pembayaranTidakSama`, …) tidak ada di response.
- **Fix:**
  - [x] Default setiap array ke `[]` (default destructuring di `AlasanBlokir`).
  - [x] Mock `/api/closing-exports/status` dilengkapi `menu_tanpa_warna`,
        `warna_tidak_lengkap`, `transaksi_tanpa_pembayaran`, `pembayaran_tidak_sama`.
  - [x] Pasang error boundary **per panel/tab**, supaya satu tab gagal tidak
        menjatuhkan filter dan tab lain. (`feat/ui-polish` fe9c4e5,
        `BatasGalat` di setiap kartu Dashboard dan tab Closing.)
- **Test:** render panel dengan response yang field-nya hilang → panel tampil,
  tidak throw.

### UI-02 · Dialog terkunci di lebar 384px ✅

> Selesai di `fix/ui-bug-cepat` (4ba5ff0). Yang kena 15 dialog, bukan 3.

- **Gejala:** Detail transaksi, Atur mapping, dan Detail pesan tampil sempit
  (~384px) di desktop. Tabel item jadi padat, dan teks panjang di Atur mapping
  terbungkus berkali-kali.
- **Penyebab:** `src/components/ui/dialog.tsx` memberi `sm:max-w-sm`. Pemanggil
  mengoper `max-w-3xl` / `max-w-2xl` **tanpa prefix `sm:`**, jadi `sm:max-w-sm`
  yang menang di ≥640px.
- **Fix:**
  - [x] `sale-detail-dialog.tsx` L47 → `sm:max-w-3xl`
  - [x] `closing-message-detail-dialog.tsx` L70 → `sm:max-w-3xl`
  - [x] `closing-menu-mapping-dialog.tsx` L318 → `sm:max-w-2xl`
  - [x] 12 dialog lain ikut diganti ke `sm:max-w-*`.
  - [x] Test pengaman `src/test/dialog-width.test.ts` menolak `max-w-*` polos.
  - [x] Cek visual di browser (dialog mapping, tambah pengguna, detail —
        Chrome 1440×900).

### UI-03 · Grafik Omzet harian menyembunyikan hari tanpa penjualan ✅

> Selesai di `fix/ui-error-chart`. Logika di `src/lib/daily.ts` (`isiHariKosong`).

- **Gejala:** dengan rentang 30 hari, sumbu X hanya menampilkan 10–12 Sep.
  Hari tanpa data hilang, dan `type="monotone"` menarik kurva mulus di antara
  titik. Outlet yang berhenti sync jadi tidak terlihat di grafik.
- **File:** `src/components/dashboard/daily-chart.tsx` (L129).
- **Fix:**
  - [x] Isi setiap tanggal dalam `start_date..end_date` dengan nilai `0`
        untuk hari kosong (dihitung di UTC, tanpa date-fns).
  - [x] Ganti `type="monotone"` → `type="linear"` supaya tidak ada puncak palsu.
- **Test:** data 3 hari dalam rentang 7 hari → chart menerima 7 titik.

### UI-04 · "Produk terlaris" tidak sesuai labelnya ✅

> Selesai di `fix/ui-bug-cepat` (4ba5ff0). Backend mengurutkan berdasarkan
> `total_qty` (`get_top_products`). Sort ulang di frontend tidak benar: hasilnya
> tetap 10 teratas versi qty, hanya disusun beda.

- **Gejala:** subjudulnya "10 produk dengan omzet tertinggi", tapi #1 Es Teh
  Rp 960.000 berada di atas #2 Nasi Goreng Rp 1.600.000.
- **File:** `src/components/dashboard/top-products.tsx`. Frontend tidak
  mengurutkan ulang.
- **Fix (pilih satu):**
  - [x] Subjudul diubah jadi "10 produk dengan qty terbanyak".

### UI-05 · Pesan error teknis tampil ke pengguna ✅

> Selesai di `fix/ui-error-chart`. Pesan 4xx selain 404 tetap dari backend,
> karena memang ditulis untuk pengguna (akses ditolak, validasi).

- **Gejala:** "Tidak ada rute GET /api/sales/payments" tampil di kartu.
  Pengguna bisnis tidak bisa berbuat apa-apa dengan info ini.
- **File:** `src/components/dashboard/states.tsx` (`KeadaanGagal`, L52) memakai
  `error.message` mentah.
- **Fix:**
  - [x] Pemetaan pesan berdasarkan status: 404 → "Data atau fitur ini tidak
        ditemukan di server", 5xx → "Server sedang bermasalah", jaringan →
        pesan `NetworkError`.
  - [x] Detail teknis (status + pesan asli) dipindah ke `<details>` "Detail
        teknis" (tertutup default, tampil untuk semua role — `ApiError` tidak
        membawa method/path).

---

## 🟠 P2 — Kegunaan

### UI-06 · Tombol preset 7/30/90 hari tanpa state aktif ✅

> Selesai di `feat/ui-filter-identitas` (2dad762). Logika di `src/lib/filter.ts`
> (`rentangPreset`, `presetAktif`). Sejak UI-07 preset ada di dalam popover.

- **File:** `src/components/dashboard/filter-bar.tsx` (`PRESET`, `pakaiPreset`).
- **Fix:**
  - [x] Hitung preset yang cocok dengan filter (`end_date` = hari ini dan
        panjang rentang = N hari).
  - [x] Preset yang cocok diberi `variant="secondary"` dan `aria-pressed`.
  - [ ] ~~Pertimbangkan `ToggleGroup` (shadcn).~~ Tidak dipakai: `Button` +
        `aria-pressed` sudah cukup, tanpa komponen baru.
- Berlaku juga di Transaksi dan Closing, karena komponennya sama.

### UI-07 · Input tanggal tampil format US (`11/02/2026`, `mm/dd/yyyy`) ✅

> Selesai di `feat/ui-filter-identitas` (af0753e).
> `src/components/form/date-range-picker.tsx`. Klik pertama memulai rentang
> baru, klik kedua langsung menerapkan. Tanggal setelah hari ini dimatikan.
> Pesan RabbitMQ memakai tombol "Semua tanggal" untuk mengosongkan.

- **Gejala:** native `type="date"` mengikuti locale browser. Ini bertabrakan
  dengan konvensi `id-ID` (`12 Sep 2026`) di seluruh aplikasi. Di Pesan
  RabbitMQ placeholder-nya `mm/dd/yyyy`.
- **File:** `filter-bar.tsx` L122/L136, `closing-messages-view.tsx` L154/L168.
- **Fix:**
  - [x] Satu komponen `DateRangePicker` (Popover + Calendar, keduanya sudah
        terpasang) dengan label lewat `formatTanggal`.
  - [x] Preset dimasukkan ke dalam popover.
  - [x] Cek visual di browser (lebar popover dua bulan), terang dan gelap.

### UI-08 · Outlet tampil sebagai kode (`OUTLET_001`) ✅

> Selesai di `feat/ui-filter-identitas` (8429711) + sync-api
> `feat/outlet-name` (0188cd9). `/api/outlets` tidak punya nama sebelumnya;
> sekarang membawa `outlet_name` dari closing report terbaru (tanpa
> perubahan skema). Outlet yang belum pernah closing tetap tampil kode.
> Role outlet tidak memanggil `/api/outlets` (403), jadi tetap melihat kode.
> Mapping Closing tidak punya kolom outlet — tidak diubah.

- **Halaman:** Dashboard (Omzet per outlet), Transaksi, Status Sync, API Key,
  Pesan RabbitMQ, Mapping, Closing — Perbandingan POS.
- Closing — Daftar laporan **sudah benar**: nama di atas, kode kecil di bawah.
- **Fix:**
  - [x] Buat satu komponen `<OutletLabel code name />` dengan pola Daftar
        laporan, lalu pakai di semua tabel.
  - [x] Sumbu Y chart outlet memakai nama.
  - [x] Pilihan outlet di FilterBar: "Nama (KODE)".
  - [x] Merge sync-api `feat/outlet-name` sebelum frontend — sudah di main
        sync-api (a3dccd0), frontend menyusul (abb995a).
  - [x] `src/types/api.ts` di-generate dari `app.openapi()` sync-api main
        (2c139cf) — isinya sama dengan edit tangan, plus param `q`.
- Kalau API belum mengirim `outlet_name`, ambil dari `useOutlets()`.

### UI-09 · Tabel Perbandingan POS terpotong di kanan ✅

> Selesai di `feat/ui-tabel` (340f8c1). Dicek di Chrome 1440×900: tiga
> kolom tetap terlihat saat digulir ke Total Kompensasi.

- **Gejala:** di 1440px kolom "Total Kompensasi" terpotong. Saat discroll ke
  samping, kolom Tgl/Outlet/Menu ikut hilang.
- **File:** `src/components/closing/closing-view.tsx` (L223, `overflow-x-auto`).
- **Fix:**
  - [x] Tiga kolom pertama `sticky left-0` dengan background (lebar tetap,
        pemisah pakai inset shadow).
  - [ ] ~~Sembunyikan grup "Total" secara default~~ — tidak dikerjakan:
        Total Sold dkk. angka konsolidasi yang dibaca langsung, dan kolom
        sticky sudah menyelesaikan masalah konteks hilang.

### UI-10 · Header tabel panjang tidak sticky ✅

> Selesai di `feat/ui-tabel` (340f8c1). `sticky top-14` ke halaman tidak
> jalan: `overflow-x-auto` di wadah tabel membuat scroll container sendiri.
> Gantinya `<Table stickyHeader>`: wadah setinggi `100dvh - 8rem` menggulir
> sendiri dan `thead` menempel di atasnya. Konsekuensi: tabel panjang punya
> scroll di dalam halaman.

- **Gejala:** Transaksi menampilkan 50 baris (±1.900px). Setelah scroll, nama
  kolom tidak terlihat lagi.
- **Fix:**
  - [x] Semua tabel yang memakai `Paginasi` memakai `stickyHeader`
        (dijaga `src/test/sticky-header.test.ts`).

### UI-11 · Peringatan di Closing hanya berupa teks polos ✅

> Selesai di `feat/ui-tabel` (340f8c1). Varian baru `Alert variant="warning"`.

- **Gejala:** "3 menu belum punya angka POS… Petakan menu" — tiga paragraf
  polos, dan link aksinya tidak terlihat sebagai link.
- **Fix:**
  - [x] Satu `Alert` (variant warning) berisi daftar butir. Setiap butir punya
        badge jumlah + `Button variant="link"` ("Petakan menu →",
        "Buka master produk →").

### UI-12 · Urutan isi dialog Atur mapping ✅

> Selesai di `feat/ui-form-aksi` (d1ccb94, ae703be). Region "Status di POS"
> hanya tampil kalau menu sudah ditandai (bersama tombol Lepas tanda).

- **Gejala:** paragraf "Pengali = …" muncul paling atas, sebelum ada field
  pengali. Tugas utamanya (cari produk POS) justru di paling bawah.
- **File:** `src/components/admin/closing-menu-mapping-dialog.tsx`.
- **Fix:**
  - [x] Urutan baru: (1) Cari produk POS + daftar terpetakan + pengali,
        (2) Warna piring, (3) "Tandai tidak ada di POS" sebagai aksi
        sekunder di footer.
  - [x] Penjelasan pengali dipindah ke helper text di samping field-nya
        (`aria-describedby` di setiap input pengali).

### UI-13 · Aksi destruktif tidak dibedakan ✅

> Selesai di `feat/ui-form-aksi` (d2216a3).

- **API Key:** "Revoke" bergaya ghost, sejajar dengan "Rotate".
  → [x] beri `variant="destructive"` (atau ghost dengan teks merah).
- **Product Group / Pengguna:** "Nonaktifkan" berupa outline netral.
  → [x] beri teks merah plus konfirmasi singkat. Product Group sudah punya
  konfirmasi; Pengguna kini lewat AlertDialog.

### UI-14 · Layout Dashboard berlubang untuk role outlet ✅

> Selesai di `fix/ui-bug-cepat` (4ba5ff0).

- **Gejala:** role outlet tidak punya kartu "Omzet per outlet", jadi
  "Produk terlaris" hanya mengisi setengah lebar dan sisi kanannya kosong.
- **File:** `src/components/dashboard/dashboard-view.tsx` L65 (`xl:grid-cols-2`).
- **Fix:**
  - [x] Kalau kartu outlet tidak ditampilkan, grid tidak dibagi dua, jadi
        Produk terlaris full width.

### UI-15 · Input kode outlet diketik bebas ✅ (sebagian di API Key)

> Selesai di `feat/ui-form-aksi` (9603c3f, 103166c).
>
> - Pengguna: Select dari `/api/outlets`, label "Nama (KODE)".
> - API Key: **tetap diketik**. `/api/outlets` bersumber dari `api_keys`
>   sendiri, jadi tidak ada daftar outlet _tanpa_ key untuk dipilih. Gantinya:
>   kode yang sudah punya key ditolak sebelum dikirim, dan kode yang hanya
>   beda huruf besar/kecil diperingatkan. Risiko salah ketik outlet baru
>   tetap ada sampai ada master outlet.

- **Halaman:** API Key ("Kode outlet") dan Pengguna ("Kode outlet (wajib)").
- **Risiko:** salah ketik membuat key atau user untuk outlet yang tidak ada.
- **Fix:**
  - [x] Ganti dengan `Select`/combobox dari `useOutlets()` (Pengguna).
  - [ ] Master outlet (kode + nama) di backend supaya API Key juga bisa
        memilih — butuh keputusan dan migrasi.

---

## 🟡 P3 — Konsistensi & polish

### UI-16 · Istilah campur Inggris–Indonesia ✅

> Selesai di `feat/ui-polish` (c6fe040). Glosarium di `README.md`.
> "sampai" sudah hilang sejak UI-07 (pemilih rentang).

| Sekarang                                | Usulan                                              |
| --------------------------------------- | --------------------------------------------------- |
| Closing Report (judul)                  | Laporan Closing                                     |
| Rotate / Revoke (tombol)                | Ganti key / Cabut key (dialognya sudah "Cabut key") |
| Mapping Closing (menu)                  | samakan dengan judul: "Mapping Menu Closing"        |
| Pesan RabbitMQ                          | Pesan Closing Masuk (RabbitMQ di "Cara kerja")      |
| Product Group                           | Grup Produk                                         |
| `admin / manager / outlet` (kolom Role) | Admin / Manajer / Outlet                            |
| "outlet belum terdaftar di api_keys"    | "Outlet belum punya API key"                        |
| "sampai" (label huruf kecil)            | "Sampai tanggal"                                    |

- [x] Buat glosarium singkat di `README.md`, lalu terapkan ke `lib/auth/access.ts`
      (label menu) dan judul halaman.

### UI-17 · Pola "tambah data" tidak seragam ✅

> Selesai di `feat/ui-form-aksi` (9603c3f, 103166c, fc40aa4, ba6646a).
> Saran group dari data penjualan tetap tampil di halaman; klik saran
> membuka dialog yang sudah terisi.

- Produk: tombol "Tambah produk" di header → dialog.
- Brand, Product Group, API Key, Pengguna: form inline yang selalu terbuka di
  atas tabel. Form Pengguna memakan ±230px walau jarang dipakai.
- [x] Seragamkan: tombol primer di `PageHeader actions` → dialog.

### UI-18 · Kartu ringkasan tanpa pembanding ✅

> Selesai di `feat/ui-polish` (2a19f75) **tanpa perubahan backend**:
> `/api/sales/summary` diminta sekali lagi untuk periode sebelumnya
> (`rentangSebelumnya`). Diskon sengaja tanpa pembanding.

- [x] Tambah delta terhadap periode sebelumnya dengan panjang sama
      ("▲ naik 12% vs 30 hari sebelumnya").

### UI-19 · Status Sync tanpa ringkasan ✅

> Selesai di `feat/ui-polish` (3d63025). Badge = tidak mengirim data +
> belum pernah sync ("perlu dicek" tidak dihitung). Sidebar polling 5 menit.

- [x] Tambah baris ringkas di atas tabel: "1 outlet tidak mengirim data ·
      1 belum pernah sync · 1 normal". Kalau ada masalah, tampilkan juga badge
      di menu sidebar "Status Sync".

### UI-20 · Transaksi tanpa pencarian dan total ✅

> Selesai di `feat/ui-polish` (7cc02d9) + sync-api `feat/sales-search`
> (0fe5aeb, param `q` di `/api/sales`). Void = total list − summary, tanpa
> endpoint baru. Saat mencari, hanya jumlah hasil yang tampil.

- [x] Kolom cari no. struk.
- [x] Baris ringkas di atas tabel: total struk, total dibayar, dan jumlah void
      untuk filter aktif.

### UI-21 · Mock backend tertinggal dari kontrak API ✅

> Selesai di `feat/ui-polish` (75aaec9). Smoke langsung menangkap satu crash
> (bentuk payments salah di mock baru) → jadi alasan error boundary UI-01.

- Route yang tidak ada: `GET /api/sales/payments`, `GET /api/products`,
  `GET /api/brands/outlets` (ketiganya ada di backend).
- [x] Response `/api/closing-exports/status` kurang field (pemicu UI-01) —
      sudah dilengkapi.
- [x] Lengkapi `e2e/mock-backend.mjs` (ditulis tangan; generate dari
      openapi belum).
- [x] Tambah E2E smoke: buka setiap halaman dan setiap tab → tidak ada
      error boundary yang muncul (`e2e/smoke.spec.ts`, tiga role).

### UI-22 · Font bergantung pada Google Fonts saat build ✅

> Selesai di `feat/ui-polish` (9af829b). Bukan paket `geist` (npm install di
> Windows berisiko merusak lockfile untuk CI Linux) — woff2 disalin dari
> paket `next` ke `src/app/fonts`, dimuat dengan `next/font/local`.

- `src/app/layout.tsx` memakai `next/font/google` (Geist). Di environment build
  tanpa akses ke Google, font jatuh ke serif bawaan.
- [x] Pakai paket `geist` (`geist/font/sans`) atau `next/font/local`.

### UI-23 · Detail kecil ✅

> Selesai di `feat/ui-polish` (93a63d9, 290caf4).

- [x] Detail transaksi menampilkan "ID 1" (ID internal). Ganti dengan
      no. struk, atau sembunyikan.
- [x] Pengaturan: kartu Tema yang terpilih tidak diberi ikon ✓, padahal kartu
      Warna aksen diberi. Samakan.
- [x] Pengaturan, Pratinjau: "Tautan" tidak bergaya link.
- [x] Rekap per product group: angka desimal "2,5" di kolom Terjual. Pastikan
      ini memang qty porsi, lalu ratakan jumlah desimalnya (`2,50` atau
      `2,5` konsisten).
- [x] Login: tambah tombol tampilkan/sembunyikan kata sandi.

---

## Cek mode gelap (3 Des 2026)

Dashboard, pemilih tanggal, Laporan Closing (Alert warning, kolom sticky),
Transaksi, dialog mapping, Pengguna, Status Sync, Pengaturan — semua terbaca.
Satu temuan kecil yang sudah ada sebelum review: bulatan warna "Netral" di
Pengaturan hampir tak terlihat di latar gelap (warnanya sama dengan kartu).

## Urutan kerja yang disarankan

1. **Bug cepat (±½ hari):** ~~UI-01, UI-02, UI-14, UI-05~~ ✅ (+ UI-04)
2. **Akurasi data:** ~~UI-03, UI-04~~ ✅
3. **Filter & identitas:** ~~UI-06, UI-07, UI-08~~ ✅
4. **Tabel:** ~~UI-09, UI-10, UI-11~~ ✅
5. **Form & aksi:** ~~UI-12, UI-13, UI-15, UI-17~~ ✅
6. **Polish:** ~~UI-16, UI-18–UI-23~~ ✅
