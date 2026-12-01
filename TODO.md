# TODO — Dashboard Frontend (Next.js)

Repo: `D:\Project\maharasa\sync-frontend` — **terpisah** dari `sync-api`.
Stack terpasang: Next.js 16.3.5 · React 19.2.8 · Tailwind v4 · TypeScript 5 ·
Vitest 4 · Testing Library · MSW 2 · TanStack Query 5. Dokumen ini ditulis dari kontrak API yang
sudah diverifikasi langsung ke server yang berjalan — awalnya 26 endpoint,
semuanya dites 200 dengan token dan 401 tanpa token. Setelah Fase 10,
`openapi.json` memuat 30 path (lihat 10.2–10.3).

Aturan yang berlaku sama seperti backend: **TDD wajib** — test merah dulu,
baru implementasi.

---

## Fase 0 — Keputusan yang harus diambil sebelum menulis kode

Empat hal ini menentukan struktur seluruh aplikasi. Menundanya berarti
menulis ulang nanti.

- [x] **0.1 Lokasi & nama repo:** `D:\Project\maharasa\sync-frontend`, git repo sendiri.

- [x] **0.2 Cara menyimpan token — DIPUTUSKAN: opsi A (BFF, httpOnly cookie).**

  Dashboard ini bisa membaca dan **membuat ulang API key semua outlet**
  (`POST /api/api-keys/{outlet}/rotate` mengembalikan key mentah). Artinya
  token admin yang dicuri = seluruh kunci POS dicuri.

  | Opsi                                               | Konsekuensi                                                                                                                                                                                                                |
  | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | **A. BFF — token di httpOnly cookie (disarankan)** | Route Handler Next jadi proxy ke FastAPI. Token tidak pernah tersentuh JavaScript, jadi XSS tidak bisa mencurinya. Server Component bisa fetch data. CORS jadi tidak relevan (satu origin). Biaya: satu lapis proxy tipis. |
  | B. Token di `localStorage`                         | Paling sedikit kode, tapi XSS apa pun = token admin bocor. Semua fetch harus client-side.                                                                                                                                  |
  | C. Access token di memori + refresh di cookie      | Aman di tengah, tapi hilang tiap refresh halaman sampai refresh token dipakai — kedip di setiap reload.                                                                                                                    |

  Backend tetap Bearer seperti sekarang; cookie hanya antara browser dan Next.
  Konsekuensi untuk Fase 2: login diposting ke Route Handler Next, bukan
  langsung ke FastAPI.

- [x] **0.3 UI kit — DIPUTUSKAN: Tailwind + shadcn/ui.** Komponen ditempel ke
      repo (`src/components/ui/`), bukan dependency — bebas diubah. Preset
      `radix-nova`, base color neutral, ikon lucide. Chart: Recharts lewat
      `components/ui/chart.tsx`.

  Komponen `form` shadcn sengaja **tidak** dipasang: dia menyeret
  `react-hook-form` + `zod`, sedangkan form di aplikasi ini kecil-kecil
  dan sudah cukup dengan state terkendali biasa.

- [x] **0.4 Bahasa antarmuka — DIPUTUSKAN: Indonesia, `id-ID`.**
      `<html lang="id">`, angka `Rp 4.418.375`, tanggal `12 Sep 2026`.
      Semuanya lewat `src/lib/format.ts` — satu tempat, bukan sepuluh
      `toLocaleString` yang perlahan berbeda.

  Nilai yang tidak ada dirender `—`, **bukan** `Rp 0`: "Rp 0" terbaca
  seolah omzetnya memang nol padahal datanya tidak ada (lihat 4.11).

---

## Fase 0b — PEMBLOKIR dari sisi backend

- [x] **0.5 Angka omzet salah kolom — SUDAH DIPERBAIKI.** `get_summary`,
      `get_daily_sales`, dan `get_sales_by_outlet` tadinya menjumlahkan
      `ReceiptTotalAmount`, dan kolom itu **jumlah item, bukan uang** —
      terbukti `ReceiptTotalAmount == sum(orderdetail.Amount)` di 14/14 baris.

  Diputuskan: omzet = **`ReceiptPayPrice`** (yang benar-benar dibayar).
  Diperbaiki dengan TDD — 14 test merah dulu, lalu hijau. Dikunci oleh
  `TestOmzetPakaiKolomUang`, yang mengunci **pilihan kolomnya**, bukan
  sekadar angkanya.

  Terverifikasi ke database: summary sekarang **Rp 4.418.375**
  (sebelumnya Rp 109), rata-rata Rp 315.598 per struk.
  Fase 4 tidak lagi terblokir.

- [x] **0.6 Bentuk response tidak seragam.** `/api/auth/*` mengembalikan objek
      polos (`{access_token, refresh_token, user, ...}`), semua endpoint lain
      dibungkus `{success, data}`.

  **DIPUTUSKAN: backend tidak diubah, client yang menangani dua bentuk.**
  Alasan: endpoint auth sudah berjalan dan mengubahnya menyentuh kontrak
  yang dipakai di luar dashboard. Amplop dikenali hanya kalau `success`
  **dan** `data` dua-duanya ada — jadi objek polos seperti `{data: 42}`
  lolos apa adanya. Dikunci oleh test di `src/lib/api/client.test.ts`.

---

## Fase 1 — Fondasi proyek

- [x] 1.1 `create-next-app` — App Router, TypeScript, Tailwind, ESLint.
- [x] 1.2 Prettier + ESLint disepakati, jalan di pre-commit.
- [x] 1.3 Struktur folder: `app/`, `components/`, `lib/`, `hooks/`, `types/`.
- [x] 1.4 `.env.local` → `API_BASE_URL=http://localhost:8000`. _(BFF: tidak perlu `NEXT_PUBLIC_`)_
      Catatan: `CORS_ORIGINS` backend sudah `http://localhost:3000` (port
      default Next), jadi tidak perlu diubah.
- [x] 1.5 **Generate tipe dari `/openapi.json`** (`openapi-typescript`).
      Jangan mengetik ulang tipe response — backend sudah ter-skema penuh,
      dan tipe yang diketik tangan akan berbeda diam-diam saat backend berubah.
      Hasil: `src/types/api.ts` (2.188 baris, 26 path). Regenerasi dengan
      `npm run gen:api` saat backend berubah. `openapi.json` disimpan sebagai
      salinan **lokal** (masuk `.gitignore`, lihat 10.2) supaya generate tidak
      menuntut backend hidup.
- [x] 1.6 Client HTTP terpusat: base URL, header auth, penanganan error seragam.
- [x] 1.7 TanStack Query untuk cache + state server. Provider di
      `src/app/providers.tsx`, dipakai lewat `src/hooks/` (mis. `use-sales.ts`).

### Test Fase 1

