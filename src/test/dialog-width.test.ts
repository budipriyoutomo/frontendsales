import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * `DialogContent` bawaan (components/ui/dialog.tsx) memberi `sm:max-w-sm`.
 * Lebar dari pemanggil harus ikut ber-prefix `sm:` supaya menang di ≥640px;
 * `max-w-3xl` polos kalah dan dialog terkunci di 384px (UI-02).
 */
const SRC = join(__dirname, "..");

function semuaTsx(dir: string): string[] {
  return readdirSync(dir).flatMap((nama) => {
    const p = join(dir, nama);
    if (statSync(p).isDirectory()) return semuaTsx(p);
    return p.endsWith(".tsx") && !p.endsWith(".test.tsx") ? [p] : [];
  });
}

describe("lebar DialogContent (UI-02)", () => {
  it("setiap max-w di DialogContent memakai prefix sm:", () => {
    const pelanggar: string[] = [];
    for (const file of semuaTsx(SRC)) {
      if (file.includes(join("components", "ui"))) continue;
      const isi = readFileSync(file, "utf8");
      for (const m of isi.matchAll(
        /<DialogContent\b[^>]*className="([^"]*)"/g,
      )) {
        const polos = m[1].split(/\s+/).filter((c) => /^max-w-/.test(c));
        if (polos.length)
          pelanggar.push(`${relative(SRC, file)}: ${polos.join(" ")}`);
      }
    }
    expect(pelanggar).toEqual([]);
  });
});
