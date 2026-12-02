import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  GIFT_MESSAGE_LIBRARY,
  giftMessageChoice,
  pickGiftMessages,
} from "./gift-messages";

describe("checkout gift messages", () => {
  it("shows every message when the library has seven", () => {
    const picked = pickGiftMessages(GIFT_MESSAGE_LIBRARY, 7, () => 0);
    assert.equal(picked.length, 7);
    assert.deepEqual(new Set(picked), new Set(GIFT_MESSAGE_LIBRARY));
  });

  it("picks seven unique messages from a larger library", () => {
    const library = [...GIFT_MESSAGE_LIBRARY, "An eighth note for a future occasion.", "A ninth note."];
    const picked = pickGiftMessages(library, 7, () => 0.99);
    assert.equal(picked.length, 7);
    assert.equal(new Set(picked).size, 7);
    for (const message of picked) assert.ok(library.includes(message));
  });

  it("drops blank and duplicate library lines", () => {
    const picked = pickGiftMessages(["Hello there friend", "Hello there friend", "  ", "Second unique note"]);
    assert.deepEqual(picked, ["Hello there friend", "Second unique note"]);
  });

  it("keeps the same seven while random stays fixed", () => {
    const first = pickGiftMessages(GIFT_MESSAGE_LIBRARY, 7, () => 0.2);
    const second = pickGiftMessages(GIFT_MESSAGE_LIBRARY, 7, () => 0.2);
    assert.deepEqual(first, second);
  });

  it("does not select a card for an empty note", () => {
    assert.equal(giftMessageChoice("   ", GIFT_MESSAGE_LIBRARY), "unset");
  });

  it("selects the matching suggestion", () => {
    assert.equal(giftMessageChoice(GIFT_MESSAGE_LIBRARY[2], GIFT_MESSAGE_LIBRARY), 2);
  });

  it("treats a note outside the visible list as custom", () => {
    assert.equal(giftMessageChoice("A personal note from me.", GIFT_MESSAGE_LIBRARY), "custom");
  });
});
