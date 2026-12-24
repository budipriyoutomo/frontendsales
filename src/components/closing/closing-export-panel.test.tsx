import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { server } from "@/test/msw/server";
import { renderWithQuery } from "@/test/render";
import { ClosingExportPanel } from "@/components/closing/closing-export-panel";
import type { Filter } from "@/lib/filter";

const toastError = vi.fn();
const toastSuccess = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    error: (...a: unknown[]) => toastError(...a),
    success: (...a: unknown[]) => toastSuccess(...a),
  },
}));

const FILTER: Filter = {
  outlet: "STTSM",
  start_date: "2026-10-01",
  end_date: "2026-10-05",
};

function kiriman(id: number, lain = {}) {
  return {
    id,
    outlet_code: "STTSM",
    production_date: "2026-10-02",
    sequence: id,
    message_id: `6f1c2a7e-3b4d-4e8f-9a10-00000000000${id}`,
    status: "terkirim",
    attempts: 1,
    http_status: 201,
    error: null,
    item_count: 12,
    sent_by: "admin@maharasa.id",
    created_at: "2026-10-03T01:00:00",
    started_at: "2026-10-03T01:00:00",
    finished_at: "2026-10-03T01:00:02",
    ...lain,
  };
}

function pasangan(tanggal: string, lain = {}) {
  return {
    outlet_code: "STTSM",
    production_date: tanggal,
    status: "belum_dikirim",
    can_send: true,
    item_count: 12,
    total_sold: 340,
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
    ...lain,
  };
}

const STATUS = [
  pasangan("2026-10-04"),
  pasangan("2026-10-03", {
    status: "perlu_kirim_ulang",
    last_attempt: kiriman(1),
    last_sent: kiriman(1),
  }),
  pasangan("2026-10-02", {
    can_send: false,
    menu_belum_dipetakan: [
      { menu_id: "a", menu_code: "SU-009", menu_name: "Uni Gunkan" },
    ],
    produk_dobel: [
      {
        product_id: 200104,
        product_name: "Salmon HR",
        menus: ["SU-001", "SU-002"],
      },
    ],
  }),
  pasangan("2026-10-01", {
    status: "terkirim",
    last_attempt: kiriman(3, {
      production_date: "2026-10-01",
      status: "gagal",
      http_status: 503,
      error: "HTTP 503",
      attempts: 3,
    }),
    last_sent: kiriman(2, { production_date: "2026-10-01" }),
  }),
];

let permintaanStatus: URLSearchParams[];
let permintaanRiwayat: URLSearchParams[];
let bodyKirim: unknown[];
let ulangi: number[];
let hasilKirim: () => Response;

beforeEach(() => {
  toastError.mockClear();
  toastSuccess.mockClear();
  permintaanStatus = [];
  permintaanRiwayat = [];
  bodyKirim = [];
  ulangi = [];
  hasilKirim = () =>
    HttpResponse.json(
      {
        success: true,
        data: { ...kiriman(9), payload: {}, response_body: "{}" },
      },
      { status: 201 },
    );

  server.use(
    http.get("/api/closing-exports/status", ({ request }) => {
      permintaanStatus.push(new URL(request.url).searchParams);
      return HttpResponse.json({ success: true, data: STATUS });
    }),
    http.get("/api/closing-exports", ({ request }) => {
      permintaanRiwayat.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        success: true,
        data: [
          kiriman(3, {
            status: "gagal",
            http_status: 503,
            error: "HTTP 503",
            attempts: 3,
          }),
          kiriman(1),
        ],
        pagination: { limit: 50, offset: 0, total: 2, has_more: false },
      });
    }),
    http.get("/api/closing-exports/:id", ({ params }) =>
      HttpResponse.json({
        success: true,
        data: {
          ...kiriman(Number(params.id), {
            status: "gagal",
            http_status: 503,
            error: "HTTP 503",
          }),
          payload: {
            messageId: "m-3",
            sequence: 3,
            items: [{ totalSold: 13 }],
          },
          response_body: "maintenance",
        },
      }),
    ),
    http.post("/api/closing-exports", async ({ request }) => {
      bodyKirim.push(await request.json());
      return hasilKirim();
    }),
    http.post("/api/closing-exports/:id/retry", ({ params }) => {
      ulangi.push(Number(params.id));
      return HttpResponse.json({
        success: true,
        data: {
          ...kiriman(Number(params.id)),
          payload: {},
          response_body: null,
        },
      });
    }),
  );
});

