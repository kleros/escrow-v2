// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Header from "./Header";

// utils/index imports @kleros/kleros-app, which Node cannot load in tests, so this copies the two helpers used here.
vi.mock("utils/index", () => ({
  isUndefined: (value: unknown) => typeof value === "undefined",
  cn: (...names: unknown[]) => names.filter(Boolean).join(" "),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const render = async (escrowTitle: unknown) => {
  await act(async () => {
    root.render(<Header escrowType="general" status="NoDispute" escrowTitle={escrowTitle as string} />);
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

describe("PreviewCard Header", () => {
  it("shows a text title", async () => {
    await render("Logo design");
    expect(container.querySelector("h1")?.textContent).toBe("Logo design");
  });

  it("shows a placeholder while the title is not loaded", async () => {
    await render(undefined);
    expect(container.querySelector("h1")).toBeNull();
    expect(container.querySelector(".react-loading-skeleton")).not.toBeNull();
  });

  // The title comes from terms JSON that anyone can write, so it can be any JSON value.
  it.each([
    ["an object", {}],
    ["an object with keys", { a: 1 }],
    ["an array of objects", [{}]],
    ["a nested array with an object", [["a", { b: 1 }]]],
    ["an array of strings", ["a", "b"]],
    ["a number", 5],
    ["true", true],
    ["null", null],
  ])("renders an empty title, and does not throw, for %s", async (_name, title) => {
    await render(title);
    expect(container.querySelector("h1")?.textContent).toBe("");
    expect(container.textContent).toContain("General Escrow");
  });
});
