"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  KartuSkeleton,
  KeadaanGagal,
  KeadaanKosong,
} from "@/components/dashboard/states";
import {
  StatusKirimBadge,
  StatusLogKirimBadge,
} from "@/components/closing/closing-status-badge";
import { ClosingExportDetailDialog } from "@/components/closing/closing-export-detail-dialog";
import {
  KirimMassalDialog,
  pesanGagalKirim,
} from "@/components/closing/kirim-massal-dialog";
import { CaraKerja } from "@/components/layout/page-header";
import { Paginasi } from "@/components/layout/paginasi";
import { usePaginasiKlien } from "@/hooks/use-paginasi-klien";
import {
  LIMIT_LAPORAN,
  useClosingExportStatus,
  useClosingExports,
  useKirimClosing,
  useUlangiKirimClosing,
} from "@/hooks/use-closing";
import {
  bisaDiulang,
  ditolakSequenceUsang,
  kategoriKirim,
  ringkasanMasalahKirim,
  siapKirimMassal,
  type PilihanTampilKirim,
} from "@/lib/closing";
import type { Filter } from "@/lib/filter";
import {
  formatAngka,
  formatRupiah,
  formatTanggal,
  formatTanggalWaktuUtc,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  ClosingExportDetail,
  ClosingExportStatus,
  ClosingExportSummary,
} from "@/types/domain";

/** Hasil kiriman: 201 dari backend belum tentu sampai di API tujuan. */
function umumkanHasil(log: ClosingExportDetail) {
  const pasangan = `${log.outlet_code} · ${formatTanggal(log.production_date)}`;
  if (log.status === "terkirim") {
    toast.success(`Rekap ${pasangan} terkirim.`);
  } else if (log.status === "duplikat") {
    toast.success(`Rekap ${pasangan} sudah ada di API tujuan.`);
  } else if (ditolakSequenceUsang(log)) {
    toast.error(`Rekap ${pasangan} ditolak API tujuan.`, {
      description:
        "API tujuan sudah memegang versi yang lebih baru, jadi kiriman ini tidak disimpan. Tekan Kirim lagi untuk mengirim dengan nomor versi yang baru.",
    });
  } else {
    toast.error(`Rekap ${pasangan} gagal dikirim.`, {
      description: [log.error, `${formatAngka(log.attempts)} percobaan`]
        .filter(Boolean)
        .join(" · "),
    });
  }
}

type PilihanTampil = PilihanTampilKirim;

const PILIHAN_TAMPIL: { value: PilihanTampil; label: string }[] = [
  { value: "semua", label: "Semua" },
  { value: "siap", label: "Siap kirim" },
  { value: "tidak_bisa", label: "Tidak bisa dikirim" },
  { value: "terkirim", label: "Sudah terkirim" },
];

/**
 * Kirim rekap closing (Total Sold = Colorplate + POS) per outlet × tanggal
 * produksi ke API eksternal — admin saja (backend Fase 8). Kontrak:
 * sync-api docs/usulan-kontrak-kirim-closing.md.
 */
