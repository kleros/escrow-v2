// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadCheckedImage } from "utils/imageGuard";

import MarkdownRenderer from "./MarkdownRenderer";

vi.mock("src/utils", () => ({ cn: (...names: unknown[]) => names.filter(Boolean).join(" ") }));
vi.mock("consts/index", () => ({ IPFS_GATEWAY: "https://cdn.kleros.link" }));

vi.mock("utils/imageGuard", async (importOriginal) => ({
  ...(await importOriginal<typeof import("utils/imageGuard")>()),
  loadCheckedImage: vi.fn(),
}));

const CID = "QmT78zSuBmuS4z925WZfrqQ1qHaJ56DQaTfyMUF7F8ff5o";
const GATEWAY_URL = `https://cdn.kleros.link/ipfs/${CID}/a.png`;
const EXTERNAL_URL = "https://evil.example/a.png";
const mockedLoad = vi.mocked(loadCheckedImage);

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const render = async (content: string) => {
  await act(async () => {
    root.render(<MarkdownRenderer content={content} />);
  });
};

const imgSources = () => Array.from(container.querySelectorAll("img")).map((img) => img.getAttribute("src"));

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mockedLoad.mockReset();
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("MarkdownRenderer images", () => {
  it.each([
    ["inline", `![x](${GATEWAY_URL})`],
    ["ipfs scheme", `![x](ipfs://${CID}/a.png)`],
    ["reference-style", `![x][r]\n\n[r]: ${GATEWAY_URL}`],
    ["raw html", `<img src="${GATEWAY_URL}" alt="x">`],
  ])("shows a %s gateway image after the check", async (_kind, content) => {
    mockedLoad.mockResolvedValue(GATEWAY_URL);
    await render(content);
    expect(mockedLoad).toHaveBeenCalledWith(GATEWAY_URL, expect.anything());
    expect(imgSources()).toEqual([GATEWAY_URL]);
  });

  it("shows a notice and a link when the check fails", async () => {
    mockedLoad.mockResolvedValue(null);
    await render(`![x](${GATEWAY_URL})`);
    expect(imgSources()).toEqual([]);
    expect(container.textContent).toContain("Image could not be shown");
    expect(container.querySelector("a")?.getAttribute("href")).toBe(GATEWAY_URL);
  });

  it.each([
    ["inline", `![x](${EXTERNAL_URL})`],
    ["reference-style", `![x][r]\n\n[r]: ${EXTERNAL_URL}`],
    ["raw html", `<img src="${EXTERNAL_URL}" alt="x">`],
  ])("shows a placeholder for a %s image from another server that fails the check", async (_kind, content) => {
    mockedLoad.mockResolvedValue(null);
    await render(content);
    expect(mockedLoad).toHaveBeenCalledWith(EXTERNAL_URL, expect.anything());
    expect(imgSources()).toEqual([]);
    expect(container.textContent).toContain("Image from evil.example");
  });

  it("shows an image from another server inline after the check", async () => {
    mockedLoad.mockResolvedValue("blob:other");
    await render(`![x](${EXTERNAL_URL})`);
    expect(imgSources()).toEqual(["blob:other"]);
  });

  it("drops picture sources that would bypass the check", async () => {
    mockedLoad.mockResolvedValue(GATEWAY_URL);
    await render(`<picture><source srcset="${EXTERNAL_URL}"><img src="${GATEWAY_URL}" alt="x"></picture>`);
    expect(container.querySelector("source, [srcset]")).toBeNull();
    expect(imgSources()).toEqual([GATEWAY_URL]);
  });

  it("loads nothing for a data URL", async () => {
    await render("![alt text](data:image/png;base64,AAAA)");
    expect(imgSources()).toEqual([]);
    expect(mockedLoad).not.toHaveBeenCalled();
  });

  it("opens an outside image only after the external-link warning", async () => {
    mockedLoad.mockResolvedValue(null);
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    await render(`![x](${EXTERNAL_URL})`);
    await act(async () => {
      container.querySelector("button")?.click();
    });
    expect(open).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("External Link Warning");
    const continueButton = Array.from(document.querySelectorAll("button")).find((b) => b.textContent === "Continue");
    await act(async () => {
      continueButton?.click();
    });
    expect(open).toHaveBeenCalledWith(EXTERNAL_URL, "_blank", "noopener,noreferrer");
    open.mockRestore();
  });

  it("starts loading only when the image comes near the viewport", async () => {
    let notify: ((entries: { isIntersecting: boolean }[]) => void) | undefined;
    const observe = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: typeof notify, options: IntersectionObserverInit) {
          notify = callback;
          expect(options.rootMargin).toBe("200px");
        }
        observe = observe;
        disconnect = vi.fn();
      }
    );
    mockedLoad.mockResolvedValue(GATEWAY_URL);
    await render(`![x](${GATEWAY_URL})`);
    expect(observe).toHaveBeenCalled();
    expect(mockedLoad).not.toHaveBeenCalled();
    await act(async () => notify?.([{ isIntersecting: true }]));
    expect(mockedLoad).toHaveBeenCalledWith(GATEWAY_URL, expect.anything());
    expect(imgSources()).toEqual([GATEWAY_URL]);
    vi.unstubAllGlobals();
  });

  it("aborts the load when the image leaves the page", async () => {
    let signal: AbortSignal | undefined;
    mockedLoad.mockImplementation((_url, options) => {
      signal = options?.signal;
      return new Promise(() => undefined);
    });
    await render(`![x](${GATEWAY_URL})`);
    act(() => root.unmount());
    root = createRoot(container);
    expect(signal?.aborted).toBe(true);
  });

  it("revokes a blob URL on unmount", async () => {
    mockedLoad.mockResolvedValue("blob:other");
    await render(`![x](${EXTERNAL_URL})`);
    await act(async () => root.unmount());
    root = createRoot(container);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:other");
  });

  it("runs one check for an image shown twice", async () => {
    mockedLoad.mockResolvedValue(GATEWAY_URL);
    await render(`![a](${GATEWAY_URL}) ![b](${GATEWAY_URL})`);
    expect(mockedLoad).toHaveBeenCalledTimes(1);
    expect(imgSources()).toEqual([GATEWAY_URL, GATEWAY_URL]);
  });

  it("shows the failure notice when a checked image fails to decode", async () => {
    mockedLoad.mockResolvedValue(GATEWAY_URL);
    await render(`![x](${GATEWAY_URL})`);
    await act(async () => {
      container.querySelector("img")?.dispatchEvent(new Event("error"));
    });
    expect(imgSources()).toEqual([]);
    expect(container.textContent).toContain("Image could not be shown");
  });

  it("does not revoke a gateway URL on unmount", async () => {
    mockedLoad.mockResolvedValue(GATEWAY_URL);
    await render(`![x](${GATEWAY_URL})`);
    expect(imgSources()).toEqual([GATEWAY_URL]);
    act(() => root.unmount());
    root = createRoot(container);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  });
});

