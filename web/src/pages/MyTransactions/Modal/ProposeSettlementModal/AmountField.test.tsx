// @vitest-environment jsdom
import React, { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { parseUnits } from "viem";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AmountField from "./AmountField";

vi.mock("context/TransactionDetailsContext", () => ({
  useTransactionDetailsContext: () => ({ amount: 10n ** 18n, token: undefined }),
}));
vi.mock("hooks/useTokenMetadata", () => ({ useTokenMetadata: () => ({ tokenMetadata: undefined }) }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let stored: string[];

// Holds the amount like ProposeSettlementModal, which starts at "0", and parses it during render like
// ProposeSettlementButton, so a stored value that parseUnits rejects fails the render.
const Modal = () => {
  const [amountProposed, setAmountProposed] = useState("0");
  parseUnits(amountProposed || "0", 18);
  const setAndRecord = (value: string) => {
    stored.push(value);
    setAmountProposed(value);
  };
  return <AmountField amountProposed={amountProposed} setAmountProposed={setAndRecord} setIsAmountValid={() => {}} />;
};

const input = () => container.querySelector("input") as HTMLInputElement;
const setNativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;

const setText = (text: string, caret = text.length) => {
  setNativeValue.call(input(), text);
  input().setSelectionRange(caret, caret);
  input().dispatchEvent(new Event("input", { bubbles: true }));
};

// Types like a browser: the keydown, then the character replaces the selection, unless the field cancelled the key.
const type = (char: string) =>
  act(() => {
    const keydown = new KeyboardEvent("keydown", { key: char, bubbles: true, cancelable: true });
    input().dispatchEvent(keydown);
    if (keydown.defaultPrevented) return;
    const { value, selectionStart, selectionEnd } = input();
    const start = selectionStart ?? value.length;
    setText(value.slice(0, start) + char + value.slice(selectionEnd ?? start), start + 1);
  });

const clear = () => act(() => setText(""));

// On 3.11, tabbing into the field selects its text.
const selectAll = () => input().setSelectionRange(0, input().value.length);

beforeEach(async () => {
  stored = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<Modal />));
  act(() => input().focus());
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("AmountField", () => {
  it("stores an empty amount, not NaN, when '.' replaces the selected initial 0", () => {
    expect(input().value).toBe("0");
    selectAll();
    type(".");

    expect(input().value).toBe(".");
    expect(stored).not.toContain("NaN");
    expect(stored.at(-1)).toBe("");

    type("5");
    expect(stored.at(-1)).toBe("0.5");
  });

  it("stores an empty amount when '.' is typed into a cleared field", () => {
    clear();
    type(".");

    expect(stored).not.toContain("NaN");
    expect(stored.at(-1)).toBe("");
  });

  // Storing "0" here would show "0" and turn the next "7" into 7.
  it("keeps a '.' typed over a selected amount that holds a '.'", () => {
    clear();
    type("2");
    type(".");
    type("5");
    expect(stored.at(-1)).toBe("2.5");

    selectAll();
    type(".");
    expect(input().value).toBe(".");
    expect(stored).not.toContain("NaN");
    expect(stored.at(-1)).toBe("");

    type("7");
    expect(stored.at(-1)).toBe("0.7");
  });

  it("stores 0 when the field is left holding only '.'", () => {
    clear();
    type(".");
    act(() => input().blur());

    expect(stored.at(-1)).toBe("0");
  });
});