export function ClosingExportPanel({
  filter,
  tampil: tampilUrl,
  onTampil,
}: {
  filter: Filter;
  /** Pilihan "Tampilkan" dari URL; tanpa ini panel menyimpannya sendiri. */
  tampil?: PilihanTampil;
  onTampil?: (v: PilihanTampil) => void;
}) {
  const [konfirmasi, setKonfirmasi] = useState<ClosingExportStatus | null>(
    null,
  );
  const [detailId, setDetailId] = useState<number | null>(null);
  const [massalBuka, setMassalBuka] = useState(false);
  const [tampilLokal, setTampilLokal] = useState<PilihanTampil>("semua");
  const tampil = tampilUrl ?? tampilLokal;
  const setTampil = onTampil ?? setTampilLokal;
  const [penyebab, setPenyebab] = useState<ClosingExportStatus | null>(null);
  const status = useClosingExportStatus(filter);
  const kirim = useKirimClosing();
  const ulangi = useUlangiKirimClosing();

  function jalankanKirim(p: ClosingExportStatus) {
    kirim.mutate(
      { outlet_code: p.outlet_code, production_date: p.production_date },
      {
        onSuccess: (log) => {
          setKonfirmasi(null);
          umumkanHasil(log);
        },
        onError: (error) => toast.error(pesanGagalKirim(error)),
      },
    );
  }

  function jalankanUlangi(id: number) {
    ulangi.mutate(id, {
      onSuccess: umumkanHasil,
      onError: (error) => toast.error(pesanGagalKirim(error)),
    });
  }

  const baris = status.data ?? [];
  // Semua halaman, bukan hanya yang tampil — paginasinya di klien.
  const siapKirim = siapKirimMassal(baris);
  const jumlah: Record<PilihanTampil, number> = {
    semua: baris.length,
    siap: 0,
    tidak_bisa: 0,
    terkirim: 0,
  };
  for (const p of baris) jumlah[kategoriKirim(p)] += 1;
  const barisTampil =
    tampil === "semua"
      ? baris
      : baris.filter((p) => kategoriKirim(p) === tampil);
  const paginasi = usePaginasiKlien(barisTampil, {
    kunciReset: `${JSON.stringify(filter)}|${tampil}`,
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4">
          <CaraKerja label="Cara kerja kirim">
            <p>
              Satu kiriman berisi rekap satu outlet pada satu tanggal produksi:
              setiap menu Colorplate, ditambah produk POS lain (minuman, side
              dish, dll.) dengan identitas dari Master Produk. Total Sold =
              Colorplate terjual + qty POS. Transaksi void tidak dihitung.
            </p>
            <p>
              Penjualan colorplate di POS (group COLORPLATE atau produk yang
              punya konversi warna) <strong>tidak</strong> dihitung lagi —
              angkanya sudah ada di Colorplate terjual. Karena itu Total Sold di
              sini bisa lebih kecil daripada di tab perbandingan.
            </p>
            <p>
              Kiriman baru menggantikan isi kiriman sebelumnya di API tujuan.
              Kalau closing direvisi atau penjualan POS berubah setelah
              terkirim, statusnya menjadi <em>Perlu kirim ulang</em>.
            </p>
            <p>
              Belum bisa dikirim selama ada menu yang belum dipetakan, satu
              ProductID dipetakan ke lebih dari satu menu, atau produk
              colorplate dipetakan ke menu — qty POS-nya akan terhitung dobel.
              Menu yang ditandai <em>Tidak ada di POS</em> di Mapping Menu
              Closing tidak memblokir; terkirim dengan qty POS 0.
            </p>
            <p>
              Produk POS lain wajib punya Master Produk aktif dengan kode
              produk. Outlet yang brand-nya tidak wajib closing report bisa
              dikirim tanpa closing (penanda <em>Tanpa closing</em>), kecuali
              ada colorplate terjual.
            </p>
          </CaraKerja>

          {status.isPending ? (
            <KartuSkeleton baris={6} />
          ) : status.isError ? (
            <KeadaanGagal error={status.error} onCobaLagi={status.refetch} />
          ) : baris.length === 0 ? (
            <KeadaanKosong
              judul="Belum ada data untuk dikirim"
              keterangan="Tidak ada closing — atau penjualan untuk brand yang tidak wajib closing — pada rentang tanggal produksi ini."
            />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="kirim-tampil">Tampilkan</Label>
                  <Select
                    value={tampil}
                    onValueChange={(v) => setTampil(v as PilihanTampil)}
                  >
                    <SelectTrigger id="kirim-tampil" className="w-56">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PILIHAN_TAMPIL.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label} ({formatAngka(jumlah[o.value])})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  disabled={siapKirim.length === 0 || status.isFetching}
                  onClick={() => setMassalBuka(true)}
                >
                  Kirim semua yang siap ({formatAngka(siapKirim.length)})
                </Button>
              </div>
              {barisTampil.length === 0 ? (
                <KeadaanKosong
                  judul="Tidak ada rekap untuk pilihan ini"
                  keterangan="Pilih Semua untuk melihat seluruh rekap pada rentang tanggal ini."
                />
              ) : (
                <>
                  <div
                    className={cn(
                      "overflow-x-auto",
                      status.isFetching && "opacity-60 transition-opacity",
                    )}
                  >
                    <Table
                      stickyHeader
                      aria-label="Status kirim per outlet dan tanggal produksi"
                    >
                      <TableHeader>
                        <TableRow>
                          <TableHead>Tgl. produksi</TableHead>
                          <TableHead>Outlet</TableHead>
                          <TableHead className="text-right">Item</TableHead>
                          <TableHead className="text-right">
                            Total Sold
                          </TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Kiriman terakhir</TableHead>
                          <TableHead className="w-40" />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginasi.halaman.map((p) => (
                          <TableRow
                            key={`${p.outlet_code}-${p.production_date}`}
                          >
                            <TableCell className="whitespace-nowrap">
                              {formatTanggal(p.production_date)}
                            </TableCell>
                            <TableCell>
                              <span className="font-mono">{p.outlet_code}</span>
                              {p.has_closing ? null : (
                                <span className="text-muted-foreground mt-0.5 block text-xs">
                                  Tanpa closing
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatAngka(p.item_count)}
                            </TableCell>
                            <TableCell className="text-right font-medium tabular-nums">
                              {formatAngka(p.total_sold)}
                            </TableCell>
                            <TableCell>
                              <div className="space-y-1">
                                <StatusKirimBadge status={p.status} />
                                <RingkasMasalah
                                  pasangan={p}
                                  onDetail={() => setPenyebab(p)}
                                />
                              </div>
                            </TableCell>
                            <TableCell>
                              <KirimanTerakhir log={p.last_attempt} />
                            </TableCell>
                            <TableCell>
                              <div className="flex justify-end gap-2">
                                {bisaDiulang(p.last_attempt) ? (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={ulangi.isPending}
                                    onClick={() =>
                                      jalankanUlangi(p.last_attempt!.id)
                                    }
                                    aria-label={`Ulangi kiriman ${p.outlet_code} ${formatTanggal(p.production_date)}`}
                                  >
                                    Ulangi
                                  </Button>
                                ) : null}
                                <Button
                                  size="sm"
                                  disabled={!p.can_send}
                                  onClick={() => setKonfirmasi(p)}
                                  aria-label={`Kirim ${p.outlet_code} ${formatTanggal(p.production_date)}`}
                                >
                                  Kirim
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  <Paginasi
                    offset={paginasi.offset}
                    limit={paginasi.limit}
                    pagination={paginasi.pagination}
                    satuan="rekap"
                    onPindah={paginasi.setOffset}
                  />
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <RiwayatKiriman
        // Ganti filter = mulai dari halaman pertama lagi.
        key={JSON.stringify(filter)}
        filter={filter}
        onDetail={setDetailId}
      />

      <KonfirmasiKirimDialog
        pasangan={konfirmasi}
        sedangProses={kirim.isPending}
        onBatal={() => setKonfirmasi(null)}
        onKirim={jalankanKirim}
      />

      <KirimMassalDialog
        daftar={siapKirim}
        open={massalBuka}
        onClose={() => setMassalBuka(false)}
      />

      <PenyebabDialog pasangan={penyebab} onClose={() => setPenyebab(null)} />

      <ClosingExportDetailDialog
        logId={detailId}
        onClose={() => setDetailId(null)}
        sedangMengulang={ulangi.isPending}
        onUlangi={jalankanUlangi}
      />
    </div>
  );
}

type ProdukPos = { product_id: number; product_name?: string | null };

function daftarProduk(daftar: ProdukPos[]) {
  return daftar
    .map((p) =>
      p.product_name ? `${p.product_id} (${p.product_name})` : p.product_id,
    )
    .join(", ");
}

const TAUTAN =
  "text-primary block font-medium underline-offset-4 hover:underline";

/** Ringkasan singkat di tabel; rinciannya di `PenyebabDialog`. */
function RingkasMasalah({
  pasangan,
  onDetail,
}: {
  pasangan: ClosingExportStatus;
  onDetail: () => void;
}) {
  if (pasangan.can_send) return null;
  const masalah = ringkasanMasalahKirim(pasangan);
  if (masalah.length === 0) {
    // can_send mati tanpa blokir = kiriman sebelumnya masih berjalan.
    return (
      <p className="text-muted-foreground text-xs">
        Kiriman sebelumnya masih berjalan
      </p>
    );
  }
  const label = `${pasangan.outlet_code} ${formatTanggal(pasangan.production_date)}`;
  return (
    <div className="space-y-0.5 text-xs text-amber-800 dark:text-amber-400">
      <p className="font-medium">
        Tidak bisa dikirim · {formatAngka(masalah.length)} masalah
      </p>
      <ul className="list-inside list-disc">
        {masalah.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onDetail}
        className="text-primary font-medium underline-offset-4 hover:underline"
        aria-label={`Lihat penyebab ${label} tidak bisa dikirim`}
      >
        Lihat penyebab
      </button>
    </div>
  );
}

function PenyebabDialog({
  pasangan,
  onClose,
}: {
  pasangan: ClosingExportStatus | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={pasangan !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Penyebab tidak bisa dikirim</DialogTitle>
          <DialogDescription>
            {pasangan ? (
              <>
                <span className="font-mono">{pasangan.outlet_code}</span> ·{" "}
                {formatTanggal(pasangan.production_date)}. Rekap bisa dikirim
                setelah semua masalah di bawah selesai; status dihitung ulang
                setiap halaman ini dimuat.
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>
        {pasangan ? (
          <div className="max-h-[60vh] overflow-y-auto">
            <AlasanBlokir
              pasangan={pasangan}
              className="space-y-2 text-sm text-amber-800 dark:text-amber-400"
            />
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AlasanBlokir({
  pasangan,
  className = "space-y-1 text-xs text-amber-800 dark:text-amber-400",
}: {
  pasangan: ClosingExportStatus;
  className?: string;
}) {
  // Default `[]`/`0`: backend versi lama (atau mock) belum mengirim semua
  // daftar alasan; tanpa default, satu field hilang menjatuhkan seluruh halaman.
  const {
    menu_belum_dipetakan: belum = [],
    produk_dobel: dobel = [],
    produk_colorplate_dipetakan: colorplate = [],
    produk_belum_master: tanpaMaster = [],
    colorplate_tanpa_closing: tanpaClosing = [],
    menu_tanpa_warna: tanpaWarna = [],
    warna_tidak_lengkap: warnaTidakLengkap = [],
    transaksi_tanpa_pembayaran: tanpaPembayaran = 0,
    pembayaran_tidak_sama: pembayaranTidakSama = [],
    warna_beda_qty: warnaBedaQty = [],
  } = pasangan;
  const soalMenu =
    belum.length + dobel.length + colorplate.length + tanpaWarna.length > 0;
  if (
    !soalMenu &&
    tanpaMaster.length === 0 &&
    tanpaClosing.length === 0 &&
    warnaTidakLengkap.length === 0 &&
    tanpaPembayaran === 0 &&
    pembayaranTidakSama.length === 0
  )
    return null;

  return (
    <div className={className}>
      {belum.length > 0 ? (
        <p>
          {formatAngka(belum.length)} menu belum dipetakan:{" "}
          {belum.map((m) => m.menu_code ?? m.menu_name ?? m.menu_id).join(", ")}
        </p>
      ) : null}
      {dobel.map((d) => (
        <p key={`dobel-${d.product_id}`}>
          ProductID {d.product_id}
          {d.product_name ? ` (${d.product_name})` : ""} dipetakan ke{" "}
          {d.menus.length} menu: {d.menus.join(", ")}
        </p>
      ))}
      {colorplate.map((d) => (
        <p key={`cp-${d.product_id}`}>
          Produk colorplate {d.product_id}
          {d.product_name ? ` (${d.product_name})` : ""} dipetakan ke menu{" "}
          {d.menus.join(", ")} — lepas mapping-nya, qty sudah ada di Colorplate
        </p>
      ))}
      {tanpaWarna.length > 0 ? (
        <p>
          {formatAngka(tanpaWarna.length)} menu terjual belum punya warna
          piring:{" "}
          {tanpaWarna
            .map((m) => m.menu_code ?? m.menu_name ?? m.menu_id)
            .join(", ")}
        </p>
      ) : null}
      {soalMenu ? (
        <Link href="/closing-menu" className={TAUTAN}>
          {/* Tanda "tidak ada di POS" hanya menjawab menu yang belum dipetakan. */}
          {belum.length > 0
            ? "Petakan menu atau tandai tidak ada di POS"
            : dobel.length + colorplate.length > 0
              ? "Perbaiki mapping menu"
              : "Isi warna piring menu"}
        </Link>
      ) : null}
      {warnaTidakLengkap.map((w) => (
        <p key={`warna-${w.platecolor}`}>
          Piring {w.platecolor}:{" "}
          {w.pos_qty === 0
            ? `${formatAngka(w.colorplate_sold)} terjual di closing, tidak ada di POS — harganya tidak diketahui`
            : `${formatAngka(w.pos_qty)} terjual di POS, tidak ada menu closing berwarna ini — periksa warna piring menu`}
        </p>
      ))}
      {tanpaMaster.length > 0 ? (
        <>
          <p>
            {formatAngka(tanpaMaster.length)} produk POS belum punya master
            produk: {daftarProduk(tanpaMaster)}
          </p>
          <Link href="/produk" className={TAUTAN}>
            Lengkapi master produk
          </Link>
        </>
      ) : null}
      {tanpaClosing.length > 0 ? (
        <p>
          Colorplate terjual tanpa closing report: {daftarProduk(tanpaClosing)}{" "}
          — tunggu closing outlet ini masuk
        </p>
      ) : null}
      {tanpaPembayaran > 0 ? (
        <p>
          {formatAngka(tanpaPembayaran)} transaksi belum punya data pembayaran
          dari POS — pasang view pembayaran di outlet, lalu ulangi closing
          tanggal ini
        </p>
      ) : null}
      {pembayaranTidakSama.map((x) => (
        <p key={`bayar-${x.visit_purpose_name}`}>
          Pembayaran {x.visit_purpose_name} {formatRupiah(x.payment_total)},
          tidak sama dengan grand total {formatRupiah(x.grand_total)} (selisih{" "}
          {formatRupiah(Math.abs(x.payment_total - x.grand_total))})
        </p>
      ))}
      {warnaBedaQty.length > 0 ? (
        <>
          <p>
            Jumlah piring di closing dapur berbeda dengan POS. Cocokkan dengan
            outlet; kalau dapur yang salah, kirim revisi closing.
          </p>
          <ul className="list-inside list-disc">
            {warnaBedaQty.map((w) => (
              <li key={`beda-${w.platecolor}`}>
                Piring {w.platecolor.trim()}: dapur{" "}
                {formatAngka(w.colorplate_sold)}, POS {formatAngka(w.pos_qty)}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {pembayaranTidakSama.length > 0 && tanpaMaster.length > 0 ? (
        // Baris POS tanpa master dilewati saat menyusun subtotal, padahal
        // uangnya tetap ada di pembayaran — selisihnya hampir pasti dari sini.
        <p>
          Selisih ini kemungkinan karena produk POS yang belum punya master
          tidak ikut dihitung di grand total. Lengkapi master produk dulu —
          pesan ini hilang sendiri kalau memang itu penyebabnya.
        </p>
      ) : null}
    </div>
  );
}

function KirimanTerakhir({
  log,
}: {
  log: ClosingExportSummary | null | undefined;
}) {
  if (!log) return <span className="text-muted-foreground text-sm">—</span>;
  return (
    <div className="space-y-1 text-sm">
      <div className="flex items-center gap-2">
        <StatusLogKirimBadge status={log.status} />
        <span className="text-muted-foreground whitespace-nowrap">
          {formatTanggalWaktuUtc(log.finished_at ?? log.started_at)}
        </span>
      </div>
      {log.status === "gagal" && log.error ? (
        <p className="text-destructive text-xs">
          {log.error} · {formatAngka(log.attempts)} percobaan
        </p>
      ) : null}
    </div>
  );
}

function KonfirmasiKirimDialog({
  pasangan,
  sedangProses,
  onBatal,
  onKirim,
}: {
  pasangan: ClosingExportStatus | null;
  sedangProses: boolean;
  onBatal: () => void;
  onKirim: (p: ClosingExportStatus) => void;
}) {
  return (
    <Dialog
      open={pasangan !== null}
      onOpenChange={(open) => {
        if (!open && !sedangProses) onBatal();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Kirim rekap closing</DialogTitle>
          <DialogDescription>
            Isi kiriman ini menggantikan kiriman sebelumnya untuk outlet dan
            tanggal yang sama di API tujuan.
          </DialogDescription>
        </DialogHeader>

        {pasangan ? (
          <div className="space-y-4">
            <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted-foreground">Outlet</dt>
              <dd className="font-mono">{pasangan.outlet_code}</dd>
              <dt className="text-muted-foreground">Tgl. produksi</dt>
              <dd>{formatTanggal(pasangan.production_date)}</dd>
              <dt className="text-muted-foreground">Item</dt>
              <dd className="tabular-nums">
                {formatAngka(pasangan.item_count)}
              </dd>
              <dt className="text-muted-foreground">Total Sold</dt>
              <dd className="font-medium tabular-nums">
                {formatAngka(pasangan.total_sold)}
              </dd>
            </dl>

            {pasangan.status === "perlu_kirim_ulang" ? (
              <p className="text-sm text-amber-800 dark:text-amber-400">
                Rekap berubah sejak terakhir terkirim
                {pasangan.last_sent
                  ? ` (${formatTanggalWaktuUtc(pasangan.last_sent.finished_at ?? pasangan.last_sent.started_at)})`
                  : ""}
                .
              </p>
            ) : pasangan.status === "terkirim" ? (
              <p className="text-muted-foreground text-sm">
                Rekap ini sudah terkirim dan isinya belum berubah.
              </p>
            ) : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={onBatal} disabled={sedangProses}>
            Batal
          </Button>
          <Button
            onClick={() => pasangan && onKirim(pasangan)}
            disabled={sedangProses}
          >
            {sedangProses ? "Mengirim…" : "Kirim"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RiwayatKiriman({
  filter,
  onDetail,
}: {
  filter: Filter;
  onDetail: (id: number) => void;
}) {
  const [offset, setOffset] = useState(0);
  const query = useClosingExports(filter, offset);
  const baris = query.data?.data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Riwayat kiriman</CardTitle>
      </CardHeader>
      <CardContent>
        {query.isPending ? (
          <KartuSkeleton baris={4} />
        ) : query.isError ? (
          <KeadaanGagal error={query.error} onCobaLagi={query.refetch} />
        ) : baris.length === 0 ? (
          <KeadaanKosong
            judul="Belum ada kiriman"
            keterangan="Belum ada rekap yang dikirim pada rentang tanggal produksi ini."
          />
        ) : (
          <div
            className={
              query.isFetching ? "opacity-60 transition-opacity" : undefined
            }
          >
            <div className="overflow-x-auto">
              <Table stickyHeader aria-label="Riwayat kiriman">
                <TableHeader>
                  <TableRow>
                    <TableHead>Dikirim</TableHead>
                    <TableHead>Outlet</TableHead>
                    <TableHead>Tgl. produksi</TableHead>
                    <TableHead className="text-right">Ke-</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">HTTP</TableHead>
                    <TableHead className="text-right">Percobaan</TableHead>
                    <TableHead>Oleh</TableHead>
                    <TableHead className="w-24" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {baris.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="whitespace-nowrap">
                        {formatTanggalWaktuUtc(log.created_at)}
                      </TableCell>
                      <TableCell className="font-mono">
                        {log.outlet_code}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatTanggal(log.production_date)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatAngka(log.sequence)}
                      </TableCell>
                      <TableCell>
                        <StatusLogKirimBadge status={log.status} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {log.http_status ?? "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatAngka(log.attempts)}
                      </TableCell>
                      <TableCell className="text-sm">{log.sent_by}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onDetail(log.id)}
                        >
                          Detail
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <Paginasi
              offset={offset}
              limit={LIMIT_LAPORAN}
              pagination={query.data?.pagination}
              satuan="kiriman"
              onPindah={setOffset}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
