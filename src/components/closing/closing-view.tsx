"use client";

import { OutletLabel } from "@/components/outlet/outlet-label";
import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FilterBar } from "@/components/dashboard/filter-bar";
import {
  KartuSkeleton,
  KeadaanGagal,
  KeadaanKosong,
} from "@/components/dashboard/states";
import { ClosingDetailDialog } from "@/components/closing/closing-detail-dialog";
import { ClosingExportPanel } from "@/components/closing/closing-export-panel";
import {
  LIMIT_LAPORAN,
  useClosingComparison,
  useClosingReports,
} from "@/hooks/use-closing";
import {
  PARAM_TAMPIL_KIRIM,
  bacaTampilKirim,
  formatSelisih,
  totalBaris,
  type PilihanTampilKirim,
} from "@/lib/closing";
import { bacaFilter, filterKeQuery, type Filter } from "@/lib/filter";
import {
  formatAngka,
  formatTanggal,
  formatTanggalWaktuUtc,
} from "@/lib/format";
import type { Role } from "@/lib/auth/current-user";
import type { ClosingComparisonRow } from "@/types/domain";
import { cn } from "@/lib/utils";
import { BatasGalat } from "@/components/layout/batas-galat";
import { CaraKerja, PageHeader } from "@/components/layout/page-header";
import { Paginasi } from "@/components/layout/paginasi";
import { usePaginasiKlien } from "@/hooks/use-paginasi-klien";

const TAB_LAPORAN = "laporan";
const TAB_PERBANDINGAN = "perbandingan";
/** Kirim rekap ke API eksternal — admin saja (backend Fase 8). */
const TAB_KIRIM = "kirim";

/**
 * Closing report dari sistem lain (RabbitMQ) dan perbandingannya dengan
 * penjualan POS. Filter tanggal = tanggal produksi untuk perbandingan dan
 * kirim ke API, dan tanggal closing untuk daftar laporan.
 */
