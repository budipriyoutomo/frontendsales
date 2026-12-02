"use client";

import { useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FilterBar } from "@/components/dashboard/filter-bar";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { DailyChart } from "@/components/dashboard/daily-chart";
import { OutletComparison } from "@/components/dashboard/outlet-comparison";
import { TopProducts } from "@/components/dashboard/top-products";
import { GroupRecap } from "@/components/dashboard/group-recap";
import { PaymentSummary } from "@/components/dashboard/payment-summary";
import { bacaFilter } from "@/lib/filter";
import {
  PARAM_GROUP_REKAP,
  PARAM_GROUP_TERLARIS,
  bacaGroupTerpilih,
  gantiParam,
} from "@/lib/product-group";
import { bolehLihatPemilihOutlet } from "@/lib/auth/access";
import type { Role } from "@/lib/auth/current-user";
import { BatasGalat } from "@/components/layout/batas-galat";
import { PageHeader } from "@/components/layout/page-header";

export function DashboardView({ role }: { role: Role }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const params = useMemo(
    () => new URLSearchParams(searchParams.toString()),
    [searchParams],
  );
  const filter = useMemo(() => bacaFilter(params), [params]);
  const groupRekap = useMemo(
    () => bacaGroupTerpilih(params, PARAM_GROUP_REKAP),
    [params],
  );
  const groupTerlaris = bacaGroupTerpilih(params, PARAM_GROUP_TERLARIS)[0];

  // Pilihan group hidup di URL bersama filter lain (10.12), jadi tautannya
  // bisa dibagikan dan tombol back mengembalikannya.
  function tulis(kunci: string, nilai: string[]) {
    router.replace(`${pathname}?${gantiParam(params, kunci, nilai)}`, {
      scroll: false,
    });
  }

  // `/api/sales/by-outlet` hanya untuk admin & manager; untuk role outlet
  // kartunya tidak dirender sama sekali, bukan dirender lalu gagal 403.
  const lintasOutlet = bolehLihatPemilihOutlet(role);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Ringkasan penjualan untuk rentang tanggal yang dipilih."
      />

      {/* Satu baris filter untuk seluruh halaman, di atas semua kartu. */}
      <FilterBar role={role} />

      {/* Satu kartu crash tidak boleh menjatuhkan filter dan kartu lain
          (UI-01). */}
      <BatasGalat nama="Ringkasan penjualan">
        <SummaryCards filter={filter} />
      </BatasGalat>

      <BatasGalat nama="Omzet harian">
        <DailyChart filter={filter} />
      </BatasGalat>

      {/* Tanpa kartu outlet, Produk terlaris mengisi lebar penuh (UI-14). */}
      <div
        className={lintasOutlet ? "grid gap-4 xl:grid-cols-2" : "grid gap-4"}
      >
        {lintasOutlet ? (
          <BatasGalat nama="Omzet per outlet">
            <OutletComparison filter={filter} />
          </BatasGalat>
        ) : null}
        <BatasGalat nama="Produk terlaris">
          <TopProducts
            filter={filter}
            group={groupTerlaris}
            onGroupChange={(g) => tulis(PARAM_GROUP_TERLARIS, g ? [g] : [])}
          />
        </BatasGalat>
      </div>

      <BatasGalat nama="Ringkasan pembayaran">
        <PaymentSummary filter={filter} />
      </BatasGalat>

      <BatasGalat nama="Rekap per grup produk">
        <GroupRecap
          filter={filter}
          terpilih={groupRekap}
          onTerpilihChange={(groups) => tulis(PARAM_GROUP_REKAP, groups)}
        />
      </BatasGalat>
    </div>
  );
}
