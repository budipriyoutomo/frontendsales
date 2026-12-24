import { describe, expect, it } from "vitest";
import {
  STATUS_PESAN,
  bisaDiulang,
  ditolakSequenceUsang,
  formatJson,
  formatLokasiError,
  formatRupiahItem,
  formatSelisih,
  totalBaris,
  teksPeringatan,
  bacaTampilKirim,
  kategoriKirim,
  ringkasanMasalahKirim,
  siapKirimMassal,
} from "@/lib/closing";
import type { ClosingComparisonRow } from "@/types/domain";

function baris(lain: Partial<ClosingComparisonRow>): ClosingComparisonRow {
  return {
    outlet_code: "STTSM",
    production_date: "2026-10-02",
    menu_id: "0a1b2c3d-4e5f-4a7b-8c9d-0e1f2a3b4c5d",
    menu_name: "Salmon Nigiri",
    sold: null,
    waste: null,
    adjustment: null,
    compensation: null,
    products: [],
    pos_qty: null,
    not_in_pos: false,
    ...lain,
  };
}

describe("totalBaris", () => {
  it("Total Sold = Colorplate terjual + qty POS; sisanya dari Colorplate", () => {
    expect(
      totalBaris(
        baris({
          sold: 42,
          waste: 3,
          adjustment: -2,
          compensation: 7,
          pos_qty: 31,
        }),
      ),
    ).toEqual({ sold: 73, waste: 3, adjustment: -2, compensation: 7 });
  });

  it("menu belum dipetakan: qty POS kosong dihitung 0", () => {
    expect(
      totalBaris(baris({ sold: 5, waste: 1, adjustment: 0, compensation: 0 }))
        .sold,
    ).toBe(5);
  });

  it("baris hanya POS: angka Colorplate kosong dihitung 0", () => {
    expect(totalBaris(baris({ menu_id: null, pos_qty: 12 }))).toEqual({
      sold: 12,
      waste: 0,
      adjustment: 0,
      compensation: 0,
    });
  });
});

describe("formatSelisih", () => {
  it.each([
    [null, "—"],
    [undefined, "—"],
    [0, "0"],
    [2, "+2"],
    [-15, "−15"],
    [1.5, "+1,5"],
  ])("%s → %s", (nilai, hasil) => {
    expect(formatSelisih(nilai)).toBe(hasil);
  });
});

describe("STATUS_PESAN", () => {
  it("memberi label untuk setiap status log pesan backend", () => {
    expect(Object.keys(STATUS_PESAN).sort()).toEqual(
      ["baru", "ditolak", "duplikat", "revisi", "revisi_lama"].sort(),
    );
    expect(STATUS_PESAN.ditolak.nada).toBe("buruk");
  });
});

describe("formatLokasiError", () => {
  it("menulis lokasi error validasi seperti jalur JSON", () => {
    expect(formatLokasiError(["data", "items", 0, "sold"])).toBe(
      "data.items[0].sold",
    );
    expect(formatLokasiError(["version"])).toBe("version");
  });

  it("lokasi kosong atau tidak dikenal", () => {
    expect(formatLokasiError([])).toBe("(pesan)");
    expect(formatLokasiError(undefined)).toBe("(pesan)");
    expect(formatLokasiError("x")).toBe("(pesan)");
  });
});

describe("formatJson", () => {
  it("rapi dengan indentasi 2 spasi", () => {
    expect(formatJson({ a: [1] })).toBe('{\n  "a": [\n    1\n  ]\n}');
  });
});

describe("bisaDiulang", () => {
  it.each([
    [{ status: "gagal", http_status: 503 }, true],
    [{ status: "gagal", http_status: null }, true],
    [{ status: "mengirim", http_status: null }, true],
    [{ status: "terkirim", http_status: 201 }, false],
    [{ status: "duplikat", http_status: 409 }, false],
    // 409 stale_sequence: API tujuan sudah memegang versi lebih baru.
    [{ status: "gagal", http_status: 409 }, false],
  ])("%o → %s", (log, harapan) => {
    expect(bisaDiulang(log)).toBe(harapan);
  });

  it("tanpa kiriman tidak bisa diulang", () => {
    expect(bisaDiulang(null)).toBe(false);
    expect(bisaDiulang(undefined)).toBe(false);
  });
});

describe("ditolakSequenceUsang", () => {
  it("hanya gagal + HTTP 409", () => {
    expect(ditolakSequenceUsang({ status: "gagal", http_status: 409 })).toBe(
      true,
    );
    expect(ditolakSequenceUsang({ status: "duplikat", http_status: 409 })).toBe(
      false,
    );
    expect(ditolakSequenceUsang({ status: "gagal", http_status: 422 })).toBe(
      false,
    );
  });
});