describe("MarkdownRenderer checked image size", () => {
  it.each([
    ["a gateway image", `![logo](${GATEWAY_URL})`, GATEWAY_URL],
    ["an image from another host", `![logo](${EXTERNAL_URL})`, "blob:other"],
    [
      "an image that sets its own size",
      `<img src="${EXTERNAL_URL}" alt="logo" width="4000" height="4000">`,
      "blob:other",
    ],
  ])("bounds the width and height of %s whatever its metadata says", async (_name, content, checked) => {
    mockedLoad.mockResolvedValue(checked);
    await render(content);
    const classes = container.querySelector("img")?.className.split(/\s+/) ?? [];
    expect(classes).toEqual(expect.arrayContaining(["max-w-full", "max-h-[600px]", "object-contain"]));
  });
});

describe("MarkdownRenderer content of any type", () => {
  it.each([1, true, {}, [], 0])("renders nothing and does not throw for %s", async (content) => {
    await act(async () => {
      root.render(<MarkdownRenderer content={content as unknown as string} />);
    });
    expect(container.innerHTML).toBe("");
  });
});

describe("MarkdownRenderer images that are not safe to open", () => {
  it.each([
    ["a username and password", "https://user:pw@evil.example/a.png"],
    ["a username only", "https://cdn.kleros.link@evil.example/a.png"],
    ["over 2048 characters", `https://evil.example/${"a".repeat(2048)}.png`],
    ["http", "http://evil.example/a.png"],
  ])("neither loads nor offers to open an image source with %s", async (_name, src) => {
    await render(`![x](${src})`);
    expect(mockedLoad).not.toHaveBeenCalledWith(src, expect.anything());
    expect(container.querySelector("button")).toBeNull();
    expect(container.textContent).not.toContain("Image from");
  });

  it("does not throw on a browser without URL.canParse and leaves the image unchecked", async () => {
    const original = Object.getOwnPropertyDescriptor(URL, "canParse");
    Object.defineProperty(URL, "canParse", { value: undefined, configurable: true });
    try {
      await render(`![x](${EXTERNAL_URL})`);
      expect(imgSources()).toEqual([]);
      expect(mockedLoad).not.toHaveBeenCalledWith(EXTERNAL_URL, expect.anything());
    } finally {
      delete (URL as { canParse?: unknown }).canParse;
      if (original) Object.defineProperty(URL, "canParse", original);
    }
  });
});

