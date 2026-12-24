import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { server } from "@/test/msw/server";
import { renderDenganNamaOutlet, renderWithQuery } from "@/test/render";
import { ClosingView } from "@/components/closing/closing-view";
import { formatTanggalWaktu } from "@/lib/format";

const replace = vi.fn();
let searchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/closing",
  useSearchParams: () => searchParams,
}));

const REPORT_ID = "6f1c2a9e-3b4d-4e5f-8a7b-9c0d1e2f3a4b";

function baris(nama: string, lain = {}) {
  return {
    outlet_code: "STTSM",
    production_date: "2026-10-02",
    menu_id: `0a1b2c3d-4e5f-4a7b-8c9d-${nama.length.toString().padStart(12, "0")}`,
    menu_code: null,
    menu_name: nama,
    sold: 5,
    waste: 1,
    adjustment: 0,
    compensation: 0,
    products: [
      {
        product_id: 900001,
        product_name: "RED",
        multiplier: 1,
        is_mapped: true,
      },
    ],
    pos_qty: 5,
    ...lain,
  };
}

/** Butir peringatan di Alert closing (UI-11): badge jumlah + teks. */
async function harapButir(teks: RegExp, jumlah: string) {
  const alert = await screen.findByRole("alert", { name: /perlu perhatian/i });
  const li = within(alert).getByText(teks).closest("li")!;
  expect(within(li).getByText(jumlah)).toHaveAttribute("data-slot", "badge");
}

let permintaanComparison: URLSearchParams[];

beforeEach(() => {
  replace.mockClear();
  searchParams = new URLSearchParams(
    "start_date=2026-10-01&end_date=2026-10-05&brand=MHR",
  );
  permintaanComparison = [];
  server.use(
    http.get("/api/outlets", () =>
      HttpResponse.json({
        success: true,
        data: [{ outlet_code: "STTSM", is_active: true, brand_code: null }],
      }),
    ),
    http.get("/api/closing-reports/comparison", ({ request }) => {
      permintaanComparison.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        success: true,
        data: [
          baris("Salmon Nigiri", {
            menu_code: "SU-001",
            sold: 42,
            waste: 3,
            adjustment: -2,
            compensation: 7,
            pos_qty: 31,
          }),
          baris("Ebi Nigiri", {
            products: [
              {
                product_id: 900002,
                product_name: "BLUE",
                multiplier: 2,
                is_mapped: true,
              },
              {
                product_id: 900003,
                product_name: "BLUE PROMO",
                multiplier: 1,
                is_mapped: true,
              },
            ],
            pos_qty: 16,
          }),
          baris("Menu Lama", { products: [], pos_qty: null }),
          {
            outlet_code: "STTSM",
            production_date: "2026-10-02",
            menu_id: null,
            menu_code: null,
            menu_name: null,
            sold: null,
            waste: null,
            adjustment: null,
            compensation: null,
            products: [
              {
                product_id: 900009,
                product_name: "GREEN",
                multiplier: 1,
                is_mapped: true,
                is_colorplate: true,
                master: null,
              },
            ],
            pos_qty: 4,
          },
          {
            outlet_code: "STTSM",
            production_date: "2026-10-02",
            menu_id: null,
            menu_code: null,
            menu_name: null,
            sold: null,
            waste: null,
            adjustment: null,
            compensation: null,
            products: [
              {
                product_id: 700001,
                product_name: "ES TEH",
                product_group: "MINUMAN",
                multiplier: 1,
                is_mapped: false,
                is_colorplate: false,
                master: {
                  id: 1,
                  code: "M-TEH",
                  product_code: "PRD-TEH",
                  name: "Es Teh Manis",
                  category: "Minuman",
                  subcategory: "Teh",
                },
              },
            ],
            pos_qty: 12,
          },
        ],
      });
    }),
    http.get("/api/closing-reports", () =>
      HttpResponse.json({
        success: true,
        data: [
          {
            closing_report_id: REPORT_ID,
            report_date: "2026-10-02",
            outlet_code: "STTSM",
            outlet_name: "Maharasa PIK",
            brand_code: "MHR",
            brand_name: "Maharasa",
            sent_at: "2026-10-02T15:15:00",
            received_at: "2026-10-02T15:15:02",
            revision_count: 2,
            item_count: 1,
          },
        ],
        pagination: { limit: 50, offset: 0, total: 1, has_more: false },
      }),
    ),
    http.get(`/api/closing-reports/${REPORT_ID}`, () =>
      HttpResponse.json({
        success: true,
        data: {
          closing_report_id: REPORT_ID,
          report_date: "2026-10-02",
          outlet_code: "STTSM",
          outlet_name: "Maharasa PIK",
          brand_code: "MHR",
          brand_name: "Maharasa",
          sent_at: "2026-10-02T16:00:00",
          received_at: "2026-10-02T16:00:01",
          revision_count: 2,
          item_count: 1,
          items: [
            {
              menu_id: "0a1b2c3d-4e5f-4a7b-8c9d-0e1f2a3b4c5d",
              menu_code: "SU-001",
              menu_name: "Salmon Nigiri",
              production_date: "2026-10-02",
              sold: 42,
              waste: 3,
              adjustment: -1,
              compensation: 2,
            },
          ],
          revisions: [
            {
              id: 2,
              message_id: "kiriman-2",
              sent_at: "2026-10-02T16:00:00",
              received_at: "2026-10-02T16:00:01",
              is_current: true,
              item_count: 1,
            },
            {
              id: 1,
              message_id: REPORT_ID,
              sent_at: "2026-10-02T15:15:00",
              received_at: "2026-10-02T15:15:02",
              is_current: false,
              item_count: 1,
            },
          ],
        },
      }),
    ),
  );
});

