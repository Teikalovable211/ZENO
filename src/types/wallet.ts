export type Wallet = {
  user_id: string;
  available_balance: number;
  pending_balance: number;
  frozen_balance: number;
  prepaid_balance: number;
  updated_at: string;
};

export type WalletTransaction = {
  id: string;
  user_id: string;
  trip_id: string | null;
  txn_type: string;
  amount: number;
  payment_method: string | null;
  description: string | null;
  created_at: string;
};

export type DriverEarnings = {
  m_selen_total: number;
  cash_total: number;
  today_total: number;
  pending_settlements: number;
};
