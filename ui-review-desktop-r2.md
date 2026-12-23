# UI/UX Review — Desktop · Putaran 2

Repo: `frontendsales` (Maharasa Sync) · Commit: `e698466` · Tanggal: 7 Des 2026
Scope: **desktop saja (1440×900)**. Mobile masih ditunda.

Metode: sama seperti putaran 1 — `next dev` + `e2e/mock-backend.mjs`, login
`admin` dan `outlet`, mode terang dan gelap. Diperiksa: 12 halaman, 3 tab
Closing, 2 tab Grup Produk, date picker, dan 7 dialog. **Tidak ada page error
dan tidak ada request API gagal** di semua layar.

---

## Ringkasan

| Hasil                              | Jumlah | Item                                                              |
| ---------------------------------- | :----: | ----------------------------------------------------------------- |
| ✅ Terverifikasi selesai           |   15   | UI-01, 02, 04, 05, 06, 07, 09, 11, 12, 13, 14, 17, 20, 22, 23     |
| ⚠️ Selesai sebagian / efek samping |   6    | UI-03, 08, 10, 15, 16, 21                                         |
| 🔍 Perlu dicek ke backend asli     |   2    | UI-18, UI-19                                                      |
| 🆕 Temuan baru                     |   8    | R2-01 s.d. R2-08                                                  |
| ➕ Permintaan baru                 |   3    | C. Collapse sidebar · D. UX untuk user biasa · E. Tampilan modern |

Perbaikan putaran 1 hampir semuanya terasa di layar. Yang paling terlihat:
date picker berbahasa Indonesia dengan preset, dialog lebar, Alert di Closing,
tombol destruktif merah, dan form tambah data yang seragam lewat dialog.

---

## A. Verifikasi item putaran 1

### ⚠️ UI-03 · Grafik Omzet harian — sumbu X jadi tidak kontinu

- Hari kosong sudah terisi 0 dan garis sudah `linear`. ✅
- **Efek samping:** `isiHariKosong` (`src/lib/daily.ts`) sengaja
  _mempertahankan baris di luar rentang_. Kalau backend mengirim baris di luar
  filter, sumbu X jadi `11 Sep → 08 Nov → … → 07 Des`, dan lompatan dua bulan
  tampil seolah satu hari. Ini terlihat di mock (mock mengabaikan filter tanggal).
- [ ] Buang baris di luar `start_date..end_date` (atau minimal log warning).
      Grafik harus mencerminkan filter, bukan isi response.
- Test: data berisi 1 baris di luar rentang → baris itu tidak ada di output.

### ⚠️ UI-08 · Nama outlet — belum konsisten dalam satu halaman

- Tampil benar bila `outlet_name` ada (Closing › Daftar laporan:
  "Maharasa OUTLET_001" + kode kecil). ✅
- **Tapi di halaman Closing yang sama**, tab _Perbandingan POS_ dan
  _Kirim ke API_ tetap menampilkan `OUTLET_001`, padahal namanya sudah ada di
  tab sebelahnya.
- Sisa halaman (Dashboard, Transaksi, Status Sync, API Key, Brand, Pesan)
  menampilkan kode karena `/api/outlets` mengembalikan `outlet_name: null`.
  Ini tercatat di "sisa pekerjaan: master outlet".
- [ ] Perbandingan POS dan Kirim ke API pakai nama dari closing report yang
      sama (atau lookup lewat `useOutlets()`).

### ⚠️ UI-10 · Header sticky — sekarang jadi scroll bersarang

- Header memang menempel, tapi lewat container `max-h-[calc(100dvh-8rem)]
overflow-auto` di dalam halaman yang juga bisa di-scroll.
- **Akibatnya di Transaksi (50 baris):**
  - Container mulai di y≈236px dan tingginya 772px, jadi ujung bawah tabel dan
    **paginasi berada di bawah layar** saat pertama dibuka.
  - Scroll roda/trackpad di atas tabel menggulung tabel dulu, baru halaman
    (scroll trap). Pengguna bisa mengira hanya ada ±16 baris.
  - Cetak/screenshot halaman penuh hanya memuat baris yang terlihat.
