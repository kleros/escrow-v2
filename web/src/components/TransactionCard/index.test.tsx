// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import useFetchIpfsJson from "hooks/useFetchIpfsJson";

import TransactionCard from "./index";

const isList = vi.hoisted(() => ({ value: false }));

vi.mock("hooks/useFetchIpfsJson", () => ({ default: vi.fn() }));
vi.mock("context/IsListProvider", () => ({ useIsList: () => ({ isList: isList.value }) }));
// The rest stubs what the card needs from wallet, chain and token data, which build-generated files and network calls provide.
vi.mock("hooks/useNativeTokenSymbol", () => ({ useNativeTokenSymbol: () => "ETH" }));
vi.mock("hooks/useTokenMetadata", () => ({ useTokenMetadata: () => ({ tokenMetadata: undefined }) }));
vi.mock("consts/chains", () => ({ DEFAULT_CHAIN: 1, SUPPORTED_CHAINS: { 1: {} } }));
vi.mock("wagmi", () => ({ useEnsName: () => ({ data: undefined }) }));
// utils/index (also imported as src/utils) imports @kleros/kleros-app, which Node cannot load in tests, so this
// copies the two helpers used here.
vi.mock("utils/index", () => ({
  isUndefined: (value: unknown) => typeof value === "undefined",
  cn: (...names: unknown[]) => names.filter(Boolean).join(" "),
}));

const mockedFetchIpfsJson = vi.mocked(useFetchIpfsJson);

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const transaction = {
  id: "42",
  status: "NoDispute",
  transactionUri: "/ipfs/QmT78zSuBmuS4z925WZfrqQ1qHaJ56DQaTfyMUF7F8ff5o",
  deadline: "1700000000",
  seller: "0x00000000000000000000000000000000000000a1",
  buyer: "0x00000000000000000000000000000000000000b2",
  amount: "1000000000000000000",
  token: null,
};

const render = async (terms: unknown, view: "grid" | "list") => {
  mockedFetchIpfsJson.mockReturnValue(terms as never);
  isList.value = view === "list";
  await act(async () => {
    root.render(
      <MemoryRouter>
        <TransactionCard {...(transaction as unknown as React.ComponentProps<typeof TransactionCard>)} />
      </MemoryRouter>
    );
  });
};

const titleText = () => container.querySelector("h3")?.textContent;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  mockedFetchIpfsJson.mockReset();
});

describe("TransactionCard", () => {
  it.each(["grid", "list"] as const)("shows a text title in the %s view", async (view) => {
    await render({ title: "Logo design" }, view);
    expect(titleText()).toBe("Logo design");
  });

  it("shows a long title in full in the grid view", async () => {
    await render({ title: "x".repeat(60) }, "grid");
    expect(titleText()).toBe("x".repeat(60));
  });

  it("shortens a long title in the list view", async () => {
    await render({ title: "x".repeat(60) }, "list");
    expect(titleText()).toBe(`${"x".repeat(50)}…`);
  });

  it.each(["grid", "list"] as const)("shows a placeholder while the terms load in the %s view", async (view) => {
    await render(null, view);
    expect(container.querySelector("h3")).toBeNull();
    expect(container.querySelector(".react-loading-skeleton")).not.toBeNull();
  });

  // The title comes from terms JSON that anyone can write, so it can be any JSON value.
  const nonTextTitles: [string, unknown][] = [
    ["an object", {}],
    ["an object with keys", { a: 1 }],
    ["an array of objects", [{}]],
    ["a nested array with an object", [["a", { b: 1 }]]],
    ["an array of strings", ["a", "b"]],
    ["a number", 5],
    ["true", true],
    ["null", null],
  ];

  it.each(
    (["grid", "list"] as const).flatMap((view) => nonTextTitles.map(([name, title]) => [view, name, title] as const))
  )("renders the %s card with an empty title, and does not throw, for %s", async (view, _name, title) => {
    await render({ title }, view);
    expect(titleText()).toBe("");
    expect(container.textContent).toContain("#42");
  });
});
