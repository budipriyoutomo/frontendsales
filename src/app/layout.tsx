import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "@/app/providers";
import { Toaster } from "@/components/ui/sonner";
import { SKRIP_AKSEN } from "@/lib/tampilan";

/**
 * Geist disimpan di repo (`app/fonts`, variable font subset latin, lisensi
 * SIL OFL 1.1) — bukan `next/font/google`, yang mengunduh font saat build
 * dan diam-diam jatuh ke serif bawaan kalau Google tidak terjangkau (UI-22).
 * Berkasnya sama dengan yang dibawa paket `next` untuk dev overlay.
 */
const geistSans = localFont({
  src: "./fonts/geist-latin.woff2",
  weight: "100 900",
  variable: "--font-sans",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  weight: "100 900",
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Maharasa Sync — Dashboard",
  description: "Dashboard penjualan dan status sinkronisasi outlet Maharasa.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      // Kelas tema dan `data-accent` dipasang skrip sebelum hidrasi, jadi
      // atribut <html> memang berbeda dari hasil render server.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SKRIP_AKSEN }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Providers>
          {children}
          <Toaster richColors position="top-right" />
        </Providers>
      </body>
    </html>
  );
}
