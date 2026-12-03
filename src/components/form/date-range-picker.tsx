"use client";

import { useState } from "react";
import { CalendarIcon } from "lucide-react";
import { id as localeId } from "date-fns/locale/id";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  dateKeTanggal,
  presetAktif,
  rentangPreset,
  tanggalKeDate,
} from "@/lib/filter";
import { formatTanggal } from "@/lib/format";

/** `yyyy-mm-dd`; kosong berarti tanpa batas di sisi itu. */
export type RentangTanggal = { start_date?: string; end_date?: string };

function teksRentang(value: RentangTanggal, placeholder: string): string {
  const { start_date: mulai, end_date: akhir } = value;
  const f = (t: string) => formatTanggal(tanggalKeDate(t));
  if (mulai && akhir)
    return mulai === akhir ? f(mulai) : `${f(mulai)} – ${f(akhir)}`;
  if (mulai) return `Sejak ${f(mulai)}`;
  if (akhir) return `Sampai ${f(akhir)}`;
  return placeholder;
}

/**
 * Pemilih rentang tanggal dengan format `id-ID` (UI-07).
 *
 * Menggantikan dua `<input type="date">`, yang tampilannya mengikuti locale
 * browser (`mm/dd/yyyy` di Chrome berbahasa Inggris) dan bertabrakan dengan
 * "12 Sep 2026" di seluruh aplikasi.
 *
 * Klik pertama selalu memulai rentang baru dan klik kedua menutupnya —
 * perilaku bawaan react-day-picker yang "menggeser ujung terdekat" membuat
 * rentang lama sulit diganti total. Rentang baru langsung diterapkan.
 */
export function DateRangePicker({
  id,
  value,
  onChange,
  preset,
  bolehKosong = false,
  placeholder = "Pilih tanggal",
  hariIni = new Date(),
  className,
}: {
  id: string;
  value: RentangTanggal;
  onChange: (rentang: RentangTanggal) => void;
  /** Pilihan cepat "N hari terakhir" di dalam popover. */
  preset?: readonly number[];
  /** Tampilkan tombol "Semua tanggal" yang mengosongkan rentang. */
  bolehKosong?: boolean;
  placeholder?: string;
  hariIni?: Date;
  className?: string;
}) {
  const [buka, setBuka] = useState(false);
  /** Tanggal awal yang sudah diklik, menunggu tanggal akhir. */
  const [awal, setAwal] = useState<Date | null>(null);

  function gantiBuka(berikutnya: boolean) {
    setBuka(berikutnya);
    setAwal(null);
  }

  function terapkan(rentang: RentangTanggal) {
    onChange(rentang);
    gantiBuka(false);
  }

  function klik(tanggal: Date) {
    if (!awal) {
      setAwal(tanggal);
      return;
    }
    const [a, b] = awal <= tanggal ? [awal, tanggal] : [tanggal, awal];
    terapkan({ start_date: dateKeTanggal(a), end_date: dateKeTanggal(b) });
  }

  const terpilih = awal
    ? { from: awal, to: undefined }
    : value.start_date || value.end_date
      ? {
          from: tanggalKeDate((value.start_date ?? value.end_date)!),
          to: tanggalKeDate((value.end_date ?? value.start_date)!),
        }
      : undefined;

  // Dua bulan ditampilkan; ujung akhir rentang di bulan kanan, supaya
  // rentang "N hari terakhir" langsung terlihat tanpa menggeser.
  const acuan = terpilih?.to ?? hariIni;
  const bulanAwal = new Date(acuan.getFullYear(), acuan.getMonth() - 1, 1);

  const lengkap = value.start_date && value.end_date;
  const aktif =
    preset && lengkap
      ? presetAktif(
          { start_date: value.start_date!, end_date: value.end_date! },
          hariIni,
          preset,
        )
      : undefined;

  const adaNilai = Boolean(value.start_date || value.end_date);

  return (
    <Popover open={buka} onOpenChange={gantiBuka}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          className={cn(
            "w-64 justify-start font-normal",
            !adaNilai && "text-muted-foreground",
            className,
          )}
        >
          <CalendarIcon className="size-4" />
          {teksRentang(value, placeholder)}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <div className="flex">
          {preset?.length ? (
            <div
              role="group"
              aria-label="Pilihan cepat"
              className="flex flex-col gap-1 border-r p-2"
            >
              {preset.map((hari) => (
                <Button
                  key={hari}
                  type="button"
                  size="sm"
                  variant={aktif === hari ? "secondary" : "ghost"}
                  aria-pressed={aktif === hari}
                  className="justify-start"
                  onClick={() => terapkan(rentangPreset(hari, hariIni))}
                >
                  {hari} hari terakhir
                </Button>
              ))}
            </div>
          ) : null}
          <div>
            <Calendar
              mode="range"
              locale={localeId}
              numberOfMonths={2}
              defaultMonth={bulanAwal}
              selected={terpilih}
              onSelect={(_, tanggal) => klik(tanggal)}
              disabled={{ after: hariIni }}
            />
            <div className="flex items-center justify-between gap-2 border-t px-3 py-2">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {awal ? "Pilih tanggal akhir" : "Pilih tanggal awal"}
              </p>
              {bolehKosong && adaNilai ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => terapkan({})}
                >
                  Semua tanggal
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