function barisTanggal(tanggal: RegExp) {
  const tabel = screen.getByRole("table", { name: /status kirim/i });
  return within(tabel)
    .getAllByRole("row")
    .find((r) => tanggal.test(r.textContent ?? ""))!;
}

/** Buka dialog penyebab dari baris tabel; dialog yang terbuka dikembalikan. */
async function penyebab(tanggal: RegExp) {
  await userEvent.click(
    within(barisTanggal(tanggal)).getByRole("button", {
      name: /lihat penyebab/i,
    }),
  );
  return screen.findByRole("dialog", { name: /penyebab tidak bisa dikirim/i });
}

async function tutupDialog() {
  await userEvent.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
}

async function tampil() {
  renderWithQuery(<ClosingExportPanel filter={FILTER} />);
  await screen.findByRole("table", { name: /status kirim/i });
}

describe("ClosingExportPanel", () => {
  it("meminta status & riwayat sesuai filter outlet dan tanggal produksi", async () => {
    await tampil();

    expect(permintaanStatus[0].get("outlet")).toBe("STTSM");
    expect(permintaanStatus[0].get("start_date")).toBe("2026-10-01");
    expect(permintaanStatus[0].get("end_date")).toBe("2026-10-05");
    await waitFor(() => expect(permintaanRiwayat.length).toBeGreaterThan(0));
    expect(permintaanRiwayat[0].get("outlet")).toBe("STTSM");
    expect(permintaanRiwayat[0].get("offset")).toBe("0");
  });

  it("menampilkan status, item, total sold, dan kiriman terakhir", async () => {
    await tampil();

    const belum = barisTanggal(/4 Okt/);
    expect(within(belum).getByText("Belum dikirim")).toBeInTheDocument();
    expect(within(belum).getByText("340")).toBeInTheDocument();

    expect(
      within(barisTanggal(/3 Okt/)).getByText("Perlu kirim ulang"),
    ).toBeInTheDocument();

    const gagal = barisTanggal(/1 Okt/);
    expect(within(gagal).getByText("Terkirim")).toBeInTheDocument();
    expect(within(gagal).getByText("Gagal")).toBeInTheDocument();
    expect(within(gagal).getByText(/HTTP 503/)).toBeInTheDocument();
  });

  it("baris yang diblokir menyebut alasannya dan tombol kirim mati", async () => {
    await tampil();

    const baris = barisTanggal(/2 Okt/);
    expect(
      within(baris).getByText(/tidak bisa dikirim · 2 masalah/i),
    ).toBeInTheDocument();
    expect(
      within(baris).getByText("1 menu belum dipetakan"),
    ).toBeInTheDocument();
    expect(
      within(baris).getByRole("button", { name: /^kirim/i }),
    ).toBeDisabled();
    // Rincian lengkap hanya di dialog penyebab.
    expect(within(baris).queryByText(/SU-009/)).not.toBeInTheDocument();

    const dialog = await penyebab(/2 Okt/);
    expect(within(dialog).getByText(/SU-009/)).toBeInTheDocument();
    expect(within(dialog).getByText(/200104/)).toBeInTheDocument();
    expect(within(dialog).getByText(/SU-001, SU-002/)).toBeInTheDocument();
    expect(
      within(dialog).getByRole("link", { name: /petakan menu/i }),
    ).toHaveAttribute("href", "/closing-menu");
  });

  it("response lama tanpa daftar alasan blokir tetap tampil, tidak crash", async () => {
    const lama: Record<string, unknown> = pasangan("2026-10-04");
    for (const k of [
      "produk_colorplate_dipetakan",
      "produk_belum_master",
      "colorplate_tanpa_closing",
      "menu_tanpa_warna",
      "warna_tidak_lengkap",
      "transaksi_tanpa_pembayaran",
      "pembayaran_tidak_sama",
      "warna_beda_qty",
    ])
      delete lama[k];
    server.use(
      http.get("/api/closing-exports/status", () =>
        HttpResponse.json({ success: true, data: [lama] }),
      ),
    );

    await tampil();

    const baris = barisTanggal(/4 Okt/);
    expect(within(baris).getByText("Belum dikirim")).toBeInTheDocument();
    expect(
      within(baris).getByRole("button", { name: /^kirim/i }),
    ).toBeEnabled();
  });

  it("alasan blokir colorplate dan master produk punya tautan perbaikan", async () => {
    server.use(
      http.get("/api/closing-exports/status", () =>
        HttpResponse.json({
          success: true,
          data: [
            pasangan("2026-10-04", {
              can_send: false,
              produk_colorplate_dipetakan: [
                { product_id: 500, product_name: "RED", menus: ["SU-001"] },
              ],
              produk_belum_master: [{ product_id: 300, product_name: "Ocha" }],
            }),
            pasangan("2026-10-03", {
              can_send: false,
              has_closing: false,
              colorplate_tanpa_closing: [
                { product_id: 501, product_name: "BLUE" },
              ],
            }),
          ],
        }),
      ),
    );
    await tampil();

    expect(
      within(barisTanggal(/4 Okt/)).queryByText("Tanpa closing"),
    ).not.toBeInTheDocument();
    const dialog = await penyebab(/4 Okt/);
    expect(
      within(dialog).getByText(/produk colorplate 500 \(RED\)/i),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("link", { name: /perbaiki mapping menu/i }),
    ).toHaveAttribute("href", "/closing-menu");
    expect(within(dialog).getByText(/300 \(Ocha\)/)).toBeInTheDocument();
    expect(
      within(dialog).getByRole("link", { name: /lengkapi master produk/i }),
    ).toHaveAttribute("href", "/produk");
    await tutupDialog();

    const tanpaClosing = barisTanggal(/3 Okt/);
    expect(within(tanpaClosing).getByText("Tanpa closing")).toBeInTheDocument();
    expect(
      within(tanpaClosing).getByRole("button", { name: /^kirim/i }),
    ).toBeDisabled();
    expect(
      within(await penyebab(/3 Okt/)).getByText(
        /colorplate terjual tanpa closing report: 501/i,
      ),
    ).toBeInTheDocument();
  });

  it("alasan blokir warna piring menyebut menu dan warnanya", async () => {
    server.use(
      http.get("/api/closing-exports/status", () =>
        HttpResponse.json({
          success: true,
          data: [
            pasangan("2026-10-04", {
              can_send: false,
              menu_tanpa_warna: [
                {
                  menu_id: "1f5a6530-0543-52d3-bd0b-0dcac3654440",
                  menu_code: "SU-002",
                  menu_name: "Tuna",
                },
              ],
            }),
            pasangan("2026-10-03", {
              can_send: false,
              warna_tidak_lengkap: [
                { platecolor: "BLUE", colorplate_sold: 10, pos_qty: 0 },
                { platecolor: "GOLD", colorplate_sold: 0, pos_qty: 2 },
              ],
            }),
          ],
        }),
      ),
    );
    await tampil();

    const tanpaWarna = await penyebab(/4 Okt/);
    expect(
      within(tanpaWarna).getByText(
        /1 menu terjual belum punya warna piring: SU-002/i,
      ),
    ).toBeInTheDocument();
    expect(
      within(tanpaWarna).getByRole("link", { name: /isi warna piring menu/i }),
    ).toHaveAttribute("href", "/closing-menu");

    await tutupDialog();
    const tidakLengkap = await penyebab(/3 Okt/);
    expect(
      within(tidakLengkap).getByText(
        /piring BLUE: 10 terjual di closing, tidak ada di POS/i,
      ),
    ).toBeInTheDocument();
    expect(
      within(tidakLengkap).getByText(
        /piring GOLD: 2 terjual di POS, tidak ada menu closing/i,
      ),
    ).toBeInTheDocument();
  });

  it("menampilkan alasan blokir pembayaran", async () => {
    server.use(
      http.get("/api/closing-exports/status", () =>
        HttpResponse.json({
          success: true,
          data: [
            pasangan("2026-10-04", {
              can_send: false,
              transaksi_tanpa_pembayaran: 12,
            }),
            pasangan("2026-10-03", {
              can_send: false,
              pembayaran_tidak_sama: [
                {
                  visit_purpose_name: "SALEMODE 2",
                  grand_total: 33000,
                  payment_total: 32000,
                },
              ],
            }),
          ],
        }),
      ),
    );
    await tampil();

    expect(
      within(await penyebab(/4 Okt/)).getByText(
        /12 transaksi belum punya data pembayaran dari POS/i,
      ),
    ).toBeInTheDocument();
    await tutupDialog();
    expect(
      within(await penyebab(/3 Okt/)).getByText(
        /pembayaran SALEMODE 2 Rp\s?32\.000, tidak sama dengan grand total Rp\s?33\.000/i,
      ),
    ).toBeInTheDocument();
  });

  it("pembayaran tidak sama karena jumlah piring: dirinci per warna", async () => {
    server.use(
      http.get("/api/closing-exports/status", () =>
        HttpResponse.json({
          success: true,
          data: [
            pasangan("2026-10-04", {
              can_send: false,
              pembayaran_tidak_sama: [
                {
                  visit_purpose_name: "SALEMODE 1",
                  grand_total: 19461158,
                  payment_total: 19516158,
                },
              ],
              warna_beda_qty: [
                { platecolor: "Black ", colorplate_sold: 4, pos_qty: 5 },
              ],
            }),
          ],
        }),
      ),
    );
    await tampil();

    expect(
      within(await penyebab(/4 Okt/)).getByText("Piring Black: dapur 4, POS 5"),
    ).toBeInTheDocument();
  });

  it("pembayaran tidak sama + produk belum master: diberi penyebabnya", async () => {
    server.use(
      http.get("/api/closing-exports/status", () =>
        HttpResponse.json({
          success: true,
          data: [
            pasangan("2026-10-04", {
              can_send: false,
              produk_belum_master: [
                { product_id: 314091, product_name: "99K Berdua P3" },
              ],
              pembayaran_tidak_sama: [
                {
                  visit_purpose_name: "SALEMODE 1",
                  grand_total: 24193394,
                  payment_total: 24391394,
                },
              ],
            }),
            pasangan("2026-10-03", {
              can_send: false,
              pembayaran_tidak_sama: [
                {
                  visit_purpose_name: "SALEMODE 2",
                  grand_total: 33000,
                  payment_total: 32000,
                },
              ],
            }),
          ],
        }),
      ),
    );
    await tampil();

    const baris = await penyebab(/4 Okt/);
    expect(
      within(baris).getByText(/selisih Rp\s?198\.000/i),
    ).toBeInTheDocument();
    expect(
      within(baris).getByText(
        /produk POS yang belum punya master tidak ikut dihitung/i,
      ),
    ).toBeInTheDocument();
    // Tanpa produk belum master, penyebab itu tidak disebut.
    await tutupDialog();
    expect(
      within(await penyebab(/3 Okt/)).queryByText(/belum punya master/i),
    ).not.toBeInTheDocument();
  });

  it("kirim lewat dialog konfirmasi, lalu status dimuat ulang", async () => {
    const user = userEvent.setup();
    await tampil();
    const sebelum = permintaanStatus.length;

    await user.click(
      within(barisTanggal(/4 Okt/)).getByRole("button", { name: /^kirim/i }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("STTSM")).toBeInTheDocument();
    expect(within(dialog).getByText(/4 Okt/)).toBeInTheDocument();
    expect(within(dialog).getByText("340")).toBeInTheDocument();
    expect(bodyKirim).toEqual([]);

    await user.click(within(dialog).getByRole("button", { name: /^kirim$/i }));

    await waitFor(() =>
      expect(bodyKirim).toEqual([
        { outlet_code: "STTSM", production_date: "2026-10-04" },
      ]),
    );
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(permintaanStatus.length).toBeGreaterThan(sebelum),
    );
  });

  it("perlu kirim ulang memberi tahu di dialog bahwa isinya berubah", async () => {
    const user = userEvent.setup();
    await tampil();

    await user.click(
      within(barisTanggal(/3 Okt/)).getByRole("button", { name: /^kirim/i }),
    );

    expect(
      within(await screen.findByRole("dialog")).getByText(/berubah sejak/i),
    ).toBeInTheDocument();
  });

  it("kiriman yang gagal di API tujuan tampil sebagai error", async () => {
    hasilKirim = () =>
      HttpResponse.json(
        {
          success: true,
          data: {
            ...kiriman(9, {
              status: "gagal",
              http_status: 500,
              error: "HTTP 500",
            }),
            payload: {},
            response_body: "boom",
          },
        },
        { status: 201 },
      );
    const user = userEvent.setup();
    await tampil();

    await user.click(
      within(barisTanggal(/4 Okt/)).getByRole("button", { name: /^kirim/i }),
    );
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: /^kirim$/i,
      }),
    );

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        expect.stringMatching(/gagal/i),
        expect.objectContaining({
          description: expect.stringMatching(/HTTP 500/),
        }),
      ),
    );
  });

  it("409 sequence usang tampil sebagai ditolak, bukan terkirim", async () => {
    hasilKirim = () =>
      HttpResponse.json(
        {
          success: true,
          data: {
            ...kiriman(9, {
              status: "gagal",
              http_status: 409,
              error: "ditolak: API tujuan sudah memegang versi lebih baru",
            }),
            payload: {},
            response_body: '{"reason":"stale_sequence","currentSequence":4}',
          },
        },
        { status: 201 },
      );
    const user = userEvent.setup();
    await tampil();

    await user.click(
      within(barisTanggal(/4 Okt/)).getByRole("button", { name: /^kirim/i }),
    );
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: /^kirim$/i,
      }),
    );

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        expect.stringMatching(/ditolak/i),
        expect.objectContaining({
          description: expect.stringMatching(/versi yang lebih baru/),
        }),
      ),
    );
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("kiriman yang ditolak karena sequence usang tidak bisa diulang", async () => {
    server.use(
      http.get("/api/closing-exports/status", () =>
        HttpResponse.json({
          success: true,
          data: [
            pasangan("2026-10-01", {
              last_attempt: kiriman(3, {
                status: "gagal",
                http_status: 409,
                error: "ditolak: API tujuan sudah memegang versi lebih baru",
              }),
            }),
          ],
        }),
      ),
    );
    await tampil();

    const baris = barisTanggal(/1 Okt/);
    expect(
      within(baris).queryByRole("button", { name: /ulangi/i }),
    ).not.toBeInTheDocument();
    expect(
      within(baris).getByRole("button", { name: /^kirim/i }),
    ).toBeEnabled();
  });

  it("422 dari backend menampilkan pesan blokirnya", async () => {
    hasilKirim = () =>
      HttpResponse.json(
        {
          detail: {
            message: "Rekap belum bisa dikirim: petakan semua menu.",
            menu_belum_dipetakan: [],
            produk_dobel: [],
          },
        },
        { status: 422 },
      );
    const user = userEvent.setup();
    await tampil();

    await user.click(
      within(barisTanggal(/4 Okt/)).getByRole("button", { name: /^kirim/i }),
    );
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: /^kirim$/i,
      }),
    );

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        "Rekap belum bisa dikirim: petakan semua menu.",
      ),
    );
  });

  it("503 belum dikonfigurasi menampilkan pesan backend", async () => {
    hasilKirim = () =>
      HttpResponse.json(
        { detail: "Kirim ke API eksternal belum dikonfigurasi." },
        { status: 503 },
      );
    const user = userEvent.setup();
    await tampil();

    await user.click(
      within(barisTanggal(/4 Okt/)).getByRole("button", { name: /^kirim/i }),
    );
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: /^kirim$/i,
      }),
    );

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        "Kirim ke API eksternal belum dikonfigurasi.",
      ),
    );
  });

  it("kiriman terakhir yang gagal bisa diulang dari tabel status", async () => {
    const user = userEvent.setup();
    await tampil();

    await user.click(
      within(barisTanggal(/1 Okt/)).getByRole("button", { name: /ulangi/i }),
    );

    await waitFor(() => expect(ulangi).toEqual([3]));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
  });

  it("riwayat: detail menampilkan payload dan response, dan bisa diulang", async () => {
    const user = userEvent.setup();
    await tampil();

    const riwayat = await screen.findByRole("table", {
      name: /riwayat kiriman/i,
    });
    const barisGagal = within(riwayat)
      .getAllByRole("row")
      .find((r) => /Gagal/.test(r.textContent ?? ""))!;
    await user.click(
      within(barisGagal).getByRole("button", { name: /detail/i }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText(/"totalSold": 13/),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("maintenance")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: /ulangi/i }));
    await waitFor(() => expect(ulangi).toEqual([3]));
  });
});