- [x] 1.8 Vitest + Testing Library + jsdom jalan (`npm test`, config di `vitest.config.mts`).
- [x] 1.9 MSW (Mock Service Worker) untuk memalsukan API di test. Server di
      `src/test/msw/server.ts`.
- [x] 1.10 Test: client HTTP menempelkan header `Authorization`.
- [x] 1.11 Test: client membongkar `{success, data}` **dan** objek polos (lihat 0.6).

---

## Fase 2 — Autentikasi

Fakta dari backend:

- Access token **30 menit**, refresh token **7 hari**.
- `POST /api/auth/login` dibatasi **10 percobaan / 5 menit per alamat**;
  melewati batas → `429` + header `Retry-After`.
- `POST /api/auth/refresh` mengembalikan access token baru **dari data user
  terkini** — jadi perubahan role langsung berlaku tanpa login ulang.
- Logout hanya penanda; token dibuang di sisi klien.

- [x] 2.1 Halaman `/login`.
- [x] 2.2 Simpan token sesuai keputusan 0.2.
- [x] 2.3 Middleware Next: redirect ke `/login` kalau belum masuk.
- [x] 2.4 Auto-refresh saat access token mau habis.
      Dikerjakan **reaktif, bukan berdasarkan timer**: proxy BFF menembak
      ulang sekali setelah kena `401` (`src/lib/api/bff.ts`), dan halaman
      server yang menemukan token mati dilempar ke `/api/auth/renew` —
      Server Component tidak boleh memasang cookie, Route Handler boleh.
      Hasilnya sama tanpa perlu menebak-nebak sisa umur token di klien.
- [x] 2.5 Interceptor global: `401` → coba refresh sekali; gagal → logout.
- [x] 2.6 Tangani `429` — tampilkan sisa detik dari `Retry-After`,
      jangan sekadar "login gagal" (user akan mengira passwordnya salah).
- [x] 2.7 Halaman ganti password (`POST /api/auth/change-password`,
      wajib mengirim `current_password`).
- [x] 2.8 Paksa ganti password saat pertama masuk — admin pertama dibuat
      dengan password sementara.

  Backend (`sync-api`) menambahkan kolom `must_change_password`, migrasi
  `005_must_change_password.sql`. Siklus hidupnya:
  `create_user` → TRUE, `set_password` (reset admin) → TRUE,
  `ganti_password_sendiri` → FALSE. Dikunci 7 test.

  DEFAULT FALSE, bukan TRUE — disengaja: baris yang sudah ada dibuat
  sebelum kolom ini lahir, dan memberi TRUE pada mereka akan memaksa
  setiap user yang sedang berjalan ganti password di login berikutnya.

  Frontend: layout `(app)` melempar ke `/ganti-password` sebelum halaman
  apa pun terbuka.

  **Catatan struktur — jangan dibatalkan.** `/ganti-password` berada di
  route group `(ganti-password)`, DI LUAR `(app)`. Pengecualian berbasis
  pathname sempat dicoba dan gagal: pathname hanya tersedia lewat header
  titipan `proxy.ts`, dan header itu **tidak sampai pada request RSC**,
  jadi penjaga memantulkan halaman ganti-password ke dirinya sendiri tanpa
  henti. Dijaga oleh test yang memeriksa letak berkasnya.

### Test Fase 2

- [x] 2.9 Login sukses menyimpan token dan pindah halaman.
- [x] 2.10 Kredensial salah menampilkan pesan, tidak membuka dashboard.
- [x] 2.11 `429` menampilkan pesan tunggu, bukan pesan kredensial salah.
- [x] 2.12 `401` di tengah sesi memicu refresh, lalu mengulang request.
- [x] 2.13 Refresh yang gagal melempar ke `/login`.
- [x] 2.14 Halaman terlindungi tidak bisa dibuka tanpa token.

---

## Fase 3 — Layout & hak akses

Tiga role: `admin`, `manager`, `outlet`.

| Endpoint                                                            | admin | manager |                 outlet                 |
| ------------------------------------------------------------------- | :---: | :-----: | :------------------------------------: |
| `/api/sales/*` (summary, daily, top-products, list, detail, export) |  ya   |   ya    | ya, **otomatis terkunci ke outletnya** |
| `/api/sales/by-group`, `/api/sales/product-groups` (Fase 10)        |  ya   |   ya    | ya, **otomatis terkunci ke outletnya** |
| `/api/sales/by-outlet`                                              |  ya   |   ya    |                   —                    |
| `/api/outlets`                                                      |  ya   |   ya    |                   —                    |
| `/api/outlets/sync-status`                                          |  ya   |   ya    |                   ya                   |
| `/api/api-keys/*`                                                   |  ya   |    —    |                   —                    |
| `/api/product-groups/*` (Fase 10)                                   |  ya   |    —    |                   —                    |
| `/api/users/*`                                                      |  ya   |    —    |                   —                    |

Penting: untuk role `outlet`, parameter `?outlet=` **diabaikan server**.
Scope diambil dari identitas, bukan dari query. Jadi filter outlet di UI
harus disembunyikan untuk role itu — bukan demi keamanan (server sudah
menjaga), tapi supaya tidak membingungkan.

- [x] 3.1 Shell: sidebar + topbar + area konten.
- [x] 3.2 Menu menyesuaikan role.
- [x] 3.3 Komponen `<RequireRole>` untuk halaman.
- [x] 3.4 Halaman 403 yang jelas, bukan layar kosong.
- [x] 3.5 Menu user: nama, role, outlet, ganti password, logout.
- [x] 3.6 Responsif — sidebar jadi drawer di layar kecil.

### Test Fase 3

- [x] 3.7 Manager tidak melihat menu API key & user.
- [x] 3.8 Role outlet tidak melihat pemilih outlet.
- [x] 3.9 Membuka `/pengguna` sebagai manager → 403, bukan crash.
      Dikunci oleh `src/components/auth/require-role.test.tsx` — termasuk
      bahwa isi halamannya **tidak ikut terkirim**, bukan sekadar
      disembunyikan CSS.

---

## Fase 4 — Dashboard

- [x] 4.1 Filter global: rentang tanggal + outlet (outlet hanya admin/manager).
- [x] 4.2 Kartu ringkasan — `GET /api/sales/summary`
      → `{total_transactions, total_amount, total_discount, average_per_transaction}`
- [x] 4.3 Grafik omzet harian — `GET /api/sales/daily`
      → `[{sale_date, total_transactions, total_amount}]`
- [x] 4.4 Perbandingan antar outlet — `GET /api/sales/by-outlet` (admin/manager)
- [x] 4.5 Produk terlaris — `GET /api/sales/top-products`
      params: `outlet`, `start_date`, `end_date`, `product_group`,
      `limit` (default 10, maks 100)
      → `[{product_id, product_name, product_group, total_qty, total_amount}]`
