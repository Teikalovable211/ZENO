import { supabase } from "@/lib/supabase";
import type { DriverEarnings, Wallet, WalletTransaction } from "@/types/wallet";

export async function fetchWallet(userId: string): Promise<Wallet | null> {
  const { data, error } = await supabase.rpc("ensure_wallet", { p_user_id: userId });
  if (error) {
    const { data: row } = await supabase
      .from("wallets")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    return row as Wallet | null;
  }
  return data as Wallet;
}

export function spendableBalance(wallet: Wallet): number {
  return Number(wallet.available_balance) + Number(wallet.prepaid_balance);
}

export async function setDriverOnline(
  driverId: string,
  isOnline: boolean
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc("set_driver_online", {
    p_driver_id: driverId,
    p_is_online: isOnline,
  });
  return { error: error?.message ?? null };
}

export async function topUpWallet(
  userId: string,
  amount: number,
  target: "available" | "prepaid" = "available"
): Promise<{ wallet: Wallet | null; error: string | null }> {
  const { data, error } = await supabase.rpc("top_up_wallet", {
    p_user_id: userId,
    p_amount: amount,
    p_target: target,
  });
  if (error) return { wallet: null, error: error.message };
  return { wallet: data as Wallet, error: null };
}

export async function fetchDriverEarnings(driverId: string): Promise<DriverEarnings> {
  const { data, error } = await supabase.rpc("get_driver_earnings", {
    p_driver_id: driverId,
  });
  if (error) {
    return { m_selen_total: 0, cash_total: 0, today_total: 0, pending_settlements: 0 };
  }
  return data as DriverEarnings;
}

export async function fetchRecentTransactions(
  userId: string,
  limit = 10
): Promise<WalletTransaction[]> {
  const { data } = await supabase
    .from("wallet_transactions")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  return (data ?? []) as WalletTransaction[];
}

export function subscribeToWallet(userId: string, onUpdate: (wallet: Wallet | null) => void) {
  const channel = supabase
    .channel(`wallet-${userId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "wallets",
        filter: `user_id=eq.${userId}`,
      },
      async () => {
        onUpdate(await fetchWallet(userId));
      }
    )
    .subscribe(async () => {
      onUpdate(await fetchWallet(userId));
    });

  return () => supabase.removeChannel(channel);
}
