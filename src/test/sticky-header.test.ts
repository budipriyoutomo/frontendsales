import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Tabel berpaginasi bisa sampai 50 baris (±1.900px). Tanpa header menempel,
 * nama kolom hilang setelah digulir (UI-10).
 */
const SRC = join(__dirname, "..");

function semuaTsx(dir: string): string[] {
  return readdirSync(dir).flatMap((nama) => {
    const p = join(dir, nama);
    if (statSync(p).isDirectory()) return semuaTsx(p);
    return p.endsWith(".tsx") && !p.endsWith(".test.tsx") ? [p] : [];
  });
}

describe("header tabel berpaginasi (UI-10)", () => {
  it("setiap <Table> di komponen yang memakai <Paginasi> memakai stickyHeader", () => {
    const pelanggar: string[] = [];
    for (const file of semuaTsx(SRC)) {
      const isi = readFileSync(file, "utf8");
      if (!isi.includes("<Paginasi")) continue;
      const polos = isi.match(/<Table(?![\w.])(?![^>]*stickyHeader)[^>]*>/g);
      if (polos) pelanggar.push(`${relative(SRC, file)}: ${polos.length}`);
    }
    expect(pelanggar).toEqual([]);
  });
});
