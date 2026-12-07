// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadCheckedImage } from "utils/imageGuard";

import { IdenticonOrAvatar } from "./AccountDisplay";

const ADDRESS = "0x0000000000000000000000000000000000000001";
const ensName = vi.hoisted(() => ({ value: "alice.eth" as string | undefined }));

vi.mock("wagmi", () => ({
  useAccount: () => ({ address: ADDRESS }),
  useChainId: () => 1,
  useEnsName: () => ({ data: ensName.value }),
}));
// consts/chains imports build-generated files, so the test supplies the one function it needs.
vi.mock("consts/chains", () => ({ getChain: () => ({ name: "Ethereum" }) }));
vi.mock("react-identicons", () => ({ default: () => <span data-testid="identicon" /> }));
vi.mock("utils/imageGuard", () => ({ loadCheckedImage: vi.fn() }));

const mockedLoad = vi.mocked(loadCheckedImage);
const AVATAR_URL = "https://metadata.ens.domains/mainnet/avatar/alice.eth";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const render = async () => {
  await act(async () => {
    root.render(<IdenticonOrAvatar size="32" />);
  });
};

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  mockedLoad.mockReset();
  ensName.value = "alice.eth";
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("IdenticonOrAvatar", () => {
  it("shows the ENS avatar after the size check", async () => {
    mockedLoad.mockResolvedValue("blob:avatar");
    await render();
    expect(mockedLoad).toHaveBeenCalledWith(AVATAR_URL, expect.anything());
    expect(container.querySelector("img")?.getAttribute("src")).toBe("blob:avatar");
  });

  it("shows the identicon when the check fails", async () => {
    mockedLoad.mockResolvedValue(null);
    await render();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("[data-testid=identicon]")).not.toBeNull();
  });

  it("shows the identicon when the checked avatar fails to decode", async () => {
    mockedLoad.mockResolvedValue("blob:avatar");
    await render();
    await act(async () => {
      container.querySelector("img")?.dispatchEvent(new Event("error"));
    });
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("[data-testid=identicon]")).not.toBeNull();
  });

  it("loads nothing without an ENS name", async () => {
    ensName.value = undefined;
    await render();
    expect(mockedLoad).not.toHaveBeenCalled();
    expect(container.querySelector("[data-testid=identicon]")).not.toBeNull();
  });
});