describe("MarkdownRenderer image source normalised by the navigation check", () => {
  const src = "https://ipfs.attacker.io\\n.kleros.io/x.png";

  it("checks and opens the same URL that the label names", async () => {
    mockedLoad.mockResolvedValue(null);
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    await render(`<img src="${src}" alt="x">`);
    const button = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.startsWith("Image from")
    );
    const host = button?.textContent?.replace("Image from ", "") ?? "";
    expect(host).not.toBe("");
    expect(mockedLoad).toHaveBeenCalledTimes(1);
    expect(new URL(mockedLoad.mock.calls[0][0] as string).host).toBe(host);
    await act(async () => {
      button?.click();
    });
    const continueButton = Array.from(document.querySelectorAll("button")).find((b) => b.textContent === "Continue");
    await act(async () => {
      continueButton?.click();
    });
    expect(open).toHaveBeenCalledTimes(1);
    expect(new URL(open.mock.calls[0][0] as string).host).toBe(host);
    open.mockRestore();
  });
});

describe("MarkdownRenderer links and raw HTML", () => {
  const link = () => container.querySelector("a") as HTMLAnchorElement;
  const dispatch = (type: string, button: number) =>
    act(async () => {
      link().dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button }));
    });

  it.each(["[out](//evil.example/page)", '<a href="/\\evil.example/page">out</a>'])(
    "warns before following a link to another host in %s",
    async (content) => {
      await render(content);
      await dispatch("click", 0);
      expect(document.body.textContent).toContain("External Link Warning");
    }
  );

  it.each(["#/x", "/#/x", "/x", "./x"])("does not warn on the internal link %s", async (href) => {
    await render(`[in](${href})`);
    await dispatch("click", 0);
    expect(document.body.textContent).not.toContain("External Link Warning");
  });

  it("warns before following a link in content that arrives after mount", async () => {
    await render("");
    await render("[out](https://evil.example/page)");
    await dispatch("click", 0);
    expect(document.body.textContent).toContain("External Link Warning");
  });

  it("warns on a middle click and ignores other auxiliary buttons", async () => {
    await render("[out](https://evil.example/page)");
    await dispatch("auxclick", 2);
    expect(document.body.textContent).not.toContain("External Link Warning");
    await dispatch("auxclick", 1);
    expect(document.body.textContent).toContain("External Link Warning");
  });

  it("drops size attributes from raw HTML", async () => {
    await render(
      '<table height="40000000" width="9"><tbody><tr><td height="40000000">x</td></tr></tbody></table><hr size="9">'
    );
    expect(container.querySelector("td")).not.toBeNull();
    expect(container.querySelector("[height], [width], [size]")).toBeNull();
  });
});