- [ ] Pilih salah satu:
  - Tinggi container dihitung dari posisinya, sehingga kartu + paginasi muat
    dalam satu layar (mis. `max-h-[calc(100dvh-<offset atas>-<tinggi paginasi>)]`), **atau**
  - Kembali ke scroll halaman dengan `sticky top-14`, dan lepaskan
    `overflow-x-auto` dari wrapper tabel yang memang tidak lebar (Transaksi,
    Pengguna, API Key). Scroll horizontal cukup untuk tabel Closing.
- [ ] Tampilkan bayangan di tepi kanan bila tabel masih bisa digeser ke kanan
      (Perbandingan POS: kolom "Tot…" masih terpotong tanpa petunjuk).

### ⚠️ UI-15 · Kode outlet — API Key masih diketik bebas

- Pengguna sudah memakai Select. ✅ API Key masih input teks, dengan helper
  "Harus sama persis dengan kode outlet di mesin POS". Ini sudah tercatat
  menunggu master outlet; tetap dibiarkan terbuka.

### ⚠️ UI-16 · Istilah — sisa yang belum seragam

| Lokasi                                | Sekarang                                                   | Usulan                             |
| ------------------------------------- | ---------------------------------------------------------- | ---------------------------------- |
| Dashboard, kartu terakhir             | Rekap per product group · Pilih group                      | Rekap per grup produk · Pilih grup |
| Grup Produk                           | Tab "Group", "Daftar group", "Tambah group", kolom "Group" | Grup, Daftar grup, Tambah grup     |
| Grup Produk › Menu satuan, filter     | "Group" / "Semua group"                                    | Grup / Semua grup                  |
| Closing › Perbandingan & Kirim ke API | "Total Sold"                                               | Total terjual                      |
| Pesan Closing Masuk                   | kolom "messageId", label "Cari messageId atau outlet"      | ID pesan                           |
| Pesan Closing Masuk, Keterangan       | "gagal validasi" (huruf kecil, mentah)                     | "Gagal validasi — 1 field"         |
| Pengguna                              | kolom "Role"                                               | Peran                              |

### ⚠️ UI-21 · Mock lengkap, tapi belum meniru perilaku backend

- Semua route sekarang ada. ✅
- Mock **mengabaikan filter tanggal dan role**. Akibatnya:
  - pembanding UI-18 selalu "= sama" (periode ini dan periode lalu
    mengembalikan data yang sama);
  - UI-03 memunculkan baris di luar rentang;
  - user outlet melihat data dan badge milik outlet lain (lihat UI-19).
- [ ] Mock menyaring `start_date`/`end_date`/`outlet_code`, dan membaca role
      dari token. Tanpa ini, E2E tidak bisa menangkap regresi filter.

### 🔍 UI-18 · Pembanding periode — belum bisa dinilai di mock

- Tampilan "= sama vs 30 hari sebelumnya" rapi, tapi angkanya selalu "sama"
  karena UI-21. Cek ke backend asli.
- Kartu **Diskon** tidak punya baris pembanding, sementara tiga kartu lain
  punya. Kalau memang disengaja (karena nilainya 0), tetap tampilkan
  "= sama" agar tinggi dan ritme kartu seragam.

### 🔍 UI-19 · Badge Status Sync — cek cakupan untuk role outlet

- Login sebagai `outlet@` (Kasir Uji, OUTLET_001): badge sidebar menunjukkan
  **2**, padahal kedua outlet bermasalah itu bukan outletnya.
- Di mock ini wajar (UI-21). [ ] Pastikan di backend asli
  `/api/outlets/sync-status` hanya mengembalikan outlet milik user outlet.
  Kalau tidak, ini juga kebocoran data antar outlet, bukan hanya masalah UI.

---

## B. Temuan baru

