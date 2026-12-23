"use client";

import { useRef, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useSegarkanKiriman } from "@/hooks/use-closing";
import { api } from "@/lib/api/browser";
import { ApiError } from "@/lib/api/client";
import { ditolakSequenceUsang } from "@/lib/closing";
import { formatAngka, formatTanggal } from "@/lib/format";
import type { ClosingExportDetail, ClosingExportStatus } from "@/types/domain";

/** Pesan error kirim; 422 blokir membawa `detail.message`. */
export function pesanGagalKirim(error: unknown) {
  if (error instanceof ApiError && error.status === 422) {
    const detail = error.detail as { message?: unknown } | undefined;
    if (detail && typeof detail.message === "string") return detail.message;
  }
  return error instanceof Error ? error.message : "Gagal mengirim rekap.";
}

type Hasil = {
  pasangan: ClosingExportStatus;
  sampai: boolean;
  pesan: string;
};

/** 201 dari backend belum tentu sampai di API tujuan — lihat `status` log. */
function dariLog(
  pasangan: ClosingExportStatus,
  log: ClosingExportDetail,
): Hasil {
  if (log.status === "terkirim")
    return { pasangan, sampai: true, pesan: "Terkirim" };
  if (log.status === "duplikat")
    return { pasangan, sampai: true, pesan: "Sudah ada di API tujuan" };
  if (ditolakSequenceUsang(log))
    return {
      pasangan,
      sampai: false,
      pesan: "Ditolak: API tujuan memegang versi lebih baru — kirim lagi",
    };
  return {
    pasangan,
    sampai: false,
    pesan: log.error
      ? `Gagal: ${log.error}`
      : `Gagal setelah ${formatAngka(log.attempts)} percobaan`,
  };
}

function label(p: ClosingExportStatus) {
  return `${p.outlet_code} · ${formatTanggal(p.production_date)}`;
}

type Tahap = "konfirmasi" | "berjalan" | "selesai";

/**
 * Kirim banyak rekap sekaligus — berurutan, satu request per outlet × tanggal,
 * lewat endpoint yang sama dengan tombol Kirim. Berurutan supaya API tujuan
 * tidak dibanjiri dan satu kegagalan tidak menghentikan yang lain. Status
 * dimuat ulang sekali di akhir, bukan per kiriman (hitungannya berat).
 */
