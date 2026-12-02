import type { ReactElement, ReactNode } from "react";
import { render, type RenderOptions } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { NamaOutletProvider } from "@/components/outlet/outlet-label";
import { server } from "@/test/msw/server";

/**
 * Render dengan QueryClientProvider sendiri per test.
 *
 * Client baru tiap kali supaya cache satu test tidak menjawab request test
 * berikutnya — kegagalan semacam itu muncul sebagai test yang hijau sendirian
 * tapi merah saat dijalankan bersama.
 */
export function renderWithQuery(
  ui: ReactElement,
  options?: Omit<RenderOptions, "wrapper">,
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0, gcTime: 0 },
      mutations: { retry: false },
    },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  }

  return { queryClient, ...render(ui, { wrapper: Wrapper, ...options }) };
}

/**
 * Render seperti di dalam AppShell untuk admin/manager: nama outlet dicari
 * lewat `/api/outlets` (UI-08). `nama` = kode → nama outlet.
 */
export function renderDenganNamaOutlet(
  ui: ReactElement,
  nama: Record<string, string>,
) {
  server.use(
    http.get("/api/outlets", () =>
      HttpResponse.json({
        success: true,
        data: Object.entries(nama).map(([outlet_code, outlet_name]) => ({
          outlet_code,
          outlet_name,
          is_active: true,
          brand_code: null,
        })),
      }),
    ),
  );
  return renderWithQuery(<NamaOutletProvider aktif>{ui}</NamaOutletProvider>);
}