### R2-01 · 🟠 Indikator status tidak seragam

Tiga gaya untuk konsep yang sama ("Aktif"):

| Halaman                    | Gaya                       |
| -------------------------- | -------------------------- |
| Produk, Grup Produk, Brand | ikon ✓ hijau + teks        |
| API Key, Pengguna          | badge abu-abu "Aktif"      |
| Status Sync                | badge berikon dan berwarna |

- [ ] Satu komponen `<StatusBadge status="aktif|nonaktif|...">`. Pola Status
      Sync (badge + ikon + warna sesuai arti) paling informatif.

### R2-02 · 🟠 Kirim ke API: petunjuk perbaikan tidak bisa diklik

- Baris yang terblokir berisi "1 menu belum dipetakan: SU-001" dan
  "Petakan menu atau tandai tidak ada di POS", tapi keduanya teks polos.
  Alert di tab Perbandingan sudah punya link "Petakan menu →".
- [ ] Jadikan kode menu (`SU-001`) link ke `/closing-menu?q=SU-001`, atau
      buka dialog Atur mapping langsung dari baris itu.
- [ ] Tombol "Kirim" yang disabled diberi `title`/tooltip berisi alasannya.

### R2-03 · 🟡 Grup Produk › Menu satuan: dua kartu tanpa judul

- Kartu atas berisi kandidat menu (tombol "Tambahkan"), kartu bawah berisi
  menu terdaftar (kosong). Tanpa judul, keduanya sulit dibedakan.
- [ ] Beri judul kartu: "Menu dari penjualan" dan "Menu terdaftar (N)".
      Pertimbangkan menaruh yang terdaftar di atas, karena itu yang dikelola.

### R2-04 · 🟡 No. struk tidak sejajar dengan sel lain

- Di Transaksi, teks `REF-0001` duduk ±4px lebih tinggi dari teks sel lain
  di baris yang sama (sel ini dibungkus elemen tambahan untuk badge Void).
- [ ] `flex items-center gap-2` pada wrapper sel, atau `align-middle` di sel.

### R2-05 · 🟡 Font mono bocor ke teks placeholder

- Produk: "Belum diisi" di kolom Product Code tampil dengan font mono oranye,
  sementara "Belum diisi" di kolom Brand memakai font biasa.
- Pengguna: kolom Outlet `OUTLET_001` memakai font biasa, padahal di semua
  halaman lain kode outlet memakai mono.
- [ ] Mono hanya untuk nilai kode. Teks status/placeholder selalu sans.

### R2-06 · 🟡 Detail transaksi: no. struk tampil dua kali

- Subjudul "No. struk REF-0001 · 12 Sep 2026" dan field "No. struk REF-0001"
  bersebelahan.
- [ ] Hapus field No. struk di grid, atau ubah subjudul jadi outlet + waktu.

### R2-07 · 🟡 Dialog Atur mapping: penjelasan pengali masih mendahului field-nya

- Paragraf "Pengali (×) = …" (3 baris) muncul sebelum kolom cari, padahal
  field pengali baru muncul setelah produk ditambahkan.
- [ ] Pindahkan penjelasan ke helper text di samping field pengali, atau
      ringkas jadi satu kalimat + `<details>` "Cara menghitung".

### R2-08 · 🟡 Warna aksen "Netral" tetap memakai grafik biru

- Pengaturan bilang aksen "dipakai untuk … grafik", tapi dengan Netral,
  bar pratinjau dan semua chart dashboard berwarna biru.
- [ ] Kalau disengaja (netral = biru untuk data), ubah deskripsinya. Kalau
      tidak, ambil warna chart dari token aksen.

---

## C. Collapse sidebar

**Kondisi sekarang** (`src/components/layout/app-shell.tsx`): `<aside>` lebar
tetap `w-60` (240px), tanpa tombol ciutkan. Di 1440px, area konten hanya
±1.200px, padahal tabel Perbandingan POS masih terpotong (UI-10). Di mobile,
menu dibuka lewat `Sheet` (terpisah).

