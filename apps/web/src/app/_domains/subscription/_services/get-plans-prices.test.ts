import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GetPlansPricesSchema } from "./get-plans-prices.schema";

const { retrieve } = vi.hoisted(() => {
  process.env.PRO_MONTHLY_PRICE_ID = "price_month";
  process.env.PRO_YEARLY_PRICE_ID = "price_year";
  return { retrieve: vi.fn<(id: string) => Promise<{ id: string }>>() };
});

vi.mock("@/server/stripe", () => ({
  getStripeApi: () => ({ prices: { retrieve } }),
}));

const PRO_PRICES = {
  pro: { monthly: { id: "price_month" }, annual: { id: "price_year" } },
};

describe("getPlansPrices", () => {
  // A fresh module each time: the prices are kept in it between two calls.
  async function loadService() {
    vi.resetModules();
    return (await import("./get-plans-prices")).getPlansPrices;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("NEXT_PUBLIC_IS_CLOUD", "true");
    retrieve.mockReset().mockImplementation(async (id) => ({ id }));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("asks Stripe once for each price, however many callers want it", async () => {
    const getPlansPrices = await loadService();

    const answers = await Promise.all(
      Array.from({ length: 100 }, () => getPlansPrices({ planNames: ["pro"] })),
    );

    expect(answers.at(-1)).toEqual(PRO_PRICES);
    expect(retrieve).toHaveBeenCalledTimes(2);
  });

  it("asks again once the prices may have changed", async () => {
    const getPlansPrices = await loadService();

    await getPlansPrices({ planNames: ["pro"] });
    vi.advanceTimersByTime(60 * 60 * 1000);
    await getPlansPrices({ planNames: ["pro"] });

    expect(retrieve).toHaveBeenCalledTimes(4);
  });

  it("asks again after a failure, which leaves the plan without a price", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const getPlansPrices = await loadService();
    retrieve.mockRejectedValueOnce(new Error("Stripe is unreachable"));

    await expect(getPlansPrices({ planNames: ["pro"] })).resolves.toEqual({
      pro: { monthly: null, annual: null },
    });
    await expect(getPlansPrices({ planNames: ["pro"] })).resolves.toEqual(
      PRO_PRICES,
    );
  });

  it("takes no more names than there are plans", () => {
    const planNames = ["free", "pro", "agency"];

    expect(GetPlansPricesSchema.safeParse({ planNames }).success).toBe(true);
    expect(
      GetPlansPricesSchema.safeParse({ planNames: [...planNames, "pro"] })
        .success,
    ).toBe(false);
  });
});