- [x] 4.6 Keadaan kosong yang masuk akal (outlet baru, belum ada transaksi).
- [x] 4.7 Skeleton saat memuat, bukan layar kosong yang berkedip.
- [x] 4.8 Filter tersimpan di URL — supaya bisa dibagikan & tombol back jalan.

### Test Fase 4

- [x] 4.9 Kartu menampilkan angka dari API, terformat `id-ID`.
- [x] 4.10 Ganti rentang tanggal memicu request ulang dengan param benar.
- [x] 4.11 Data kosong → pesan, bukan `NaN` atau `Rp 0` yang menyesatkan.
- [x] 4.12 Error API → pesan + tombol coba lagi.

---

## Fase 5 — Transaksi

- [x] 5.1 Tabel — `GET /api/sales/`
      params: `outlet`, `start_date`, `end_date`, `limit` (default 50, **maks 500**), `offset`
      → `{success, data:[...], pagination:{limit, offset, total, has_more}}`
- [x] 5.2 Pagination pakai `has_more` + `total` dari response.
- [x] 5.3 Detail — `GET /api/sales/{transaction_id}` (beserta item).
- [x] 5.4 Export CSV — `GET /api/sales/export` mengembalikan **stream CSV**,
      bukan JSON. Perlu ditangani sebagai blob download, dan nama file diambil
      dari header `Content-Disposition`.
- [x] 5.5 Tandai transaksi `Deleted=1` (void) secara visual.

  Backend (`sync-api`) kini mengekspos `deleted` di `SaleResponse` —
  aditif, tanpa migrasi karena kolomnya sudah ada. Dikunci 5 test.

  Frontend memakai kolom itu, bukan lagi menebak lewat `void_staff_id`.
  Penting karena `Deleted` adalah kolom yang **sama** yang dipakai
  endpoint laporan untuk mengecualikan baris: penanda yang berbeda
  membuat tabel dan kartu ringkasan bercerita beda soal struk yang sama.

  Catatan lama yang masih berlaku: `/api/sales/` **masih menyertakan**
  transaksi void, sedangkan endpoint laporan mengecualikannya —
  inkonsistensi yang backend sengaja tunda (item 4.5 di `TODO.md`
  sync-api). Sampai diputuskan, angka di tabel dan di kartu ringkasan
  bisa berbeda.

### Test Fase 5

- [x] 5.6 Tabel merender baris dari API.
- [x] 5.7 Klik halaman berikutnya mengirim `offset` yang benar.
- [x] 5.8 `has_more: false` menonaktifkan tombol berikutnya.
- [x] 5.9 Export memicu unduhan, bukan menampilkan CSV mentah di layar.

---

## Fase 6 — Administrasi (khusus admin)

### API key outlet

- [x] 6.1 Daftar — `GET /api/api-keys` (hanya `key_prefix`, tidak pernah key mentah).
- [x] 6.2 Buat — `POST /api/api-keys` `{outlet_code}`.
      Outlet yang sudah punya key ditolak **409** — tampilkan sebagai
      "outlet ini sudah punya key, gunakan Rotate", bukan "terjadi kesalahan".
- [x] 6.3 Rotate — `POST /api/api-keys/{outlet_code}/rotate`.
- [x] 6.4 Revoke — `POST /api/api-keys/{outlet_code}/revoke`.
- [x] 6.5 **Dialog key sekali-lihat.** `create` dan `rotate` adalah satu-satunya
      response yang memuat `api_key` mentah. Harus ada tombol salin dan
      peringatan jelas; kalau dialog ditutup, key itu hilang selamanya.
- [x] 6.6 Konfirmasi ketik-nama-outlet sebelum rotate/revoke — keduanya
      **langsung mematikan mesin POS di lapangan**.

### User

- [x] 6.7 Daftar — `GET /api/users`
- [x] 6.8 Buat — `POST /api/users` `{email, password, role, outlet_code?, full_name?}`
      (password minimal 8 karakter; role `outlet` **wajib** `outlet_code` → 422)
- [x] 6.9 Ubah — `PATCH /api/users/{id}` `{full_name?, role?, outlet_code?, is_active?}`
- [x] 6.10 Reset password — `POST /api/users/{id}/password`
- [x] 6.11 Tampilkan pagar backend sebagai UI, jangan biarkan jadi error 400:
  - akun sendiri tidak bisa dinonaktifkan / diturunkan → matikan tombolnya
  - admin aktif terakhir tidak bisa diturunkan / dinonaktifkan
  - `email` tidak bisa diubah → field dikunci saat edit

### Test Fase 6

- [x] 6.12 Key mentah tampil sekali dan bisa disalin.
- [x] 6.13 409 saat buat key duplikat → pesan mengarahkan ke Rotate.
- [x] 6.14 Rotate butuh konfirmasi ketik nama outlet.
- [x] 6.15 Tombol nonaktifkan mati untuk akun sendiri.
- [x] 6.16 Membuat user role `outlet` tanpa outlet → pesan validasi di field.

---

## Fase 7 — Status sync per outlet

- [x] 7.1 `GET /api/outlets/sync-status` — kapan tiap outlet terakhir mengirim data.
- [x] 7.2 Tandai outlet yang sudah lama tidak sync (POS mati / jaringan putus).
      Ini halaman paling berguna secara operasional — outlet yang diam berarti
      omzetnya hilang dari laporan, dan tidak ada yang memberi tahu.
- [x] 7.3 Auto-refresh berkala.

### Test Fase 7

- [x] 7.4 Outlet yang basi tampil dengan penanda.
- [x] 7.5 Outlet yang belum pernah sync tidak merender tanggal kosong.

---

## Fase 8 — Kualitas

E2E berjalan terhadap **backend tiruan** (`e2e/mock-backend.mjs`) yang meniru
kontrak FastAPI, bukan terhadap FastAPI sungguhan. Sengaja: seluruh lapisan
yang berisiko ada di sisi frontend — `proxy.ts`, Route Handler, cookie
httpOnly, refresh 401 — dan semuanya tetap teruji, sementara CI tidak perlu
Postgres maupun user ter-seed. Kontrak ke FastAPI diverifikasi terpisah
langsung ke server yang berjalan.

Playwright menyalakan sendiri backend tiruan lalu `next build && next start`
(bukan `next dev`) — yang sampai ke pengguna adalah hasil build, dan selisih
keduanya justru yang ingin ditangkap. Jalankan dengan `npm run test:e2e`.

- [x] 8.1 Playwright E2E: login → dashboard → transaksi → logout.
      `e2e/alur-utama.spec.ts`. Termasuk yang tidak terlihat dari layar:
      cookie sesi benar-benar `httpOnly` dan tidak terbaca `document.cookie`,
      `next=` mengembalikan user ke halaman yang tadi dituju, dan **401 di
      tengah sesi di-refresh diam-diam** tanpa user terlempar ke `/login`.
