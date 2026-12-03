import { describe, expect, it } from "vitest";
import { barisChartOutlet } from "@/components/dashboard/outlet-comparison";

describe("barisChartOutlet (UI-08)", () => {
  it("sumbu Y memakai nama outlet, diurutkan omzet terbesar", () => {
    const nama: Record<string, string> = { OUT1: "Sentul" };
    const hasil = barisChartOutlet(
      [
        { outlet_code: "OUT1", total_amount: 100 },
        { outlet_code: "OUT2", total_amount: 300 },
      ] as never,
      (code) => nama[code],
    );

    expect(hasil.map((r) => [r.label, r.total_amount])).toEqual([
      ["OUT2", 300],
      ["Sentul", 100],
    ]);
  });
});
