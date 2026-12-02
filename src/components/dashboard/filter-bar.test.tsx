import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { server } from "@/test/msw/server";
import { renderWithQuery } from "@/test/render";
import { FilterBar } from "@/components/dashboard/filter-bar";
import { filterKeSearchParams, rentangPreset } from "@/lib/filter";

const replace = vi.fn();
let searchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/dashboard",
  useSearchParams: () => searchParams,
}));

beforeEach(() => {
  replace.mockClear();
  searchParams = new URLSearchParams(
    "start_date=2026-03-01&end_date=2026-03-31",
  );
  server.use(
    http.get("/api/outlets", () =>
      HttpResponse.json({
        success: true,
        data: [
          { outlet_code: "OUT1", is_active: true, brand_code: "MHR" },
          { outlet_code: "OUT2", is_active: true, brand_code: "LAIN" },
          { outlet_code: "OUT3", is_active: true, brand_code: null },
        ],
      }),
    ),
    http.get("/api/brands", () =>
      HttpResponse.json({
        success: true,
        data: [
          brand(1, "LAIN", "Brand Lain", ["OUT2"]),
          brand(2, "MHR", "Maharasa", ["OUT1"]),
        ],
      }),
    ),
  );
});

function brand(id: number, code: string, name: string, outlet_codes: string[]) {
  return { id, code, name, is_active: true, outlet_codes };
}

function paramsTerakhir() {
  const url = replace.mock.calls.at(-1)![0] as string;
  return new URLSearchParams(url.split("?")[1]);
}

/** Buka pemilih rentang, lalu klik dua tanggal (UI-07). */
async function pilihRentang(awal: string, akhir: string) {
  const user = userEvent.setup();
  await user.click(screen.getByLabelText("Tanggal"));
  for (const teks of [awal, akhir]) {
    await user.click(
      screen.getAllByRole("button", { name: new RegExp(`, ${teks}`) })[0],
    );
  }
}

async function bukaPilihanCepat() {
  await userEvent.setup().click(screen.getByLabelText("Tanggal"));
  return screen.getByRole("group", { name: /pilihan cepat/i });
}

describe("FilterBar — rentang tanggal (4.1, 4.8, 4.10)", () => {
  it("menulis rentang baru ke URL supaya bisa dibagikan", async () => {
    renderWithQuery(<FilterBar role="admin" />);

    await pilihRentang("15 Maret 2026", "31 Maret 2026");

    await waitFor(() => expect(replace).toHaveBeenCalled());
    const terakhir = replace.mock.calls.at(-1)![0] as string;
    expect(terakhir).toContain("start_date=2026-03-15");
    expect(terakhir).toContain("end_date=2026-03-31");
  });

  it("mengganti tanggal tidak mengosongkan group terpilih (10.12)", async () => {
    searchParams = new URLSearchParams(
      "start_date=2026-03-01&end_date=2026-03-31&product_group=A&product_group=B",
    );
    renderWithQuery(<FilterBar role="admin" />);

    await pilihRentang("1 Maret 2026", "20 Maret 2026");

    await waitFor(() => expect(replace).toHaveBeenCalled());
    const params = paramsTerakhir();
    expect(params.get("end_date")).toBe("2026-03-20");
    expect(params.getAll("product_group")).toEqual(["A", "B"]);
  });

  it("mengganti tanggal mengembalikan paginasi ke halaman pertama", async () => {
    // FilterBar juga dipakai di halaman transaksi, yang menyimpan `offset`
    // di URL. Filter baru dengan offset lama = halaman kosong yang
    // menyesatkan.
    searchParams = new URLSearchParams(
      "start_date=2026-03-01&end_date=2026-03-31&offset=100&product_group=A",
    );
    renderWithQuery(<FilterBar role="admin" />);

    await pilihRentang("5 Maret 2026", "31 Maret 2026");

    await waitFor(() => expect(replace).toHaveBeenCalled());
    const params = paramsTerakhir();
    expect(params.has("offset")).toBe(false);
    // Yang bukan urusan paginasi tetap dibawa.
    expect(params.getAll("product_group")).toEqual(["A"]);
  });

  it("menampilkan nilai filter dari URL dalam format id-ID (UI-07)", () => {
    renderWithQuery(<FilterBar role="admin" />);

    expect(screen.getByLabelText("Tanggal")).toHaveTextContent(
      "01 Mar 2026 – 31 Mar 2026",
    );
  });

  it("preset 7 hari menulis rentang tujuh hari ke URL", async () => {
    renderWithQuery(<FilterBar role="admin" />);

    const grup = await bukaPilihanCepat();
    await userEvent
      .setup()
      .click(within(grup).getByRole("button", { name: "7 hari terakhir" }));

    expect(paramsTerakhir().get("start_date")).toBe(
      rentangPreset(7).start_date,
    );
    expect(paramsTerakhir().get("end_date")).toBe(rentangPreset(7).end_date);
  });
});