- [x] 8.2 E2E: alur buat & rotate API key.
      `e2e/api-key.spec.ts`. Key mentah disalin lewat clipboard sungguhan
      lalu dipastikan **hilang** setelah dialog ditutup; 409 mengarahkan ke
      Rotate; rotate dan revoke sama-sama menuntut kode outlet diketik ulang.
- [x] 8.3 E2E per role (admin, manager, outlet).
      `e2e/peran.spec.ts`. Manager membuka `/pengguna` mendapat 403 dan isi
      halamannya **tidak ikut terkirim**; role outlet hanya melihat tiga menu,
      tanpa pemilih outlet, dan tabelnya tidak pernah memuat OUTLET_002.
- [x] 8.4 GitHub Actions: lint + unit test + build + Playwright.
      `.github/workflows/ci.yml` — job `check` (lint, typecheck, unit test +
      ambang cakupan, build) dan job `e2e` (Playwright, laporan diunggah
      kalau gagal).
- [x] 8.5 Ambang cakupan test untuk `lib/` dan `hooks/`.
      Ambang 80% (stmt/branch/func/line) di `vitest.config.mts`, dijalankan
      lewat `npm run test:coverage`. Saat ini 89% stmt / 82% branch.

  Provider **istanbul**, bukan v8: `@vitest/coverage-v8` menuntut Node >=
  22 sedangkan mesin ini Node 20 dan diam-diam melaporkan 0%. Versinya
  juga harus dikunci sama dengan vitest (4.1.11) — `--legacy-peer-deps`
  sempat memasang v5 yang gagal dengan
  `coverageFilesDirectory is required`.

  `session.ts` dan `current-user.ts` dikecualikan: keduanya `server-only`
  dan memanggil `cookies()`, jadi tidak bisa dijalankan di jsdom sama
  sekali. Jalurnya diverifikasi langsung ke server yang berjalan.

- [x] 8.6 Error boundary + halaman 500.
      `app/(app)/error.tsx` (shell tetap terpasang, jadi user bisa pindah
      halaman), `app/global-error.tsx` (tanpa bergantung pada CSS aplikasi,
      karena dia menggantikan root layout), dan `app/not-found.tsx`.
      Yang ditampilkan hanya `digest`, bukan pesan error asli.
- [x] 8.7 Cek aksesibilitas dasar (fokus keyboard, label form, kontras).
      Dijalankan dengan **axe-core sungguhan** (`src/test/a11y.test.tsx`),
      bukan pemeriksaan manual: WCAG 2 A/AA pada form login, form ganti
      sandi, tabel status sync, dan halaman 403 — nol pelanggaran. Plus urutan
      Tab dan kirim-dengan-Enter.

  Warna grafik divalidasi terpisah terhadap permukaan kartu yang
  sebenarnya (`#ffffff` terang, `#171717` gelap): kontras >= 3:1 di kedua
  mode. Status sync dan penanda void selalu memakai ikon + teks, tidak
  pernah warna saja.

---

## Fase 9 — Deploy

- [x] 9.1 Dockerfile (multi-stage, `output: "standalone"`).
      Tiga tahap (deps → builder → runner), jalan sebagai user non-root.
      Terverifikasi: `.next/standalone/server.js` benar-benar dihasilkan.
- [x] 9.2 `API_BASE_URL` per environment.
      Dibaca saat runtime (bukan saat build), jadi satu image yang sama bisa
      dipakai di semua environment. `.env.example` ikut di-commit.
- [x] 9.3 ~~Tambahkan origin produksi ke `CORS_ORIGINS` backend~~
      **TIDAK DIPERLUKAN.** Opsi BFF dipilih di 0.2, jadi browser tidak
      pernah memanggil FastAPI langsung — semua request lewat Route Handler
      di origin yang sama. CORS tidak pernah ikut bermain.
- [x] 9.4 Jangan bocorkan secret ke bundel klien — hanya `NEXT_PUBLIC_*`
      yang boleh sampai ke browser.
      **Terverifikasi, bukan diasumsikan:** setelah `next build`, pencarian
      `API_BASE_URL` dan `localhost:8000` di `.next/static/` mengembalikan
      0 berkas. Tidak ada satu pun variabel `NEXT_PUBLIC_*` di proyek ini.

---

## Fase 10 — Product Group Dinamis

Dicatat: 2026-09-15 · Status: **selesai (10.1–10.20)** — 230 unit test, 33/33 E2E, lint, typecheck, dan ambang cakupan lolos.
Ditinjau ulang 2026-09-16: dua bug ditemukan dan diperbaiki, lihat catatan di
10.9 (chip hilang saat daftar gagal) dan 10.12 (`offset` terbawa saat filter
diganti — merusak paginasi halaman transaksi).

> **Penomoran.** Di `sync-api/TODO.md` ini "Fase 6", tapi Fase 6 di dokumen ini
> sudah dipakai Administrasi. Keputusan lengkapnya (A1–A5) ada di sana.

Dulu backend hanya mengenal `COLORPLATE` yang tertanam di kode. Sekarang group
yang dipublish ke RabbitMQ diatur admin lewat tabel `product_group_mappings`.
**Tanpa halaman ini, group baru hanya bisa ditambahkan lewat API langsung.**

Fakta dari backend:

- **Nama group dinormalisasi:** spasi di ujung dibuang, huruf besar.
  `colorplate ` tersimpan sebagai `COLORPLATE`. Response selalu dalam bentuk
  normal — jangan membandingkannya dengan input mentah user.
- **Tidak ada DELETE** (`405`). Group dimatikan lewat `PATCH`. Nama tidak bisa
  diubah; salah ketik = buat baru, nonaktifkan yang lama.
- **`409`** untuk duplikat, termasuk group yang sedang nonaktif.
- **Dua daftar yang berbeda — jangan tertukar di UI:**
  `/api/sales/product-groups` = group yang **ada di data** (ter-scope outlet);
  `/api/product-groups` = group yang **dipublish** (admin).
- `/api/sales/by-group` masih **ikut menghitung** transaksi `Deleted=1`, sama
  seperti `/colorplate` (backend TODO 4.5) — angkanya bisa beda dengan kartu
  ringkasan.
- Mengaktifkan group baru langsung mengubah event RabbitMQ pada publish
  berikutnya. Consumer harus sudah siap menerima event tanpa field `platecolor`.

### Tipe & kontrak

- [x] 10.1 `src/types/api.ts` di-generate ulang (2026-09-15) — hanya penambahan,
      `tsc --noEmit` lolos.