describe("ClosingExportPanel — kirim semua yang siap", () => {
  it("hanya rekap tanpa masalah yang belum terkirim, berurutan dari tanggal lama", async () => {
    const user = userEvent.setup();
    await tampil();

    // STATUS: 04 belum dikirim, 03 perlu kirim ulang, 02 diblokir, 01 terkirim.
    await user.click(
      screen.getByRole("button", { name: "Kirim semua yang siap (2)" }),
    );
    const dialog = await screen.findByRole("dialog");
    const daftar = within(dialog).getByRole("list", {
      name: "Rekap yang akan dikirim",
    });
    expect(within(daftar).getAllByRole("listitem")).toHaveLength(2);
    expect(within(daftar).getByText(/kirim ulang/)).toBeInTheDocument();

    const sebelum = permintaanStatus.length;
    await user.click(
      within(dialog).getByRole("button", { name: "Kirim 2 rekap" }),
    );

    expect(
      await within(dialog).findByText(/Selesai: 2 terkirim\./),
    ).toBeInTheDocument();
    expect(bodyKirim).toEqual([
      { outlet_code: "STTSM", production_date: "2026-10-03" },
      { outlet_code: "STTSM", production_date: "2026-10-04" },
    ]);
    // Status dimuat ulang sekali di akhir.
    await waitFor(() => expect(permintaanStatus.length).toBe(sebelum + 1));
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("satu gagal tidak menghentikan yang lain; alasannya ditampilkan", async () => {
    let ke = 0;
    hasilKirim = () => {
      ke += 1;
      return ke === 1
        ? HttpResponse.json(
            {
              success: true,
              data: {
                ...kiriman(9, {
                  status: "gagal",
                  http_status: 503,
                  error: "HTTP 503",
                  attempts: 3,
                }),
                payload: {},
                response_body: "maintenance",
              },
            },
            { status: 201 },
          )
        : HttpResponse.json(
            { detail: { message: "Rekap berubah, ada menu belum dipetakan" } },
            { status: 422 },
          );
    };
    const user = userEvent.setup();
    await tampil();

    await user.click(
      screen.getByRole("button", { name: "Kirim semua yang siap (2)" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Kirim 2 rekap" }),
    );

    expect(
      await within(dialog).findByText(/Selesai: 0 terkirim, 2 gagal\./),
    ).toBeInTheDocument();
    const hasil = within(dialog).getByRole("list", { name: "Hasil kiriman" });
    expect(within(hasil).getByText(/Gagal: HTTP 503/)).toBeInTheDocument();
    expect(
      within(hasil).getByText(/ada menu belum dipetakan/),
    ).toBeInTheDocument();
    expect(bodyKirim).toHaveLength(2);
  });

  it("tanpa rekap siap, tombolnya nonaktif", async () => {
    server.use(
      http.get("/api/closing-exports/status", () =>
        HttpResponse.json({
          success: true,
          data: [
            pasangan("2026-10-01", { status: "terkirim" }),
            pasangan("2026-10-02", { can_send: false }),
          ],
        }),
      ),
    );
    await tampil();

    expect(
      screen.getByRole("button", { name: "Kirim semua yang siap (0)" }),
    ).toBeDisabled();
  });
});

describe("ClosingExportPanel — filter tampilkan", () => {
  async function pilihTampil(opsi: RegExp) {
    const user = userEvent.setup();
    await user.click(screen.getByRole("combobox", { name: "Tampilkan" }));
    await user.click(await screen.findByRole("option", { name: opsi }));
  }

  function tanggalTampil() {
    const tabel = screen.getByRole("table", { name: /status kirim/i });
    return within(tabel)
      .getAllByRole("row")
      .slice(1)
      .map((r) => r.querySelector("td")?.textContent);
  }

  it("menyaring siap kirim, tidak bisa dikirim, dan sudah terkirim — dengan jumlahnya", async () => {
    await tampil();
    expect(tanggalTampil()).toHaveLength(4);

    // STATUS: 04 belum dikirim, 03 perlu kirim ulang, 02 diblokir, 01 terkirim.
    await pilihTampil(/^siap kirim \(2\)/i);
    expect(tanggalTampil()).toEqual([
      expect.stringMatching(/4 Okt/),
      expect.stringMatching(/3 Okt/),
    ]);

    await pilihTampil(/^tidak bisa dikirim \(1\)/i);
    expect(tanggalTampil()).toEqual([expect.stringMatching(/2 Okt/)]);

    await pilihTampil(/^sudah terkirim \(1\)/i);
    expect(tanggalTampil()).toEqual([expect.stringMatching(/1 Okt/)]);

    await pilihTampil(/^semua \(4\)/i);
    expect(tanggalTampil()).toHaveLength(4);
  });

  it("pilihan tanpa rekap menampilkan keadaan kosong", async () => {
    server.use(
      http.get("/api/closing-exports/status", () =>
        HttpResponse.json({ success: true, data: [pasangan("2026-10-04")] }),
      ),
    );
    await tampil();

    await pilihTampil(/^tidak bisa dikirim \(0\)/i);

    expect(
      screen.getByText("Tidak ada rekap untuk pilihan ini"),
    ).toBeInTheDocument();
  });
});