describe("formatRupiahItem (harga v3, string desimal dari API)", () => {
  it("bulat tanpa desimal", () => {
    expect(formatRupiahItem("15000.00")).toBe("Rp 15.000");
  });

  it("pecahan tetap dua desimal, tidak dibulatkan ke rupiah", () => {
    expect(formatRupiahItem("12500.50")).toBe("Rp 12.500,50");
  });

  it("negatif untuk adjustment / kompensasi", () => {
    expect(formatRupiahItem("-15000.00")).toBe("-Rp 15.000");
  });

  it("null (item v1 / v2) atau bukan angka jadi tanda pisah", () => {
    expect(formatRupiahItem(null)).toBe("—");
    expect(formatRupiahItem(undefined)).toBe("—");
    expect(formatRupiahItem("abc")).toBe("—");
  });
});

describe("teksPeringatan (UI-16)", () => {
  it("peringatan teknis consumer diterjemahkan untuk pengguna", () => {
    expect(teksPeringatan("outlet belum terdaftar di api_keys")).toBe(
      "Outlet belum punya API key",
    );
  });

  it("peringatan lain tampil apa adanya", () => {
    expect(teksPeringatan("compensation negatif: 2 menu")).toBe(
      "compensation negatif: 2 menu",
    );
  });
});

describe("siapKirimMassal", () => {
  it("hanya yang bisa dikirim dan belum terkirim dengan isi yang sama", () => {
    const baris = [
      { id: 1, can_send: true, status: "belum_dikirim" },
      { id: 2, can_send: true, status: "perlu_kirim_ulang" },
      { id: 3, can_send: true, status: "terkirim" },
      { id: 4, can_send: false, status: "belum_dikirim" },
      { id: 5, can_send: false, status: "perlu_kirim_ulang" },
    ];

    expect(siapKirimMassal(baris).map((p) => p.id)).toEqual([1, 2]);
  });
});

describe("ringkasanMasalahKirim", () => {
  it("satu baris per jenis masalah, field yang hilang dianggap kosong", () => {
    expect(
      ringkasanMasalahKirim({
        can_send: false,
        status: "belum_dikirim",
        menu_belum_dipetakan: [{}, {}],
        produk_belum_master: [{}],
        transaksi_tanpa_pembayaran: 3,
        pembayaran_tidak_sama: [{}],
      }),
    ).toEqual([
      "2 menu belum dipetakan",
      "1 produk POS belum punya master",
      "3 transaksi belum punya data pembayaran",
      "Pembayaran tidak sama dengan grand total",
    ]);
    expect(
      ringkasanMasalahKirim({ can_send: true, status: "belum_dikirim" }),
    ).toEqual([]);
  });

  it("warna beda jumlah menjelaskan masalah pembayaran, bukan masalah baru", () => {
    const dasar = {
      can_send: false,
      status: "belum_dikirim",
      warna_beda_qty: [{}, {}],
    };
    expect(
      ringkasanMasalahKirim({ ...dasar, pembayaran_tidak_sama: [{}] }),
    ).toEqual([
      "Pembayaran tidak sama dengan grand total (2 warna piring beda jumlah)",
    ]);
    expect(ringkasanMasalahKirim(dasar)).toEqual([]);
  });
});

describe("kategoriKirim", () => {
  it("siap, terkirim, atau tidak bisa dikirim", () => {
    expect(kategoriKirim({ can_send: true, status: "belum_dikirim" })).toBe(
      "siap",
    );
    expect(kategoriKirim({ can_send: true, status: "perlu_kirim_ulang" })).toBe(
      "siap",
    );
    expect(kategoriKirim({ can_send: true, status: "terkirim" })).toBe(
      "terkirim",
    );
    expect(kategoriKirim({ can_send: false, status: "terkirim" })).toBe(
      "tidak_bisa",
    );
  });
});

describe("bacaTampilKirim", () => {
  it("nilai dikenal dipakai, selain itu semua", () => {
    expect(bacaTampilKirim("siap")).toBe("siap");
    expect(bacaTampilKirim("tidak_bisa")).toBe("tidak_bisa");
    expect(bacaTampilKirim("terkirim")).toBe("terkirim");
    expect(bacaTampilKirim("ngawur")).toBe("semua");
    expect(bacaTampilKirim(null)).toBe("semua");
  });
});
