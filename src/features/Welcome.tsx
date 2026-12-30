import { useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Sun,
  Moon,
  LockKeyhole,
  WifiOff,
  UserRoundCheck,
  Play,
  Plus,
  X,
  Check as Tick,
} from "lucide-react";
import { LazyMotion, m, domAnimation, MotionConfig } from "motion/react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  fresh,
  seed,
  uid,
  cycle,
  today,
  date,
  money,
  display,
  expectedIncome,
  type Plan,
  type Data,
  type Fund,
} from "../model";
import { Amount, Pick, Field, Check, Line } from "../ui";
import { planning, applyCuts } from "../engine/optimizer";
import { setCycle } from "../engine/rollover";
import { Brand } from "./Landing";
const steps = [
  "About you",
  "Income",
  "Savings",
  "Monthly commitments",
  "One-time plans",
  "Your plan",
];
export default function Wizard({
  initial,
  finish,
  back,
}: {
  initial?: Data;
  finish: (x: Data) => void;
  back?: () => void;
}) {
  const [step, to] = useState(initial ? 1 : 0),
    [v, set] = useState(initial || fresh),
    [kind, choose] = useState("Expense"),
    [category, label] = useState(""),
    [n, amount] = useState(0),
    [due, when] = useState(today()),
    [monthly, installment] = useState(0),
    [essential, protect] = useState(false),
    [fixed, fix] = useState(false),
    [percentage, toggle] = useState(v.percent !== undefined);
  const { register, handleSubmit, getValues } = useForm<{ name: string }>({
    defaultValues: { name: v.name },
  });
  const patch = (p: Partial<Data>) => set({ ...v, ...p });
  display(v.currency);
  const month = v.active || v.start;
  const target = percentage
    ? Math.round((expectedIncome(v) * (v.percent || 0)) / 100)
    : v.target;
  const draft = { ...v, target };
  function add() {
    if (!category.trim() || n <= 0 || !Number.isSafeInteger(n) || !due)
      return alert("Enter a name, positive amount and date.");
    if (step === 5 && cycle(due, v.payday) < month)
      return alert("Choose a date in this cycle or later.");
    const base = {
      name: category.trim(),
      id: uid(),
      amount: n,
      due,
      start: month,
    };
    if (step === 2)
      patch({ sources: [...(v.sources || []), { name: category, amount: n }] });
    else if (step === 4 || kind === "Expense") {
      const p: Plan = {
        ...base,
        repeat: step === 4,
        start: step === 4 ? month : cycle(due, v.payday),
        fixed,
        essential,
        overrides: {},
        paid: [],
        min: essential ? n : 0,
      };
      patch({ plans: [...v.plans, p] });
    } else {
      const f: Fund = {
        ...base,
        type: kind === "Debt" ? "Debt" : "Receivable",
        initial: 0,
        monthly: kind === "Debt" ? monthly : 0,
      };
      patch({ funds: [...v.funds, f] });
    }
    label("");
    amount(0);
    installment(0);
    protect(false);
    fix(false);
  }
  function advance() {
    if (
      step === 2 &&
      (!Number.isInteger(v.payday) || v.payday < 1 || v.payday > 31)
    )
      return;
    if (step === 6) {
      finish({ ...draft, setup: true, review: false });
      return;
    }
    if (step === 4) {
      label("");
      amount(0);
      protect(false);
      fix(false);
    }
    if (step === 2) {
      label("");
      amount(0);
    }
    to(step + 1);
    window.scrollTo(0, 0);
  }
  const { a, capacity, options } = planning(draft, month);
  const list =
    step === 2
      ? v.sources || []
      : step === 4
        ? v.plans.filter((x) => x.repeat)
        : [
            ...v.plans.filter((x) => !x.repeat),
            ...v.funds.filter((f) => f.type !== "Goal"),
          ];
  const fields = (
    <>
      <div className="two">
        <Field
          label={step === 2 ? "Source" : step === 4 ? "Category" : "Name"}
          value={category}
          on={label}
        />
        <Amount label="Amount" value={n} on={amount} />
      </div>
      {step > 2 && (
        <Field
          type="date"
          label={step === 4 ? "First due date" : "Due date"}
          value={due}
          on={when}
        />
      )}
      {step === 5 && kind === "Debt" && (
        <Amount label="Monthly repayment" value={monthly} on={installment} />
      )}
      {(step === 4 || (step === 5 && kind === "Expense")) && (
        <div className="row wrap">
          <Check label="Essential" value={essential} on={protect} />
          <Check label="Fixed amount" value={fixed} on={fix} />
        </div>
      )}
      <button type="button" className="tint" onClick={add}>
        <Plus size={17} />
        Add {step === 2 ? "source" : step === 4 ? "category" : "item"}
      </button>
      {list.map((x, i) => (
        <div key={i} className="row">
          <span>{x.name}</span>
          <b className="ml-auto">{money(x.amount)}</b>
          <button
            aria-label={"Remove " + x.name}
            type="button"
            onClick={() =>
              step === 2
                ? patch({ sources: v.sources?.filter((y) => y !== x) })
                : patch({
                    plans: v.plans.filter((y) => y !== x),
                    funds: v.funds.filter((y) => y !== x),
                  })
            }
          >
            <X />
          </button>
        </div>
      ))}
    </>
  );
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <div className={"app welcome " + (v.dark ? "dark" : "")}>
          <div className="welcomeBox">
            <div className="row">
              <Brand />
              <button
                className="circle"
                aria-label="Toggle theme"
                onClick={() => patch({ dark: !v.dark })}
              >
                {v.dark ? <Sun /> : <Moon />}
              </button>
            </div>
            <m.form
              className="wizard card stack"
              key={step}
              initial={{ y: 8 }}
              animate={{ y: 0 }}
              onSubmit={handleSubmit(({ name }) => {
                if (step === 1) {
                  const parsed = z
                    .string()
                    .trim()
                    .max(48)
                    .safeParse(name || "");
                  if (!parsed.success) return alert("Use up to 48 characters.");
                  patch({ name: parsed.data });
                }
                if (step >= 2 && step <= 5 && (category.trim() || n)) {
                  add();
                  return;
                }
                advance();
              })}
            >
              <div className="row">
                <button
                  type="button"
                  aria-label="Back"
                  onClick={() => {
                    if (step === 1 && back) back();
                    else to(step - 1);
                    label("");
                    amount(0);
                  }}
                >
                  <ArrowLeft />
                </button>
                <small>Step {step} of 6</small>
                {back ? (
                  <button type="button" onClick={back}>
                    Cancel
                  </button>
                ) : (
                  <span />
                )}
              </div>
              <div className="steps">
                {steps.map((s, i) => (
                  <i key={s} className={step > i ? "done" : ""} />
                ))}
              </div>
              <h1>
                {step === 3
                  ? "How much money do you want to save by the end of every month?"
                  : steps[step - 1]}
              </h1>
              {step === 1 && (
                <>
                  <label>
                    Preferred name
                    <input
                      {...register("name")}
                      placeholder="What should we call you?"
                      maxLength={48}
                    />
                  </label>
                  <Pick
                    label="Currency"
                    options={["INR", "USD", "EUR", "GBP", "AUD", "CAD"]}
                    value={v.currency || "INR"}
                    on={(currency) => patch({ currency })}
                  />
                  <Pick
                    label="Appearance"
                    options={["Dark", "Light"]}
                    value={v.dark ? "Dark" : "Light"}
                    on={(s) => patch({ dark: s === "Dark" })}
                  />
                  {initial && (
                    <p>
                      Changing currency relabels amounts without converting
                      them.
                    </p>
                  )}
                </>
              )}
              {step === 2 && (
                <>
                  <Amount
                    label="Monthly income"
                    value={v.income}
                    on={(income) => patch({ income })}
                  />
                  <Pick
                    label="Income type"
                    options={["Fixed", "Irregular"]}
                    value={v.irregular ? "Irregular" : "Fixed"}
                    on={(s) => patch({ irregular: s === "Irregular" })}
                  />
                  <Field
                    label="Income day of month"
                    type="number"
                    min={1}
                    max={31}
                    value={v.salaryDay || ""}
                    on={(s) => patch({ salaryDay: +s })}
                  />
                  {v.salaryDay && v.salaryDay > 1 ? (
                    <Check
                      label="Start each budget on payday"
                      value={v.payday === v.salaryDay}
                      on={(b) => set(setCycle(v, b ? v.salaryDay || 1 : 1))}
                    />
                  ) : null}
                  <Pick
                    label="Budget start day"
                    options={Array.from({ length: 31 }, (_, i) =>
                      String(i + 1),
                    )}
                    value={String(v.payday)}
                    on={(s) => {
                      if (+s >= 1 && +s <= 31 && Number.isInteger(+s))
                        set(setCycle(v, +s));
                    }}
                  />
                  <Amount
                    negative
                    label={
                      initial?.setup
                        ? "Opening cash before logged entries"
                        : "Available cash, if known"
                    }
                    value={v.opening}
                    on={(opening) => patch({ opening, known: true })}
                  />
                  <Check
                    label="I know my opening balance"
                    value={!!v.known}
                    on={(known) =>
                      patch({ known, ...(!known ? { opening: 0 } : {}) })
                    }
                  />
                  {v.known && (
                    <Check
                      label="First cycle income already included in opening cash"
                      value={!!v.included}
                      on={(included) => patch({ included })}
                    />
                  )}
                  <details>
                    <summary>Additional income sources</summary>
                    <div className="stack">{fields}</div>
                  </details>
                </>
              )}
              {step === 3 && (
                <>
                  <Pick
                    label="Target type"
                    options={["Fixed amount", "Percentage"]}
                    value={percentage ? "Percentage" : "Fixed amount"}
                    on={(s) => {
                      toggle(s === "Percentage");
                      patch({ percent: undefined, target: 0 });
                    }}
                  />
                  {percentage ? (
                    <>
                      <Field
                        label="Percentage of income"
                        type="number"
                        min={0}
                        max={100}
                        value={v.percent || ""}
                        on={(s) => patch({ percent: +s })}
                      />
                      <b>{money(target)} per month</b>
                    </>
                  ) : (
                    <Amount
                      label="Cash savings target"
                      value={v.target}
                      on={(target) => patch({ target })}
                    />
                  )}
                  <Amount
                    label="Separate investments / SIP"
                    value={v.sip}
                    on={(sip) => patch({ sip })}
                  />
                </>
              )}
              {step === 4 && (
                <>
                  <div className="chips">
                    {[
                      "Rent",
                      "Electricity",
                      "Groceries",
                      "Utilities",
                      "Internet",
                      "Subscriptions",
                      "Transportation",
                      "Entertainment",
                      "Eating outside",
                      "Shopping",
                    ].map((x) => (
                      <button key={x} type="button" onClick={() => label(x)}>
                        {x}
                      </button>
                    ))}
                  </div>
                  {fields}
                </>
              )}
              {step === 5 && (
                <>
                  <Pick
                    label="Add an obligation"
                    value={kind}
                    options={["Expense", "Debt", "Receivable"]}
                    on={choose}
                  />
                  {fields}
                </>
              )}
              {step === 6 && (
                <>
                  <Line label="Planned income" n={a.scheduled} />
                  <Line label="Expenses, debt & investments" n={a.planned} />
                  <Line label="Cash target" n={target} />
                  <Line label="Income after plan & targets" n={capacity} />
                  {capacity < 0 && (
                    <>
                      <p>
                        Your plan needs {money(-capacity)} more. Preview
                        optional cuts or go back to revise it.
                      </p>
                      {options.map((o) => (
                        <details key={o.name}>
                          <summary>
                            {o.name} · {money(o.change)} available
                          </summary>
                          {o.cuts.map((c) => (
                            <Line
                              key={c.id}
                              label={c.name + " → " + money(c.after)}
                              n={-c.reduction}
                            />
                          ))}
                          <p>{money(o.gap)} still needed</p>
                          {!!o.change && (
                            <button
                              type="button"
                              className="tint"
                              onClick={() =>
                                patch({
                                  plans: applyCuts(draft, month, o.cuts),
                                })
                              }
                            >
                              Use in draft
                            </button>
                          )}
                        </details>
                      ))}
                    </>
                  )}
                  <p>Only confirmed cash is available for spending.</p>
                </>
              )}
              <button className="primary">
                {step === 6 ? (
                  <>
                    <Tick />
                    Save plan
                  </>
                ) : (
                  <>
                    Continue <ArrowRight />
                  </>
                )}
              </button>
              {step < 6 && (
                <button
                  type="button"
                  onClick={() => {
                    if (step === 1) patch({ name: getValues("name") || "" });
                    advance();
                  }}
                >
                  Skip for now
                </button>
              )}
            </m.form>
          </div>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
