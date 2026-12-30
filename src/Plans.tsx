import { useState } from "react";
import { Minus, Plus, Pencil } from "lucide-react";
import {
  money,
  type Data,
  type Fund,
  type Plan,
  calculate,
  uid,
  date,
  shift,
  pretty,
  dueIn,
  cycle,
} from "./model";
import {
  Check,
  Pick,
  Amount,
  Field,
  Header,
  Line,
  Dialog,
  Progress,
  useApp,
  upsert,
  type Modal,
} from "./ui";
function newPlan(m: string): Plan {
  return {
    id: uid(),
    name: "",
    amount: 0,
    min: 0,
    start: m,
    due: date(m, 15),
    repeat: true,
    fixed: false,
    essential: false,
    paid: [],
    overrides: {},
  };
}
function newFund(type: Fund["type"], start: string): Fund {
  return {
    id: uid(),
    type,
    start,
    name: "",
    amount: 0,
    initial: 0,
    monthly: 0,
    due: date(start, 25),
  };
}
export function Editor({ type, p, f }: Modal) {
  const { d, m, open, update, a } = useApp(),
    [v, set] = useState(p || newPlan(m)),
    [item, edit] = useState(f);
  const [merge, into] = useState("");
  const current = item || v;
  const patch = (x: Partial<Plan & Fund>) =>
    item ? edit({ ...item, ...x }) : set({ ...v, ...x });
  const existing = [...d.funds, ...d.plans].some((x) => x.id === current.id);
  return (
    <Dialog title={type}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (item) {
            if (
              item.initial +
                (item.type === "Goal"
                  ? 0
                  : d.tx
                      .filter((t) => t.ref === item.id)
                      .reduce((s, t) => s + t.amount, 0)) >
              item.amount + (item.interest || 0)
            )
              return alert("Recorded progress exceeds this amount.");
            update({ funds: upsert(d.funds, item) });
          } else {
            if (v.min > v.amount) return alert("Minimum exceeds allocation.");
            const start = v.repeat ? v.start : cycle(v.due, d.payday);
            if (start < d.start) return alert("Date precedes first cycle.");
            update({ plans: upsert(d.plans, { ...v, start }) });
          }
          open(null);
        }}
      >
        <Field
          label="Name"
          required
          value={current.name}
          on={(name) => patch({ name })}
        />
        <Amount
          label={
            item
              ? item.type === "Goal"
                ? "Target"
                : "Original amount"
              : "Base allocation"
          }
          positive
          value={current.amount}
          on={(amount) => patch({ amount })}
        />
        <div className="two">
          <Pick
            label="Icon"
            options={[
              "Circle",
              "Home",
              "Food",
              "Trip",
              "Gift",
              "Emergency",
              "Study",
              "Business",
            ]}
            value={current.icon || "Circle"}
            on={(icon) => patch({ icon })}
          />
          <Pick
            label="Priority"
            options={["Low", "Normal", "High"]}
            value={current.priority || "Normal"}
            on={(priority) => patch({ priority })}
          />
        </div>
        {item ? (
          <>
            {item.type === "Debt" && (
              <Amount
                label="Total agreed interest"
                value={item.interest || 0}
                on={(interest) => patch({ interest })}
              />
            )}
            <Amount
              label={
                item.type === "Goal"
                  ? "Already saved"
                  : item.type === "Debt"
                    ? "Already repaid"
                    : "Already received"
              }
              value={item.initial}
              on={(initial) => patch({ initial })}
            />
            {item.type !== "Receivable" && (
              <Amount
                label={
                  item.type === "Goal"
                    ? "Monthly contribution"
                    : "Monthly repayment"
                }
                value={item.monthly}
                on={(monthly) => patch({ monthly })}
              />
            )}
            <p>
              Opening progress does not move cash. Confirm new transfers
              separately.
            </p>
          </>
        ) : (
          <>
            <div className="two">
              <Pick
                label="Accent"
                options={["Lime", "Lavender", "Peach", "Blue"]}
                value={v.color || "Lime"}
                on={(color) => patch({ color })}
              />
              <Pick
                label="Carry forward"
                value={v.roll || "Reset"}
                options={["Reset", "Unused", "Overspending"]}
                on={(roll) => patch({ roll })}
              />
            </div>
            <Check
              label="Lock allocation"
              value={!!v.locked}
              on={(locked) => patch({ locked })}
            />
            <Amount
              label="Minimum realistic spend"
              value={v.min}
              on={(min) => patch({ min })}
            />
            <Check
              label="Recurring monthly"
              value={v.repeat}
              on={(repeat) => patch({ repeat })}
            />
            <Check
              label="Fixed amount"
              value={v.fixed}
              on={(fixed) => patch({ fixed })}
            />
            <Check
              label="Essential"
              value={v.essential}
              on={(essential) => patch({ essential })}
            />
            <p>
              Base amounts apply to cycles without a custom allocation.
              Recurring dates use the day of month.
            </p>
          </>
        )}
        <Field
          type="date"
          label={item?.type === "Goal" ? "Deadline" : "Due date"}
          required
          value={current.due}
          on={(due) => patch({ due })}
        />
        <button className="primary">Save</button>
        {existing && !item && p && (
          <>
            <div className="chips">
              <button
                type="button"
                onClick={() => {
                  update({
                    plans: [
                      ...d.plans,
                      {
                        ...p,
                        id: uid(),
                        start: m,
                        name: p.name + " copy",
                        paid: [],
                      },
                    ],
                  });
                  open(null);
                }}
              >
                Duplicate
              </button>
              <button
                type="button"
                onClick={() => {
                  update({ plans: upsert(d.plans, { ...p, end: m }) });
                  open(null);
                }}
              >
                Archive
              </button>
              <button
                type="button"
                onClick={() => {
                  update({
                    plans: [p, ...d.plans.filter((x) => x.id !== p.id)],
                  });
                  open(null);
                }}
              >
                Move to top
              </button>
            </div>
            <Pick
              label="Merge into"
              options={[
                ["", "Select category"],
                ...a.plans
                  .filter((y) => y.id !== p.id && !y.locked)
                  .map((y) => [y.id, y.name]),
              ]}
              value={merge}
              on={into}
            />
            <button
              type="button"
              disabled={!merge || p.locked}
              onClick={() => {
                if (
                  !confirm(
                    "Combine this cycle’s allocations and transactions? The destination’s base plan will continue.",
                  )
                )
                  return;
                const target = d.plans.find((y) => y.id === merge)!,
                  total = a.plans
                    .filter((y) => [p.id, merge].includes(y.id))
                    .reduce((s, y) => s + y.amount, 0);
                update({
                  plans: upsert(
                    d.plans.filter((y) => y.id !== p.id),
                    {
                      ...target,
                      overrides: { ...target.overrides, [m]: total },
                    },
                  ),
                  tx: d.tx.map((t) =>
                    t.time >= a.start && t.ref === p.id
                      ? { ...t, ref: merge }
                      : t,
                  ),
                  templates: d.templates.map((t) =>
                    t.ref === p.id ? { ...t, ref: merge } : t,
                  ),
                });
                open(null);
              }}
            >
              Merge
            </button>
          </>
        )}
        {existing && (
          <button
            className="red"
            type="button"
            onClick={() => {
              if (
                !confirm("Remove this record? Logged transactions will remain.")
              )
                return;
              if (item)
                update({ funds: d.funds.filter((x) => x.id !== item.id) });
              else
                update({
                  plans:
                    v.start < m
                      ? upsert(d.plans, { ...v, end: m })
                      : d.plans.filter((x) => x.id !== v.id),
                });
              open(null);
            }}
          >
            Remove {p && p.start < m ? "from " + pretty(m, true) : ""}
          </button>
        )}
      </form>
    </Dialog>
  );
}
export function Budget() {
  const { d, m, open, update, go } = useApp(),
    [draft, set] = useState<Plan[] | null>(null);
  const plans = draft || d.plans,
    a = calculate({ ...d, plans }, m);
  function change(p: Plan, n: number) {
    if (p.locked) return;
    const next = upsert(plans, {
      ...p,
      overrides: { ...p.overrides, [m]: Math.max(0, n) },
    });
    draft ? set(next) : update({ plans: next });
  }
  if (d.archives?.[m])
    return (
      <section className="card">
        <Header title="Archived plan" to="Reports" />
        <Line label="Confirmed income" n={a.income} />
        <Line label="Cash transfers" n={a.saved} />
        {a.plans.map((p) => (
          <Line
            key={p.id}
            label={p.name + " · " + money(p.spent) + " spent"}
            n={p.amount}
          />
        ))}
      </section>
    );
  return (
    <div className="stack">
      <section className="card stickyBox">
        <div className="row wrap">
          <h2>{draft ? "Simulation" : "Monthly plan"}</h2>
          <div className="flex gap-2 flex-wrap">
            {draft ? (
              <>
                <button onClick={() => set(null)}>Cancel</button>
                <button
                  className="primary"
                  onClick={() => {
                    update({ plans });
                    set(null);
                  }}
                >
                  Apply changes
                </button>
              </>
            ) : (
              <>
                <button
                  className="tint"
                  onClick={() => set(structuredClone(plans))}
                >
                  Simulate
                </button>
                <button
                  className="primary"
                  onClick={() => open({ type: "New category" })}
                >
                  + Category
                </button>
              </>
            )}
          </div>
        </div>
        <div className="pair">
          <div>
            <Line label="Monthly income plan" n={a.scheduled} />
            <Line label="Confirmed income" n={a.income} />
            <Line label="Expected receipts" n={a.expected} />
            <Line label="Actual expenses" n={a.expenses} />
            <Line label="Remaining commitments" n={a.reserve} />
            <Line label="Target" n={d.target} />
            {d.salaryDay && (
              <small>
                Income day {d.salaryDay} · {d.irregular ? "Irregular" : "Fixed"}
              </small>
            )}
          </div>
          <div>
            {a.known ? (
              <>
                <Line label="Spendable cash" n={a.cash} />
                <Line
                  label="Projected cash incl. transfers"
                  n={a.projected + a.saved}
                />
                <Line label="After savings • confirmed" n={a.buffer} />
                <Line
                  label="After savings • expected"
                  n={a.forecast - a.commit}
                />
                <b>
                  {a.buffer >= 0
                    ? "Plan funded"
                    : "Adjust your plan or confirm income"}
                </b>
              </>
            ) : (
              <p>Add opening cash for a reliable forecast.</p>
            )}
          </div>
        </div>
        <div className="chips">
          <button onClick={() => go("Optimizer")}>Optimize budget</button>
          <button onClick={() => go("Transactions")}>Transactions</button>
          <button onClick={() => go("Money Coach")}>Spending pace</button>
        </div>
        <Line label="Total planned incl. loans & SIP" n={a.planned} />
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        {a.plans.map((x) => {
          const p = plans.find((y) => y.id === x.id)!;
          return (
            <section className="card stack" key={x.id}>
              <div className="row">
                <h2>
                  <span
                    style={{
                      color: (
                        {
                          Lime: "var(--green)",
                          Peach: "#eb9960",
                          Lavender: "#ab8cfb",
                          Blue: "#7ba5f2",
                        } as Record<string, string>
                      )[p.color || "Lime"],
                    }}
                  >
                    {symbol(p.icon)}
                  </span>
                  {p.name}
                  {p.arrears ? " · overdue" : ""}
                  {p.locked ? " · locked" : ""}
                </h2>
                <button
                  disabled={!!draft}
                  aria-label={"Edit " + p.name}
                  onClick={() => open({ type: "Edit category", p })}
                >
                  <Pencil />
                </button>
              </div>
              <small>
                {pretty(x.due)} · {p.repeat ? "Recurring" : "One-time"} ·{" "}
                {p.fixed ? "Fixed" : "Variable"} ·{" "}
                {p.essential ? "Essential" : "Optional"} · Min {money(p.min)}
              </small>
              <fieldset className="min-w-0" disabled={p.locked}>
                <div className="adjust">
                  <button
                    aria-label="Decrease"
                    onClick={() => change(p, x.amount - 10000)}
                  >
                    <Minus />
                  </button>
                  <Amount
                    label="Planned"
                    value={x.amount}
                    on={(n) => change(p, n)}
                  />
                  <button
                    aria-label="Increase"
                    onClick={() => change(p, x.amount + 10000)}
                  >
                    <Plus />
                  </button>
                </div>
                <input
                  aria-label={p.name + " slider"}
                  type="range"
                  min={0}
                  max={Math.max(100000, p.amount * 2, x.amount)}
                  step={100}
                  value={x.amount}
                  onChange={(e) => change(p, +e.target.value)}
                />
              </fieldset>
              {x.spent > x.amount && (
                <small className="red">
                  Over budget by {money(x.spent - x.amount)}
                </small>
              )}
              <div className="row">
                <span>{money(x.spent)} spent</span>
                <b>{money(x.rem)} left</b>
              </div>
              <Progress value={(x.spent / Math.max(1, x.amount)) * 100} />
              {x.amount < p.min && (
                <small className="red">Below your realistic minimum</small>
              )}
              {!draft && (
                <div className="row">
                  {x.paid ? (
                    <b>Paid</b>
                  ) : (
                    <button
                      className="link"
                      onClick={() =>
                        open({
                          type: "Confirm payment",
                          preset: { ref: p.id, name: p.name, amount: x.rem },
                        })
                      }
                    >
                      Pay {money(x.rem)}
                    </button>
                  )}
                  <button
                    onClick={() =>
                      update({
                        plans: upsert(plans, {
                          ...p,
                          paid: p.paid.includes(m)
                            ? p.paid.filter((s) => s !== m)
                            : [...p.paid, m],
                        }),
                      })
                    }
                  >
                    {p.paid.includes(m) ? "Reopen" : "Close without payment"}
                  </button>
                </div>
              )}
            </section>
          );
        })}
      </div>
      <section className="card">
        <Header title="Other commitments" to="Debt Manager" label="Loans" />
        <Line label="Remaining loan payments" n={a.repay} />
        <Line label="Remaining SIP" n={a.sip} />
        <button
          className="link"
          onClick={() => open({ type: "Set up SpendWise" })}
        >
          Edit monthly settings
        </button>
      </section>
    </div>
  );
}
function symbol(s?: string) {
  return (
    (
      {
        Food: "☕",
        Home: "⌂",
        Trip: "✈",
        Gift: "✦",
        Emergency: "✚",
        Study: "✎",
        Business: "◆",
      } as Record<string, string>
    )[s || ""] || "●"
  );
}
export function Funds({
  debt = false,
  investments = false,
}: {
  debt?: boolean;
  investments?: boolean;
}) {
  const { a, d, m, open } = useApp();
  return (
    <div className="stack">
      {!debt && (
        <section className="card">
          <Header title="Monthly commitments" />
          {(["Savings", "Investment"] as const).map((kind) => {
            const n = kind === "Savings" ? d.target : d.sip,
              paid =
                kind === "Savings"
                  ? a.total(kind, "")
                  : a.total(
                      "Investment",
                      undefined,
                      a.tx.filter((t) => !t.tags || t.tags === "SIP"),
                    );
            return (
              <div key={kind} className="mb-4">
                <div className="row wrap">
                  <b>
                    {kind === "Investment" ? "SIP" : kind} · {money(paid)} /{" "}
                    {money(n)}
                  </b>
                  <button
                    className="link"
                    onClick={() =>
                      open({
                        type: "Record transfer",
                        preset: { kind, amount: Math.max(0, n - paid) },
                      })
                    }
                  >
                    + Transfer
                  </button>
                </div>
                <Progress value={(paid * 100) / Math.max(1, n)} />
              </div>
            );
          })}
          <button
            className="link"
            onClick={() => open({ type: "Set up SpendWise" })}
          >
            Edit targets
          </button>
        </section>
      )}
      {!investments &&
        ((debt ? ["Debt", "Receivable"] : ["Goal"]) as Fund["type"][]).map(
          (k) => (
            <section className="card" key={k}>
              <div className="row">
                <h2>
                  {
                    {
                      Goal: "Savings goals",
                      Debt: "Money I owe",
                      Receivable: "Money owed to me",
                    }[k]
                  }
                </h2>
                <button
                  className="primary"
                  onClick={() => open({ type: "New " + k, f: newFund(k, m) })}
                >
                  + Add
                </button>
              </div>
              {a.funds
                .filter((x) => x.type === k)
                .map((x) => {
                  const f = d.funds.find((y) => y.id === x.id)!,
                    pct = Math.floor(
                      (100 * x.progress) /
                        Math.max(1, f.amount + (f.interest || 0)),
                    );
                  return (
                    <article key={f.id}>
                      <div className="row">
                        <h2>
                          {symbol(f.icon)} {f.name}
                        </h2>
                        <button
                          aria-label="Edit"
                          onClick={() => open({ type: "Edit " + k, f })}
                        >
                          <Pencil />
                        </button>
                      </div>
                      <p>
                        {money(x.progress)} of{" "}
                        {money(f.amount + (f.interest || 0))} · {pct}% ·{" "}
                        {money(x.remaining)} left
                      </p>
                      <Progress value={pct} />
                      {k === "Goal" && (
                        <p>
                          {f.priority || "Normal"} priority ·{" "}
                          {pct >= 100
                            ? "✦ Goal reached!"
                            : (pct >= 50
                                ? "Halfway milestone reached · "
                                : "") +
                              (f.monthly
                                ? "Estimated " +
                                  pretty(
                                    shift(
                                      m,
                                      Math.ceil(x.remaining / f.monthly) -
                                        (x.rem ? 1 : 0),
                                    ),
                                    true,
                                  )
                                : "Set a contribution for an estimate")}
                        </p>
                      )}
                      {!!f.interest && (
                        <p>Includes {money(f.interest)} agreed interest.</p>
                      )}
                      <p>
                        {k !== "Receivable" && money(f.monthly) + " monthly · "}
                        Due {k === "Debt" ? dueIn(f.due, m, d.payday) : f.due}
                        {k === "Debt" && f.monthly > 0 && x.remaining > 0
                          ? " · Estimated payoff " +
                            pretty(
                              shift(
                                m,
                                Math.ceil(x.remaining / f.monthly) -
                                  (x.rem ? 1 : 0),
                              ),
                              true,
                            ) +
                            " at planned instalments"
                          : ""}
                      </p>
                      {!!x.remaining && (
                        <button
                          className="tint"
                          onClick={() =>
                            open({
                              type: "Confirm " + x.kind,
                              preset: {
                                kind: x.kind,
                                ref: f.id,
                                name: f.name,
                                amount: x.rem || x.remaining,
                              },
                            })
                          }
                        >
                          {k === "Debt"
                            ? "Record repayment"
                            : k === "Goal"
                              ? "Add savings"
                              : "Confirm receipt"}
                        </button>
                      )}
                      <details>
                        <summary>Payment history</summary>
                        {d.tx
                          .filter((t) => t.ref === f.id)
                          .map((t) => (
                            <Line
                              key={t.id}
                              label={t.time.slice(0, 10)}
                              n={t.amount}
                            />
                          ))}
                      </details>
                    </article>
                  );
                })}
            </section>
          ),
        )}
      {!debt && (
        <section className="card">
          <h2>Investment history</h2>
          {d.tx
            .filter((t) => t.kind === "Investment")
            .map((t) => (
              <Line
                key={t.id}
                label={
                  t.time.slice(0, 10) +
                  " " +
                  (t.tags || "Investment") +
                  " " +
                  t.name
                }
                n={t.amount}
              />
            ))}
        </section>
      )}
    </div>
  );
}
