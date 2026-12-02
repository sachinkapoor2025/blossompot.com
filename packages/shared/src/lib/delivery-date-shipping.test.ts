import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  earliestOpenScheduleDeliveryDate,
  quoteCartDeliveryDateShipping,
} from "./delivery-date-shipping";

/** Monday 23 Nov 2026, afternoon in America/New_York. */
const MONDAY = new Date("2026-11-23T18:00:00Z");

describe("quoteCartDeliveryDateShipping", () => {
  it("prices each product from how soon the selected date is", () => {
    const quote = (deliveryDate: string, quantity = 1) =>
      quoteCartDeliveryDateShipping({
        items: [{ quantity }],
        deliveryDate,
        currency: "USD",
        usdInrRate: 96,
        now: MONDAY,
      });

    assert.equal(quote("2026-11-23").deliveryDate, "2026-11-24");
    assert.equal(quote("2026-11-23").tier, "next_day");
    assert.equal(quote("2026-11-23").totalCharge, 18);
    assert.equal(quote("2026-11-24").tier, "next_day");
    assert.equal(quote("2026-11-24").totalCharge, 18);
    assert.equal(quote("2026-11-25").tier, "within_3_days");
    assert.equal(quote("2026-11-25").totalCharge, 16);
    assert.equal(quote("2026-11-26").totalCharge, 16);
    assert.equal(quote("2026-11-27").tier, "within_5_days");
    assert.equal(quote("2026-11-27").totalCharge, 0);
    assert.equal(quote("2026-11-30").tier, "later");
    assert.equal(quote("2026-11-30").totalCharge, 0);
    assert.equal(quote("2026-12-01").tier, "later");
    assert.equal(quote("2026-12-01").totalCharge, 0);
  });

  it("adds the same fee to every unit", () => {
    const quote = quoteCartDeliveryDateShipping({
      items: [
        { quantity: 1 },
        { quantity: 2 },
      ],
      deliveryDate: "2026-11-24",
      currency: "USD",
      usdInrRate: 96,
      now: MONDAY,
    });
    assert.equal(quote.perUnitUsd, 18);
    assert.equal(quote.totalCharge, 54);
  });

  it("uses the next open weekday when no date is selected", () => {
    const friday = new Date("2026-11-27T18:00:00Z");
    assert.equal(earliestOpenScheduleDeliveryDate(friday), "2026-11-30");
    const nextOpen = quoteCartDeliveryDateShipping({
      items: [{ quantity: 1 }],
      deliveryDate: "",
      currency: "USD",
      usdInrRate: 96,
      now: friday,
    });
    assert.equal(nextOpen.deliveryDate, "2026-11-30");
    assert.equal(nextOpen.tier, "next_day");
    assert.equal(nextOpen.totalCharge, 18);

    const saturday = new Date("2026-11-28T18:00:00Z");
    assert.equal(earliestOpenScheduleDeliveryDate(saturday), "2026-11-30");
  });

  it("still offers within 5 days when those calendar days are a weekend", () => {
    const tuesday = new Date("2026-12-01T18:00:00Z");
    const quote = (deliveryDate: string) =>
      quoteCartDeliveryDateShipping({
        items: [{ quantity: 1 }],
        deliveryDate,
        currency: "USD",
        usdInrRate: 96,
        now: tuesday,
      });

    assert.equal(quote("2026-12-01").deliveryDate, "2026-12-02");
    assert.equal(quote("2026-12-02").tier, "next_day");
    assert.equal(quote("2026-12-03").tier, "within_3_days");
    assert.equal(quote("2026-12-04").tier, "within_3_days");
    assert.equal(quote("2026-12-07").tier, "within_5_days");
    assert.equal(quote("2026-12-07").totalCharge, 0);
  });

  it("prices a weekday inside five calendar days as within 5 days", () => {
    const wednesday = new Date("2026-12-02T18:00:00Z");
    const quote = (deliveryDate: string) =>
      quoteCartDeliveryDateShipping({
        items: [{ quantity: 1 }],
        deliveryDate,
        currency: "USD",
        usdInrRate: 96,
        now: wednesday,
      });

    assert.equal(quote("2026-12-02").deliveryDate, "2026-12-03");
    assert.equal(quote("2026-12-03").tier, "next_day");
    assert.equal(quote("2026-12-03").totalCharge, 18);
    assert.equal(quote("2026-12-04").tier, "within_3_days");
    assert.equal(quote("2026-12-04").totalCharge, 16);
    assert.equal(quote("2026-12-07").tier, "within_5_days");
    assert.equal(quote("2026-12-07").totalCharge, 0);
  });
});
