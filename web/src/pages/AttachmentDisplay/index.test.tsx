// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AttachmentDisplay from "./index";

vi.mock("consts/index", () => ({ IPFS_GATEWAY: "https://cdn.kleros.link" }));
// utils/index (also imported as src/utils) imports @kleros/kleros-app, which Node cannot load in tests.
vi.mock("utils/index", () => ({ cn: (...names: unknown[]) => names.filter(Boolean).join(" ") }));

const CID = "QmT78zSuBmuS4z925WZfrqQ1qHaJ56DQaTfyMUF7F8ff5o";
const GATEWAY_PATH = `https://cdn.kleros.link/ipfs/${CID}`;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

// Renders the page with the real FileViewer, whose document viewer runs decodeURI on the URL while rendering.
const render = async (url: string) => {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[`/attachment/?${new URLSearchParams({ url })}`]}>
        <AttachmentDisplay />
      </MemoryRouter>
    );
  });
  // Lets the lazy FileViewer chunk and its file-type request settle.
  await act(async () => {
    await import("@kleros/ui-components-library");
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
};

const viewer = () => container.querySelector("#proxy-renderer");
const fetchedUrls = () => vi.mocked(fetch).mock.calls.map(([input]) => String(input));
const newTabHref = () => container.querySelector('a[target="_blank"]')?.getAttribute("href");

beforeEach(() => {
  vi.spyOn(globalThis, "fetch").mockImplementation(
    async () => new Response("terms", { status: 200, headers: { "content-type": "text/plain" } })
  );
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("AttachmentDisplay", () => {
  it.each([
    ["a plain file name", `${GATEWAY_PATH}/terms.pdf`, `${GATEWAY_PATH}/terms.pdf`],
    ["an encoded space", `${GATEWAY_PATH}/my%20terms.pdf`, `${GATEWAY_PATH}/my%20terms.pdf`],
    ["a bare CID", GATEWAY_PATH, GATEWAY_PATH],
    [
      "an escaped percent sign that stays valid after sanitising",
      `${GATEWAY_PATH}/report%25252541.txt`,
      `${GATEWAY_PATH}/report%2541.txt`,
    ],
    [
      "a percent sign in the query, which the preview drops",
      `${GATEWAY_PATH}/terms.pdf?x=100%`,
      `${GATEWAY_PATH}/terms.pdf`,
    ],
  ])("previews %s at the checked URL", async (_name, url, previewUrl) => {
    await render(url);
    expect(viewer()).not.toBeNull();
    expect(container.textContent).not.toContain("cannot be previewed");
    // The viewer and the new-tab link must use the URL that was checked, not a further decoded one.
    expect(fetchedUrls().length).toBeGreaterThan(0);
    expect(new Set(fetchedUrls())).toEqual(new Set([previewUrl]));
    expect(newTabHref()).toBe(previewUrl);
  });

  it.each([
    ["a bare percent sign", `${GATEWAY_PATH}/100%.pdf`],
    ["an escaped percent sign", `${GATEWAY_PATH}/a%25b.pdf`],
    ["an escaped percent sign written as %25", `${GATEWAY_PATH}/100%25.pdf`],
    ["a percent sign written as an HTML entity", `${GATEWAY_PATH}/a&#37;b.pdf`],
    ["a percent sign in a folder name", `${GATEWAY_PATH}/50%off/a.pdf`],
    ["a percent sign in a folder name with a trailing slash", `${GATEWAY_PATH}/50%off/`],
    ["a percent sign not followed by hex digits", `${GATEWAY_PATH}/a%zzb.pdf`],
    ["an escape that is not UTF-8", `${GATEWAY_PATH}/a%FF.pdf`],
    ["an escaped lone surrogate", `${GATEWAY_PATH}/a%ED%A0%80.pdf`],
    ["a cut-off multi-byte escape", `${GATEWAY_PATH}/a%E0%A4.pdf`],
  ])("shows %s as an unverified link instead of crashing the page", async (_name, url) => {
    await render(url);
    expect(viewer()).toBeNull();
    expect(container.textContent).toContain("This link cannot be previewed here.");
    expect(container.textContent).toContain("could not be verified");
  });
});