export function KirimMassalDialog({
  daftar,
  open,
  onClose,
}: {
  /** Rekap yang siap dikirim (lihat `siapKirimMassal`). */
  daftar: ClosingExportStatus[];
  open: boolean;
  onClose: () => void;
}) {
  const segarkan = useSegarkanKiriman();
  const [tahap, setTahap] = useState<Tahap>("konfirmasi");
  const [hasil, setHasil] = useState<Hasil[]>([]);
  const [sekarang, setSekarang] = useState<ClosingExportStatus | null>(null);
  const [berhenti, setBerhenti] = useState(false);
  const minta = useRef(false);
  // Dibekukan saat mulai: status dimuat ulang di akhir dan `daftar` berubah.
  const [beku, setBeku] = useState<ClosingExportStatus[]>([]);

  // Urut tanggal lama → baru, lalu outlet.
  const siap = [...daftar].sort(
    (a, b) =>
      a.production_date.localeCompare(b.production_date) ||
      a.outlet_code.localeCompare(b.outlet_code),
  );
  const antrean = tahap === "konfirmasi" ? siap : beku;

  async function jalankan() {
    const antrean = siap;
    setBeku(antrean);
    setTahap("berjalan");
    setHasil([]);
    minta.current = false;
    setBerhenti(false);
    for (const p of antrean) {
      if (minta.current) break;
      setSekarang(p);
      let h: Hasil;
      try {
        const log = await api.request<ClosingExportDetail>(
          "/api/closing-exports",
          {
            method: "POST",
            body: {
              outlet_code: p.outlet_code,
              production_date: p.production_date,
            },
          },
        );
        h = dariLog(p, log);
      } catch (error) {
        h = { pasangan: p, sampai: false, pesan: pesanGagalKirim(error) };
      }
      setHasil((s) => [...s, h]);
    }
    setSekarang(null);
    setTahap("selesai");
    await segarkan();
  }

  function tutup() {
    if (tahap === "berjalan") return;
    setTahap("konfirmasi");
    setHasil([]);
    onClose();
  }

  const sampai = hasil.filter((h) => h.sampai).length;
  const gagal = hasil.filter((h) => !h.sampai);
  const tidakDikirim = antrean.length - hasil.length;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) tutup();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Kirim semua rekap yang siap</DialogTitle>
          <DialogDescription>
            Hanya rekap tanpa masalah yang belum terkirim atau berubah sejak
            terakhir terkirim. Isi tiap kiriman menggantikan kiriman sebelumnya
            untuk outlet dan tanggal yang sama di API tujuan.
          </DialogDescription>
        </DialogHeader>

        {tahap === "konfirmasi" ? (
          <div className="space-y-2 text-sm">
            <p>
              <span className="font-medium">
                {formatAngka(antrean.length)} rekap
              </span>{" "}
              akan dikirim satu per satu:
            </p>
            <ul
              aria-label="Rekap yang akan dikirim"
              className="max-h-60 space-y-0.5 overflow-y-auto rounded-md border p-2 font-mono text-xs"
            >
              {antrean.map((p) => (
                <li key={`${p.outlet_code}-${p.production_date}`}>
                  {label(p)}
                  {p.status === "perlu_kirim_ulang" ? (
                    <span className="text-muted-foreground font-sans">
                      {" "}
                      — kirim ulang
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="space-y-3 text-sm">
            <div role="status" aria-live="polite">
              {tahap === "berjalan" ? (
                <p>
                  Mengirim {formatAngka(hasil.length + 1)} dari{" "}
                  {formatAngka(antrean.length)}
                  {sekarang ? (
                    <span className="font-mono"> — {label(sekarang)}</span>
                  ) : null}
                  …
                </p>
              ) : (
                <p className="font-medium">
                  Selesai: {formatAngka(sampai)} terkirim
                  {gagal.length ? `, ${formatAngka(gagal.length)} gagal` : ""}
                  {tidakDikirim
                    ? `, ${formatAngka(tidakDikirim)} tidak dikirim (dihentikan)`
                    : ""}
                  .
                </p>
              )}
            </div>
            <div
              className="bg-muted h-2 overflow-hidden rounded-full"
              aria-hidden
            >
              <div
                className="bg-primary h-full transition-all"
                style={{
                  width: `${antrean.length ? (hasil.length / antrean.length) * 100 : 0}%`,
                }}
              />
            </div>
            {hasil.length ? (
              <ul
                aria-label="Hasil kiriman"
                className="max-h-60 space-y-1 overflow-y-auto rounded-md border p-2 text-xs"
              >
                {hasil.map((h) => (
                  <li
                    key={`${h.pasangan.outlet_code}-${h.pasangan.production_date}`}
                    className="flex items-start gap-1.5"
                  >
                    {h.sampai ? (
                      <CheckCircle2
                        aria-hidden
                        className="mt-px size-3.5 shrink-0 text-emerald-600 dark:text-emerald-500"
                      />
                    ) : (
                      <XCircle
                        aria-hidden
                        className="text-destructive mt-px size-3.5 shrink-0"
                      />
                    )}
                    <span>
                      <span className="font-mono">{label(h.pasangan)}</span> —{" "}
                      {h.pesan}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )}

        <DialogFooter>
          {tahap === "konfirmasi" ? (
            <>
              <Button variant="outline" onClick={tutup}>
                Batal
              </Button>
              <Button onClick={jalankan} disabled={antrean.length === 0}>
                Kirim {formatAngka(antrean.length)} rekap
              </Button>
            </>
          ) : tahap === "berjalan" ? (
            <Button
              variant="outline"
              disabled={berhenti}
              onClick={() => {
                minta.current = true;
                setBerhenti(true);
              }}
            >
              {berhenti ? "Menghentikan…" : "Hentikan"}
            </Button>
          ) : (
            <Button onClick={tutup}>Tutup</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