export function ClosingView({ role }: { role: Role }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const filter = useMemo(
    () => bacaFilter(new URLSearchParams(searchParams.toString())),
    [searchParams],
  );
  const bolehKirim = role === "admin";
  const tabUrl = searchParams.get("tab");
  const tab =
    tabUrl === TAB_LAPORAN
      ? TAB_LAPORAN
      : tabUrl === TAB_KIRIM && bolehKirim
        ? TAB_KIRIM
        : TAB_PERBANDINGAN;

  const tampilKirim = bacaTampilKirim(searchParams.get(PARAM_TAMPIL_KIRIM));

  function gantiTab(berikutnya: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (berikutnya === TAB_PERBANDINGAN) params.delete("tab");
    else params.set("tab", berikutnya);
    // Pilihan "Tampilkan" hanya berarti di tab Kirim.
    if (berikutnya !== TAB_KIRIM) params.delete(PARAM_TAMPIL_KIRIM);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function gantiTampilKirim(berikutnya: PilihanTampilKirim) {
    const params = new URLSearchParams(searchParams.toString());
    if (berikutnya === "semua") params.delete(PARAM_TAMPIL_KIRIM);
    else params.set(PARAM_TAMPIL_KIRIM, berikutnya);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan Closing"
        description="Laporan closing harian per outlet (terjual, waste, adjustment, kompensasi) yang dikirim sistem closing, dibandingkan dengan penjualan POS."
      />

      <FilterBar role={role} tanpaBrand />

      <Tabs value={tab} onValueChange={gantiTab}>
        <TabsList>
          <TabsTrigger value={TAB_PERBANDINGAN}>Perbandingan POS</TabsTrigger>
          <TabsTrigger value={TAB_LAPORAN}>Daftar laporan</TabsTrigger>
          {bolehKirim ? (
            <TabsTrigger value={TAB_KIRIM}>Kirim ke API</TabsTrigger>
          ) : null}
        </TabsList>
        <TabsContent value={TAB_PERBANDINGAN} className="pt-4">
          <BatasGalat nama="Perbandingan POS">
            <Perbandingan filter={filter} role={role} />
          </BatasGalat>
        </TabsContent>
        <TabsContent value={TAB_LAPORAN} className="pt-4">
          {/* Ganti filter = mulai dari halaman pertama lagi. */}
          <BatasGalat nama="Daftar laporan">
            <DaftarLaporan
              key={JSON.stringify(filterKeQuery(filter))}
              filter={filter}
            />
          </BatasGalat>
        </TabsContent>
        {bolehKirim ? (
          <TabsContent value={TAB_KIRIM} className="pt-4">
            <BatasGalat nama="Kirim ke API">
              <ClosingExportPanel
                filter={filter}
                tampil={tampilKirim}
                onTampil={gantiTampilKirim}
              />
            </BatasGalat>
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}

/**
 * Tiga kolom identitas menempel di kiri (UI-09): tanpa itu, menggulir ke
 * kolom Total menghilangkan tanggal, outlet, dan menu dari baris yang dibaca.
 * Lebarnya tetap supaya offset `left-*` kolom berikutnya bisa dihitung.
 * `whitespace-normal` karena TableCell bawaan `nowrap` — nama menu panjang
 * akan melebarkan kolom melewati offset. Garis pemisah memakai shadow:
 * dengan `border-collapse`, border sel sticky tidak ikut menempel.
 */
const KOLOM_TETAP = [
  "sticky left-0 z-10 w-28 min-w-28 bg-card",
  "sticky left-28 z-10 w-40 min-w-40 max-w-40 whitespace-normal bg-card",
  "sticky left-68 z-10 w-56 min-w-56 max-w-56 whitespace-normal bg-card shadow-[inset_-1px_0_0_var(--border)]",
] as const;

type ButirPeringatan = {
  n: number;
  teks: string;
  aksi?: { href: string; label: string };
};

/**
 * Peringatan data Perbandingan POS dalam satu Alert (UI-11): jumlah sebagai
 * badge, aksi sebagai link yang terlihat. Butir bernilai 0 tidak tampil.
 */
function PeringatanClosing({ butir }: { butir: ButirPeringatan[] }) {
  const tampil = butir.filter((b) => b.n > 0);
  if (!tampil.length) return null;

  return (
    <Alert variant="warning" aria-labelledby="closing-peringatan">
      <TriangleAlert aria-hidden />
      <AlertTitle id="closing-peringatan">Perlu perhatian</AlertTitle>
      <AlertDescription>
        <ul className="mt-1 space-y-1.5">
          {tampil.map((b) => (
            <li key={b.teks} className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="tabular-nums">
                {formatAngka(b.n)}
              </Badge>
              <span>{b.teks}</span>
              {b.aksi ? (
                <Button variant="link" size="sm" className="h-auto p-0" asChild>
                  <Link href={b.aksi.href}>
                    {b.aksi.label}
                    <span aria-hidden> →</span>
                  </Link>
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}

function Perbandingan({ filter, role }: { filter: Filter; role: Role }) {
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const query = useClosingComparison(filter, includeDeleted);

  const baris = query.data ?? [];
  // Menu bertanda "tidak ada di POS" memang tidak punya angka POS.
  const belumDipetakan = baris.filter(
    (b) => b.menu_id && !b.products?.length && !b.not_in_pos,
  ).length;
  // Produk POS yang terjual tetapi qty-nya tidak ada di baris menu mana pun.
  const hanyaPos = baris.filter((b) => !b.menu_id).length;
  // Non-colorplate yang belum cocok dengan master /produk — kirim rekap terblokir.
  const belumMaster = baris.filter(
    (b) => !b.menu_id && b.products?.some((p) => perluMaster(p)),
  ).length;
  // Dipaginasi di klien: ringkasan di atas dihitung dari seluruh baris.
  const paginasi = usePaginasiKlien(baris, {
    kunciReset: JSON.stringify([filter, includeDeleted]),
  });

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <CaraKerja label="Cara membaca tabel">
            <p>
              Satu baris per menu Colorplate per outlet dan tanggal produksi.
              POS = jumlah qty order detail pada outlet dan tanggal yang sama
              dari produk POS yang dipetakan ke menu itu.
            </p>
            <p>
              Transaksi POS lain pada outlet dan tanggal yang sama — termasuk
              produk yang bukan Colorplate — ikut tampil untuk konsolidasi.
            </p>
            <p>
              Total Sold = Colorplate terjual + qty POS; angka yang kosong
              dihitung 0.
            </p>
            <p>
              Tabel ini menampilkan data POS apa adanya, termasuk produk
              colorplate (piring per warna) sebagai baris <em>hanya POS</em>.
              Rekap yang dikirim ke API tidak membawa produk colorplate sebagai
              item: qty-nya sudah terhitung di Colorplate terjual, dan harga
              piringnya masuk ke menu sesuai warna piring menu itu.
            </p>
          </CaraKerja>

          <div className="flex items-center gap-2">
            <Switch
              id="closing-void"
              checked={includeDeleted}
              onCheckedChange={setIncludeDeleted}
            />
            <Label htmlFor="closing-void">Ikutkan transaksi void</Label>
          </div>
        </div>

        <PeringatanClosing
          butir={[
            {
              n: role === "admin" ? belumDipetakan : 0,
              teks: "menu belum punya angka POS karena belum dipetakan ke ProductID POS.",
              aksi: { href: "/closing-menu", label: "Petakan menu" },
            },
            {
              n: hanyaPos,
              teks: "produk POS terjual tetapi tidak ada menunya di Colorplate.",
            },
            {
              n: belumMaster,
              teks: "produk POS di antaranya belum cocok dengan master produk, jadi rekapnya belum bisa dikirim ke API.",
              aksi:
                role === "admin"
                  ? { href: "/produk", label: "Buka master produk" }
                  : undefined,
            },
          ]}
        />

        {query.isPending ? (
          <KartuSkeleton baris={8} />
        ) : query.isError ? (
          <KeadaanGagal error={query.error} onCobaLagi={query.refetch} />
        ) : baris.length === 0 ? (
          <KeadaanKosong
            judul="Belum ada closing report"
            keterangan="Tidak ada closing pada rentang tanggal produksi ini."
          />
        ) : (
          <div>
            <div
              className={cn(
                "overflow-x-auto",
                query.isFetching && "opacity-60 transition-opacity",
              )}
            >
              <Table stickyHeader>
                <TableHeader>
                  <TableRow>
                    <TableHead rowSpan={2} className={KOLOM_TETAP[0]}>
                      Tgl. produksi
                    </TableHead>
                    <TableHead rowSpan={2} className={KOLOM_TETAP[1]}>
                      Outlet
                    </TableHead>
                    <TableHead rowSpan={2} className={KOLOM_TETAP[2]}>
                      Menu
                    </TableHead>
                    <TableHead
                      colSpan={4}
                      scope="colgroup"
                      className="border-l text-center"
                    >
                      Colorplate
                    </TableHead>
                    <TableHead
                      colSpan={2}
                      scope="colgroup"
                      className="border-l text-center"
                    >
                      POS
                    </TableHead>
                    <TableHead
                      colSpan={4}
                      scope="colgroup"
                      className="border-l text-center"
                    >
                      Total
                    </TableHead>
                  </TableRow>
                  <TableRow>
                    <TableHead className="border-l text-right">
                      Terjual
                    </TableHead>
                    <TableHead className="text-right">Waste</TableHead>
                    <TableHead className="text-right">Adjustment</TableHead>
                    <TableHead className="text-right">Kompensasi</TableHead>
                    <TableHead className="border-l">Produk</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="border-l text-right">
                      Total Sold
                    </TableHead>
                    <TableHead className="text-right">Total Waste</TableHead>
                    <TableHead className="text-right">
                      Total Adjustment
                    </TableHead>
                    <TableHead className="text-right">
                      Total Kompensasi
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginasi.halaman.map((b) => {
                    const total = totalBaris(b);
                    return (
                      <TableRow
                        key={`${b.outlet_code}-${b.production_date}-${b.menu_id ?? `pos-${b.products?.[0]?.product_id}`}`}
                      >
                        <TableCell
                          className={cn("whitespace-nowrap", KOLOM_TETAP[0])}
                        >
                          {formatTanggal(b.production_date)}
                        </TableCell>
                        <TableCell className={KOLOM_TETAP[1]}>
                          <OutletLabel code={b.outlet_code} />
                        </TableCell>
                        <TableCell className={KOLOM_TETAP[2]}>
                          {b.menu_id ? (
                            <>
                              <div className="font-medium">{b.menu_name}</div>
                              {b.menu_code ? (
                                <div className="text-muted-foreground font-mono text-xs">
                                  {b.menu_code}
                                </div>
                              ) : null}
                            </>
                          ) : (
                            <span className="text-destructive text-sm">
                              Tidak ada di Colorplate
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="border-l text-right tabular-nums">
                          {formatAngka(b.sold)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatAngka(b.waste)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatSelisih(b.adjustment)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatAngka(b.compensation)}
                        </TableCell>
                        <TableCell className="border-l">
                          <ProdukPos
                            products={b.products ?? []}
                            tidakAdaDiPos={b.not_in_pos ?? false}
                            tanpaMenu={!b.menu_id}
                          />
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {b.pos_qty == null ? "—" : formatAngka(b.pos_qty)}
                        </TableCell>
                        <TableCell className="border-l text-right font-medium tabular-nums">
                          {formatAngka(total.sold)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatAngka(total.waste)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatSelisih(total.adjustment)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatAngka(total.compensation)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <Paginasi
              offset={paginasi.offset}
              limit={paginasi.limit}
              pagination={paginasi.pagination}
              satuan="baris"
              onPindah={paginasi.setOffset}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

type ProdukPerbandingan = NonNullable<ClosingComparisonRow["products"]>[number];

/** Produk di baris tanpa menu yang belum bisa dikirim lewat master. */
function perluMaster(p: ProdukPerbandingan) {
  return !p.is_colorplate && !p.master?.product_code;
}

/**
 * Produk POS yang dipetakan ke satu menu (qty-nya dijumlah di kolom POS), atau
 * satu produk POS untuk baris tanpa menu — beserta kecocokannya dengan master
 * /produk, aturan yang sama dengan tab Kirim ke API.
 */
function ProdukPos({
  products,
  tidakAdaDiPos,
  tanpaMenu,
}: {
  products: ProdukPerbandingan[];
  tidakAdaDiPos: boolean;
  tanpaMenu: boolean;
}) {
  if (products.length === 0 && tidakAdaDiPos) {
    return (
      <span className="text-muted-foreground text-sm">Tidak ada di POS</span>
    );
  }
  if (products.length === 0) {
    return (
      <span className="text-sm text-amber-800 dark:text-amber-400">
        Belum dipetakan
      </span>
    );
  }
  return (
    <ul className="space-y-1">
      {products.map((p) => (
        <li key={p.product_id}>
          <div className="font-medium">{p.product_name ?? "—"}</div>
          <div className="text-muted-foreground font-mono text-xs">
            {p.product_id}
            {p.product_group ? ` · ${p.product_group}` : ""}
            {p.multiplier !== 1 ? ` · × ${p.multiplier}` : ""}
          </div>
          {tanpaMenu ? (
            <KecocokanMaster produk={p} />
          ) : p.is_mapped ? null : (
            <div className="text-xs text-amber-800 dark:text-amber-400">
              Belum dipetakan ke menu
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function KecocokanMaster({ produk }: { produk: ProdukPerbandingan }) {
  if (produk.is_colorplate) {
    return (
      <div className="text-muted-foreground text-xs">
        Produk Colorplate · harga piring masuk ke menu sesuai warna piringnya
      </div>
    );
  }
  return <InfoMaster produk={produk} />;
}

function InfoMaster({ produk }: { produk: ProdukPerbandingan }) {
  const master = produk.master;
  if (!master) {
    return (
      <div className="text-xs text-amber-800 dark:text-amber-400">
        Belum ada di master produk
      </div>
    );
  }
  const kategori = [master.category, master.subcategory]
    .filter(Boolean)
    .join(" / ");
  return (
    <div className="mt-1 border-l-2 pl-2 text-xs">
      <div>
        <span className="text-muted-foreground">Master: </span>
        <span className="font-medium">{master.name}</span>
      </div>
      <div className="text-muted-foreground font-mono">
        {master.code}
        {master.product_code ? ` · ${master.product_code}` : ""}
        {kategori ? ` · ${kategori}` : ""}
      </div>
      {master.product_code ? null : (
        <div className="text-amber-800 dark:text-amber-400">
          Master belum punya Product Code
        </div>
      )}
    </div>
  );
}

function DaftarLaporan({ filter }: { filter: Filter }) {
  const [offset, setOffset] = useState(0);
  const [dipilih, setDipilih] = useState<string | null>(null);
  const query = useClosingReports(filter, offset);

  const baris = query.data?.data ?? [];
  const pagination = query.data?.pagination;

  return (
    <Card>
      <CardContent>
        {query.isPending ? (
          <KartuSkeleton baris={6} />
        ) : query.isError ? (
          <KeadaanGagal error={query.error} onCobaLagi={query.refetch} />
        ) : baris.length === 0 ? (
          <KeadaanKosong
            judul="Belum ada closing report"
            keterangan="Tidak ada closing pada rentang tanggal ini."
          />
        ) : (
          <div
            className={
              query.isFetching ? "opacity-60 transition-opacity" : undefined
            }
          >
            <div className="overflow-x-auto">
              <Table stickyHeader>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tgl. closing</TableHead>
                    <TableHead>Outlet</TableHead>
                    <TableHead>Brand</TableHead>
                    <TableHead className="text-right">Item</TableHead>
                    <TableHead className="text-right">Revisi</TableHead>
                    <TableHead>Dikirim</TableHead>
                    <TableHead className="w-24" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {baris.map((r) => (
                    <TableRow key={r.closing_report_id}>
                      <TableCell className="whitespace-nowrap">
                        {formatTanggal(r.report_date)}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{r.outlet_name}</div>
                        <div className="text-muted-foreground font-mono text-xs">
                          {r.outlet_code}
                        </div>
                      </TableCell>
                      <TableCell>{r.brand_name}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatAngka(r.item_count)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatAngka(r.revision_count)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatTanggalWaktuUtc(r.sent_at)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDipilih(r.closing_report_id)}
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
              pagination={pagination}
              satuan="laporan"
              onPindah={setOffset}
            />
          </div>
        )}
      </CardContent>

      <ClosingDetailDialog
        closingReportId={dipilih}
        onClose={() => setDipilih(null)}
      />
    </Card>
  );
}
