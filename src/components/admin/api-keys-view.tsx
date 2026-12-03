"use client";

import { OutletLabel } from "@/components/outlet/outlet-label";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  KartuSkeleton,
  KeadaanGagal,
  KeadaanKosong,
} from "@/components/dashboard/states";
import { KeyBaruDialog } from "@/components/admin/key-baru-dialog";
import { KonfirmasiKetikDialog } from "@/components/admin/konfirmasi-ketik-dialog";
import { api } from "@/lib/api/browser";
import { ApiError } from "@/lib/api/client";
import { formatTanggalWaktuUtc } from "@/lib/format";
import type { ApiKey } from "@/types/domain";
import { PageHeader } from "@/components/layout/page-header";
import { Paginasi } from "@/components/layout/paginasi";
import { usePaginasiKlien } from "@/hooks/use-paginasi-klien";

type KeyBaru = { outletCode: string; apiKey: string };
type Konfirmasi = { aksi: "rotate" | "revoke"; outletCode: string };

/** `api_key` mentah ada di samping `data`, bukan di dalamnya (lihat 6.5). */
function ambilApiKey(body: unknown): string | null {
  if (typeof body === "object" && body !== null && "api_key" in body) {
    const nilai = (body as { api_key: unknown }).api_key;
    return typeof nilai === "string" ? nilai : null;
  }
  return null;
}

