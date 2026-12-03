import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function contoh(stickyHeader?: boolean) {
  render(
    <Table stickyHeader={stickyHeader}>
      <TableHeader>
        <TableRow>
          <TableHead>Kolom</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>isi</TableCell>
        </TableRow>
      </TableBody>
    </Table>,
  );
  return screen.getByRole("table").parentElement!;
}

describe("Table stickyHeader (UI-10)", () => {
  it("container menggulir sendiri dan header menempel di atasnya", () => {
    const wadah = contoh(true);

    // `overflow-x-auto` saja membuat `sticky` di thead menempel ke wadah yang
    // tidak pernah digulir vertikal — header ikut hilang saat halaman discroll.
    expect(wadah).toHaveAttribute("data-sticky-header", "true");
    expect(wadah.className).toMatch(/overflow-auto/);
    expect(wadah.className).toMatch(/max-h-/);
    expect(wadah.className).toMatch(/\[&_thead\]:sticky/);
  });

  it("tanpa prop → perilaku lama", () => {
    const wadah = contoh();

    expect(wadah).not.toHaveAttribute("data-sticky-header");
    expect(wadah.className).toMatch(/overflow-x-auto/);
  });
});
