export const DONATION_AMOUNTS = [100, 200, 300, 500] as const;
export const SUPPORT_PAYMENT_NUMBER = "01647089257";

export function parseCustomDonationAmount(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;

  const amount = Number(trimmed);
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

export function formatDonationAmount(amount: number): string {
  return `৳${amount.toLocaleString("en-US")}`;
}