**Sudah dicek, bisa dikerjakan dengan yang ada:**

- `radix-ui` sudah mengekspor `Tooltip`, jadi tooltip ikon tidak butuh
  dependency baru. Tinggal `components/ui/tooltip.tsx`.
- `(app)/layout.tsx` adalah server component async, jadi bisa membaca cookie
  dan **halaman tidak "berkedip"** saat reload (beda dengan aksen yang
  memakai localStorage + skrip inline).
- Token `--sidebar*` sudah ada di `globals.css`.

### C-1 · Pendekatan

Pilih salah satu:

| Opsi               | Isi                                                                                                                                         | Kapan dipilih                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **A (disarankan)** | Blok shadcn `sidebar` (`npx shadcn@latest add sidebar tooltip`) dengan `collapsible="icon"`. Menggantikan `<aside>` **dan** `Sheet` mobile. | Dapat gratis: mode ikon, tooltip, shortcut ⌘/Ctrl+B, cookie `sidebar_state`, drawer mobile, a11y. |
| B                  | Tambah state `ciut` di `AppShell` + cookie sendiri, `SidebarNav` menerima prop `ciut`.                                                      | Kalau ingin perubahan sekecil mungkin dan tetap memakai `SidebarNav` yang sudah ada testnya.      |

### C-2 · Spesifikasi

- [ ] **Lebar:** terbuka 240px (seperti sekarang), ciut **56px**
      (ikon 16px + padding 20px tiap sisi).
- [ ] **Tombol:** ikon `PanelLeft` di kiri header (≥ md), dengan
      `aria-label` "Ciutkan menu" / "Lebarkan menu" dan `aria-expanded`.
- [ ] **Shortcut:** Ctrl+B (Windows) / ⌘B (Mac), dan disebut di tooltip
      tombol.
- [ ] **Diingat:** disimpan di cookie `sidebar_state` (1 tahun), dibaca di
      `(app)/layout.tsx`, lalu diteruskan ke `AppShell` sebagai
      `defaultOpen`. Reload tidak berkedip.
- [ ] **Mode ciut:**
  - Label menu disembunyikan (tetap ada sebagai `sr-only`), dengan tooltip di
    sisi kanan setiap ikon.
  - Judul kelompok (LAPORAN, MASTER DATA, …) diganti garis pemisah.
  - Badge angka Status Sync jadi **titik merah** di pojok kanan atas ikon.
    Teks "2 outlet bermasalah" tetap ada untuk pembaca layar dan tooltip.
  - Menu aktif tetap terlihat (latar `bg-primary/10` pada kotak ikon).
- [ ] **Animasi:** `transition-[width] duration-200`, dan dimatikan dengan
      `motion-reduce:transition-none`.
- [ ] **Default otomatis:** di lebar 768–1279px (laptop kecil), mulai dalam
      keadaan ciut **kalau cookie belum ada**. Pilihan user selalu menang.
- [ ] **Konten ikut melebar:** chart Recharts memakai `ResponsiveContainer`
      dan harus ikut resize setelah animasi selesai. Kolom sticky Closing
      tidak terpengaruh.
- [ ] **Pengaturan:** tambah pilihan "Menu samping: Lebar / Ringkas" di
      halaman Pengaturan, di bawah Tema.

### C-3 · Test (TDD)

- [ ] Unit `sidebar-nav.test.tsx`: dengan `ciut`, nama menu hanya bisa
      ditemukan lewat accessible name (bukan teks terlihat), dan badge tetap
      punya teks "2 outlet bermasalah".
- [ ] Unit `app-shell`: klik tombol → `aria-expanded` berubah dan cookie
      ditulis. Ctrl+B melakukan hal yang sama.
- [ ] E2E: ciutkan → lebar `<aside>` = 56px → reload → tetap 56px →
      lebarkan → 240px. Axe tetap lolos di kedua mode.

### ✅ Kriteria terpenuhi

