"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Error boundary per panel/tab (UI-01).
 *
 * Tanpa ini, satu kartu yang crash — mis. response yang bentuknya tidak
 * terduga — menjatuhkan seluruh halaman ke `app/(app)/error.tsx`, termasuk
 * filter dan kartu lain yang sehat. Pesannya sengaja umum; detail teknis
 * hanya ke console.
 */
export class BatasGalat extends Component<
  { nama: string; children: ReactNode },
  { galat: boolean }
> {
  state = { galat: false };

  static getDerivedStateFromError() {
    return { galat: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[${this.props.nama}]`, error, info.componentStack);
  }

  render() {
    if (!this.state.galat) return this.props.children;

    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed p-4"
      >
        <div className="flex items-center gap-2 text-sm">
          <AlertCircle aria-hidden className="text-destructive size-4" />
          <span>
            {this.props.nama} gagal ditampilkan. Bagian lain halaman ini tetap
            bisa dipakai.
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => this.setState({ galat: false })}
        >
          Coba lagi
        </Button>
      </div>
    );
  }
}