- [x] 10.2 `openapi.json` diperbarui (30 path, format ringkas sama seperti
      response FastAPI). `api.ts` yang di-generate dari salinan ini **identik** dengan
      hasil generate sebelumnya, jadi generate tanpa backend tidak lagi mundur.
      Catatan: `openapi.json` ada di `.gitignore` (baris 42) — salinannya **hanya
      lokal**, tidak ikut commit. Mesin lain tetap perlu `npm run gen:api` ke backend
      yang hidup.
- [x] 10.3 Diverifikasi ke server yang berjalan (uvicorn terhadap salinan database
      `maharasa_pos_uji`): **22/22 sesuai kontrak di lampiran** — 200/201 admin,
      401 tanpa token, 403 manager & outlet di `/api/product-groups`, 403 outlet
      meminta outlet lain, 404 id tidak ada, 405 `DELETE`, 409 duplikat, 422 nama
      kosong/spasi atau `is_active` tidak dikirim.

### Kelola mapping (admin)

- [x] 10.4 Halaman `/product-group` — entri `NAV` dengan `roles: ["admin"]` di
      `src/lib/auth/access.ts`, plus ikon baru di union `icon` (`group` → lucide
      `Layers`). Halaman: `src/app/(app)/product-group/page.tsx`, dibungkus
      `RequireRole` seperti `/api-keys`.
- [x] 10.5 Daftar — `GET /api/product-groups` →
      `[{id, product_group, is_active, created_at, updated_at}]`, termasuk yang
      nonaktif. Status pakai ikon + teks, bukan warna saja (8.7).
- [x] 10.6 Tambah — `POST /api/product-groups` `{product_group, is_active?}` → `201`.
  - `409` → "group ini sudah terdaftar — aktifkan dari daftar", bukan
    "terjadi kesalahan" (pola 6.2).
  - `422` (kosong, spasi saja, > 255 karakter) → pesan di field.
  - Pratinjau bentuk normal: "akan tersimpan sebagai `COLORPLATE`".
  - Sarankan group dari `/api/sales/product-groups` yang belum dipetakan.

  Aturan normalisasi ditiru di `src/lib/product-group.ts`, **hanya spasi** yang
  dibuang (bukan `trim()`), sama dengan `strip(" ")` di backend — pratinjau yang
  lebih rajin akan menjanjikan nama yang tidak pernah tersimpan. Nama tetap
  dikirim mentah; normalisasi wewenang backend. Kosong/spasi/> 255 ditolak di
  klien tanpa request; 422 dari server tetap dipetakan ke field. `is_active`
  tidak ditawarkan di form — group baru selalu aktif (default backend).
  Saran mengecualikan group yang sudah terdaftar **walau nonaktif**, karena
  menambahkannya pasti 409.

- [x] 10.7 Aktif/nonaktif — `PATCH /api/product-groups/{id}` `{is_active}`, dengan
      konfirmasi: berlaku pada publish berikutnya dan mengubah event yang diterima
      consumer.
      Konfirmasi klik biasa, bukan ketik-ulang seperti 6.6: efeknya baru terasa
      di publish berikutnya dan bisa dibalik dengan satu klik, beda dengan
      rotate/revoke yang langsung mematikan POS.
- [x] 10.8 Tanpa tombol hapus. Jelaskan singkat di halaman kenapa: barisnya
      disimpan sebagai jejak group apa saja yang pernah dipublish.

### Rekap per group (dashboard)

- [x] 10.9 Dropdown group — `GET /api/sales/product-groups` → `string[]`, ikut
      filter outlet (role `outlet` otomatis ter-scope).
      Hook `useSalesProductGroups` dipakai bersama oleh rekap (10.10), filter
      Produk terlaris (10.11), dan saran di halaman kelola (10.6). Di rekap,
      bentuknya tombol pilih-banyak (`aria-pressed`), bukan `Select`, karena
      beberapa group bisa dipilih sekaligus.
      Kalau daftarnya gagal dimuat, chip untuk group yang sedang terpilih tetap
      dirender (plus tautan muat ulang): rekap di bawahnya memakai pilihan itu,
      jadi harus tetap ada cara melepasnya.
- [x] 10.10 Rekap — `GET /api/sales/by-group?product_group=A&product_group=B&outlet&start_date&end_date`
      → `[{product_group, product_name, outlet_code, sale_date, sold}]`.
      Beberapa group dikirim sebagai **param berulang**, bukan dipisah koma.
      `sold` bisa desimal.
      `src/components/dashboard/group-recap.tsx`. Tanpa group terpilih tidak ada
      request sama sekali (backend mewajibkan `product_group`). Catatan void
      (`Deleted=1` ikut terhitung) ditulis di deskripsi kartu.

  **Perbaikan di client HTTP:** `buildUrl` tadinya `params.set` + `String(value)`,
  jadi array terkirim sebagai `COLORPLATE,,PROMO BANDUNG` — satu group yang tidak
  ada, hasilnya diam-diam kosong. Sekarang array → `append` per nilai.

- [x] 10.11 Filter `product_group` di Produk terlaris (4.5) memakai dropdown yang
      sama (10.9). **Tidak lagi terblokir:** backend kini menormalisasi filter
      `top-products` seperti `by-group`, dan varian nama untuk produk yang sama
      digabung jadi satu baris. Terverifikasi di server: `' promo bandung'`
      menemukan item yang tersimpan sebagai `' PROMO BANDUNG'`.
      `top-products` hanya menerima **satu** group, jadi pilihannya terpisah
      dari rekap: `Select` tunggal di header kartu.
- [x] 10.12 Group terpilih tersimpan di URL bersama filter lain (pola 4.8).
      Param: `product_group` (berulang, rekap) dan `top_product_group` (tunggal,
      Produk terlaris). `filterKeSearchParams` kini membawa param lain di URL —
      sebelumnya mengganti tanggal atau outlet diam-diam mengosongkan pilihan
      group.

  **`offset` justru dibuang, dan itu disengaja.** `FilterBar` dipakai juga di
  halaman transaksi, yang menyimpan nomor halaman di URL. Saat "bawa param lain"
  ditambahkan, mengganti rentang tanggal dari halaman 3 mempertahankan
  `offset=100`: hasil filter baru dibuka di baris ke-101 dan tabelnya tampak
  kosong padahal datanya ada. Dikunci di `filter.test.ts` dan
  `filter-bar.test.tsx` — halaman transaksi tidak punya test khusus untuk ini,
  jadi pagarnya dipasang di komponen yang dipakai bersama.

- [x] 10.13 Jangan pakai `/api/sales/colorplate` untuk komponen baru — itu hanya
      alias lama; pakai `by-group`.

### Test Fase 10

- [x] 10.14 `409` saat menambah duplikat → pesan mengarahkan ke daftar.
      `src/components/admin/product-groups-view.test.tsx`, termasuk memastikan
      istilah "PATCH" dari `detail` backend tidak bocor ke judul pesan.
