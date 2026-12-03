"use client";

import { OutletLabel } from "@/components/outlet/outlet-label";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FilterBar } from "@/components/dashboard/filter-bar";
import {
  KartuSkeleton,
  KeadaanGagal,
  KeadaanKosong,
} from "@/components/dashboard/states";
import { SaleDetailDialog } from "@/components/transaksi/sale-detail-dialog";
import { LIMIT_DEFAULT, useSalesList } from "@/hooks/use-transaksi";
import { useSummary } from "@/hooks/use-sales";
import { api } from "@/lib/api/browser";
import { bacaFilter, filterKeQuery, filterKeSearchParams } from "@/lib/filter";
import { formatAngka, formatRupiah, formatTanggal } from "@/lib/format";
import { transaksiVoid } from "@/lib/transaksi";
import type { Role } from "@/lib/auth/current-user";
import { unduhResponse } from "@/lib/download";
import { ApiError } from "@/lib/api/client";
import { Paginasi } from "@/components/layout/paginasi";

/** Jeda sebelum pencarian dikirim — satu request per ketikan terlalu boros. */
const JEDA_CARI_MS = 300;

/**
 * Ringkasan di atas tabel (UI-20). `total` dari list memuat void, summary
 * tidak — selisihnya adalah jumlah void. Saat mencari, summary (yang tidak
 * mengenal `q`) tidak berlaku, jadi hanya jumlah hasil yang ditampilkan.
 */
function teksRingkasanTransaksi({
  q,
  total,
  bukanVoid,
  dibayar,
}: {
  q: string;
  total?: number;
  bukanVoid?: number;
  dibayar?: number;
}): string {
  if (total === undefined) return "";
  if (q) return `${formatAngka(total)} struk cocok dengan “${q}”`;
  if (bukanVoid === undefined || dibayar === undefined)
    return `${formatAngka(total)} struk`;
  const void_ = Math.max(0, total - bukanVoid);
  return `${formatAngka(total)} struk · dibayar ${formatRupiah(dibayar)} · ${formatAngka(void_)} void`;
}

export function TransaksiView({ role }: { role: Role }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const filter = useMemo(
    () => bacaFilter(new URLSearchParams(searchParams.toString())),
    [searchParams],
  );

  // Nomor halaman ikut di URL, sama seperti filter — supaya tautan ke
  // halaman 3 benar-benar membuka halaman 3.
  const offset = Math.max(0, Number(searchParams.get("offset") ?? 0) || 0);

  const [dipilih, setDipilih] = useState<number | null>(null);
  const [mengekspor, setMengekspor] = useState(false);

  // Pencarian no. struk (UI-20) hidup di URL seperti filter lain; input
  // lokal hanya menahan ketikan sampai jeda debounce.
  const q = (searchParams.get("q") ?? "").trim();
  const [cari, setCari] = useState(q);

  const query = useSalesList(filter, offset, LIMIT_DEFAULT, q);
  const summary = useSummary(filter);
  const pagination = query.data?.pagination;

  useEffect(() => {
    const t = setTimeout(() => {
      const berikutnya = cari.trim();
      if (berikutnya === q) return;
      // filterKeSearchParams membuang offset — hasil pencarian baru mulai
      // dari halaman pertama.
      const params = filterKeSearchParams(
        filter,
        new URLSearchParams(searchParams.toString()),
      );
      if (berikutnya) params.set("q", berikutnya);
      else params.delete("q");
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }, JEDA_CARI_MS);
    return () => clearTimeout(t);
  }, [cari, q, filter, searchParams, pathname, router]);

  function pindahKe(offsetBaru: number) {
    const params = filterKeSearchParams(filter);
    if (q) params.set("q", q);
    if (offsetBaru > 0) params.set("offset", String(offsetBaru));
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  async function ekspor() {
    setMengekspor(true);
    try {
      const response = await api.requestRaw("/api/sales/export", {
        query: filterKeQuery(filter),
      });

      if (!response.ok) {
        throw new ApiError({
          status: response.status,
          message: "Ekspor gagal. Coba lagi.",
        });
      }

      await unduhResponse(
        response,
        `transaksi_${filter.start_date}_${filter.end_date}.csv`,
      );
      toast.success("Berkas CSV sedang diunduh.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Ekspor gagal. Coba lagi.",
      );
    } finally {
      setMengekspor(false);
    }
  }

  const baris = query.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transaksi"
        description="Daftar struk pada rentang tanggal yang dipilih."
        actions={
          <Button variant="outline" onClick={ekspor} disabled={mengekspor}>
            <Download aria-hidden className="size-4" />
            {mengekspor ? "Menyiapkan…" : "Ekspor CSV"}
          </Button>
        }
      />

      <FilterBar role={role} />

      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cari-struk">Cari no. struk</Label>
              <Input
                id="cari-struk"
                className="w-64"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="REF-0012"
                autoComplete="off"
                spellCheck={false}
              />
            </div>
            <p className="text-sm font-medium" aria-live="polite">
              {teksRingkasanTransaksi({
                q,
                total: pagination?.total,
                bukanVoid: summary.data?.total_transactions,
                dibayar: summary.data?.total_amount,
              })}
            </p>
          </div>

          {query.isPending ? (
            <KartuSkeleton baris={8} />
          ) : query.isError ? (
            <KeadaanGagal error={query.error} onCobaLagi={query.refetch} />
          ) : baris.length === 0 ? (
            <KeadaanKosong
              judul={q ? "Struk tidak ditemukan" : "Belum ada transaksi"}
              keterangan={
                q
                  ? `Tidak ada no. struk yang memuat “${q}” pada rentang tanggal ini.`
                  : "Tidak ada struk pada rentang tanggal ini. Coba perlebar rentangnya."
              }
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
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Outlet</TableHead>
                      <TableHead>No. struk</TableHead>
                      <TableHead className="text-right">Diskon</TableHead>
                      <TableHead className="text-right">Dibayar</TableHead>
                      <TableHead className="w-24" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {baris.map((s) => {
                      const void_ = transaksiVoid(s);
                      return (
                        <TableRow
                          key={s.transaction_id}
                          className={
                            void_ ? "text-muted-foreground" : undefined
                          }
                        >
                          <TableCell>{formatTanggal(s.sale_date)}</TableCell>
                          <TableCell>
                            <OutletLabel code={s.outlet_code} />
                          </TableCell>
                          <TableCell className="flex items-center gap-2">
                            <span
                              className={void_ ? "line-through" : undefined}
                            >
                              {s.reference_no ?? `#${s.transaction_id}`}
                            </span>
                            {/* Penanda punya ikon + teks, bukan warna saja. */}
                            {void_ ? (
                              <Badge variant="destructive">Void</Badge>
                            ) : null}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatRupiah(s.receipt_discount)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatRupiah(s.receipt_pay_price)}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDipilih(s.transaction_id)}
                            >
                              Detail
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              <Paginasi
                offset={offset}
                limit={LIMIT_DEFAULT}
                pagination={pagination}
                satuan="transaksi"
                onPindah={pindahKe}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <SaleDetailDialog
        transactionId={dipilih}
        onClose={() => setDipilih(null)}
      />
    </div>
  );
}
