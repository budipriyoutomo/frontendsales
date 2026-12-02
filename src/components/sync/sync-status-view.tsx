"use client";

import { OutletLabel } from "@/components/outlet/outlet-label";
import { AlertTriangle, CheckCircle2, CircleDashed, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
import { useSyncStatus } from "@/hooks/use-sales";
import {
  formatAngka,
  formatTanggal,
  formatTanggalWaktuUtc,
} from "@/lib/format";
import {
  labelKesegaran,
  nilaiKesegaran,
  ringkasKesegaran,
  teksRingkasan,
  urutkanMendesak,
  varianBadge,
  type Kesegaran,
} from "@/lib/sync-status";
import { PageHeader } from "@/components/layout/page-header";
import { Paginasi } from "@/components/layout/paginasi";
import { usePaginasiKlien } from "@/hooks/use-paginasi-klien";

const IKON: Record<Kesegaran, typeof CheckCircle2> = {
  segar: CheckCircle2,
  waspada: Clock,
  basi: AlertTriangle,
  "belum-pernah": CircleDashed,
};

/**
 * Status sync per outlet (TODO Fase 7).
 *
 * Data di-refetch berkala (lihat `useSyncStatus`) — halaman yang isinya
 * "apakah POS masih hidup" jadi tidak ada gunanya kalau angkanya sendiri basi.
 */
export function SyncStatusView() {
  const query = useSyncStatus();
  const sekarang = new Date();
  // Paling mendesak dulu, baru dipotong per halaman.
  const paginasi = usePaginasiKlien(
    urutkanMendesak(query.data ?? [], sekarang),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Status Sync"
        description="Kapan tiap outlet terakhir mengirim data. Outlet yang diam berarti omzetnya belum masuk laporan."
      />

      <Card>
        <CardContent>
          {query.isPending ? (
            <KartuSkeleton baris={6} />
          ) : query.isError ? (
            <KeadaanGagal error={query.error} onCobaLagi={query.refetch} />
          ) : (query.data ?? []).length === 0 ? (
            <KeadaanKosong
              judul="Belum ada outlet"
              keterangan="Belum ada outlet yang terdaftar mengirim data."
            />
          ) : (
            <div className="space-y-3">
              <p className="text-sm font-medium" aria-live="polite">
                {teksRingkasan(ringkasKesegaran(query.data ?? [], sekarang))}
              </p>
              <div className="overflow-x-auto">
                <Table stickyHeader>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Outlet</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Terakhir sync</TableHead>
                      <TableHead>Penjualan terakhir</TableHead>
                      {/* Jendela 30 hari dari backend (sync-api 9.14), bukan
                        total sepanjang masa — judulnya harus menyebutnya. */}
                      <TableHead className="text-right">
                        Transaksi 30 hari
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginasi.halaman.map((row) => {
                      const k = nilaiKesegaran(row, sekarang);
                      const Ikon = IKON[k];

                      return (
                        <TableRow key={row.outlet_code}>
                          <TableCell className="font-medium">
                            <OutletLabel code={row.outlet_code} />
                          </TableCell>
                          <TableCell>
                            {/* Ikon + teks, supaya status tidak bergantung
                              pada warna saja. */}
                            <Badge variant={varianBadge(k)} className="gap-1.5">
                              <Ikon aria-hidden className="size-3.5" />
                              {labelKesegaran(k)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {/* Outlet yang belum pernah sync tidak merender
                              tanggal kosong (7.5). */}
                            {k === "belum-pernah"
                              ? "Belum pernah"
                              : formatTanggalWaktuUtc(row.last_synced_at)}
                          </TableCell>
                          <TableCell>
                            {formatTanggal(row.last_sale_date)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatAngka(row.transactions_last_30_days)}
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
                satuan="outlet"
                onPindah={paginasi.setOffset}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
