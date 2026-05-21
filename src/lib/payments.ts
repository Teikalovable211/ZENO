import { supabase } from "@/lib/supabase";
import type { PaymentClaimResult, PaymentSettings, IncomingPaymentResult } from "@/types/payment";

export async function fetchPaymentSettings(): Promise<PaymentSettings> {
  const { data, error } = await supabase.rpc("get_payment_settings");

  if (error || !data) {
    return {
      zeno_mselen_number: "7420001",
      payment_receiver_name: "ZENO Payments",
      payment_window_minutes: 15,
    };
  }

  return data as PaymentSettings;
}

export async function submitPaymentClaim(
  tripUuid: string,
  passengerId: string,
  options?: {
    payerPhone?: string;
    isThirdParty?: boolean;
    screenshotUrl?: string;
  }
): Promise<PaymentClaimResult> {
  const { data, error } = await supabase.rpc("submit_payment_claim", {
    p_trip_uuid: tripUuid,
    p_passenger_id: passengerId,
    p_payer_phone: options?.payerPhone ?? null,
    p_is_third_party: options?.isThirdParty ?? false,
    p_screenshot_url: options?.screenshotUrl ?? null,
  });

  if (error) return { success: false, error: error.message };
  return data as PaymentClaimResult;
}

/** Ops / pilot: record payment to centralized ZENO M-Selen account and auto-reconcile */
export async function recordIncomingPayment(
  amount: number,
  tripReference?: string,
  payerPhone?: string
): Promise<IncomingPaymentResult> {
  const { data, error } = await supabase.rpc("record_incoming_payment", {
    p_amount: amount,
    p_trip_reference: tripReference ?? null,
    p_payer_phone: payerPhone ?? null,
    p_payer_name: null,
    p_mselen_transaction_id: null,
  });

  if (error) return { success: false, error: error.message };
  return data as IncomingPaymentResult;
}

export async function markCashPayment(
  tripUuid: string,
  driverId: string
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc("mark_cash_payment", {
    p_trip_uuid: tripUuid,
    p_driver_id: driverId,
  });
  return { error: error?.message ?? null };
}

export function formatMselenNumber(number: string): string {
  const digits = number.replace(/\D/g, "");
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 3)} ${digits.slice(3)}`;
}
