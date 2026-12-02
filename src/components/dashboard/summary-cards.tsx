"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KartuSkeleton, KeadaanGagal } from "@/components/dashboard/states";
import { useSummary } from "@/hooks/use-sales";
import { formatAngka, formatRupiah } from "@/lib/format";
import {
  panjangRentangHari,
  rentangSebelumnya,
  type Filter,
} from "@/lib/filter";

/**
 * Perubahan terhadap periode sebelumnya (UI-18) dalam kata — "naik 12%" —
 * dengan panah sebagai penanda visual saja. Tanpa pembanding yang berarti
 * (periode lalu kosong atau belum termuat) tidak ditampilkan sama sekali:
 * "naik ∞%" atau "naik 0%" dari nol hanya menyesatkan.
 */
function teksPerubahan(
  sekarang: number | undefined,
  sebelum: number | undefined,
  hari: number,
): { panah: string; teks: string } | null {
  if (sekarang === undefined || sebelum === undefined || !(sebelum > 0)) {
    return null;
  }
  const persen = Math.round(((sekarang - sebelum) / sebelum) * 100);
  const pembanding = `vs ${hari} hari sebelumnya`;
  if (persen === 0) return { panah: "=", teks: `sama ${pembanding}` };
  return persen > 0
    ? { panah: "▲", teks: `naik ${persen}% ${pembanding}` }
    : { panah: "▼", teks: `turun ${Math.abs(persen)}% ${pembanding}` };
}

/**
 * Kartu ringkasan (TODO 4.2).
 *
 * Bentuknya stat tile, bukan grafik: empat angka headline tidak jadi lebih
 * jelas kalau dijadikan batang.
 *
 * Catatan angka: omzet memakai `ReceiptPayPrice` — yang benar-benar dibayar.
 * Kolom `ReceiptTotalAmount` tampak seperti uang tapi isinya jumlah item;
 * ini yang dulu membuat ringkasan menampilkan Rp 109 (lihat TODO 0.5).
 */
export function SummaryCards({ filter }: { filter: Filter }) {
  const query = useSummary(filter);
  // Gagal atau lambat di sini tidak boleh menghalangi angka utama — kartu
  // hanya kehilangan baris pembanding.
  const sebelumnya = useSummary(rentangSebelumnya(filter));
  const hari = panjangRentangHari(filter) + 1;
  const p = sebelumnya.data;

  if (query.isPending) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent>
              <KartuSkeleton baris={2} />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <Card>
        <CardContent>
          <KeadaanGagal error={query.error} onCobaLagi={query.refetch} />
        </CardContent>
      </Card>
    );
  }

  const d = query.data;
  const adaTransaksi = (d?.total_transactions ?? 0) > 0;

  const kartu = [
    {
      judul: "Omzet",
      nilai: adaTransaksi ? formatRupiah(d?.total_amount) : "—",
      catatan: "Total yang dibayar pelanggan",
      perubahan: teksPerubahan(d?.total_amount, p?.total_amount, hari),
    },
    {
      judul: "Transaksi",
      nilai: formatAngka(d?.total_transactions),
      catatan: "Jumlah struk",
      perubahan: teksPerubahan(
        d?.total_transactions,
        p?.total_transactions,
        hari,
      ),
    },
    {
      judul: "Diskon",
      nilai: adaTransaksi ? formatRupiah(d?.total_discount) : "—",
      catatan: "Total potongan",
      // Diskon naik bisa baik atau buruk — tanpa pembanding supaya tidak
      // dibaca sebagai penilaian.
      perubahan: null,
    },
    {
      judul: "Rata-rata per struk",
      nilai: adaTransaksi ? formatRupiah(d?.average_per_transaction) : "—",
      catatan: "Omzet dibagi jumlah struk",
      perubahan: teksPerubahan(
        d?.average_per_transaction,
        p?.average_per_transaction,
        hari,
      ),
    },
  ];

  return (
    <div
      className={
        query.isFetching
          ? "grid gap-4 opacity-60 transition-opacity sm:grid-cols-2 xl:grid-cols-4"
          : "grid gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-4"
      }
    >
      {kartu.map((k) => (
        <Card key={k.judul}>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-sm font-medium">
              {k.judul}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {/* Angka besar pakai figur proporsional — `tabular-nums` hanya
                untuk kolom yang harus sejajar vertikal. */}
            <p className="text-2xl font-semibold tracking-tight">{k.nilai}</p>
            {adaTransaksi && k.perubahan ? (
              <p className="text-xs font-medium">
                <span aria-hidden className="mr-1">
                  {k.perubahan.panah}
                </span>
                {k.perubahan.teks}
              </p>
            ) : null}
            <p className="text-muted-foreground text-xs">
              {adaTransaksi
                ? k.catatan
                : "Belum ada transaksi pada rentang ini"}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