- [x] 10.15 Menonaktifkan memanggil `PATCH`; tidak pernah ada request `DELETE`.
      Semua request selama test direkam lewat `server.events` MSW — bukan
      sekadar "tombol hapus tidak ada".
- [x] 10.16 Manager & outlet tidak melihat menu Product Group; membuka URL-nya → 403
      dan isi halaman tidak ikut terkirim (pola 3.9).
      Unit: `access.test.ts` (menu + `bolehMasukHalaman`). E2E:
      `e2e/peran.spec.ts` (manager membuka `/product-group`).
- [x] 10.17 Beberapa group terkirim sebagai param berulang.
      Dikunci di dua lapis: `client.test.ts` (bentuk URL) dan
      `group-recap.test.tsx` (komponen mengirim keduanya).
- [x] 10.18 Rekap kosong → pesan, bukan tabel kosong (pola 4.11).
- [x] 10.19 E2E: `e2e/mock-backend.mjs` ditambah endpoint baru; alur tambah →
      nonaktifkan → aktifkan kembali.
      `e2e/product-group.spec.ts`. Backend tiruan sengaja **tidak** memecah
      `A,B`, persis FastAPI, supaya E2E ikut menangkap bentuk param yang salah.
- [x] 10.20 axe-core pada halaman kelola product group (8.7).
      `src/test/a11y.test.tsx` — halaman kelola (termasuk tombol saran) dan
      kartu rekap per group, nol pelanggaran WCAG A/AA.

---

## Fase 11 — Closing Report (RabbitMQ) ✅ SELESAI

Pasangan backend sync-api TODO Fase 7.6. Dikerjakan 2026-10-05 dengan TDD.
Tidak ada route BFF baru — catch-all `/api/[...path]` sudah meneruskannya.

- [x] **11.1 Tipe** — `src/types/api.ts` digenerate ulang dari OpenAPI backend
      (hanya penambahan skema closing); alias di `src/types/domain.ts`.
- [x] **11.2 `/closing`** (semua role) — `ClosingView`: - Tab _Perbandingan POS_ (default): ringkasan per status sekaligus tombol
      saring (`Perlu dicek` = semua selain cocok), switch _Ikutkan
      transaksi void_ → `include_deleted`, admin diberi tautan ke mapping
      kalau ada menu belum dipetakan. - Tab _Daftar laporan_: paginasi + dialog detail (item revisi aktif dan
      riwayat kiriman). Tab disimpan di URL (`?tab=laporan`). - `FilterBar tanpaBrand` — endpoint closing tidak menerima `brand`.
- [x] **11.3 `/closing-menu`** (admin) — `ClosingMenusView` +
      `ClosingMenuMappingDialog`: default menampilkan menu _belum dipetakan_,
      tambah ProductID × pengali (cari lewat `/api/product-menus/candidates`),
      ubah pengali, aktifkan/nonaktifkan. Dialog membaca menu dari daftar
      "semua" supaya tidak tertutup saat menu keluar dari saringan.
- [x] **11.4 `formatTanggalWaktuUtc`** — `sent_at` dll. dari backend adalah UTC
      tanpa zona; `new Date()` membacanya sebagai waktu lokal (bergeser 7 jam).
- [x] **11.5 Test** — `closing.test.ts`, `closing-view.test.tsx`,
      `closing-menus-view.test.tsx`, tambahan di `filter-bar`, `format`,
      `access`, dan dua pemeriksaan axe di `a11y.test.tsx`.
- [x] **11.6 E2E** — `e2e/closing.spec.ts` (4 skenario: mapping → perbandingan
      cocok, detail laporan, scope role outlet, manager ditolak di
      `/closing-menu`). `e2e/mock-backend.mjs` punya `/api/closing-*` dan
      `/api/product-menus/candidates`. `peran.spec.ts` diperbarui: role outlet
      kini melihat 4 menu (Closing). Seluruh E2E 37/37 lulus (2026-10-05).
- [x] **11.7 Waktu UTC di halaman lain** — dicek di backend: `created_at`,
      `updated_at`, `last_synced_at` semuanya `utcnow()` tanpa zona. Diganti ke
      `formatTanggalWaktuUtc` di API key, product group, pengguna, status sync.
      **Bug ikut tertangkap:** `nilaiKesegaran` membaca `last_synced_at` sebagai
      waktu lokal → di WIB outlet yang sync 1 jam lalu dihitung 8 jam lalu dan
      ditandai "Perlu dicek". Sekarang lewat `bacaWaktuUtc`. `paid_time` di
      detail transaksi TIDAK diubah — itu jam lokal mesin POS.
      Vitest kini berjalan dengan `TZ=Asia/Jakarta` (di UTC bug ini tak terlihat).

- [x] **11.8 Penyesuaian jawaban pengirim (2026-10-05)** — perbandingan kini
      **per produk POS**: tabel menampilkan produk, daftar menu closing yang
      dipetakan ke produk itu (terjual · adj · komp · pengali), closing =
      Σ (terjual + adj + komp) × pengali, POS, selisih = POS − closing.
      Menu tanpa kode tampil "tanpa kode" + brand; penjelasan pengali = unit
      produk POS per porsi. Tipe digenerate ulang; unit 307 dan E2E lulus.
- [x] **11.10 Halaman Pesan RabbitMQ (2026-10-06)** — `/closing-pesan`, admin
      saja (nav "Pesan RabbitMQ", ikon Inbox). Dari backend 7.8
      `/api/closing-messages`: tombol status dengan jumlahnya, cari
      messageId/outlet, tanggal terima; tabel diterima · status · outlet ·
      tgl closing · item · messageId · keterangan (alasan ditolak / peringatan).
      Detail: identitas pesan, tabel error validasi (`data.items[0].sold`),
      peringatan, JSON asli atau teks mentah + tombol Salin. Unit + a11y + E2E
      (`closing.spec.ts`) lulus.
- [x] **11.11 Perbandingan per menu Colorplate (2026-10-09)** — dari backend
      7.9. Tab _Perbandingan POS_: kolom Tgl. produksi · Outlet · Menu ·
      **Colorplate** (Terjual, Waste, Adjustment, Kompensasi) · **POS** (Produk,
      Qty). Tombol saring status, kolom Selisih/Status, dan
      `ClosingStatusBadge` dihapus; link "Petakan menu" tetap untuk admin.
      Semua transaksi POS outlet/tanggal itu yang tidak ada di baris menu —
      termasuk produk bukan Colorplate — tampil "Tidak ada di Colorplate"
      dengan group POS dan tanda "Belum dipetakan ke menu" (konsolidasi). Tipe
      digenerate ulang; unit 315, a11y, dan E2E lulus.
