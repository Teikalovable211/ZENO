export type PaymentStatus =
  | "unpaid"
  | "awaiting_review"
  | "paid"
  | "expired"
  | "disputed";

export type ReconciliationConfidence = "high" | "medium" | "low";

export type PaymentSettings = {
  zeno_mselen_number: string;
  payment_receiver_name: string;
  payment_window_minutes: number;
};

export type PaymentClaimResult = {
  success?: boolean;
  already_paid?: boolean;
  pending?: boolean;
  awaiting_review?: boolean;
  review?: boolean;
  confidence?: ReconciliationConfidence;
  trip_id?: string;
  trip_uuid?: string;
  message?: string;
  claim_id?: string;
  error?: string;
};

export type IncomingPaymentResult = PaymentClaimResult & {
  incoming_payment_id?: string;
};
