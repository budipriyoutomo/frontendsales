import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { KeadaanGagal } from "@/components/dashboard/states";
import { ApiError, NetworkError } from "@/lib/api/client";

function tampil(error: unknown) {
  render(<KeadaanGagal error={error} onCobaLagi={vi.fn()} />);
  return screen.getByRole("alert");
}

function detailTeknis() {
  return screen.getByText(/detail teknis/i).closest("details")!;
}

describe("KeadaanGagal — pesan untuk pengguna (UI-05)", () => {
  it("404: pesan umum, path mentah hanya di detail teknis", () => {
    const alert = tampil(
      new ApiError({
        status: 404,
        message: "Tidak ada rute GET /api/sales/payments",
      }),
    );

    expect(alert).toHaveTextContent(/tidak ditemukan di server/i);
    const detail = detailTeknis();
    expect(detail).not.toHaveAttribute("open");
    expect(detail).toHaveTextContent("HTTP 404");
    expect(detail).toHaveTextContent("Tidak ada rute GET /api/sales/payments");
  });

  it("5xx: server bermasalah, bukan pesan teknis", () => {
    tampil(new ApiError({ status: 502, message: "Bad Gateway" }));

    expect(screen.getByText(/server sedang bermasalah/i)).toBeInTheDocument();
    expect(detailTeknis()).toHaveTextContent("HTTP 502");
    expect(detailTeknis()).toHaveTextContent("Bad Gateway");
  });

  it("koneksi putus: pesan NetworkError apa adanya", () => {
    tampil(new NetworkError(new TypeError("fetch failed")));

    expect(screen.getByText(/tidak dapat menghubungi server/i)).toBeVisible();
  });

  it("4xx lain: pesan backend tetap tampil karena ditujukan ke pengguna", () => {
    tampil(
      new ApiError({
        status: 403,
        message: "Anda tidak punya akses outlet ini.",
      }),
    );

    expect(
      screen.getByText("Anda tidak punya akses outlet ini."),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /coba lagi/i }),
    ).not.toBeInTheDocument();
  });

  it("error tak dikenal: pesan umum, isi aslinya di detail teknis", () => {
    tampil(new TypeError("Cannot read properties of undefined"));

    expect(screen.getByText(/kesalahan tak terduga/i)).toBeVisible();
    expect(detailTeknis()).toHaveTextContent(
      "Cannot read properties of undefined",
    );
  });
});