function urlTerakhir() {
  return new URLSearchParams(
    (replace.mock.calls.at(-1)![0] as string).split("?")[1],
  );
}

describe("ClosingView — perbandingan POS", () => {
  it("kolom dikelompokkan Colorplate dan POS", async () => {
    renderWithQuery(<ClosingView role="admin" />);

    await screen.findByText("Salmon Nigiri");
    for (const judul of [
      "Colorplate",
      "Terjual",
      "Waste",
      "Adjustment",
      "Kompensasi",
      "POS",
      "Produk",
      "Qty",
      "Total",
      "Total Sold",
      "Total Waste",
      "Total Adjustment",
      "Total Kompensasi",
    ]) {
      expect(screen.getByRole("columnheader", { name: judul })).toBeVisible();
    }
    expect(
      screen.queryByRole("columnheader", { name: /selisih|status/i }),
    ).toBeNull();
  });

  it("satu baris per menu dengan angka Colorplate dan qty POS", async () => {
    renderWithQuery(<ClosingView role="admin" />);

    const row = (await screen.findByText("Salmon Nigiri")).closest("tr")!;
    expect(
      within(row)
        .getAllByRole("cell")
        .map((c) => c.textContent),
    ).toEqual([
      expect.any(String),
      "STTSM",
      "Salmon NigiriSU-001",
      "42",
      "3",
      "−2",
      "7",
      "RED900001",
      "31",
      "73",
      "3",
      "−2",
      "7",
    ]);
  });

  it("menu dengan beberapa produk POS menampilkan semuanya dan pengalinya", async () => {
    renderWithQuery(<ClosingView role="admin" />);

    const row = (await screen.findByText("Ebi Nigiri")).closest("tr")!;
    expect(within(row).getByText("BLUE")).toBeVisible();
    expect(within(row).getByText("BLUE PROMO")).toBeVisible();
    expect(within(row).getByText("900002 · × 2")).toBeVisible();
    expect(within(row).getByText("16")).toBeVisible();
  });

  it("menu belum dipetakan tampil tanpa qty POS", async () => {
    renderWithQuery(<ClosingView role="admin" />);

    const lama = (await screen.findByText("Menu Lama")).closest("tr")!;
    expect(within(lama).getByText("Belum dipetakan")).toBeVisible();
    const sel = within(lama).getAllByRole("cell");
    // Qty POS kosong; Total Sold = terjual 5 + 0.
    expect(sel.at(-5)).toHaveTextContent("—");
    expect(sel.at(-4)).toHaveTextContent("5");
  });

  it("menu bertanda tidak ada di POS tidak dihitung belum dipetakan", async () => {
    server.use(
      http.get("/api/closing-reports/comparison", () =>
        HttpResponse.json({
          success: true,
          data: [
            baris("Salmon Nigiri"),
            baris("Piring Kosong", {
              sold: 7,
              products: [],
              pos_qty: null,
              not_in_pos: true,
            }),
          ],
        }),
      ),
    );
    renderWithQuery(<ClosingView role="admin" />);

    const piring = (await screen.findByText("Piring Kosong")).closest("tr")!;
    expect(within(piring).getByText("Tidak ada di POS")).toBeVisible();
    expect(within(piring).queryByText("Belum dipetakan")).toBeNull();
    const sel = within(piring).getAllByRole("cell");
    // Qty POS kosong; Total Sold = Colorplate saja.
    expect(sel.at(-5)).toHaveTextContent("—");
    expect(sel.at(-4)).toHaveTextContent("7");
    expect(screen.queryByText(/menu belum punya angka POS/)).toBeNull();
  });

  it("produk POS tanpa menu di Colorplate tetap tampil untuk konsolidasi", async () => {
    renderWithQuery(<ClosingView role="manager" />);

    const row = (await screen.findByText("GREEN")).closest("tr")!;
    expect(
      within(row)
        .getAllByRole("cell")
        .map((c) => c.textContent),
    ).toEqual([
      expect.any(String),
      "STTSM",
      "Tidak ada di Colorplate",
      "—",
      "—",
      "—",
      "—",
      "GREEN900009Produk Colorplate · harga piring masuk ke menu sesuai warna piringnya",
      "4",
      "4",
      "0",
      "0",
      "0",
    ]);
    await harapButir(/produk POS terjual tetapi tidak ada menunya/, "2");
  });

  it("transaksi POS bukan Colorplate tampil dengan data master produk", async () => {
    renderWithQuery(<ClosingView role="manager" />);

    const row = (await screen.findByText("ES TEH")).closest("tr")!;
    expect(within(row).getByText("Tidak ada di Colorplate")).toBeVisible();
    expect(within(row).getByText("700001 · MINUMAN")).toBeVisible();
    expect(within(row).getByText("Es Teh Manis")).toBeVisible();
    expect(
      within(row).getByText("M-TEH · PRD-TEH · Minuman / Teh"),
    ).toBeVisible();
    // Produk non-colorplate dikirim lewat master, bukan lewat mapping menu.
    expect(within(row).queryByText("Belum dipetakan ke menu")).toBeNull();
    expect(within(row).getAllByRole("cell").at(-5)).toHaveTextContent("12");
    // ES TEH sudah cocok; GREEN colorplate tidak butuh master.
    expect(screen.queryByText(/belum cocok dengan master produk/)).toBeNull();

    const salmon = screen.getByText("Salmon Nigiri").closest("tr")!;
    expect(within(salmon).queryByText("Belum dipetakan ke menu")).toBeNull();
    expect(within(salmon).queryByText(/Master/)).toBeNull();
  });

  it("produk POS yang belum ada di master produk diberi keterangan", async () => {
    const tanpaMenu = (product_id: number, nama: string, master: unknown) => ({
      outlet_code: "STTSM",
      production_date: "2026-10-02",
      menu_id: null,
      menu_code: null,
      menu_name: null,
      sold: null,
      waste: null,
      adjustment: null,
      compensation: null,
      products: [
        {
          product_id,
          product_name: nama,
          product_group: "MINUMAN",
          multiplier: 1,
          is_mapped: false,
          is_colorplate: false,
          master,
        },
      ],
      pos_qty: 1,
    });
    server.use(
      http.get("/api/closing-reports/comparison", () =>
        HttpResponse.json({
          success: true,
          data: [
            tanpaMenu(700002, "AIR MINERAL", null),
            tanpaMenu(700003, "KOPI", {
              id: 2,
              code: "M-KOPI",
              product_code: null,
              name: "Kopi Hitam",
              category: null,
              subcategory: null,
            }),
          ],
        }),
      ),
    );
    renderWithQuery(<ClosingView role="admin" />);

    const air = (await screen.findByText("AIR MINERAL")).closest("tr")!;
    expect(within(air).getByText("Belum ada di master produk")).toBeVisible();
    const kopi = screen.getByText("KOPI").closest("tr")!;
    expect(within(kopi).getByText("Kopi Hitam")).toBeVisible();
    expect(
      within(kopi).getByText("Master belum punya Product Code"),
    ).toBeVisible();
    await harapButir(/di antaranya belum cocok dengan master produk/, "2");
    expect(
      screen.getByRole("link", { name: "Buka master produk" }),
    ).toHaveAttribute("href", "/produk");
  });

  it("admin hanya diminta memetakan menu yang belum dipetakan", async () => {
    renderWithQuery(<ClosingView role="admin" />);

    await harapButir(/menu belum punya angka POS/, "1");
  });

  it("tidak mengirim brand — endpoint closing tidak menerimanya", async () => {
    renderWithQuery(<ClosingView role="admin" />);

    await screen.findByText("Salmon Nigiri");
    const params = permintaanComparison.at(-1)!;
    expect(params.get("brand")).toBeNull();
    expect(params.get("start_date")).toBe("2026-10-01");
    expect(params.get("include_deleted")).toBeNull();
  });

  it("switch void mengirim include_deleted", async () => {
    renderWithQuery(<ClosingView role="admin" />);
    const user = userEvent.setup();

    await screen.findByText("Salmon Nigiri");
    await user.click(
      screen.getByRole("switch", { name: /ikutkan transaksi void/i }),
    );

    await waitFor(() =>
      expect(permintaanComparison.at(-1)!.get("include_deleted")).toBe("true"),
    );
  });

  it("admin diarahkan ke halaman mapping kalau ada menu belum dipetakan", async () => {
    renderWithQuery(<ClosingView role="admin" />);

    expect(
      await screen.findByRole("link", { name: /petakan menu/i }),
    ).toHaveAttribute("href", "/closing-menu");
  });

  it("dipaginasi di klien; ringkasan tetap dari seluruh baris", async () => {
    const banyak = Array.from({ length: 51 }, (_, i) =>
      baris(`Menu ${i + 1}`, {
        menu_id: `0a1b2c3d-4e5f-4a7b-8c9d-${String(i).padStart(12, "0")}`,
        // Satu-satunya menu belum dipetakan ada di halaman kedua.
        ...(i === 50 ? { products: [], pos_qty: null } : {}),
      }),
    );
    server.use(
      http.get("/api/closing-reports/comparison", ({ request }) => {
        permintaanComparison.push(new URL(request.url).searchParams);
        return HttpResponse.json({ success: true, data: banyak });
      }),
    );
    renderWithQuery(<ClosingView role="admin" />);
    const user = userEvent.setup();

    await screen.findByText("Menu 1");
    expect(screen.queryByText("Menu 51")).toBeNull();
    await harapButir(/menu belum punya angka POS/, "1");
    expect(screen.getByText(/Halaman 1 dari 2 · 51 baris/)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Berikutnya" }));
    expect(screen.getByText("Menu 51")).toBeVisible();

    // Filter berubah → kembali ke halaman pertama.
    await user.click(
      screen.getByRole("switch", { name: /ikutkan transaksi void/i }),
    );
    expect(await screen.findByText("Menu 1")).toBeVisible();
    expect(screen.getByText(/Halaman 1 dari 2/)).toBeVisible();
  });

  it("non-admin tidak ditawari halaman mapping", async () => {
    renderWithQuery(<ClosingView role="manager" />);

    await screen.findByText("Salmon Nigiri");
    expect(screen.queryByRole("link", { name: /petakan menu/i })).toBeNull();
  });
});

describe("ClosingView — daftar laporan", () => {
  it("tab tersimpan di URL dan filter lain tidak hilang", async () => {
    renderWithQuery(<ClosingView role="admin" />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("tab", { name: /daftar laporan/i }));

    expect(urlTerakhir().get("tab")).toBe("laporan");
    expect(urlTerakhir().get("start_date")).toBe("2026-10-01");
  });

  it("menampilkan laporan dan waktu kirim dibaca sebagai UTC", async () => {
    searchParams.set("tab", "laporan");
    renderWithQuery(<ClosingView role="admin" />);

    const row = (await screen.findByText("Maharasa PIK")).closest("tr")!;
    const wib = formatTanggalWaktu(new Date(Date.UTC(2026, 9, 2, 15, 15)));
    expect(within(row).getByText(wib)).toBeInTheDocument();
    expect(within(row).getByText("2")).toBeInTheDocument();
  });

  it("detail menampilkan item revisi aktif dan riwayat revisi", async () => {
    searchParams.set("tab", "laporan");
    renderWithQuery(<ClosingView role="admin" />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Detail" }));

    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Salmon Nigiri")).toBeVisible();
    expect(within(dialog).getByText("−1")).toBeVisible();
    expect(within(dialog).getByText("kiriman-2")).toBeVisible();
    expect(within(dialog).getByText("Aktif")).toBeVisible();
    // Item v1 tanpa harga: kolom harga tidak ditampilkan.
    expect(
      within(dialog).queryByRole("columnheader", { name: "Harga" }),
    ).not.toBeInTheDocument();
  });

  it("detail item v3 menampilkan harga dan nilai rupiah", async () => {
    server.use(
      http.get(`/api/closing-reports/${REPORT_ID}`, () =>
        HttpResponse.json({
          success: true,
          data: {
            closing_report_id: REPORT_ID,
            report_date: "2026-10-02",
            outlet_code: "STTSM",
            outlet_name: "Maharasa PIK",
            brand_code: "MHR",
            brand_name: "Maharasa",
            sent_at: "2026-11-23T03:00:00",
            received_at: "2026-11-23T03:00:01",
            revision_count: 2,
            item_count: 1,
            items: [
              {
                menu_id: "0a1b2c3d-4e5f-4a7b-8c9d-0e1f2a3b4c5d",
                menu_code: "SU-001",
                menu_name: "Salmon Nigiri",
                production_date: "2026-10-02",
                sold: 42,
                waste: 3,
                adjustment: 0,
                compensation: 0,
                unit_price: "15000.00",
                sold_amount: "630000.00",
                waste_amount: "45000.00",
                adjustment_amount: "0.00",
                compensation_amount: "0.00",
              },
            ],
            revisions: [
              {
                id: 2,
                message_id: `${REPORT_ID}.v3`,
                sent_at: "2026-11-23T03:00:00",
                received_at: "2026-11-23T03:00:01",
                is_current: true,
                item_count: 1,
              },
            ],
          },
        }),
      ),
    );
    searchParams.set("tab", "laporan");
    renderWithQuery(<ClosingView role="admin" />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Detail" }));

    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Salmon Nigiri")).toBeVisible();
    for (const kolom of ["Harga", "Nilai terjual", "Nilai waste"]) {
      expect(
        within(dialog).getByRole("columnheader", { name: kolom }),
      ).toBeVisible();
    }
    expect(within(dialog).getByText("Rp 15.000")).toBeVisible();
    expect(within(dialog).getByText("Rp 630.000")).toBeVisible();
    expect(within(dialog).getByText("Rp 45.000")).toBeVisible();
  });
});

describe("ClosingView — kirim ke API", () => {
  beforeEach(() => {
    server.use(
      http.get("/api/closing-exports/status", () =>
        HttpResponse.json({
          success: true,
          data: [
            {
              outlet_code: "STTSM",
              production_date: "2026-10-02",
              status: "belum_dikirim",
              can_send: true,
              item_count: 4,
              total_sold: 98,
              menu_belum_dipetakan: [],
              produk_dobel: [],
              has_closing: true,
              produk_colorplate_dipetakan: [],
              produk_belum_master: [],
              colorplate_tanpa_closing: [],
              menu_tanpa_warna: [],
              warna_tidak_lengkap: [],
              transaksi_tanpa_pembayaran: 0,
              pembayaran_tidak_sama: [],
              warna_beda_qty: [],
              last_attempt: null,
              last_sent: null,
            },
          ],
        }),
      ),
      http.get("/api/closing-exports", () =>
        HttpResponse.json({
          success: true,
          data: [],
          pagination: { limit: 50, offset: 0, total: 0, has_more: false },
        }),
      ),
    );
  });

  it("tab hanya untuk admin", async () => {
    const { unmount } = renderWithQuery(<ClosingView role="admin" />);
    expect(
      screen.getByRole("tab", { name: /kirim ke api/i }),
    ).toBeInTheDocument();
    unmount();

    renderWithQuery(<ClosingView role="manager" />);
    expect(screen.queryByRole("tab", { name: /kirim ke api/i })).toBeNull();
  });

  it("tab tersimpan di URL", async () => {
    renderWithQuery(<ClosingView role="admin" />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("tab", { name: /kirim ke api/i }));

    expect(urlTerakhir().get("tab")).toBe("kirim");
    expect(urlTerakhir().get("start_date")).toBe("2026-10-01");
  });

  it("?tab=kirim membuka panel kirim", async () => {
    searchParams.set("tab", "kirim");
    renderWithQuery(<ClosingView role="admin" />);

    expect(
      await screen.findByRole("table", { name: /status kirim/i }),
    ).toBeInTheDocument();
  });

  it("?kirim= membuka pilihan Tampilkan dari URL", async () => {
    searchParams.set("tab", "kirim");
    searchParams.set("kirim", "tidak_bisa");
    renderWithQuery(<ClosingView role="admin" />);

    expect(
      await screen.findByText("Tidak ada rekap untuk pilihan ini"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Tampilkan" }),
    ).toHaveTextContent(/tidak bisa dikirim/i);
  });

  it("pilihan Tampilkan tersimpan di URL; Semua menghapus param", async () => {
    searchParams.set("tab", "kirim");
    searchParams.set("kirim", "siap");
    renderWithQuery(<ClosingView role="admin" />);
    const user = userEvent.setup();
    await screen.findByRole("table", { name: /status kirim/i });

    await user.click(screen.getByRole("combobox", { name: "Tampilkan" }));
    await user.click(
      await screen.findByRole("option", { name: /^tidak bisa dikirim/i }),
    );
    expect(urlTerakhir().get("kirim")).toBe("tidak_bisa");
    expect(urlTerakhir().get("tab")).toBe("kirim");

    await user.click(screen.getByRole("combobox", { name: "Tampilkan" }));
    await user.click(await screen.findByRole("option", { name: /^semua/i }));
    expect(urlTerakhir().has("kirim")).toBe(false);
  });

  it("pindah tab membuang pilihan Tampilkan", async () => {
    searchParams.set("tab", "kirim");
    searchParams.set("kirim", "siap");
    renderWithQuery(<ClosingView role="admin" />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("tab", { name: /daftar laporan/i }));

    expect(urlTerakhir().has("kirim")).toBe(false);
  });

  it("?tab=kirim untuk non-admin kembali ke perbandingan", async () => {
    searchParams.set("tab", "kirim");
    renderWithQuery(<ClosingView role="outlet" />);

    expect(await screen.findByText("Salmon Nigiri")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: /status kirim/i })).toBeNull();
  });
});

describe("ClosingView — nama outlet (UI-08)", () => {
  it("Perbandingan POS menampilkan nama outlet di atas kode", async () => {
    renderDenganNamaOutlet(<ClosingView role="admin" />, { STTSM: "Sentul" });

    const row = (await screen.findByText("Salmon Nigiri")).closest("tr")!;
    const sel = (await within(row).findByText("Sentul")).closest("td")!;
    expect(within(sel).getByText("STTSM")).toBeInTheDocument();
  });
});

describe("ClosingView — tata letak tabel (UI-09, UI-11)", () => {
  it("tiga kolom pertama menempel di kiri saat tabel digulir ke samping", async () => {
    renderWithQuery(<ClosingView role="admin" />);

    const row = (await screen.findByText("Salmon Nigiri")).closest("tr")!;
    const sel = within(row).getAllByRole("cell");
    for (const c of sel.slice(0, 3)) expect(c.className).toMatch(/\bsticky\b/);
    expect(sel[3].className).not.toMatch(/\bsticky\b/);

    for (const nama of [/tgl\. produksi/i, /^outlet$/i, /^menu$/i]) {
      expect(
        screen.getByRole("columnheader", { name: nama }).className,
      ).toMatch(/\bsticky\b/);
    }
  });

  it("peringatan dikumpulkan dalam satu Alert dengan aksi berupa link", async () => {
    renderWithQuery(<ClosingView role="admin" />);

    const alert = await screen.findByRole("alert", {
      name: /perlu perhatian/i,
    });
    expect(within(alert).getAllByRole("listitem").length).toBeGreaterThan(0);
    expect(
      within(alert).getByRole("link", { name: /petakan menu/i }),
    ).toHaveAttribute("href", "/closing-menu");
  });

  it("tanpa masalah → tanpa Alert", async () => {
    server.use(
      http.get("/api/closing-reports/comparison", () =>
        HttpResponse.json({ success: true, data: [baris("Salmon Nigiri")] }),
      ),
    );
    renderWithQuery(<ClosingView role="admin" />);

    await screen.findByText("Salmon Nigiri");
    expect(
      screen.queryByRole("alert", { name: /perlu perhatian/i }),
    ).toBeNull();
  });
});
