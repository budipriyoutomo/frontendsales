import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DashboardView } from "@/components/dashboard/dashboard-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

// Kartu-kartu punya test sendiri; di sini yang diuji hanya tata letaknya.
vi.mock("@/components/dashboard/filter-bar", () => ({ FilterBar: () => null }));
vi.mock("@/components/dashboard/summary-cards", () => ({
  SummaryCards: () => null,
}));
vi.mock("@/components/dashboard/daily-chart", () => ({
  DailyChart: () => null,
}));
let pembayaranRusak = false;
vi.mock("@/components/dashboard/payment-summary", () => ({
  PaymentSummary: () => {
    if (pembayaranRusak) throw new Error("rows is undefined");
    return null;
  },
}));
vi.mock("@/components/dashboard/group-recap", () => ({
  GroupRecap: () => null,
}));
vi.mock("@/components/dashboard/outlet-comparison", () => ({
  OutletComparison: () => <section aria-label="Omzet per outlet" />,
}));
vi.mock("@/components/dashboard/top-products", () => ({
  TopProducts: () => <section aria-label="Produk terlaris" />,
}));

function gridTerlaris() {
  return screen.getByRole("region", { name: "Produk terlaris" }).parentElement!;
}

describe("DashboardView — tata letak kartu (UI-14)", () => {
  it("admin: Omzet per outlet dan Produk terlaris berdampingan", () => {
    render(<DashboardView role="admin" />);

    expect(
      screen.getByRole("region", { name: "Omzet per outlet" }),
    ).toBeInTheDocument();
    expect(gridTerlaris()).toHaveClass("xl:grid-cols-2");
  });

  it("outlet: tanpa kartu outlet, Produk terlaris memakai lebar penuh", () => {
    render(<DashboardView role="outlet" />);

    expect(
      screen.queryByRole("region", { name: "Omzet per outlet" }),
    ).not.toBeInTheDocument();
    expect(gridTerlaris()).not.toHaveClass("xl:grid-cols-2");
  });
});

describe("DashboardView — satu kartu crash (UI-01)", () => {
  afterEach(() => {
    pembayaranRusak = false;
    vi.restoreAllMocks();
  });

  it("kartu lain dan filter tetap tampil", () => {
    pembayaranRusak = true;
    vi.spyOn(console, "error").mockImplementation(() => {});

    render(<DashboardView role="admin" />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      /ringkasan pembayaran gagal ditampilkan/i,
    );
    expect(
      screen.getByRole("region", { name: "Produk terlaris" }),
    ).toBeInTheDocument();
  });
});
