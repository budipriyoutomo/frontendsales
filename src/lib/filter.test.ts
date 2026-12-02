import { describe, expect, it } from "vitest";
import {
  MAKS_HARI_RENTANG,
  panjangRentangHari,
  bacaFilter,
  filterKeQuery,
  filterKeSearchParams,
  presetAktif,
  rentangDefault,
  rentangPreset,
  rentangSebelumnya,
  tanggalKeDate,
  dateKeTanggal,
} from "@/lib/filter";

const HARI_INI = new Date("2026-09-12T10:00:00");

describe("rentangDefault (4.1)", () => {
  it("memakai 30 hari terakhir termasuk hari ini", () => {
    expect(rentangDefault(HARI_INI)).toEqual({
      start_date: "2026-08-14",
      end_date: "2026-09-12",
    });
  });

  it("memakai tanggal lokal, bukan UTC", () => {
    // Jam 00:30 WIB masih 17:30 UTC hari sebelumnya — kalau dipotong dari
    // ISO string UTC, filter akan meleset satu hari.
    const dinihari = new Date(2026, 8, 12, 0, 30);
    expect(rentangDefault(dinihari).end_date).toBe("2026-09-12");
  });
});

describe("bacaFilter (4.8)", () => {
  it("membaca rentang dan outlet dari URL", () => {
    const f = bacaFilter(
      new URLSearchParams(
        "start_date=2026-01-01&end_date=2026-01-31&outlet=OUT1",
      ),
      HARI_INI,
    );

    expect(f).toEqual({
      start_date: "2026-01-01",
      end_date: "2026-01-31",
      outlet: "OUT1",
    });
  });

  it("jatuh ke rentang default saat URL kosong", () => {
    const f = bacaFilter(new URLSearchParams(), HARI_INI);

    expect(f.start_date).toBe("2026-08-14");
    expect(f.end_date).toBe("2026-09-12");
    expect(f.outlet).toBeUndefined();
  });

  it("mengabaikan tanggal yang bentuknya tidak sah", () => {
    const f = bacaFilter(
      new URLSearchParams("start_date=kemarin&end_date=2026-13-45"),
      HARI_INI,
    );

    expect(f.start_date).toBe("2026-08-14");
    expect(f.end_date).toBe("2026-09-12");
  });

  it("menukar rentang yang terbalik supaya tidak mengembalikan nol baris", () => {
    const f = bacaFilter(
      new URLSearchParams("start_date=2026-03-31&end_date=2026-03-01"),
      HARI_INI,
    );

    expect(f.start_date).toBe("2026-03-01");
    expect(f.end_date).toBe("2026-03-31");
  });

  it("memperlakukan outlet kosong sebagai semua outlet", () => {
    expect(bacaFilter(new URLSearchParams("outlet="), HARI_INI).outlet).toBe(
      undefined,
    );
  });
});

describe("filterKeSearchParams (4.8)", () => {
  it("menulis filter kembali ke URL supaya bisa dibagikan", () => {
    const params = filterKeSearchParams({
      start_date: "2026-01-01",
      end_date: "2026-01-31",
      outlet: "OUT1",
    });

    expect(params.toString()).toBe(
      "start_date=2026-01-01&end_date=2026-01-31&outlet=OUT1",
    );
  });

  it("tidak menulis outlet saat semua outlet dipilih", () => {
    const params = filterKeSearchParams({
      start_date: "2026-01-01",
      end_date: "2026-01-31",
    });

    expect(params.has("outlet")).toBe(false);
  });

  it("mempertahankan param lain di URL, mis. group terpilih (10.12)", () => {
    const params = filterKeSearchParams(
      { start_date: "2026-02-01", end_date: "2026-02-28" },
      new URLSearchParams(
        "start_date=2026-01-01&outlet=OUT1&product_group=A&product_group=B",
      ),
    );

    expect(params.get("start_date")).toBe("2026-02-01");
    expect(params.getAll("product_group")).toEqual(["A", "B"]);
    // Outlet milik filter, jadi "semua outlet" memang menghapusnya.
    expect(params.has("outlet")).toBe(false);
  });

  it("membuang offset — ganti filter berarti kembali ke halaman pertama", () => {
    // Halaman transaksi menyimpan nomor halaman di URL. Kalau offset ikut
    // terbawa, rentang tanggal baru dibuka di baris ke-101 dan tabelnya
    // tampak kosong padahal datanya ada.
    const params = filterKeSearchParams(
      { start_date: "2026-02-01", end_date: "2026-02-28" },
      new URLSearchParams("start_date=2026-01-01&offset=100"),
    );

    expect(params.has("offset")).toBe(false);
  });
});

