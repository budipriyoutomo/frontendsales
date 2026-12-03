"use client";

import { useEffect, useRef, useState } from "react";

/** Jeda sebelum pencarian dikirim — satu request per ketikan terlalu boros. */
export const JEDA_CARI_MS = 300;

/**
 * Input pencarian dengan debounce untuk daftar berpaginasi.
 *
 * `onBerubah` (mis. kembali ke halaman pertama) hanya dipanggil kalau kata
 * cari yang dikirim **benar-benar berubah**. Versi lama memasang timer juga
 * saat halaman dibuka, lalu 300 ms kemudian mereset offset — klik
 * "Berikutnya" yang lebih cepat dari itu terlempar balik ke halaman 1
 * (gagal di CI, products-view.test.tsx).
 */
export function useCariTertunda(onBerubah?: () => void, jeda = JEDA_CARI_MS) {
  const [cari, setCari] = useState("");
  const [cariTerkirim, setCariTerkirim] = useState("");
  const panggil = useRef(onBerubah);

  useEffect(() => {
    panggil.current = onBerubah;
  }, [onBerubah]);

  useEffect(() => {
    const baru = cari.trim();
    if (baru === cariTerkirim) return;
    const t = setTimeout(() => {
      setCariTerkirim(baru);
      panggil.current?.();
    }, jeda);
    return () => clearTimeout(t);
  }, [cari, cariTerkirim, jeda]);

  return { cari, setCari, cariTerkirim };
}
