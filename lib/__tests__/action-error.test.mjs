import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import { actionErrorMessage, classifyActionError, isOffline } from "../action-error.js";

const STALE_MESSAGE = "A new version of the site is live. Reload the page to continue.";
const OFFLINE_MESSAGE = "You're offline, or the connection dropped. Check it and try again.";
const DEFAULT_FALLBACK = "Something went wrong. Please try again.";

// Node 21+ ships its own `navigator`, so keep the original descriptor and put it back afterwards.
const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");

function stubNavigator(value) {
  Object.defineProperty(globalThis, "navigator", { value, configurable: true });
}

function restoreNavigator() {
  if (originalNavigator) Object.defineProperty(globalThis, "navigator", originalNavigator);
  else delete globalThis.navigator;
}

afterEach(restoreNavigator);

describe("classifyActionError: stale page", () => {
  it("recognises Next.js's UnrecognizedActionError by name", () => {
    const error = new Error("anything at all");
    error.name = "UnrecognizedActionError";
    assert.equal(classifyActionError(error), "stale");
  });

  it('recognises the "was not found on the server" message', () => {
    const error = new Error('Server Action "abc" was not found on the server.');
    assert.equal(classifyActionError(error), "stale");
  });

  it('recognises the "Failed to find Server Action" message', () => {
    const error = new Error('Failed to find Server Action "abc". This request might be from an older or newer deployment.');
    assert.equal(classifyActionError(error), "stale");
  });

  it("prefers stale over offline when both would match", () => {
    stubNavigator({ onLine: false });
    const error = new Error('Server Action "abc" was not found on the server.');
    assert.equal(classifyActionError(error), "stale");
  });
});

describe("classifyActionError: offline, in each browser's words", () => {
  const cases = [
    ["Chrome", "Failed to fetch"],
    ["Firefox", "NetworkError when attempting to fetch resource."],
    ["Safari", "Load failed"],
    ["Node", "fetch failed"],
    ["a lowercase network error", "network error"],
  ];

  for (const [source, message] of cases) {
    it(`${source}: ${message}`, () => {
      assert.equal(classifyActionError(new TypeError(message)), "offline");
    });
  }
});

describe("classifyActionError: offline because the browser says so", () => {
  it("is offline when navigator.onLine is false, whatever the error says", () => {
    stubNavigator({ onLine: false });
    assert.equal(isOffline(), true);
    assert.equal(classifyActionError(new Error("Something unrelated")), "offline");
  });

  it("is not offline when navigator.onLine is true", () => {
    stubNavigator({ onLine: true });
    assert.equal(isOffline(), false);
    assert.equal(classifyActionError(new Error("Something unrelated")), "unknown");
  });

  it("is not offline when there is no navigator at all", () => {
    stubNavigator(undefined);
    assert.equal(isOffline(), false);
    assert.equal(classifyActionError(new Error("Something unrelated")), "unknown");
  });
});

describe("classifyActionError: unknown", () => {
  it("returns unknown for any other error", () => {
    assert.equal(classifyActionError(new Error("Database exploded")), "unknown");
    assert.equal(classifyActionError(new RangeError("Out of range")), "unknown");
  });

  it("accepts a plain string", () => {
    assert.equal(classifyActionError("Database exploded"), "unknown");
    assert.equal(classifyActionError("Failed to fetch"), "offline");
    assert.equal(classifyActionError("Failed to find Server Action"), "stale");
  });

  it("does not throw on null, undefined or an empty object", () => {
    assert.equal(classifyActionError(null), "unknown");
    assert.equal(classifyActionError(undefined), "unknown");
    assert.equal(classifyActionError({}), "unknown");
  });
});

describe("actionErrorMessage", () => {
  it("tells people on a stale page to reload", () => {
    const error = new Error('Server Action "abc" was not found on the server.');
    assert.equal(actionErrorMessage(error), STALE_MESSAGE);
  });

  it("tells people who are offline to check their connection", () => {
    assert.equal(actionErrorMessage(new TypeError("Failed to fetch")), OFFLINE_MESSAGE);
  });

  it("uses the default fallback for unknown errors", () => {
    assert.equal(actionErrorMessage(new Error("Database exploded")), DEFAULT_FALLBACK);
  });

  it("uses the fallback argument for unknown errors", () => {
    assert.equal(actionErrorMessage(new Error("Database exploded"), "Could not save your answer."), "Could not save your answer.");
  });

  it("ignores the fallback argument for stale and offline errors", () => {
    assert.equal(actionErrorMessage(new TypeError("Load failed"), "Custom"), OFFLINE_MESSAGE);
    assert.equal(actionErrorMessage(new Error("Failed to find Server Action"), "Custom"), STALE_MESSAGE);
  });

  it("returns the fallback for null and undefined without throwing", () => {
    assert.equal(actionErrorMessage(null), DEFAULT_FALLBACK);
    assert.equal(actionErrorMessage(undefined, "Custom"), "Custom");
  });
});