export function ApiKeysView() {
  const qc = useQueryClient();
  const [outletBaru, setOutletBaru] = useState("");
  const [bukaBuat, setBukaBuat] = useState(false);
  const [keyBaru, setKeyBaru] = useState<KeyBaru | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi | null>(null);

  const daftar = useQuery({
    queryKey: ["api-keys"],
    queryFn: ({ signal }) => api.request<ApiKey[]>("/api/api-keys", { signal }),
  });
  const paginasi = usePaginasiKlien(daftar.data ?? []);

  const segarkan = () => qc.invalidateQueries({ queryKey: ["api-keys"] });

  const buat = useMutation({
    mutationFn: async (outlet_code: string) => {
      const hasil = await api.requestWithMeta<ApiKey>("/api/api-keys", {
        method: "POST",
        body: { outlet_code },
      });
      return { outlet_code, apiKey: ambilApiKey(hasil.body) };
    },
    onSuccess: ({ outlet_code, apiKey }) => {
      setOutletBaru("");
      setBukaBuat(false);
      void segarkan();
      if (apiKey) setKeyBaru({ outletCode: outlet_code, apiKey });
    },
    onError: (error) => {
      // 409 berarti outletnya sudah punya key — arahkan ke Ganti key, jangan
      // biarkan tampil sebagai "terjadi kesalahan" (TODO 6.2).
      if (error instanceof ApiError && error.status === 409) {
        toast.error("Outlet ini sudah punya API key", {
          description:
            "Gunakan tombol Ganti key pada barisnya untuk mengganti key yang ada.",
        });
        return;
      }
      toast.error(
        error instanceof Error ? error.message : "Gagal membuat key.",
      );
    },
  });

  const rotate = useMutation({
    mutationFn: async (outlet_code: string) => {
      const hasil = await api.requestWithMeta<ApiKey>(
        `/api/api-keys/${encodeURIComponent(outlet_code)}/rotate`,
        { method: "POST" },
      );
      return { outlet_code, apiKey: ambilApiKey(hasil.body) };
    },
    onSuccess: ({ outlet_code, apiKey }) => {
      setKonfirmasi(null);
      void segarkan();
      if (apiKey) setKeyBaru({ outletCode: outlet_code, apiKey });
    },
    onError: (error) =>
      toast.error(
        error instanceof Error ? error.message : "Gagal mengganti key.",
      ),
  });

  const revoke = useMutation({
    mutationFn: (outlet_code: string) =>
      api.request(`/api/api-keys/${encodeURIComponent(outlet_code)}/revoke`, {
        method: "POST",
      }),
    onSuccess: () => {
      setKonfirmasi(null);
      void segarkan();
      toast.success("API key dicabut. POS outlet ini berhenti mengirim data.");
    },
    onError: (error) =>
      toast.error(
        error instanceof Error ? error.message : "Gagal mencabut key.",
      ),
  });

  const sedangProses = rotate.isPending || revoke.isPending;

  // UI-15: tidak ada daftar outlet tanpa key untuk dipilih (`/api/outlets`
  // bersumber dari api_keys sendiri), jadi kode tetap diketik — tapi
  // bentrokan dengan daftar yang sudah dimuat ditandai sebelum dikirim.
  const kodeBaru = outletBaru.trim();
  const semuaKode = (daftar.data ?? []).map((k) => k.outlet_code);
  const sudahAda = semuaKode.includes(kodeBaru);
  const mirip = sudahAda
    ? undefined
    : semuaKode.find((k) => k.toLowerCase() === kodeBaru.toLowerCase());

  return (
    <div className="space-y-6">
      <PageHeader
        title="API Key"
        description="Kunci yang dipakai mesin POS tiap outlet untuk mengirim transaksi. Daftar ini hanya menampilkan awalan key — nilai penuhnya tidak disimpan di server."
        actions={
          <Button onClick={() => setBukaBuat(true)}>Buat API key</Button>
        }
      />

      <Dialog
        open={bukaBuat}
        onOpenChange={(open) => {
          if (!buat.isPending) setBukaBuat(open);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (kodeBaru && !sudahAda) buat.mutate(kodeBaru);
            }}
          >
            <DialogHeader>
              <DialogTitle>Buat API key</DialogTitle>
              <DialogDescription>
                Satu outlet satu key. Key mentah hanya ditampilkan sekali
                setelah dibuat.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="outlet_baru">Kode outlet</Label>
              <Input
                id="outlet_baru"
                value={outletBaru}
                onChange={(e) => setOutletBaru(e.target.value)}
                placeholder="OUTLET_001"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={sudahAda || undefined}
                aria-describedby="outlet_baru_info"
              />
              <p
                id="outlet_baru_info"
                className={
                  sudahAda
                    ? "text-destructive text-sm"
                    : "text-muted-foreground text-sm"
                }
              >
                {sudahAda
                  ? `${kodeBaru} sudah punya API key — pakai Ganti key di daftar untuk menggantinya.`
                  : mirip
                    ? `Mirip ${mirip} yang sudah punya API key. Kode outlet membedakan huruf besar/kecil — pastikan bukan salah ketik.`
                    : "Harus sama persis dengan kode outlet di mesin POS."}
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={buat.isPending}
                onClick={() => setBukaBuat(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={buat.isPending || kodeBaru === "" || sudahAda}
              >
                {buat.isPending ? "Membuat…" : "Buat key"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Card>
        <CardContent>
          {daftar.isPending ? (
            <KartuSkeleton baris={5} />
          ) : daftar.isError ? (
            <KeadaanGagal error={daftar.error} onCobaLagi={daftar.refetch} />
          ) : (daftar.data ?? []).length === 0 ? (
            <KeadaanKosong
              judul="Belum ada API key"
              keterangan="Buat key pertama lewat tombol Buat API key di atas."
            />
          ) : (
            <div>
              <div className="overflow-x-auto">
                <Table stickyHeader>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Outlet</TableHead>
                      <TableHead>Awalan key</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Dibuat</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginasi.halaman.map((k) => (
                      <TableRow key={k.outlet_code}>
                        <TableCell className="font-medium">
                          <OutletLabel code={k.outlet_code} />
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {k.key_prefix ?? "—"}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={k.is_active ? "secondary" : "outline"}
                          >
                            {k.is_active ? "Aktif" : "Dicabut"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {formatTanggalWaktuUtc(k.created_at)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setKonfirmasi({
                                  aksi: "rotate",
                                  outletCode: k.outlet_code,
                                })
                              }
                            >
                              Ganti key
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              disabled={!k.is_active}
                              onClick={() =>
                                setKonfirmasi({
                                  aksi: "revoke",
                                  outletCode: k.outlet_code,
                                })
                              }
                            >
                              Cabut key
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <Paginasi
                offset={paginasi.offset}
                limit={paginasi.limit}
                pagination={paginasi.pagination}
                satuan="API key"
                onPindah={paginasi.setOffset}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <KonfirmasiKetikDialog
        terbuka={konfirmasi !== null}
        onOpenChange={(open) => {
          if (!open) setKonfirmasi(null);
        }}
        judul={
          konfirmasi?.aksi === "revoke" ? "Cabut API key" : "Ganti API key"
        }
        keterangan={
          konfirmasi?.aksi === "revoke"
            ? `POS di outlet ${konfirmasi?.outletCode} akan langsung berhenti bisa mengirim transaksi, dan tidak ada key pengganti.`
            : `Key lama outlet ${konfirmasi?.outletCode} langsung tidak berlaku. POS di sana berhenti mengirim data sampai key baru dipasang.`
        }
        teksKonfirmasi={konfirmasi?.outletCode ?? ""}
        labelAksi={konfirmasi?.aksi === "revoke" ? "Cabut key" : "Ganti key"}
        sedangProses={sedangProses}
        onKonfirmasi={() => {
          if (!konfirmasi) return;
          if (konfirmasi.aksi === "rotate")
            rotate.mutate(konfirmasi.outletCode);
          else revoke.mutate(konfirmasi.outletCode);
        }}
      />

      <KeyBaruDialog
        outletCode={keyBaru?.outletCode ?? null}
        apiKey={keyBaru?.apiKey ?? null}
        onClose={() => setKeyBaru(null)}
      />
    </div>
  );
}
