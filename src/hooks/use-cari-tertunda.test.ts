import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCariTertunda } from "@/hooks/use-cari-tertunda";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useCariTertunda", () => {
  it("saat halaman dibuka tidak memicu reset — pindah halaman tidak terlempar balik", () => {
    // Bug CI: timer debounce dari render pertama memanggil setOffset(0)
    // 300 ms kemudian, membatalkan klik "Berikutnya" yang lebih cepat.
    const onBerubah = vi.fn();
    renderHook(() => useCariTertunda(onBerubah));

    act(() => vi.advanceTimersByTime(1000));

    expect(onBerubah).not.toHaveBeenCalled();
  });

  it("kata cari baru dikirim setelah jeda, dan memicu reset sekali", () => {
    const onBerubah = vi.fn();
    const { result } = renderHook(() => useCariTertunda(onBerubah));

    act(() => result.current.setCari("bl"));
    act(() => vi.advanceTimersByTime(100));
    act(() => result.current.setCari("blue "));
    expect(result.current.cariTerkirim).toBe("");

    act(() => vi.advanceTimersByTime(300));
    expect(result.current.cariTerkirim).toBe("blue");
    expect(onBerubah).toHaveBeenCalledTimes(1);
  });

  it("kembali ke kata yang sama sebelum jeda habis → tidak ada reset", () => {
    const onBerubah = vi.fn();
    const { result } = renderHook(() => useCariTertunda(onBerubah));

    act(() => result.current.setCari("x"));
    act(() => result.current.setCari(" "));
    act(() => vi.advanceTimersByTime(1000));

    expect(onBerubah).not.toHaveBeenCalled();
  });
});
