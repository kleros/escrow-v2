// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AttachedFile from "./AttachedFile";

vi.mock("consts/index", () => ({ IPFS_GATEWAY: "https://cdn.kleros.link" }));

const CID = "QmT78zSuBmuS4z925WZfrqQ1qHaJ56DQaTfyMUF7F8ff5o";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const render = async (extraDescriptionUri: unknown) => {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <AttachedFile extraDescriptionUri={extraDescriptionUri as string} />
      </MemoryRouter>
    );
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

describe("AttachedFile", () => {
  it.each([`https://cdn.kleros.link/ipfs/${CID}/terms.pdf`, `/ipfs/${CID}/terms.pdf`, `ipfs://${CID}/terms.pdf`])(
    "links %s to the attachment page",
    async (uri) => {
      await render(uri);
      const href = container.querySelector("a")?.getAttribute("href");
      expect(href).toBe(`/attachment/?url=${encodeURIComponent(`https://cdn.kleros.link/ipfs/${CID}/terms.pdf`)}`);
      expect(container.textContent).not.toContain("could not be verified");
    }
  );

  it.each([1, true, {}, [], 0])("renders nothing and does not throw for %s", async (uri) => {
    await render(uri);
    expect(container.innerHTML).toBe("");
  });

  it.each([`https://user@cdn.kleros.link/ipfs/${CID}/terms.pdf`, `https://cdn.kleros.link@evil.example/ipfs/${CID}`])(
    "shows %s as unverified text, not a link",
    async (uri) => {
      await render(uri);
      expect(container.querySelector("a, [href]")).toBeNull();
      expect(container.textContent).toContain("Attached file (link could not be verified: ");
    }
  );

  it("does not throw on a browser without URL.canParse", async () => {
    const original = Object.getOwnPropertyDescriptor(URL, "canParse");
    Object.defineProperty(URL, "canParse", { value: undefined, configurable: true });
    try {
      await render(`https://cdn.kleros.link/ipfs/${CID}/terms.pdf`);
      expect(container.querySelector("a, [href]")).toBeNull();
      expect(container.textContent).toContain("could not be verified");
    } finally {
      delete (URL as { canParse?: unknown }).canParse;
      if (original) Object.defineProperty(URL, "canParse", original);
    }
  });

  it("does not throw on a value with a lone surrogate and links the validated URL", async () => {
    await render(`ipfs://${CID}/\ud800`);
    const href = container.querySelector("a")?.getAttribute("href") ?? "";
    expect(href.startsWith("/attachment/?url=")).toBe(true);
    expect(decodeURIComponent(href.slice("/attachment/?url=".length))).toBe(
      new URL(`https://cdn.kleros.link/ipfs/${CID}/\ud800`).href
    );
  });
});
