import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BatasGalat } from "@/components/layout/batas-galat";

let rusak = true;
function Panel() {
  if (rusak) throw new Error("Cannot read properties of undefined");
  return <p>Panel sehat</p>;
}

beforeEach(() => {
  rusak = true;
  // React mencetak error yang tertangkap boundary ke console.
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("BatasGalat (UI-01)", () => {
  it("panel yang crash diganti pesan; panel lain tetap tampil", () => {
    render(
      <>
        <BatasGalat nama="Ringkasan pembayaran">
          <Panel />
        </BatasGalat>
        <p>Panel tetangga</p>
      </>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      /ringkasan pembayaran gagal ditampilkan/i,
    );
    expect(screen.getByText("Panel tetangga")).toBeVisible();
    // Pesan teknis tidak ditampilkan ke pengguna.
    expect(screen.queryByText(/cannot read properties/i)).toBeNull();
  });

  it("Coba lagi merender ulang panel", async () => {
    render(
      <BatasGalat nama="Panel">
        <Panel />
      </BatasGalat>,
    );

    rusak = false;
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: /coba lagi/i }));

    expect(screen.getByText("Panel sehat")).toBeVisible();
  });
});
