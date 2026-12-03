import { describe, expect, it } from "vitest";
import {
  AMBANG_BASI_JAM,
  AMBANG_WASPADA_JAM,
  jumlahBermasalah,
  labelKesegaran,
  nilaiKesegaran,
  ringkasKesegaran,
  teksRingkasan,
} from "@/lib/sync-status";

const SEKARANG = new Date("2026-09-12T12:00:00");

function baris(last_synced_at: string | null) {
  return {
    outlet_code: "OUT1",
    last_sale_date: "2026-09-12",
    last_synced_at,
    transactions_last_30_days: 10,
  };
}

/** `n` jam sebelum SEKARANG, dalam ISO lokal. */
function jamLalu(n: number): string {
  return new Date(SEKARANG.getTime() - n * 3600_000).toISOString();
}

describe("nilaiKesegaran (7.2)", () => {
  it("menyebut outlet yang baru saja sync sebagai segar", () => {
    expect(nilaiKesegaran(baris(jamLalu(1)), SEKARANG)).toBe("segar");
  });

  it("menyebut outlet yang diam beberapa jam sebagai waspada", () => {
    expect(
      nilaiKesegaran(baris(jamLalu(AMBANG_WASPADA_JAM + 1)), SEKARANG),
    ).toBe("waspada");
  });

  it("menyebut outlet yang diam lebih dari sehari sebagai basi", () => {
    expect(nilaiKesegaran(baris(jamLalu(AMBANG_BASI_JAM + 1)), SEKARANG)).toBe(
      "basi",
    );
  });

  it("membedakan outlet yang belum pernah sync dari yang basi (7.5)", () => {
    // Bedanya penting: outlet baru bukan outlet bermasalah.
    expect(nilaiKesegaran(baris(null), SEKARANG)).toBe("belum-pernah");
  });

  it("memperlakukan tanggal yang tidak bisa dibaca sebagai belum pernah", () => {
    expect(nilaiKesegaran(baris("bukan-tanggal"), SEKARANG)).toBe(
      "belum-pernah",
    );
  });

  it("tepat di ambang masih dihitung aman", () => {
    expect(nilaiKesegaran(baris(jamLalu(AMBANG_WASPADA_JAM)), SEKARANG)).toBe(
      "segar",
    );
    expect(nilaiKesegaran(baris(jamLalu(AMBANG_BASI_JAM)), SEKARANG)).toBe(
      "waspada",
    );
  });

  it("waktu dari backend (UTC tanpa zona) dibaca sebagai UTC, bukan waktu lokal", () => {
    // Backend mengirim `updated_at` hasil utcnow() tanpa offset. Dibaca sebagai
    // waktu lokal WIB, sync 1 jam lalu terhitung 8 jam lalu → "waspada".
    const sekarang = new Date(Date.UTC(2026, 9, 5, 2, 0));
    expect(nilaiKesegaran(baris("2026-10-05T01:00:00"), sekarang)).toBe(
      "segar",
    );
    expect(nilaiKesegaran(baris("2026-10-04T19:00:00"), sekarang)).toBe(
      "waspada",
    );
  });

  it("tidak menganggap waktu sync di masa depan sebagai basi", () => {
    // Jam POS yang meleset ke depan tidak boleh memunculkan alarm palsu.
    const depan = new Date(SEKARANG.getTime() + 3600_000).toISOString();
    expect(nilaiKesegaran(baris(depan), SEKARANG)).toBe("segar");
  });
});

describe("labelKesegaran", () => {
  it("memberi teks, bukan hanya warna", () => {
    expect(labelKesegaran("segar")).toMatch(/normal/i);
    expect(labelKesegaran("waspada")).toMatch(/perlu dicek|waspada/i);
    expect(labelKesegaran("basi")).toMatch(/tidak mengirim|basi/i);
    expect(labelKesegaran("belum-pernah")).toMatch(/belum pernah/i);
  });
});

describe("ringkasan status sync (UI-19)", () => {
  // Waktu UTC tanpa zona, seperti dari backend.
  const jamLalu = (n: number) =>
    new Date(SEKARANG.getTime() - n * 3_600_000).toISOString().slice(0, 19);

  const rows = [
    baris(jamLalu(1)),
    baris(jamLalu(48)),
    baris(jamLalu(50)),
    baris(null),
    baris(jamLalu(10)),
  ];

  it("menghitung outlet per keadaan", () => {
    expect(ringkasKesegaran(rows, SEKARANG)).toEqual({
      segar: 1,
      waspada: 1,
      basi: 2,
      "belum-pernah": 1,
    });
  });

  it("teks ringkas: paling mendesak dulu, keadaan nol dilewati", () => {
    expect(teksRingkasan(ringkasKesegaran(rows, SEKARANG))).toBe(
      "2 tidak mengirim data · 1 belum pernah sync · 1 perlu dicek · 1 normal",
    );
    expect(
      teksRingkasan({ segar: 3, waspada: 0, basi: 0, "belum-pernah": 0 }),
    ).toBe("3 normal");
  });

  it("bermasalah = tidak mengirim data + belum pernah sync", () => {
    expect(jumlahBermasalah(ringkasKesegaran(rows, SEKARANG))).toBe(3);
  });
});
