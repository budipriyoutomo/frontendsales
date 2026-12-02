import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * `next/font/google` mengunduh font saat build. Di environment build tanpa
 * akses ke Google, font jatuh ke serif bawaan tanpa error (UI-22).
 */
const APP = join(__dirname, "..", "app");

describe("font tanpa Google Fonts (UI-22)", () => {
  it("layout tidak memakai next/font/google", () => {
    const isi = readFileSync(join(APP, "layout.tsx"), "utf8");

    // Dicek di import, bukan teks bebas — komentar boleh menyebutnya.
    expect(isi).not.toContain('from "next/font/google"');
    expect(isi).toContain('from "next/font/local"');
  });

  it("berkas font ada di repo", () => {
    for (const f of ["geist-latin.woff2", "geist-mono-latin.woff2"]) {
      expect(existsSync(join(APP, "fonts", f))).toBe(true);
    }
  });
});
