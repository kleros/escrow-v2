// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import UnverifiedLink from "./UnverifiedLink";

vi.mock("consts/index", () => ({ IPFS_GATEWAY: "https://cdn.kleros.link" }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const render = async (value: unknown, label?: string) => {
  await act(async () => {
    root.render(<UnverifiedLink value={value} label={label} />);
  });
};

const buttonNamed = (name: string) =>
  Array.from(container.querySelectorAll("button")).find((button) => button.textContent === name) ?? null;

const click = async (element: HTMLElement | null) => {
  await act(async () => {
    element?.click();
  });
};

const shownText = () => {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("button").forEach((button) => button.remove());
  return copy.textContent;
};

const attributesHolding = (needle: string) =>
  Array.from(container.querySelectorAll("*")).filter((element) =>
    Array.from(element.attributes).some((attribute) => attribute.value.includes(needle))
  );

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
    expect(container.querySelector("a, [href]")).toBeNull();
    expect(Array.from(container.querySelectorAll("button")).map((b) => b.textContent)).toEqual(["Copy link"]);
    expect(shownText()).toBe(`Link could not be verified: ${value}`);
  });

  it("names the document when a label is given", async () => {
    await render("/ipfs/not-a-cid", "Attached file");
    expect(shownText()).toBe("Attached file (link could not be verified: /ipfs/not-a-cid)");
  });

  it.each(["", "   ", null, undefined])("renders nothing for %j", async (value) => {
    await render(value);
    expect(container.innerHTML).toBe("");
  });
});

describe("UnverifiedLink with stored values of any type", () => {
  it.each([1, true, {}, [], 0, Symbol.iterator])("renders nothing and does not throw for %s", async (value) => {
    await render(value);
    expect(container.innerHTML).toBe("");
  });
});

describe("UnverifiedLink with a very long value", () => {
  const long = "x".repeat(1_000_000);
  const writeText = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    writeText.mockClear();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  });

  it("shows the first 120 characters and an ellipsis", async () => {
    await render(long);
    expect(shownText()).toBe(`Link could not be verified: ${"x".repeat(120)}…`);
  });

  it("keeps the label wording around the clipped value", async () => {
    await render(long, "Attached file");
    expect(shownText()).toBe(`Attached file (link could not be verified: ${"x".repeat(120)}…)`);
  });

  it("shows a value of 120 characters whole, with no expand button", async () => {
    await render("a".repeat(120));
    expect(shownText()).toBe(`Link could not be verified: ${"a".repeat(120)}`);
    expect(buttonNamed("Show full link")).toBeNull();
  });

  it("expands in place up to 10,000 characters", async () => {
    await render(long);
    await click(buttonNamed("Show full link"));
    expect(shownText()).toBe(`Link could not be verified: ${"x".repeat(10_000)}…`);
    expect(buttonNamed("Show full link")).toBeNull();
  });

  it("expands a value under 10,000 characters whole", async () => {
    await render("y".repeat(500));
    await click(buttonNamed("Show full link"));
    expect(shownText()).toBe(`Link could not be verified: ${"y".repeat(500)}`);
  });

  it("copies the exact full value, untrimmed", async () => {
    const padded = ` ${long} `;
    await render(padded);
    await click(buttonNamed("Copy link"));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toBe(padded);
  });

  it("never puts the value in an attribute, collapsed or expanded", async () => {
    await render(long);
    expect(attributesHolding("xxxxxxxx")).toEqual([]);
    await click(buttonNamed("Show full link"));
    expect(attributesHolding("xxxxxxxx")).toEqual([]);
  });

  it("never puts a short value in an attribute", async () => {
    await render("short-unverified-value");
    expect(attributesHolding("short-unverified-value")).toEqual([]);
  });

  it("never puts a whitespace-padded value in an attribute", async () => {
    await render(`  \n${"z".repeat(500)}\t `);
    expect(attributesHolding("zzzzzzzz")).toEqual([]);
    await click(buttonNamed("Show full link"));
    expect(attributesHolding("zzzzzzzz")).toEqual([]);
  });

  it("never puts an https value over the cap in an attribute", async () => {
    await render(`https://other.example/${"q".repeat(5000)}`);
    expect(attributesHolding("qqqqqqqq")).toEqual([]);
    await click(buttonNamed("Show full link"));
    expect(attributesHolding("qqqqqqqq")).toEqual([]);
  });

  it("collapses again when the value changes after an expansion", async () => {
    const first = "x".repeat(1000);
    const second = "y".repeat(1000);
    await render(first);
    await click(buttonNamed("Show full link"));
    expect(shownText()).toBe(`Link could not be verified: ${first}`);
    await render(second);
    expect(shownText()).toBe(`Link could not be verified: ${second.slice(0, 120)}…`);
    expect(buttonNamed("Show full link")).not.toBeNull();
  });
});

