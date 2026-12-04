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

const render = async (extraDescriptionUri: string) => {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <AttachedFile extraDescriptionUri={extraDescriptionUri} />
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
});
