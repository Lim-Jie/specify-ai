export const FREE_DELIVERY_FROM = 250;

export const DELIVERY_OPTIONS = [
  {
    id: "klang-valley",
    name: "Klang Valley",
    detail: "2 to 3 working days. Free over RM 250.",
    fee: 12,
  },
  {
    id: "peninsular",
    name: "Rest of Peninsular Malaysia",
    detail: "3 to 5 working days.",
    fee: 18,
  },
  {
    id: "east",
    name: "Sabah, Sarawak and Labuan",
    detail: "5 to 8 working days.",
    fee: 32,
  },
  {
    id: "collect",
    name: "Collect from the studio",
    detail: "Shah Alam, Thursday to Sunday, 10 am to 5 pm.",
    fee: 0,
  },
] as const;

export type DeliveryId = (typeof DELIVERY_OPTIONS)[number]["id"];

export function deliveryFee(id: DeliveryId, subtotal: number) {
  if (id === "klang-valley" && subtotal >= FREE_DELIVERY_FROM) return 0;
  return DELIVERY_OPTIONS.find((option) => option.id === id)?.fee ?? 0;
}
