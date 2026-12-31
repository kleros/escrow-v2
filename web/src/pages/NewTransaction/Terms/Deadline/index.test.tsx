// @vitest-environment jsdom
import React, { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Deadline from ".";

// Lisbon was 36 minutes and 45 seconds behind UTC until 1912. A date with that offset can be written as text, but not
// read back.
vi.hoisted(() => vi.stubEnv("TZ", "Europe/Lisbon"));

const context = vi.hoisted(() => ({ deadline: "", setDeadline: (_: string) => {} }));
vi.mock("context/NewTransactionContext", () => ({ useNewTransactionContext: () => context }));
vi.mock("pages/NewTransaction/Header", () => ({ default: () => null }));
vi.mock("../../NavigationButtons", () => ({ default: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const Wizard = () => {
  [context.deadline, context.setDeadline] = useState("2027-07-10T13:30:00.000Z");
  return <Deadline />;
};

const segment = (type: string) => container.querySelector<HTMLElement>(`[role="spinbutton"][data-type="${type}"]`)!;

// jsdom does not turn key presses into input, so this sends the event a browser would.
const input = (type: string, init: InputEventInit) =>
  act(() => {
    segment(type).focus();
    segment(type).dispatchEvent(new InputEvent("beforeinput", { ...init, bubbles: true, cancelable: true }));
  });

const clearField = () => {
  for (const type of ["month", "day", "year", "hour", "minute"]) {
    // One Backspace per digit.
    for (let i = 0; i < 4; i++) input(type, { inputType: "deleteContentBackward" });
  }
};

const click = (selector: string) => act(() => document.querySelector<HTMLElement>(selector)!.click());

beforeEach(async () => {
  vi.setSystemTime("2027-07-01T12:00:00.000Z");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<Wizard />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

describe("Deadline", () => {
  // The year is 2, 20 and 202 on the way to 2028.
  it("stores a year typed digit by digit", () => {
    // The bug does not show in most time zones, so make sure the stub works.
    expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe("Europe/Lisbon");

    for (const data of "2028") input("year", { inputType: "insertText", data });

    expect(segment("year").textContent).toBe("2028");
    // 14:30 in Lisbon, which is an hour ahead of UTC in July.
    expect(context.deadline).toBe("2028-07-10T13:30:00.000Z");
  });

  it("stores a date picked in the calendar after the field was cleared, as local time", () => {
    clearField();
    expect(context.deadline).toBe("");

    click("button");
    click('[role="gridcell"] [aria-label*="July 31, 2027"]');
    // The picked day gets the current time, 13:00 in Lisbon, and this adds an hour.
    click('[aria-label="hour-increment"]');

    expect(context.deadline).toBe("2027-07-31T13:00:00.000Z");
  });
});