describe("UnverifiedLink with an https value", () => {
  const openWarning = async (name: string) => {
    await click(buttonNamed(name));
    return document.body.textContent ?? "";
  };

  it("keeps one-click navigation for a value of 2048 characters, with no title or href", async () => {
    const value = `https://other.example/${"a".repeat(2048 - "https://other.example/".length)}`;
    expect(value).toHaveLength(2048);
    await render(value);
    expect(container.querySelector("[title], [href]")).toBeNull();
    expect(attributesHolding("aaaaaaaa")).toEqual([]);
    expect(await openWarning(value)).toContain("External Link Warning");
  });

  it("keeps one-click navigation when the value is padded with whitespace", async () => {
    await render("  https://other.example/policy.pdf \n");
    expect(await openWarning("https://other.example/policy.pdf")).toContain("External Link Warning");
  });

  it("shows a value over 2048 characters as clipped text with the preview and copy controls", async () => {
    const value = `https://other.example/${"a".repeat(2100)}`;
    await render(value);
    expect(container.querySelector("[href]")).toBeNull();
    expect(shownText()).toBe(`Link could not be verified: ${value.slice(0, 120)}…`);
    expect(buttonNamed("Show full link")).not.toBeNull();
    expect(buttonNamed("Copy link")).not.toBeNull();
  });

  it("applies the 2048 cap to the stored value, not to its trimmed form", async () => {
    await render(`${" ".repeat(3000)}https://other.example/policy.pdf`);
    expect(buttonNamed("https://other.example/policy.pdf")).toBeNull();
    expect(buttonNamed("Copy link")).not.toBeNull();
  });

  it("does not stall on a value made of nested entities", async () => {
    const value = `https://other.example/${"&" + "#38;".repeat(20_000)}`;
    const started = performance.now();
    await render(value);
    expect(performance.now() - started).toBeLessThan(500);
    expect(shownText()).toBe(`Link could not be verified: ${value.slice(0, 120)}…`);
  });
});

describe("UnverifiedLink with a URL that has credentials", () => {
  it.each([
    "https://cdn.kleros.link@evil.example/ipfs/policy.pdf",
    "https://user:secret@other.example/policy.pdf",
    "https://:secret@other.example/policy.pdf",
  ])("shows %s as text, with no link button and no href", async (value) => {
    await render(value);
    expect(container.querySelector("a, [href]")).toBeNull();
    expect(Array.from(container.querySelectorAll("button")).map((b) => b.textContent)).toEqual(["Copy link"]);
    expect(shownText()).toBe(`Link could not be verified: ${value}`);
  });
});

describe("UnverifiedLink without URL.canParse", () => {
  const original = Object.getOwnPropertyDescriptor(URL, "canParse");

  beforeEach(() => {
    Object.defineProperty(URL, "canParse", { value: undefined, configurable: true });
  });

  afterEach(() => {
    delete (URL as { canParse?: unknown }).canParse;
    if (original) Object.defineProperty(URL, "canParse", original);
  });

  it("renders an https value without throwing and shows it as text", async () => {
    await render("https://other.example/policy.pdf");
    expect(buttonNamed("https://other.example/policy.pdf")).toBeNull();
    expect(shownText()).toBe("Link could not be verified: https://other.example/policy.pdf");
  });
});
