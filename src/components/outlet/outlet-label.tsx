"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useOutlets } from "@/hooks/use-sales";

/**
 * Boleh meminta `/api/outlets`? Hanya admin & manager — role outlet mendapat
 * 403, dan memang hanya melihat outletnya sendiri. Default `false` supaya
 * komponen di luar AppShell tidak memancing request yang pasti ditolak.
 */
const NamaOutletAktif = createContext(false);

export function NamaOutletProvider({
  aktif,
  children,
}: {
  aktif: boolean;
  children: ReactNode;
}) {
  return (
    <NamaOutletAktif.Provider value={aktif}>
      {children}
    </NamaOutletAktif.Provider>
  );
}

/**
 * Pencari nama outlet dari `/api/outlets` (nama dari closing report terbaru).
 * Memakai cache query yang sama dengan pemilih outlet di FilterBar, jadi
 * tidak menambah request.
 */
export function useNamaOutlet(): (code: string) => string | undefined {
  const aktif = useContext(NamaOutletAktif);
  const outlets = useOutlets(aktif);
  return (code) =>
    outlets.data?.find((o) => o.outlet_code === code)?.outlet_name ?? undefined;
}

/** Satu baris — untuk pilihan dropdown, sumbu chart, dan teks toast. */
export function teksOutlet(code: string, name?: string | null): string {
  return name ? `${name} (${code})` : code;
}

/**
 * Identitas outlet di tabel (UI-08): nama di atas, kode kecil di bawah —
 * pola yang sudah dipakai Closing — Daftar laporan. Outlet yang belum punya
 * nama (belum pernah closing) tampil sebagai kode saja.
 *
 * `name` dari response dipakai kalau ada; selebihnya dicari lewat
 * `useNamaOutlet`.
 */
export function OutletLabel({
  code,
  name,
}: {
  code: string | null | undefined;
  name?: string | null;
}) {
  const cariNama = useNamaOutlet();
  if (!code) return <span>—</span>;

  const nama = name ?? cariNama(code);
  if (!nama) return <span className="font-mono">{code}</span>;

  return (
    <div>
      <div className="font-medium">{nama}</div>
      <div className="font-mono text-xs text-muted-foreground">{code}</div>
    </div>
  );
}