| #   | Kriteria                                                         | Cara cek          |
| --- | ---------------------------------------------------------------- | ----------------- |
| 1   | Sidebar bisa diciutkan dan dilebarkan dengan tombol dan Ctrl/⌘+B | E2E               |
| 2   | Pilihan tersimpan setelah reload, tanpa kedip                    | E2E + rekam layar |
| 3   | Semua menu tetap bisa dikenali saat ciut (ikon + tooltip)        | Manual + unit     |
| 4   | Badge masalah tetap terlihat saat ciut                           | Screenshot        |
| 5   | Lebar konten bertambah ±184px saat ciut                          | E2E (ukur `main`) |

---

## D. UX yang lebih mudah untuk user biasa

**Siapa "user biasa":** role `outlet` dan `manager`. Keduanya hanya melihat
4 menu (Dashboard, Transaksi, Status Sync, Closing), sesuai `lib/auth/access.ts`.

**Yang saya temukan saat login sebagai outlet (Kasir Uji):**

- Dashboard membuka rentang **30 hari** dengan grafik, tabel, dan rekap.
  Tidak ada jawaban langsung untuk pertanyaan harian "hari ini bagaimana?".
- Status Sync tampil sebagai **tabel semua outlet** (3 baris), padahal yang
  relevan hanya outletnya sendiri.
- Closing › Perbandingan POS: tabel 12 kolom dengan istilah teknis
  ("ProductID POS", "master produk", "rekapnya belum bisa dikirim ke API",
  kode `SU-001`, `200104`). Link perbaikan sudah disembunyikan untuk non-admin
  (bagus), tapi akibatnya **user tidak diberi tahu harus berbuat apa**.
- Kolom Outlet tetap tampil walau isinya selalu outlet yang sama.
- Filter tanggal disimpan di URL, tapi link sidebar tidak membawanya. Pindah
  dari Dashboard ke Transaksi **mereset filter** ke 30 hari.

### D-1 · Ringkasan "Hari ini" di atas Dashboard (outlet & manager)

- [ ] Strip tiga kartu di paling atas, sebelum filter:
  1. **Omzet hari ini**, dengan perbandingan terhadap kemarin di jam yang sama.
  2. **Data terakhir terkirim**, mis. "10 menit lalu" ✓ hijau atau
     "3 jam lalu" ⚠ merah, disertai kalimat langkah: "Kalau lebih dari 1 jam,
     cek koneksi mesin POS atau hubungi admin."
  3. **Closing kemarin**: "Sudah diterima · 2 menu selisih" dengan link
     ke tab Closing yang sudah terfilter.
- [ ] Untuk manager (banyak outlet): kartu 2 jadi "2 dari 3 outlet
      mengirim data", dengan link ke Status Sync.
- Data sudah ada di endpoint summary, sync-status, dan closing. Tidak perlu
  endpoint baru, cukup panggilan dengan rentang hari ini.

### D-2 · Preset tanggal untuk kebutuhan harian

- [ ] Tambah preset **Hari ini, Kemarin, Bulan ini, Bulan lalu** di atas
      7/30/90 hari (`src/lib/filter.ts`).
- [ ] Filter tanggal dan outlet ikut terbawa saat pindah halaman. Link
      sidebar menyertakan `start_date`, `end_date`, dan `outlet_code` dari
      URL yang aktif (atau dari `sessionStorage`).

### D-3 · Tampilan satu outlet untuk role outlet

- [ ] Status Sync: kalau hanya ada satu outlet, tampilkan **satu kartu besar**
      (status, terakhir sync, penjualan terakhir) sebagai pengganti tabel.
- [ ] Sembunyikan kolom Outlet di Transaksi, Closing, dan Status Sync untuk
      role outlet. Nama outlet cukup sekali di judul atau header
      ("Outlet: Maharasa Sentul").

### D-4 · Closing "Mode sederhana" untuk non-admin

