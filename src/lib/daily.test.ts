import { describe, expect, it } from "vitest";
import { isiHariKosong } from "@/lib/daily";

const baris = (sale_date: string, total_amount: number) => ({
  sale_date,
  total_transactions: 1,
  total_amount,
});

describe("isiHariKosong (UI-03)", () => {
  it("data 3 hari dalam rentang 7 hari → 7 titik, hari kosong bernilai 0", () => {
    const hasil = isiHariKosong(
      [
        baris("2026-09-02", 100),
        baris("2026-09-04", 200),
        baris("2026-09-07", 300),
      ],
      { start_date: "2026-09-01", end_date: "2026-09-07" },
    );

    expect(hasil.map((r) => r.sale_date)).toEqual([
      "2026-09-01",
      "2026-09-02",
      "2026-09-03",
      "2026-09-04",
      "2026-09-05",
      "2026-09-06",
      "2026-09-07",
    ]);
    expect(hasil.map((r) => r.total_amount)).toEqual([
      0, 100, 0, 200, 0, 0, 300,
    ]);
    expect(hasil[0].total_transactions).toBe(0);
  });

  it("melewati pergantian bulan tanpa melompat atau dobel", () => {
    const hasil = isiHariKosong([], {
      start_date: "2026-02-27",
      end_date: "2026-03-02",
    });

    expect(hasil.map((r) => r.sale_date)).toEqual([
      "2026-02-27",
      "2026-02-28",
      "2026-03-01",
      "2026-03-02",
    ]);
  });

  it("baris di luar rentang tetap dipertahankan, urut tanggal", () => {
    const hasil = isiHariKosong([baris("2026-09-05", 50)], {
      start_date: "2026-09-01",
      end_date: "2026-09-02",
    });

    expect(hasil.map((r) => r.sale_date)).toEqual([
      "2026-09-01",
      "2026-09-02",
      "2026-09-05",
    ]);
  });

  it("rentang terbalik: data dikembalikan apa adanya", () => {
    const data = [baris("2026-09-05", 50)];

    expect(
      isiHariKosong(data, { start_date: "2026-09-10", end_date: "2026-09-01" }),
    ).toEqual(data);
  });
});
