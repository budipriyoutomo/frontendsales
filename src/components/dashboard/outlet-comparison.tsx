"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { IsiKartu } from "@/components/dashboard/states";
import { useSalesByOutlet } from "@/hooks/use-sales";
import { useNamaOutlet } from "@/components/outlet/outlet-label";
import { formatRupiah } from "@/lib/format";
import type { Filter } from "@/lib/filter";
import type { OutletSalesRow } from "@/types/domain";

/**
 * Perbandingan omzet antar outlet (TODO 4.4) â€” admin & manager saja.
 *
 * Batang horizontal karena nama outlet dibaca kiri-ke-kanan dan jumlahnya
 * bisa banyak. Satu deret = satu warna; mewarnai tiap batang menurut
 * besarnya hanya mengulang panjang batang dengan cara lain.
 */
const config = {
  total_amount: {
    label: "Omzet",
    color: "var(--chart-accent)",
  },
} satisfies ChartConfig;

function labelNilai(nilai: number): string {
  if (nilai >= 1_000_000) {
    return `${(nilai / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  }
  if (nilai >= 1_000) {
    return `${(nilai / 1_000).toLocaleString("id-ID", { maximumFractionDigits: 0 })} rb`;
  }
  return nilai.toLocaleString("id-ID");
}

/**
 * Baris chart: label sumbu Y memakai nama outlet (UI-08), kode kalau outlet
 * belum punya nama. Diurutkan omzet terbesar di atas.
 */
export function barisChartOutlet(
  data: OutletSalesRow[],
  cariNama: (code: string) => string | undefined,
) {
  return [...data]
    .sort((a, b) => b.total_amount - a.total_amount)
    .map((r) => ({
      ...r,
      label: (r.outlet_code && cariNama(r.outlet_code)) || r.outlet_code || "—",
    }));
}

export function OutletComparison({ filter }: { filter: Filter }) {
  const query = useSalesByOutlet(filter, true);
  const cariNama = useNamaOutlet();

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Omzet per outlet</CardTitle>
      </CardHeader>
      <CardContent>
        <IsiKartu<OutletSalesRow[]>
          query={query}
          barisSkeleton={5}
          kosong={{
            judul: "Belum ada penjualan",
            keterangan:
              "Tidak ada outlet dengan transaksi pada rentang tanggal ini.",
          }}
        >
          {(data) => {
            const urut = barisChartOutlet(data, cariNama);

            return (
              <ChartContainer
                config={config}
                className="w-full"
                style={{ height: Math.max(160, urut.length * 38 + 32) }}
              >
                <BarChart
                  data={urut}
                  layout="vertical"
                  margin={{ top: 4, right: 16, bottom: 4, left: 8 }}
                >
                  <CartesianGrid
                    horizontal={false}
                    stroke="var(--border)"
                    strokeWidth={1}
                  />
                  <XAxis
                    type="number"
                    tickFormatter={labelNilai}
                    tickLine={false}
                    axisLine={false}
                    className="text-xs tabular-nums"
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    width={128}
                    className="text-xs"
                  />
                  <ChartTooltip
                    cursor={{ fill: "var(--muted)", fillOpacity: 0.4 }}
                    content={
                      <ChartTooltipContent
                        formatter={(nilai) => formatRupiah(Number(nilai))}
                      />
                    }
                  />
                  <Bar
                    dataKey="total_amount"
                    fill="var(--color-total_amount)"
                    // Ujung data membulat 4px, sisi baseline tetap tegak.
                    radius={[0, 4, 4, 0]}
                    barSize={18}
                  />
                </BarChart>
              </ChartContainer>
            );
          }}
        </IsiKartu>
      </CardContent>
    </Card>
  );
}