- [ ] Default untuk outlet dan manager: tabel ringkas **Menu | Terjual
      (Colorplate) | Terjual (POS) | Selisih**, hanya baris yang selisihnya
      ≠ 0, dengan selisih diberi warna dan tanda (▲/▼).
- [ ] Kalimat ringkas di atas tabel, mis. "3 menu tidak cocok antara
      laporan closing dan kasir kemarin."
- [ ] Toggle "Tampilan lengkap" untuk membuka tabel 12 kolom yang sekarang.
- [ ] Alert untuk non-admin tanpa istilah teknis, dan selalu punya langkah:
      "Ada menu yang belum diatur admin. **Salin ringkasan** lalu kirim ke
      admin." Tombol menyalin teks siap tempel ke WhatsApp.

### D-5 · Penjelasan di tempat (tanpa membuka README)

- [ ] Ikon (i) dengan tooltip di judul kartu KPI dan di kolom Waste,
      Adjustment, Kompensasi, Selisih. Isinya diambil dari glosarium
      `README.md` ke satu file `src/lib/glosarium.ts`.
- [ ] Angka besar di kartu memakai format ringkas ("Rp 24,99 jt"), dengan
      nilai penuh di tooltip.

### D-6 · Pencarian cepat (admin, prioritas rendah)

- [ ] Palet perintah Ctrl/⌘+K: "Cari halaman atau no. struk". Berguna untuk
      admin dengan 11 menu. Bisa memakai `cmdk` (shadcn `command`).

### ✅ Kriteria terpenuhi

Diukur sebagai **tugas**, dengan login outlet di 1440×900:

| #   | Pertanyaan user                        | Target                                                                                                    |
| --- | -------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 1   | "Berapa omzet hari ini?"               | Terjawab di Dashboard **tanpa scroll dan tanpa mengubah filter**                                          |
| 2   | "Apakah data outlet saya terkirim?"    | Terjawab di Dashboard tanpa membuka Status Sync                                                           |
| 3   | "Closing kemarin ada selisih?"         | Maksimal 1 klik dari Dashboard                                                                            |
| 4   | Pindah Dashboard → Transaksi           | Rentang tanggal tidak berubah                                                                             |
| 5   | Teks yang terlihat oleh outlet/manager | **Tidak ada** kata: ProductID, API, RabbitMQ, master produk, mapping (dicek E2E dengan scan teks halaman) |
| 6   | Setiap peringatan untuk non-admin      | Punya langkah yang bisa dilakukan user itu sendiri                                                        |

---

## E. Tampilan yang lebih modern

**Kondisi sekarang:** default shadcn netral apa adanya. Latar halaman dan
kartu sama-sama putih, garis tipis di semua elemen, logo hanya teks, aksen
default **Netral** (tombol hitam), kartu KPI berisi angka saja, dan chart biru
standar. Rapi, tapi terasa seperti template dan tidak punya identitas.

### E-1 · Identitas

- [ ] Logo/monogram "MS" di kepala sidebar (dipakai juga untuk mode ciut di
      C-2) dan sebagai favicon.
- [ ] Default aksen jadi warna brand (mis. **Merah bata** atau **Oranye**,
      yang sudah tersedia di Pengaturan) sebagai ganti Netral. Chart memakai
      token aksen (sekaligus menyelesaikan R2-08).

### E-2 · Tata letak shell modern

- [ ] Sidebar **setinggi layar penuh** dengan logo di atas dan user menu +
      tombol ciut di bawah. Header atas cukup berisi judul halaman,
      breadcrumb, dan toggle tema. Pola ini dipakai Linear/Vercel/shadcn
      dashboard, dan cocok dengan collapse (C).
- [ ] Latar halaman sedikit abu (`--background` ≈ `oklch(0.985 0 0)`) dengan
      kartu putih, supaya kartu "terangkat" tanpa garis tebal. Di dark mode
      sebaliknya: latar lebih gelap dari kartu.

### E-3 · Kartu KPI