describe("filterKeQuery", () => {
  it("menghasilkan param sesuai nama di kontrak API", () => {
    expect(
      filterKeQuery({
        start_date: "2026-01-01",
        end_date: "2026-01-31",
        outlet: "OUT1",
      }),
    ).toEqual({
      start_date: "2026-01-01",
      end_date: "2026-01-31",
      outlet: "OUT1",
    });
  });
});

describe("filter brand", () => {
  it("dibaca dari URL, kosong berarti semua brand", () => {
    expect(bacaFilter(new URLSearchParams("brand=MHR"), HARI_INI).brand).toBe(
      "MHR",
    );
    expect(
      bacaFilter(new URLSearchParams("brand=%20"), HARI_INI).brand,
    ).toBeUndefined();
  });

  it("ditulis ke URL dan dihapus saat semua brand dipilih", () => {
    const dasar = new URLSearchParams("brand=LAMA&outlet=OUT1");
    const dengan = filterKeSearchParams(
      { start_date: "2026-01-01", end_date: "2026-01-31", brand: "MHR" },
      dasar,
    );
    expect(dengan.get("brand")).toBe("MHR");

    const tanpa = filterKeSearchParams(
      { start_date: "2026-01-01", end_date: "2026-01-31" },
      dasar,
    );
    expect(tanpa.has("brand")).toBe(false);
  });

  it("ikut dikirim ke API sebagai `brand`", () => {
    expect(
      filterKeQuery({
        start_date: "2026-01-01",
        end_date: "2026-01-31",
        brand: "MHR",
      }),
    ).toEqual({
      start_date: "2026-01-01",
      end_date: "2026-01-31",
      brand: "MHR",
    });
  });
});

describe("batas rentang laporan", () => {
  it("sama dengan batas backend (REPORT_MAX_RANGE_DAYS)", () => {
    expect(MAKS_HARI_RENTANG).toBe(366);
  });

  it("menghitung selisih hari tanpa terpengaruh zona waktu", () => {
    expect(
      panjangRentangHari({ start_date: "2026-01-01", end_date: "2026-01-01" }),
    ).toBe(0);
    expect(
      panjangRentangHari({ start_date: "2025-01-01", end_date: "2026-01-01" }),
    ).toBe(365);
    // Melewati pergantian bulan & tahun kabisat.
    expect(
      panjangRentangHari({ start_date: "2024-02-28", end_date: "2024-03-01" }),
    ).toBe(2);
  });
});

describe("preset rentang (UI-06)", () => {
  it("rentangPreset menghitung N hari terakhir termasuk hari ini", () => {
    expect(rentangPreset(7, HARI_INI)).toEqual({
      start_date: "2026-09-06",
      end_date: "2026-09-12",
    });
    expect(rentangPreset(30, HARI_INI)).toEqual(rentangDefault(HARI_INI));
  });

  it("presetAktif mengenali rentang yang cocok dengan preset", () => {
    expect(presetAktif(rentangPreset(7, HARI_INI), HARI_INI)).toBe(7);
    expect(presetAktif(rentangPreset(90, HARI_INI), HARI_INI)).toBe(90);
  });

  it("panjang sama tapi tidak berakhir hari ini → bukan preset", () => {
    // 7 hari minggu lalu bukan "7 hari terakhir".
    expect(
      presetAktif(
        { start_date: "2026-08-30", end_date: "2026-09-05" },
        HARI_INI,
      ),
    ).toBeUndefined();
  });

  it("berakhir hari ini tapi panjangnya lain → bukan preset", () => {
    expect(
      presetAktif(
        { start_date: "2026-09-01", end_date: "2026-09-12" },
        HARI_INI,
      ),
    ).toBeUndefined();
  });
});

describe("konversi tanggal lokal", () => {
  it("yyyy-mm-dd ↔ Date lokal tanpa geser hari", () => {
    const d = tanggalKeDate("2026-03-01");
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 2, 1]);
    expect(dateKeTanggal(new Date(2026, 2, 1, 0, 30))).toBe("2026-03-01");
  });
});

describe("rentangSebelumnya (UI-18)", () => {
  it("periode sepanjang sama tepat sebelum rentang, filter lain dibawa", () => {
    expect(
      rentangSebelumnya({
        start_date: "2026-08-14",
        end_date: "2026-09-12",
        outlet: "OUT1",
        brand: "MHR",
      }),
    ).toEqual({
      start_date: "2026-07-15",
      end_date: "2026-08-13",
      outlet: "OUT1",
      brand: "MHR",
    });
  });

  it("rentang satu hari → hari sebelumnya", () => {
    expect(
      rentangSebelumnya({ start_date: "2026-03-01", end_date: "2026-03-01" }),
    ).toEqual({ start_date: "2026-02-28", end_date: "2026-02-28" });
  });
});
