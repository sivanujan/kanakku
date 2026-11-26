export type CategoryType = "income" | "expense";

export type PaymentMethod =
  | "cash"
  | "bank"
  | "ez_cash"
  | "mcash"
  | "card"
  | "other";

export type NetworkType =
  | "dialog"
  | "mobitel"
  | "airtel"
  | "hutch"
  | "other";

export type CreditKind =
  | "reload"
  | "data_package"
  | "cash_loan"
  | "bill_payment"
  | "other";

export type NecessityType = "need" | "want" | "investment";

export type AccountType =
  | "cash"
  | "wallet"
  | "bank"
  | "mobile_wallet"
  | "card"
  | "other";

export interface AccountRow {
  id: string;
  user_id: string;
  name: string;
  type: AccountType;
  bank_name: string | null;
  last4: string | null;
  opening_balance: number;
  color: string;
  icon: string;
  is_archived: boolean;
  is_default: boolean;
  sort_order: number;
  created_at: string;
}

export interface AccountBalanceRow {
  account_id: string;
  user_id: string;
  name: string;
  type: AccountType;
  bank_name: string | null;
  last4: string | null;
  opening_balance: number;
  color: string;
  icon: string;
  is_archived: boolean;
  is_default: boolean;
  sort_order: number;
  created_at: string;
  current_balance: number;
  month_in: number;
  month_out: number;
  receivable: number;
}

export interface UserSettingsRow {
  user_id: string;
  default_expense_account_id: string | null;
  default_income_account_id: string | null;
  default_reload_account_id: string | null;
  default_repayment_account_id: string | null;
  default_transfer_to_account_id: string | null;
  updated_at: string;
}

export interface TransferRow {
  id: string;
  user_id: string;
  from_account_id: string;
  to_account_id: string;
  amount: number;
  fee: number;
  transfer_date: string;
  note: string | null;
  created_at: string;
}

export interface TransferWithAccounts extends TransferRow {
  from_account: Pick<AccountRow, "id" | "name" | "type" | "color"> | null;
  to_account: Pick<AccountRow, "id" | "name" | "type" | "color"> | null;
}

export interface CategoryRow {
  id: string;
  user_id: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  created_at: string;
}

export interface TransactionRow {
  id: string;
  user_id: string;
  type: CategoryType;
  amount: number;
  category_id: string | null;
  account_id: string;
  txn_date: string;
  note: string | null;
  reason: string | null;
  necessity: NecessityType | null;
  purpose: string | null;
  receipt_path: string | null;
  payment_method: PaymentMethod;
  created_at: string;
}

export interface TransactionWithCategory extends TransactionRow {
  categories: Pick<CategoryRow, "id" | "name" | "type" | "icon" | "color"> | null;
  accounts?: Pick<AccountRow, "id" | "name" | "type" | "color"> | null;
}

export interface PersonRow {
  id: string;
  user_id: string;
  name: string;
  phone: string | null;
  network: NetworkType;
  note: string | null;
  is_archived: boolean;
  created_at: string;
}

export interface CreditRow {
  id: string;
  user_id: string;
  person_id: string;
  account_id: string;
  amount: number;
  credit_date: string;
  kind: CreditKind;
  custom_kind: string | null;
  network: NetworkType | null;
  custom_network: string | null;
  note: string | null;
  due_date: string | null;
  created_at: string;
}

export interface RepaymentRow {
  id: string;
  user_id: string;
  person_id: string;
  account_id: string;
  amount: number;
  paid_date: string;
  method: PaymentMethod;
  note: string | null;
  created_at: string;
}

export interface PersonBalanceRow {
  person_id: string;
  user_id: string;
  name: string;
  phone: string | null;
  network: NetworkType;
  note: string | null;
  is_archived: boolean;
  total_given: number;
  total_repaid: number;
  outstanding: number;
  last_activity: string | null;
}
