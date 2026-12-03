import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DateRangePicker } from "@/components/form/date-range-picker";
import { Label } from "@/components/ui/label";
import { rentangPreset } from "@/lib/filter";

const HARI_INI = new Date(2026, 2, 31, 10, 0);

function pasang(
  props: Partial<React.ComponentProps<typeof DateRangePicker>> = {},
) {
  const onChange = vi.fn();
  render(
    <>
      <Label htmlFor="tgl">Tanggal</Label>
      <DateRangePicker
        id="tgl"
        value={{ start_date: "2026-03-01", end_date: "2026-03-31" }}
        onChange={onChange}
        hariIni={HARI_INI}
        {...props}
      />
    </>,
  );
  return { onChange, user: userEvent.setup() };
}

/** Tombol hari di kalender, dikenali dari aria-label `id-ID`. */
function hari(teks: string) {
  return screen.getAllByRole("button", { name: new RegExp(`, ${teks}`) })[0];
}

describe("DateRangePicker (UI-07)", () => {
  it("menampilkan rentang dengan format id-ID, bukan mm/dd/yyyy", () => {
    pasang();

    expect(screen.getByLabelText("Tanggal")).toHaveTextContent(
      "01 Mar 2026 – 31 Mar 2026",
    );
  });

  it("tanpa nilai → placeholder", () => {
    pasang({ value: {}, placeholder: "Semua tanggal" });

    expect(screen.getByLabelText("Tanggal")).toHaveTextContent("Semua tanggal");
  });

  it("dua klik tanggal → onChange dengan yyyy-mm-dd, popover tertutup", async () => {
    const { onChange, user } = pasang();

    await user.click(screen.getByLabelText("Tanggal"));
    expect(screen.getByText(/pilih tanggal awal/i)).toBeVisible();

    await user.click(hari("10 Maret 2026"));
    expect(screen.getByText(/pilih tanggal akhir/i)).toBeVisible();
    expect(onChange).not.toHaveBeenCalled();

    await user.click(hari("20 Maret 2026"));
    expect(onChange).toHaveBeenCalledWith({
      start_date: "2026-03-10",
      end_date: "2026-03-20",
    });
    expect(screen.queryByText(/pilih tanggal/i)).toBeNull();
  });

  it("tanggal kedua lebih awal → rentang dibalik", async () => {
    const { onChange, user } = pasang();

    await user.click(screen.getByLabelText("Tanggal"));
    await user.click(hari("20 Maret 2026"));
    await user.click(hari("10 Maret 2026"));

    expect(onChange).toHaveBeenCalledWith({
      start_date: "2026-03-10",
      end_date: "2026-03-20",
    });
  });

  it("preset di dalam popover, yang aktif ditandai", async () => {
    const { onChange, user } = pasang({
      value: rentangPreset(7, HARI_INI),
      preset: [7, 30, 90],
    });

    await user.click(screen.getByLabelText("Tanggal"));
    const grup = screen.getByRole("group", { name: /pilihan cepat/i });
    expect(
      within(grup).getByRole("button", { name: "7 hari terakhir" }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(
      within(grup).getByRole("button", { name: "30 hari terakhir" }),
    );
    expect(onChange).toHaveBeenCalledWith(rentangPreset(30, HARI_INI));
  });

  it("tanpa prop preset → tidak ada pilihan cepat", async () => {
    const { user } = pasang();

    await user.click(screen.getByLabelText("Tanggal"));
    expect(screen.queryByRole("group", { name: /pilihan cepat/i })).toBeNull();
  });

  it("bolehKosong → tombol 'Semua tanggal' mengosongkan rentang", async () => {
    const { onChange, user } = pasang({ bolehKosong: true });

    await user.click(screen.getByLabelText("Tanggal"));
    await user.click(screen.getByRole("button", { name: "Semua tanggal" }));

    expect(onChange).toHaveBeenCalledWith({});
  });

  it("tanggal setelah hari ini tidak bisa dipilih", async () => {
    const { user } = pasang();

    await user.click(screen.getByLabelText("Tanggal"));
    // Grid kanan = bulan hari ini; 1 April (hari luar bulan) sesudah hari ini.
    const april = screen.queryAllByRole("button", { name: /, 1 April 2026/ });
    expect(april.length).toBeGreaterThan(0);
    for (const b of april) expect(b).toBeDisabled();
  });
});
