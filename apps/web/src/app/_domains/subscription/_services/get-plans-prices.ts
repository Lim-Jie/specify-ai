import { SUBSCRIPTION_PLANS } from "@/server/auth/config/subscription-plans";
import { getStripeApi } from "@/server/stripe";
import { isCloud } from "@/utils/environment/env";
import type Stripe from "stripe";

// Anyone can ask for the prices, so one answer of Stripe serves every caller
// for a while.
const PRICE_TTL_MS = 10 * 60 * 1000;
const keptPrices = new Map<
  string,
  { price: Promise<Stripe.Price>; expiresAt: number }
>();

function retrievePrice(priceId: string) {
  const kept = keptPrices.get(priceId);
  if (kept && kept.expiresAt > Date.now()) return kept.price;

  const price = getStripeApi().prices.retrieve(priceId);
  keptPrices.set(priceId, { price, expiresAt: Date.now() + PRICE_TTL_MS });
  price.catch(() => keptPrices.delete(priceId));
  return price;
}

export async function getPlansPrices({ planNames }: { planNames: string[] }) {
  const pricesMap: Record<
    string,
    { monthly: Stripe.Price | null; annual: Stripe.Price | null }
  > = {};

  if (!isCloud()) return pricesMap;

  for (const planName of planNames) {
    const plan = SUBSCRIPTION_PLANS.find((p) => p.name === planName);

    if (!plan || !plan.priceId) {
      pricesMap[planName] = { monthly: null, annual: null };
      continue;
    }

    try {
      const monthlyPrice = await retrievePrice(plan.priceId);
      const annualPrice = plan.annualDiscountPriceId
        ? await retrievePrice(plan.annualDiscountPriceId)
        : null;

      pricesMap[planName] = {
        monthly: monthlyPrice,
        annual: annualPrice,
      };
    } catch (error) {
      // One unreachable price must not blank the whole pricing table, so the
      // plan is reported as priceless and the others keep loading.
      console.error(`Failed to fetch Stripe price for ${planName}:`, error);
      pricesMap[planName] = { monthly: null, annual: null };
    }
  }

  return pricesMap;
}

export type GetPlansPricesOutput = Awaited<ReturnType<typeof getPlansPrices>>;
