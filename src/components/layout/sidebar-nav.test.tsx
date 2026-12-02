import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { navUntukRole } from "@/lib/auth/access";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));

describe("SidebarNav — badge (UI-19)", () => {
  it("menampilkan jumlah outlet bermasalah di menu Status Sync", () => {
    render(
      <SidebarNav
        items={navUntukRole("admin")}
        badge={{ "/status-sync": 2 }}
      />,
    );

    const link = screen.getByRole("link", { name: /status sync/i });
    expect(link).toHaveTextContent("2");
    expect(link).toHaveAccessibleName(/2 outlet bermasalah/);
  });

  it("nol → tanpa badge", () => {
    render(
      <SidebarNav
        items={navUntukRole("admin")}
        badge={{ "/status-sync": 0 }}
      />,
    );

    expect(screen.getByRole("link", { name: "Status Sync" })).toBeVisible();
  });
});
