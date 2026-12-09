// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import UnverifiedLink from "./UnverifiedLink";

vi.mock("consts/index", () => ({ IPFS_GATEWAY: "https://cdn.kleros.link" }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const render = async (value: string | null | undefined, label?: string) => {
  await act(async () => {
    root.render(<UnverifiedLink value={value} label={label} />);
  });
};

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("UnverifiedLink", () => {
  it("opens an outside https URL only after the external-link warning", async () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    await render("https://example.org/terms.pdf");
    expect(container.querySelector("[href]")).toBeNull();
    await act(async () => {
      container.querySelector("button")?.click();
    });
    expect(open).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("External Link Warning");
    const continueButton = Array.from(document.querySelectorAll("button")).find((b) => b.textContent === "Continue");
    await act(async () => {
      continueButton?.click();
    });
    expect(open).toHaveBeenCalledWith("https://example.org/terms.pdf", "_blank", "noopener,noreferrer");
    open.mockRestore();
  });

  it.each([
    "javascript:alert(1)",
    "http://example.org/a.pdf",
    "https://cdn.kleros.link/not-ipfs",
    "/ipfs/not-a-cid",
    "<b>x</b>",
  ])("shows %s as plain text with no link", async (value) => {
    await render(value);
    expect(container.querySelector("a, button, [href]")).toBeNull();
    expect(container.textContent).toBe(`Link could not be verified: ${value}`);
  });

  it("names the document when a label is given", async () => {
    await render("/ipfs/not-a-cid", "Attached file");
    expect(container.textContent).toBe("Attached file (link could not be verified: /ipfs/not-a-cid)");
  });

  it.each(["", "   ", null, undefined])("renders nothing for %j", async (value) => {
    await render(value);
    expect(container.innerHTML).toBe("");
  });
});
