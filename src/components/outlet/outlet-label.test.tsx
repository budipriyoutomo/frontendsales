import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { server } from "@/test/msw/server";
import { renderWithQuery } from "@/test/render";
import {
  NamaOutletProvider,
  OutletLabel,
  teksOutlet,
} from "@/components/outlet/outlet-label";

let diminta = 0;

beforeEach(() => {
  diminta = 0;
  server.use(
    http.get("/api/outlets", () => {
      diminta += 1;
      return HttpResponse.json({
        success: true,
        data: [
          { outlet_code: "OUT1", is_active: true, outlet_name: "Sentul" },
          { outlet_code: "OUT2", is_active: true, outlet_name: null },
        ],
      });
    }),
  );
});

describe("OutletLabel (UI-08)", () => {
  it("nama di atas, kode kecil di bawah", async () => {
    renderWithQuery(
      <NamaOutletProvider aktif>
        <OutletLabel code="OUT1" />
      </NamaOutletProvider>,
    );

    expect(await screen.findByText("Sentul")).toBeInTheDocument();
    expect(screen.getByText("OUT1")).toHaveClass("font-mono");
  });

  it("outlet tanpa nama → kode saja", async () => {
    renderWithQuery(
      <NamaOutletProvider aktif>
        <OutletLabel code="OUT2" />
      </NamaOutletProvider>,
    );

    expect(await screen.findByText("OUT2")).toBeInTheDocument();
    await screen.findByText("OUT2");
    expect(screen.queryByText("Sentul")).toBeNull();
  });

  it("nama dari prop menang, tanpa meminta daftar outlet", () => {
    renderWithQuery(<OutletLabel code="OUT9" name="Bogor" />);

    expect(screen.getByText("Bogor")).toBeInTheDocument();
    expect(screen.getByText("OUT9")).toBeInTheDocument();
    expect(diminta).toBe(0);
  });

  it("role outlet (provider tidak aktif) tidak meminta /api/outlets", () => {
    renderWithQuery(
      <NamaOutletProvider aktif={false}>
        <OutletLabel code="OUT1" />
      </NamaOutletProvider>,
    );

    expect(screen.getByText("OUT1")).toBeInTheDocument();
    expect(diminta).toBe(0);
  });

  it("kode kosong → tanda pisah", () => {
    renderWithQuery(<OutletLabel code={null} />);

    expect(screen.getByText("—")).toBeInTheDocument();
  });
});

describe("teksOutlet", () => {
  it("satu baris untuk pilihan dropdown dan sumbu chart", () => {
    expect(teksOutlet("OUT1", "Sentul")).toBe("Sentul (OUT1)");
    expect(teksOutlet("OUT1", null)).toBe("OUT1");
    expect(teksOutlet("OUT1", undefined)).toBe("OUT1");
  });
});
