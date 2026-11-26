import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(50),
  type: z.enum(["income", "expense"]),
  icon: z.string().trim().min(1).max(30).default("tag"),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Valid hex color required").default("#10B981"),
});

export const accountSchema = z.object({
  name: z.string().trim().min(1, "Account name is required").max(50),
  type: z.enum(["cash", "wallet", "bank", "mobile_wallet", "card", "other"]),
  bank_name: z.string().trim().max(60).optional().nullable(),
  last4: z.string().trim().max(4).optional().nullable(),
  opening_balance: z.coerce.number().min(-999999999.99).max(999999999.99).default(0),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#10B981"),
  icon: z.string().trim().min(1).max(30).default("wallet"),
});

export const transferSchema = z
  .object({
    from_account_id: z.string().uuid("Select source account"),
    to_account_id: z.string().uuid("Select destination account"),
    amount: z.coerce
      .number()
      .positive("Amount must be greater than 0")
      .max(999999999.99),
    fee: z.coerce.number().min(0, "Fee cannot be negative").max(9999999.99).default(0),
    transfer_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date is required"),
    note: z.string().trim().max(300).optional().nullable(),
  })
  .refine((d) => d.from_account_id !== d.to_account_id, {
    message: "Source and destination accounts must be different",
    path: ["to_account_id"],
  });

export const reconcileSchema = z.object({
  account_id: z.string().uuid("Invalid account"),
  actual_balance: z.coerce.number().min(-999999999.99).max(999999999.99),
  note: z.string().trim().max(300).optional().nullable(),
});

export const userSettingsSchema = z.object({
  default_expense_account_id: z.string().uuid().nullable(),
  default_income_account_id: z.string().uuid().nullable(),
  default_reload_account_id: z.string().uuid().nullable(),
  default_repayment_account_id: z.string().uuid().nullable(),
  default_transfer_to_account_id: z.string().uuid().nullable(),
});

export const transactionSchema = z.object({
  id: z.string().uuid().optional(),
  type: z.enum(["income", "expense"]),
  amount: z.coerce
    .number()
    .positive("Amount must be greater than 0")
    .max(999999999.99, "Amount is too large"),
  category_id: z.string().uuid("Select a category").nullable().or(z.literal("")),
  account_id: z.string().uuid("Select an account"),
  txn_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date is required"),
  payment_method: z.enum(["cash", "bank", "ez_cash", "mcash", "card", "other"]),
  note: z.string().trim().max(300).optional().nullable(),
  reason: z.string().trim().max(120, "Max 120 characters").optional().nullable(),
  necessity: z.enum(["need", "want", "investment"]).optional().nullable(),
  purpose: z.string().trim().max(40, "Max 40 characters").optional().nullable(),
  receipt_path: z.string().trim().max(300).optional().nullable(),
});

export const personSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  phone: z.string().trim().max(25).optional().nullable(),
  network: z.enum(["dialog", "mobitel", "airtel", "hutch", "other"]),
  note: z.string().trim().max(300).optional().nullable(),
});

export const creditSchema = z
  .object({
    person_id: z.string().uuid("Select a person"),
    account_id: z.string().uuid("Select an account"),
    amount: z.coerce
      .number()
      .positive("Amount must be greater than 0")
      .max(999999999.99, "Amount is too large"),
    credit_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date is required"),
    kind: z.enum(["reload", "data_package", "cash_loan", "bill_payment", "other"]),
    custom_kind: z.string().trim().max(40, "Max 40 characters").optional().nullable(),
    network: z
      .enum(["dialog", "mobitel", "airtel", "hutch", "other"])
      .optional()
      .nullable(),
    custom_network: z.string().trim().max(40, "Max 40 characters").optional().nullable(),
    due_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .nullable()
      .or(z.literal("")),
    note: z.string().trim().max(300).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.kind === "other" && (!data.custom_kind || data.custom_kind.trim().length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please specify the type",
        path: ["custom_kind"],
      });
    }
    const needsNetwork = data.kind === "reload" || data.kind === "data_package";
    if (
      needsNetwork &&
      data.network === "other" &&
      (!data.custom_network || data.custom_network.trim().length === 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please specify the network",
        path: ["custom_network"],
      });
    }
  });

export const repaymentSchema = z.object({
  person_id: z.string().uuid("Select a person"),
  account_id: z.string().uuid("Select an account"),
  amount: z.coerce
    .number()
    .positive("Amount must be greater than 0")
    .max(999999999.99, "Amount is too large"),
  paid_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date is required"),
  method: z.enum(["cash", "bank", "ez_cash", "mcash", "card", "other"]),
  note: z.string().trim().max(300).optional().nullable(),
});