describe("FilterBar — preset aktif (UI-06)", () => {
  it("preset yang cocok dengan filter ditandai aria-pressed", async () => {
    searchParams = filterKeSearchParams(rentangPreset(7));
    renderWithQuery(<FilterBar role="admin" />);

    const grup = await bukaPilihanCepat();
    expect(
      within(grup).getByRole("button", { name: "7 hari terakhir" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(grup).getByRole("button", { name: "30 hari terakhir" }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("rentang bebas → tidak ada preset aktif", async () => {
    renderWithQuery(<FilterBar role="admin" />);

    const grup = await bukaPilihanCepat();
    for (const tombol of within(grup).getAllByRole("button")) {
      expect(tombol).toHaveAttribute("aria-pressed", "false");
    }
  });
});

describe("FilterBar — pemilih outlet per role (3.8)", () => {
  it("menampilkan pemilih outlet untuk admin", async () => {
    renderWithQuery(<FilterBar role="admin" />);

    expect(await screen.findByLabelText(/outlet/i)).toBeInTheDocument();
  });

  it("menampilkan pemilih outlet untuk manager", async () => {
    renderWithQuery(<FilterBar role="manager" />);

    expect(await screen.findByLabelText(/outlet/i)).toBeInTheDocument();
  });

  it("menyembunyikan pemilih outlet untuk role outlet", () => {
    renderWithQuery(<FilterBar role="outlet" />);

    // Server mengabaikan `?outlet=` untuk role ini; filter yang tidak
    // berefek hanya membingungkan.
    expect(screen.queryByLabelText(/outlet/i)).not.toBeInTheDocument();
  });

  it("tidak meminta daftar outlet sama sekali untuk role outlet", async () => {
    let diminta = 0;
    server.use(
      http.get("/api/outlets", () => {
        diminta += 1;
        return HttpResponse.json({ success: true, data: [] });
      }),
    );

    renderWithQuery(<FilterBar role="outlet" />);
    await screen.findByLabelText("Tanggal");

    expect(diminta).toBe(0);
  });
});

describe("FilterBar — brand", () => {
  it("memilih brand menulis `brand` ke URL", async () => {
    renderWithQuery(<FilterBar role="admin" />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("combobox", { name: /brand/i }));
    await user.click(
      await screen.findByRole("option", { name: "Maharasa (MHR)" }),
    );

    expect(paramsTerakhir().get("brand")).toBe("MHR");
  });

  it("pilihan outlet dipersempit ke outlet brand terpilih", async () => {
    searchParams = new URLSearchParams(
      "start_date=2026-03-01&end_date=2026-03-31&brand=MHR",
    );
    renderWithQuery(<FilterBar role="admin" />);
    const user = userEvent.setup();

    // Tunggu daftar outlet termuat sebelum membuka dropdown.
    await screen.findByRole("combobox", { name: /brand/i });
    await user.click(screen.getByRole("combobox", { name: /outlet/i }));

    expect(await screen.findByRole("option", { name: "OUT1" })).toBeVisible();
    expect(screen.queryByRole("option", { name: "OUT2" })).toBeNull();
    expect(screen.queryByRole("option", { name: "OUT3" })).toBeNull();
  });

  it("mengganti brand melepas outlet yang bukan milik brand itu", async () => {
    searchParams = new URLSearchParams(
      "start_date=2026-03-01&end_date=2026-03-31&outlet=OUT1",
    );
    renderWithQuery(<FilterBar role="admin" />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("combobox", { name: /brand/i }));
    await user.click(
      await screen.findByRole("option", { name: "Brand Lain (LAIN)" }),
    );

    const params = paramsTerakhir();
    expect(params.get("brand")).toBe("LAIN");
    expect(params.has("outlet")).toBe(false);
  });

  it("outlet yang masih milik brand terpilih dipertahankan", async () => {
    searchParams = new URLSearchParams(
      "start_date=2026-03-01&end_date=2026-03-31&outlet=OUT1",
    );
    renderWithQuery(<FilterBar role="admin" />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("combobox", { name: /brand/i }));
    await user.click(
      await screen.findByRole("option", { name: "Maharasa (MHR)" }),
    );

    expect(paramsTerakhir().get("outlet")).toBe("OUT1");
  });

  it("tidak ditampilkan dan tidak diminta untuk role outlet", async () => {
    let diminta = 0;
    server.use(
      http.get("/api/brands", () => {
        diminta += 1;
        return HttpResponse.json({ success: true, data: [] });
      }),
    );

    renderWithQuery(<FilterBar role="outlet" />);
    await screen.findByLabelText("Tanggal");

    expect(screen.queryByLabelText(/brand/i)).not.toBeInTheDocument();
    expect(diminta).toBe(0);
  });

  it("disembunyikan selama belum ada brand terdaftar", async () => {
    server.use(
      http.get("/api/brands", () =>
        HttpResponse.json({ success: true, data: [] }),
      ),
    );

    renderWithQuery(<FilterBar role="admin" />);
    await screen.findByRole("combobox", { name: /outlet/i });

    expect(screen.queryByRole("combobox", { name: /brand/i })).toBeNull();
  });
});

describe("FilterBar — tanpaBrand (halaman closing)", () => {
  it("menyembunyikan pemilih brand dan tidak meminta daftar brand", async () => {
    let brandDiminta = false;
    server.use(
      http.get("/api/brands", () => {
        brandDiminta = true;
        return HttpResponse.json({ success: true, data: [] });
      }),
    );

    renderWithQuery(<FilterBar role="admin" tanpaBrand />);

    await screen.findByRole("combobox", { name: /outlet/i });
    expect(screen.queryByRole("combobox", { name: /brand/i })).toBeNull();
    expect(brandDiminta).toBe(false);
  });

  it("brand di URL tidak menyaring pilihan outlet", async () => {
    searchParams = new URLSearchParams(
      "start_date=2026-03-01&end_date=2026-03-31&brand=MHR",
    );
    renderWithQuery(<FilterBar role="admin" tanpaBrand />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("combobox", { name: /outlet/i }));

    expect(await screen.findByRole("option", { name: "OUT2" })).toBeVisible();
    expect(screen.getByRole("option", { name: "OUT3" })).toBeVisible();
  });
});

describe("FilterBar — batas rentang", () => {
  it("rentang lebih dari setahun → peringatan, laporan tidak akan dimuat", async () => {
    searchParams = new URLSearchParams(
      "start_date=2024-01-01&end_date=2026-03-31",
    );

    renderWithQuery(<FilterBar role="admin" />);

    expect(await screen.findByRole("alert")).toHaveTextContent(/366 hari/);
  });

  it("rentang wajar → tanpa peringatan", () => {
    renderWithQuery(<FilterBar role="admin" />);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("FilterBar — nama outlet (UI-08)", () => {
  it("pilihan outlet menampilkan nama dan kode", async () => {
    server.use(
      http.get("/api/outlets", () =>
        HttpResponse.json({
          success: true,
          data: [
            {
              outlet_code: "OUT1",
              is_active: true,
              brand_code: "MHR",
              outlet_name: "Sentul",
            },
          ],
        }),
      ),
    );
    renderWithQuery(<FilterBar role="admin" />);

    await userEvent
      .setup()
      .click(await screen.findByRole("combobox", { name: /outlet/i }));

    expect(
      await screen.findByRole("option", { name: "Sentul (OUT1)" }),
    ).toBeVisible();
  });
});
