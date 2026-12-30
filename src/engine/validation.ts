import { z } from "zod";
const amount = z.number().int().nonnegative(),
  day = z.number().int().min(1).max(31),
  date = z.iso.date(),
  month = z.string().regex(/^(?:19|20|21)\d{2}-(0[1-9]|1[0-2])$/);
const id = z.string().min(1),
  named = { id, name: z.string(), amount };
const entry = z.looseObject({
  ...named,
  amount: amount.positive(),
  kind: z.enum([
    "Expense",
    "Income",
    "Savings",
    "Investment",
    "Received",
    "Repayment",
    "Refund",
    "Transfer",
    "Borrowed",
  ]),
  time: z.iso.datetime({ local: true }),
  method: z.string(),
  ref: z.string(),
  notes: z.string(),
  merchant: z.string(),
  account: id.optional(),
  destination: id.optional(),
  tags: z.string().optional(),
});
const plan = z.looseObject({
  ...named,
  repeat: z.boolean(),
  fixed: z.boolean(),
  essential: z.boolean(),
  min: amount,
  paid: z.array(month),
  start: month,
  due: date,
  overrides: z.record(month, amount),
});
const fund = z.looseObject({
  ...named,
  start: month,
  initial: amount,
  monthly: amount,
  due: date,
  interest: amount.optional(),
  type: z.enum(["Debt", "Goal", "Receivable"]),
});
const budget = {
  income: amount,
  payday: day,
  target: amount,
  sip: amount,
  plans: z.array(plan),
  funds: z.array(fund),
  sources: z.array(z.object({ name: z.string(), amount })).optional(),
  arrears: z.record(id, amount).optional(),
};
export const backup = z
  .looseObject({
    ...budget,
    opening: z.number().int(),
    name: z.string().optional(),
    dark: z.boolean(),
    setup: z.boolean(),
    demo: z.literal(false).optional(),
    start: month,
    active: month.optional(),
    tx: z.array(entry),
    templates: z.array(entry),
    currency: z.enum(["INR", "USD", "EUR", "GBP", "AUD", "CAD"]).optional(),
    accounts: z
      .array(
        z.object({ ...named, amount: z.number().int(), saving: z.boolean() }),
      )
      .optional(),
    wish: z
      .array(
        z.looseObject({
          ...named,
          ref: z.string(),
          reason: z.string(),
          until: z.number(),
          planned: z.boolean(),
        }),
      )
      .optional(),
    archives: z
      .record(month, z.looseObject({ ...budget, from: date, to: date }))
      .optional(),
  })
  .refine((d) => new Set(d.tx.map((t) => t.id)).size === d.tx.length);