- [x] **11.9 Test flaky lama** (diperbaiki 2026-10-13: tunggu URL, lalu cari
      `getByRole("cell", { name: "OUTLET_001" })`; 10/10 ulang lulus) — `alur-utama.spec.ts` › "401 di tengah sesi…"
      sesekali gagal karena `getByText("OUTLET_001")` juga menangkap span
      pengukur recharts (`#recharts_measurement_span`). 3× ulang lulus semua;
      bukan dari Fase 11. Perbaikannya: persempit locator ke tabel/kartu.
- [x] **11.12 Harga v3 di detail laporan (2026-11-23)**, dari backend TODO
      7.10c. `src/types/api.ts` di-generate ulang (item: `unit_price` &
      `*_amount`, string desimal | null). Dialog detail menampilkan kolom
      Harga / Nilai terjual / Nilai waste hanya kalau ada item ber-harga.
      `formatRupiahItem` di `lib/closing.ts`: pecahan 2 desimal tidak dibulatkan.
      Catatan: vitest dari Git Bash (`/d/...`) gagal "failed to find the
      runner" karena huruf drive kecil. Jalankan dari PowerShell (`D:\`).

---

## Fase 12 — Kirim rekap closing ke API eksternal

Pasangan backend sync-api TODO Fase 8 (kontrak: sync-api
`docs/usulan-kontrak-kirim-closing.md`). Dikerjakan 2026-10-13 dengan TDD.
Tidak ada route BFF baru — catch-all `/api/[...path]` sudah meneruskannya.

- [x] **12.1 Tipe** — `src/types/api.ts` digenerate ulang dari OpenAPI backend
      (hanya penambahan skema `ClosingExport*`); alias di `domain.ts`.
- [x] **12.2 Tab _Kirim ke API_ di `/closing`** (admin saja; `?tab=kirim`,
      non-admin dikembalikan ke Perbandingan) — `ClosingExportPanel`:
      tabel status per outlet × tanggal produksi (item, Total Sold, status
      Belum dikirim / Terkirim / Perlu kirim ulang, kiriman terakhir + error),
      alasan blokir (menu belum dipetakan, ProductID dipetakan ke >1 menu) +
      tautan _Petakan menu_, tombol **Kirim** (mati kalau diblokir/sedang
      mengirim) lewat dialog konfirmasi, tombol **Ulangi** untuk kiriman
      terakhir yang gagal. Hasil diumumkan lewat toast — 201 dengan
      `status: gagal` tampil sebagai error; 422 menampilkan `detail.message`.
- [x] **12.3 Riwayat kiriman** — tabel berpaginasi + `ClosingExportDetailDialog`
      (status, messageId, HTTP, percobaan, error, response API tujuan, payload + Salin, Ulangi).
- [x] **12.4 Test** — `closing-export-panel.test.tsx` (10), tambahan di
      `closing-view.test.tsx` (4) dan `a11y.test.tsx` (1). Unit 369 lulus.
- [x] **12.5 E2E** — `e2e/closing.spec.ts`: kirim OUTLET_001 → status
      Terkirim → payload di riwayat; tab tidak ada untuk manager.
      `mock-backend.mjs` punya `/api/closing-exports*` (API tujuan tiruan
      selalu 201). E2E 41/41 lulus.
- [x] **12.6 Kiriman macet** (backend 8.10) — tipe digenerate ulang
      (`started_at`); waktu kiriman yang masih berjalan memakai `started_at`.
      Tombol Ulangi untuk `mengirim` yang belum macet dijawab 409 "masih sedang
      berjalan" oleh backend dan tampil sebagai toast.
- [x] **12.7 Menu tidak ada di POS** (backend 8.11, 2026-11-04) — tipe
      digenerate ulang (`not_in_pos*`, `PATCH /api/closing-menus/{id}`,
      `clear_not_in_pos`, `status=not_in_pos`). `/closing-menu`: filter
      _Tidak ada di POS_, ringkasan bertanda, dan di dialog mapping bagian
      _Status di POS_ (tandai / lepas tanda). Tanda dan mapping aktif tidak
      boleh bersamaan: admin memilih lewat `AlertDialog` — menandai menu yang
      masih dipetakan (mapping dinonaktifkan) atau menambah / mengaktifkan
      mapping di menu bertanda (tanda dilepas). 409
      `detail.code = "not_in_pos_conflict"` dari server juga membuka pilihan
      itu. `/closing`: baris bertanda tampil _Tidak ada di POS_ dan tidak
      dihitung "belum dipetakan". Test: `closing-menus-view.test.tsx` (+9),
      `closing-view.test.tsx` (+1); E2E CP-001 di OUTLET_002.
- [x] **12.8 Colorplate tidak dobel + syarat closing per brand** (backend
      8.12, 2026-11-04) — tipe digenerate ulang dari OpenAPI backend
      (`requires_closing`, `has_closing`, `produk_colorplate_dipetakan`,
      `produk_belum_master`, `colorplate_tanpa_closing`). `/brand`: kolom
      _Closing report_ (Wajib / Tidak wajib) dan switch _Wajib closing report_
      di dialog ubah, dikirim lewat PATCH. Tab _Kirim ke API_: tiga alasan
      blokir baru (tautan ke `/closing-menu` dan `/produk`), penanda _Tanpa
      closing_, teks _Cara kerja kirim_ menjelaskan colorplate tidak dihitung
      lagi dan produk lain wajib punya master, keadaan kosong jadi _Belum ada
      data untuk dikirim_. Tab perbandingan: catatan bahwa Total Sold di sana
      bisa lebih besar daripada di tab kirim. Mock E2E: `productId` string,
      `productCode`, field blokir baru. Test: `brands-view.test.tsx` (+2),
      `closing-export-panel.test.tsx` (+1); 404 unit + E2E closing lulus.
- [x] **12.9 Alasan blokir pembayaran** (backend 8.15, 2026-11-18, `4a8c8fc`) —
      tipe digenerate ulang dari OpenAPI backend (`transaksi_tanpa_pembayaran`,
      `pembayaran_tidak_sama`, `ClosingExportPaymentMismatch`; ikut memuat
      `/api/products/export` dan filter `same_code`). Tab _Kirim ke API_
      menampilkan jumlah transaksi tanpa data pembayaran dan daftar tujuan
      kunjungan yang Σ pembayarannya ≠ grand total. Test:
      `closing-export-panel.test.tsx`, `closing-view.test.tsx`, `a11y.test.tsx`.
- [x] **12.10 Warna piring dari Colorplate** (backend 7.11, 2026-11-23) —
      backend mengisi warna menu dari `plateColor` laporan Colorplate
      (`platecolor_by = "colorplate"`, konstanta `WARNA_DARI_COLORPLATE` di
      `use-closing.ts`), menimpa isian manual. `/closing-menu`: kolom warna
      diberi keterangan _dari Colorplate_; dialog mapping menjelaskan warna
      otomatis beserta waktunya, atau mengingatkan bahwa isian manual akan
      tertimpa. Tipe API tidak berubah (`platecolor_by` / `platecolor_at` sudah
      ada). Test: `closing-menus-view.test.tsx` (+2).

