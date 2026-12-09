import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import { InterfaceLanguageProvider } from "@/components/interface-language";

import { SidebarProvider, SidebarRail, SidebarTrigger } from "./sidebar";

// WS-202 test 1: the sidebar's trigger and rail are named in the interface language, and in
// English with no language provider.

function sidebar(): ReactNode {
  return (
    <SidebarProvider>
      <SidebarTrigger />
      <SidebarRail />
    </SidebarProvider>
  );
}

describe("the sidebar's trigger and rail", () => {
  it("are named in Portuguese, the rail's tooltip too", () => {
    render(<InterfaceLanguageProvider language="pt-PT">{sidebar()}</InterfaceLanguageProvider>);

    const name = "Mostrar ou ocultar a barra lateral";
    const [trigger, rail] = screen.getAllByRole("button", { name });
    expect(trigger).toHaveAttribute("data-sidebar", "trigger");
    expect(rail).toHaveAttribute("data-sidebar", "rail");
    expect(rail).toHaveAttribute("title", name);
    expect(screen.queryByText("Toggle sidebar")).not.toBeInTheDocument();
  });

  it("are named in English without a language provider", () => {
    render(sidebar());

    expect(screen.getAllByRole("button", { name: "Toggle sidebar" })).toHaveLength(2);
  });
});