- [ ] Ikon dalam lingkaran berwarna lembut (Omzet, Transaksi, Diskon,
      Rata-rata).
- [ ] Angka besar (`text-3xl font-semibold tabular-nums`).
- [ ] Delta sebagai **pill berwarna**: hijau ▲ naik, merah ▼ turun, abu =
      sama. Sekarang hanya teks kecil "= sama vs …".
- [ ] Sparkline 14 hari di pojok kanan bawah (data dari endpoint harian yang
      sudah ada).

### E-4 · Chart dan tabel

- [ ] Area chart dengan gradien token aksen, gridline lebih tipis, tooltip
      berbentuk kartu (komponen `chart.tsx` sudah ada), dan titik aktif saat
      hover.
- [ ] Bar outlet: sudut membulat (`radius={[0,6,6,0]}`) dan label nilai di
      ujung bar.
- [ ] Tabel: header berlatar `bg-muted/50`, baris berwarna saat hover, angka
      `tabular-nums`, dan status memakai satu `StatusBadge` (R2-01).
- [ ] Pengguna: avatar inisial di kolom email.

### E-5 · Header halaman dan filter

- [ ] `PageHeader`: breadcrumb kecil (Laporan › Closing), judul, deskripsi
      maksimal 1 baris (sisanya ke "Cara kerja"), dan aksi di kanan.
- [ ] Filter dalam satu **toolbar** (kartu tipis) yang menempel di bawah
      header saat scroll. Ini juga merapikan Closing dan Transaksi yang
      sekarang punya filter + kartu terpisah.

### E-6 · Skala dan gerak

- [ ] Satu skala tipografi: judul halaman 24/semibold, judul kartu 16/medium,
      isi 14, keterangan 12. Spasi kelipatan 4. Radius kartu 12px
      (`--radius: 0.75rem`).
- [ ] Gerak halus: hover kartu/baris, buka-tutup dialog, dan skeleton
      shimmer saat memuat. Semuanya dimatikan oleh `prefers-reduced-motion`.
- [ ] Empty state: ikon dalam lingkaran berwarna dan satu tombol aksi bila
      relevan. Sekarang hanya ikon abu tanpa aksi.

### ✅ Kriteria terpenuhi

| #   | Kriteria                                                                                          | Cara cek                                             |
| --- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 1   | Semua perubahan lewat token di `globals.css` dan komponen bersama, bukan kelas ad-hoc per halaman | Review kode                                          |
| 2   | Terang dan gelap sama-sama rapi                                                                   | Screenshot sebelum/sesudah, 6 halaman utama × 2 tema |
| 3   | Kontras teks dan pill delta minimal AA (4.5:1)                                                    | Axe E2E yang sudah ada tetap lolos                   |
| 4   | Kartu KPI menampilkan arah perubahan dengan warna **dan** simbol (tidak hanya warna)              | Screenshot                                           |
| 5   | Tidak ada regresi a11y: fokus terlihat, `aria-*` sidebar dan dialog utuh                          | Test a11y yang ada                                   |

---

## Urutan kerja yang disarankan

1. **Data & kepercayaan (prioritas):** UI-19 (cek scoping backend), UI-03
   (buang baris di luar rentang), UI-21 (mock menyaring tanggal/role).
2. **Shell baru:** C (collapse sidebar) bersamaan dengan E-2 (sidebar
   setinggi layar). Keduanya menyentuh `app-shell.tsx`, jadi lebih efisien
   dikerjakan sekali. UI-10 (scroll bersarang) ikut dicek ulang karena lebar
   dan offset konten berubah.
3. **User biasa:** D-2 (preset + filter terbawa), D-1 (Hari ini), D-3, lalu
   D-4 (Closing sederhana).
4. **Tampilan modern:** E-1, E-3, E-4, E-5, E-6, sekaligus R2-01, R2-05,
   R2-08.
5. **Konsistensi & polish:** UI-08 (Closing), UI-16, R2-02, R2-03, R2-04,
   R2-06, R2-07, D-5, D-6.