## Fase 13 — Performa & error saat data besar (2026-10-23)

Pasangan backend Fase 9.

- [x] **13.1** BFF memberi batas waktu ke FastAPI (`BACKEND_TIMEOUT_MS`, default
      35 detik; export `BACKEND_EXPORT_TIMEOUT_MS` 120 detik). Hasilnya 504 JSON,
      backend mati → 502 JSON, browser batal → request ke backend ikut berhenti.
- [x] **13.2** Semua `queryFn` meneruskan `signal` TanStack — ganti filter
      membatalkan request lama. `placeholderData` memakai `keepPreviousData`.
- [x] **13.3** Dropdown group dashboard mengirim rentang tanggal filter.
- [x] **13.4** 503/504 tidak diulang otomatis (`src/lib/api/retry.ts`).
- [x] **13.5** Peringatan di filter kalau rentang > 366 hari (`MAKS_HARI_RENTANG`).
- [x] **13.6** (2026-11-04, ikut 12.8: tipe digenerate dari OpenAPI backend terbaru) `npm run gen:api` ulang setelah backend jalan (param baru di
      `/api/sales/product-groups`).
- [x] **13.7** (2026-11-19) Keadaan memuat saat pindah menu. Sebelumnya
      `(app)/` tidak punya `loading.tsx`, jadi layar diam sampai render server
      halaman tujuan selesai. Sekarang `app/(app)/loading.tsx` (judul + filter + tabel generik) dan `app/(app)/dashboard/loading.tsx` (ringkasan 4 kartu,
      grafik h-64, dua kartu, tabel — grid & tinggi disalin dari `SummaryCards`
      / `DailyChart` supaya tidak ada lompatan). Pembungkus bersama
      `components/layout/memuat.tsx`: `role="status"`, `aria-busy`, satu
      "Memuat…" `sr-only`, balok skeleton `aria-hidden`. Keduanya berada di
      bawah `layout.tsx`, jadi sidebar/header tetap tampil.
      Test: `app/(app)/loading.test.tsx` (status & teks pembaca layar, shell tidak
      digambar ulang, axe WCAG A/AA, bentuk kerangka dashboard, letak file).

  Batasnya: `loading.tsx` tidak membungkus `layout.tsx` di segmen yang sama.
  Pindah menu di dalam shell langsung menampilkan kerangka (layout bersama
  tidak dirender ulang), tetapi **masuk pertama kali** ke `(app)/` (mis.
  sesudah login) tetap menunggu `getCurrentUser` di layout. Logika auth tidak
  diubah di sini.

- [x] **13.8** (2026-11-20) Pasangan backend sync-api 9.14 — **breaking change
      kontrak**: `/api/outlets/sync-status` mengganti `total_transactions`
      (total sepanjang masa) dengan `transactions_last_30_days` (hari ini WIB +
      29 hari sebelumnya). `src/types/api.ts` digenerate ulang dari OpenAPI
      backend (diff hanya `SyncStatusRow`); kolom di `SyncStatusView` kini
      berjudul "Transaksi 30 hari"; fixture test, `a11y.test.tsx`, dan
      `e2e/mock-backend.mjs` ikut diganti. Outlet yang sebulan diam tampil 0.
      **Deploy bersamaan dengan backend.** Urutan mana pun tidak aman sendirian:
      frontend lama + backend baru, maupun frontend baru + backend lama, sama-sama
      membaca field yang tidak ada dan kolom transaksinya rusak selama selisih
      deploy (badge status & waktu sync tetap benar).
- [x] **13.9** (2026-11-19, `3009ede`) Pembayaran di dashboard & transaksi —
      pasangan backend 8.15 / `GET /api/sales/payments`.
      `PaymentSummary` di dashboard (per jenis bayar, total, jumlah transaksi
      tanpa data pembayaran), hook `usePaymentSummary` di `use-sales.ts`;
      `SaleDetailDialog` menampilkan baris pembayaran transaksi
      (`payments: null` = belum diketahui, dibedakan dari daftar kosong).
      Test: `payment-summary.test.tsx`, `transaksi-view.test.tsx`.

---

## Lampiran — Kontrak API terverifikasi

Base URL: `http://localhost:8000` · Auth: `Authorization: Bearer <access_token>`
OpenAPI: `/openapi.json` · Swagger: `/docs`

```
POST   /api/auth/login              {email, password} -> {access_token, refresh_token,
                                     token_type, expires_in, user{id,email,full_name,
                                     role,outlet_code,is_active}}         [publik, 429]
POST   /api/auth/refresh            {refresh_token} -> {access_token, token_type, expires_in}
GET    /api/auth/me                 -> user (objek polos)
POST   /api/auth/logout             -> {success, message}
POST   /api/auth/change-password    {current_password, new_password}

GET    /api/sales/                  ?outlet&start_date&end_date&limit&offset
GET    /api/sales/summary           ?outlet&start_date&end_date
GET    /api/sales/daily             ?outlet&start_date&end_date
GET    /api/sales/by-outlet         ?start_date&end_date          [admin, manager]
GET    /api/sales/top-products      ?outlet&start_date&end_date&product_group&limit
GET    /api/sales/export            ?outlet&start_date&end_date   -> CSV stream
GET    /api/sales/colorplate        ?outlet&start_date&end_date   (alias lama by-group COLORPLATE)
GET    /api/sales/by-group          ?product_group (wajib, boleh diulang)&outlet&start_date&end_date
GET    /api/sales/product-groups    ?outlet                       -> string[]
GET    /api/sales/{transaction_id}

GET    /api/outlets                                               [admin, manager]
GET    /api/outlets/sync-status

GET    /api/api-keys                                              [admin]
POST   /api/api-keys                {outlet_code}                 [admin] 201 / 409
POST   /api/api-keys/{outlet}/rotate                              [admin] -> api_key mentah
POST   /api/api-keys/{outlet}/revoke                              [admin]

GET    /api/users                                                 [admin]
POST   /api/users                   {email,password,role,outlet_code?,full_name?} [admin] 201
GET    /api/users/{id}                                            [admin]
PATCH  /api/users/{id}              {full_name?,role?,outlet_code?,is_active?}    [admin]
POST   /api/users/{id}/password     {password}                    [admin]

GET    /api/product-groups                                        [admin] termasuk nonaktif
POST   /api/product-groups          {product_group, is_active?}   [admin] 201 / 409 / 422
PATCH  /api/product-groups/{id}     {is_active}                   [admin] 404; tanpa DELETE (405)

GET    /health        /health/ready
```

Tidak dipakai frontend (jalur mesin POS, autentikasi pakai API key bukan JWT):
`POST /api/sync/sales`, `POST /api/sales/publish`.
