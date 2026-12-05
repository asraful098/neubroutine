import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Copy, Heart, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InfoPageLayout } from "@/components/InfoPageLayout";
import { DONATION_AMOUNTS, SUPPORT_PAYMENT_NUMBER, formatDonationAmount, parseCustomDonationAmount } from "@/lib/donation";

export const Route = createFileRoute("/buy-me-a-coffee")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Buy Me a Coffee — Support NEUB Smart Routine" },
      { name: "description", content: "Support the voluntary, manual development and maintenance of NEUB Smart Routine." },
      { property: "og:title", content: "Support NEUB Smart Routine" },
      { property: "og:description", content: "Voluntary contributions support the continued development and maintenance of this student project." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://neubroutine.lovable.app/buy-me-a-coffee" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://neubroutine.lovable.app/buy-me-a-coffee" }],
  }),
  component: SupportPage,
});

type PaymentMethod = "bkash" | "nagad";

function SupportPage() {
  const [selectedAmount, setSelectedAmount] = useState<number | "custom" | null>(null);
  const [customAmount, setCustomAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [copied, setCopied] = useState(false);
  const amount = selectedAmount === "custom" ? parseCustomDonationAmount(customAmount) : selectedAmount;
  const customInvalid = selectedAmount === "custom" && amount === null;

  function chooseAmount(choice: number | "custom") {
    setSelectedAmount(choice);
    setPaymentMethod(null);
    setCopied(false);
  }

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(SUPPORT_PAYMENT_NUMBER);
      setCopied(true);
    } catch {
      toast.error("Could not copy the number. You can select and copy it manually.");
    }
  }

  return (
    <InfoPageLayout>
      <div className="mx-auto max-w-4xl space-y-10">
        <header className="overflow-hidden rounded-xl bg-hero px-6 py-9 text-navy-foreground shadow-card sm:px-9 sm:py-12">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-cyan text-navy"><Heart className="h-5 w-5" aria-hidden="true" /></span>
          <h1 className="mt-5 text-3xl font-semibold sm:text-4xl">Buy Me a Coffee</h1>
          <p className="mt-4 max-w-3xl leading-7 text-navy-foreground/80">If you find NEUB Smart Routine helpful, you can support its continued development with a voluntary contribution. Every contribution helps me improve and maintain this platform for students.</p>
        </header>

        <section>
          <h2 className="text-xl font-semibold">Why your support is appreciated</h2>
          <p className="mt-2 max-w-3xl leading-7 text-muted-foreground">Contributions are intended to support website maintenance and hosting, new features, performance and reliability improvements, ongoing platform maintenance, and future academic tools for students.</p>
          <p className="mt-3 text-sm font-medium text-muted-foreground">Contributions are completely voluntary. You can use the platform without donating.</p>
        </section>

        <section aria-labelledby="amount-heading" className="space-y-4">
          <div>
            <h2 id="amount-heading" className="text-xl font-semibold">Choose a contribution amount</h2>
            <p className="mt-1 text-sm text-muted-foreground">Select an amount before choosing a payment method.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {DONATION_AMOUNTS.map((preset) => {
              const isSelected = selectedAmount === preset;
              return (
                <Button key={preset} type="button" variant={isSelected ? "default" : "outline"} aria-pressed={isSelected} onClick={() => chooseAmount(preset)} className="h-20 flex-col gap-1">
                  <span className="text-lg font-semibold">{formatDonationAmount(preset)}</span>
                  <span className={isSelected ? "text-xs text-primary-foreground/80" : "text-xs text-muted-foreground"}>Contribution</span>
                </Button>
              );
            })}
            <Button type="button" variant={selectedAmount === "custom" ? "default" : "outline"} aria-pressed={selectedAmount === "custom"} onClick={() => chooseAmount("custom")} className="h-20 flex-col gap-1 sm:col-span-1">
              <span className="text-base font-semibold">Custom Amount</span>
              <span className={selectedAmount === "custom" ? "text-xs text-primary-foreground/80" : "text-xs text-muted-foreground"}>In BDT</span>
            </Button>
          </div>
          {selectedAmount === "custom" && (
            <div className="max-w-xs space-y-2">
              <Label htmlFor="custom-donation">Custom amount (৳)</Label>
              <Input id="custom-donation" type="number" min="1" step="1" inputMode="numeric" value={customAmount} onChange={(event) => { setCustomAmount(event.target.value); setCopied(false); }} aria-invalid={customInvalid} aria-describedby="custom-donation-help" placeholder="Enter a whole amount" />
              <p id="custom-donation-help" className={`text-sm ${customInvalid ? "text-destructive" : "text-muted-foreground"}`} aria-live="polite">
                {customInvalid ? "Enter a whole amount greater than zero." : "Enter a positive whole-number amount in BDT."}
              </p>
            </div>
          )}
        </section>

        <section aria-labelledby="method-heading" className="space-y-4">
          <div>
            <h2 id="method-heading" className="text-xl font-semibold">Choose a payment method</h2>
            <p className="mt-1 text-sm text-muted-foreground">Manual Send Money only. Choose an amount first.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              { id: "bkash", name: "bKash" },
              { id: "nagad", name: "Nagad" },
            ] as const).map((method) => {
              const isSelected = paymentMethod === method.id;
              return (
                <Button key={method.id} type="button" variant="outline" disabled={amount === null} aria-pressed={isSelected} onClick={() => { setPaymentMethod(method.id); setCopied(false); }} className={`h-auto min-h-20 justify-start gap-4 px-5 py-4 text-left ${isSelected ? "border-primary bg-accent text-accent-foreground" : ""}`}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"><Wallet className="h-5 w-5" aria-hidden="true" /></span>
                  <span><span className="block font-semibold">{method.name}</span><span className="mt-1 block text-xs text-muted-foreground">Send Money</span></span>
                </Button>
              );
            })}
          </div>
          {amount === null && <p className="text-sm text-muted-foreground" role="status">Choose a valid amount to continue.</p>}
        </section>

        {paymentMethod && amount !== null && (
          <section aria-labelledby="payment-details-heading" className="rounded-xl border bg-card p-5 shadow-card sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-primary">Manual payment details</p>
                <h2 id="payment-details-heading" className="mt-1 text-xl font-semibold">{paymentMethod === "bkash" ? "bKash" : "Nagad"} · Send Money</h2>
              </div>
              <p className="inline-flex w-fit items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm font-semibold"><Wallet className="h-4 w-4 text-primary" aria-hidden="true" />{formatDonationAmount(amount)}</p>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <code className="select-all rounded-lg border bg-background px-4 py-3 text-lg font-semibold tabular-nums" aria-label="Payment number">{SUPPORT_PAYMENT_NUMBER}</code>
              <Button type="button" variant="outline" onClick={copyNumber}>
                {copied ? <Check className="mr-2 h-4 w-4" aria-hidden="true" /> : <Copy className="mr-2 h-4 w-4" aria-hidden="true" />}
                {copied ? "Copied" : "Copy Number"}
              </Button>
            </div>
            {copied && <p className="mt-3 text-sm font-medium text-success-foreground" role="status">Payment number copied. Complete the transfer in your official app.</p>}
            <ol className="mt-5 list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
              <li>Open the official {paymentMethod === "bkash" ? "bKash" : "Nagad"} application and choose Send Money.</li>
              <li>Enter the displayed number and send your chosen contribution amount.</li>
              <li>Complete the transfer inside that official application. You may optionally email the developer with a transaction reference.</li>
            </ol>
            <p className="mt-4 border-t pt-4 text-sm font-medium">This page does not process or automatically verify payments. Never share your PIN, OTP, password, or other payment credentials here.</p>
          </section>
        )}

        <p className="border-t pt-5 text-sm leading-6 text-muted-foreground">Any contribution is voluntary and supports continued development and maintenance of NEUB Smart Routine. No payment is required to use the platform.</p>
      </div>
    </InfoPageLayout>
  );
}