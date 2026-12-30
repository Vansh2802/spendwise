import { useMemo, useEffect, useState } from "react";
import Papa from "papaparse";
import {
  type Tx,
  type Kind,
  sign,
  uid,
  iso,
  today,
  cycle,
  calculate,
  money,
  pretty,
  sum,
} from "./model";
import {
  useApp,
  upsert,
  Dialog,
  type Modal,
  Amount,
  Check,
  Field,
  Pick,
} from "./ui";
import { choices } from "./Home";
const kinds: Kind[] = [
  "Expense",
  "Income",
  "Savings",
  "Investment",
  "Repayment",
  "Received",
  "Borrowed",
  "Refund",
  "Transfer",
];
const methods = ["UPI", "Cash", "Card", "Bank transfer"];
export function Entry({ type, t, preset }: Modal) {
  const { a, m, d, open, update, notify, select } = useApp();
  const time =
    today() >= a.start && today() < a.end ? iso() : a.start + iso().slice(10);
  const [v, set] = useState<Tx>(
    t || {
      amount: 0,
      kind: "Expense",
      id: uid(),
      name: "",
      method: d.tx.at(-1)?.method || "UPI",
      merchant: "",
      notes: "",
      ref: preset?.kind && preset.kind !== "Expense" ? "" : "general",
      account: "main",
      time,
      ...preset,
    },
  );
  const [template, mark] = useState(false);
  const patch = (x: Partial<Tx>) => set({ ...v, ...x });
  const fundType = (
    { Savings: "Goal", Received: "Receivable", Repayment: "Debt" } as Record<
      string,
      string
    >
  )[v.kind];
  const options = ["Expense", "Refund"].includes(v.kind)
    ? choices(a)
    : [
        ...(v.kind === "Savings" ? [["", "Monthly cash"]] : []),
        ...a.funds
          .filter((f) => f.type === fundType)
          .map((f) => [f.id, f.name]),
      ];
  return (
    <Dialog title={type}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!Number.isSafeInteger(v.amount) || v.amount <= 0) return;
          if (v.time < a.start || v.time >= a.end)
            return alert("Choose a date inside this cycle.");
          if (!d.demo && v.time > iso())
            return alert("Only record confirmed payments up to now.");
          if (
            v.kind === "Transfer" &&
            (!v.destination || v.destination === (v.account || "main"))
          )
            return alert("Choose two different accounts.");
          if (
            v.kind === "Savings" &&
            a.accounts.find((x) => x.id === v.account)?.saving
          )
            return alert("Choose a spending account.");
          if (v.kind === "Investment" && !v.tags) v.tags = "SIP";
          const f = d.funds.find((f) => f.id === v.ref);
          if (fundType && v.kind !== "Savings" && !f)
            return alert("Add or select a matching record in Debt Manager.");
          if (
            f &&
            v.kind !== "Savings" &&
            f.initial +
              v.amount +
              sum(
                d.tx.filter((x) => x.ref === f.id && x.id !== v.id),
                (x) => x.amount,
              ) >
              f.amount + (f.interest || 0)
          )
            return alert("Amount exceeds outstanding balance.");
          const tx = upsert(d.tx, v),
            p = calculate({ ...d, tx }, m).plans.find((p) => p.id === v.ref);
          update({
            tx,
            wish: d.wish?.map((w) =>
              w.id === v.cooldown
                ? { ...w, decision: "Bought", when: v.time }
                : w,
            ),
            templates: template
              ? [...d.templates, { ...v, id: uid() }]
              : d.templates,
          });
          open(null);
          const threshold =
            p &&
            p.amount &&
            [100, 90, 75, 50].find((n) => 100 * p.spent >= n * p.amount);
          notify(
            threshold
              ? p!.name + " reached " + threshold + "% of budget"
              : "Transaction saved",
          );
        }}
      >
        {!t && !preset && !!d.templates.length && (
          <div className="flex gap-2 flex-wrap">
            {d.templates.map((x) => (
              <button
                type="button"
                className="tint"
                key={x.id}
                onClick={() => {
                  if (
                    x.kind === "Expense" &&
                    (!x.ref ||
                      x.ref === "general" ||
                      a.plans.some((p) => p.id === x.ref))
                  ) {
                    const entry = { ...x, id: v.id, time: v.time };
                    update({ tx: [...d.tx, entry] });
                    open(null);
                    notify("Logged " + (x.name || "expense"), () =>
                      update({ tx: d.tx }),
                    );
                    return;
                  }
                  set({
                    ...x,
                    id: v.id,
                    time: v.time,
                    ref:
                      !x.ref ||
                      a.plans.some((p) => p.id === x.ref) ||
                      a.funds.some((f) => f.id === x.ref)
                        ? x.ref
                        : "",
                  });
                }}
              >
                {x.name || x.kind} {money(x.amount)}
              </button>
            ))}
          </div>
        )}
        <Amount
          label="Amount"
          positive
          focus
          value={v.amount}
          on={(amount) => patch({ amount })}
        />
        <div className="two">
          <Pick
            label="Type"
            options={kinds}
            value={v.kind}
            on={(kind) =>
              patch({
                kind: kind as Kind,
                ref: kind === "Expense" || kind === "Refund" ? "general" : "",
                destination: undefined,
                account: "main",
                additional: false,
                cooldown: undefined,
              })
            }
          />
          {(fundType || v.kind === "Expense" || v.kind === "Refund") && (
            <Pick
              label="Category"
              options={
                options.some((o) => o[0] === "")
                  ? options
                  : [["", "Choose…"], ...options]
              }
              value={v.ref}
              on={(ref) => patch({ ref })}
            />
          )}
        </div>
        {v.kind === "Expense" && (
          <div className="chips">
            {choices(a)
              .sort(
                (x, y) =>
                  a.tx.filter((t) => t.ref === y[0]).length -
                  a.tx.filter((t) => t.ref === x[0]).length,
              )
              .slice(0, 5)
              .map(([id, n]) => (
                <button
                  type="button"
                  key={id}
                  className={v.ref === id ? "selected" : ""}
                  onClick={() => patch({ ref: id })}
                >
                  {n}
                </button>
              ))}
          </div>
        )}
        {v.kind === "Investment" && (
          <Pick
            label="Investment type"
            options={["SIP", "Mutual fund", "Fixed deposit", "Other"]}
            value={v.tags || "SIP"}
            on={(tags) => patch({ tags })}
          />
        )}
        {(v.kind === "Transfer" || a.accounts.length > 2) && (
          <Pick
            label="Account"
            options={a.accounts
              .filter((x) => v.kind === "Transfer" || !x.saving)
              .map((x) => [x.id, x.name])}
            value={v.account || "main"}
            on={(account) => patch({ account })}
          />
        )}
        {["Transfer", "Savings"].includes(v.kind) && (
          <Pick
            label="Destination"
            options={[
              ...(v.kind === "Transfer" ? [["", "Choose…"]] : []),
              ...a.accounts
                .filter((x) => v.kind === "Transfer" || x.saving)
                .map((x) => [x.id, x.name]),
            ]}
            value={v.destination || (v.kind === "Savings" ? "vault" : "")}
            on={(destination) => patch({ destination })}
          />
        )}
        <details open={!!t}>
          <summary>Details · {v.method}</summary>
          <div className="stack">
            <Field
              label="Description"
              value={v.name}
              on={(name) => patch({ name })}
            />
            <div className="two">
              <Pick
                label="Payment method"
                value={v.method}
                options={methods}
                on={(method) => patch({ method })}
              />
              <Field
                label="Merchant"
                value={v.merchant}
                on={(merchant) => patch({ merchant })}
              />
            </div>
            <Field
              label="Date and time"
              type="datetime-local"
              required
              value={v.time}
              min={a.start + "T00:00"}
              on={(time) => patch({ time })}
            />
            <Field
              label="Notes"
              value={v.notes}
              on={(notes) => patch({ notes })}
            />
            {v.kind === "Expense" && v.ref && (
              <Check
                label="Extra expense • keep the original plan reserved"
                value={!!v.additional}
                on={(additional) => patch({ additional })}
              />
            )}
            <Check label="Save as quick template" value={template} on={mark} />
            {v.kind !== "Investment" && (
              <Field
                label="Tags"
                value={v.tags || ""}
                on={(tags) => patch({ tags })}
              />
            )}
          </div>
        </details>
        <button className="primary">Save transaction</button>
        {t && (
          <button
            className="red"
            type="button"
            onClick={() => {
              update({
                tx: d.tx.filter((x) => x.id !== t.id),
                wish: d.wish?.map((w) =>
                  w.id === t.cooldown
                    ? { ...w, decision: undefined, when: undefined }
                    : w,
                ),
              });
              open(null);
              notify("Transaction removed", () =>
                update({ tx: d.tx, wish: d.wish }),
              );
            }}
          >
            Delete transaction
          </button>
        )}
      </form>
    </Dialog>
  );
}
export function Transactions() {
  const { a, d, open, update } = useApp(),
    [q, set] = useState(""),
    [kind, filter] = useState("All"),
    [method, choose] = useState("All");
  const category = (t: Tx) =>
    [...d.plans, ...d.funds].find((p) => p.id === t.ref)?.name || t.kind;
  const [query, search] = useState(""),
    [size, more] = useState(30),[top,scroll]=useState(0);
  useEffect(() => {
    const timer = setTimeout(() => {
      search(q);
      more(30);
    }, 200);
    return () => clearTimeout(timer);
  }, [q]);
  const items = useMemo(
    () =>
      a.tx
        .filter(
          (t) =>
            (kind === "All" || kind === t.kind) &&
            (method === "All" || method === t.method) &&
            [t.name, t.merchant, t.notes, t.tags, category(t)]
              .join(" ")
              .toLowerCase()
              .includes(query.toLowerCase()),
        )
        .sort((x, y) => y.time.localeCompare(x.time)),
    [query, kind, method, a],
  );
  const count=Math.min(size,items.length), first=Math.max(0,Math.min(count-10,Math.floor(top/76)-2)),last=Math.min(count,first+12)
 return (
    <section className="card stack">
      <div className="row wrap">
        <button className="tint" onClick={() => open({ type: "CSV import" })}>
          Import CSV
        </button>
        <button
          className="primary"
          onClick={() =>
            open({ type: "Add income", preset: { kind: "Income" } })
          }
        >
          + Income
        </button>
      </div>
      <Field label="Search transactions" value={q} on={set} />
      <div className="two">
        <Pick
          label="Type"
          options={["All", ...kinds]}
          value={kind}
          on={filter}
        />
        <Pick
          label="Method"
          options={["All", ...methods]}
          value={method}
          on={choose}
        />
      </div>
      {!items.length && <p>No matching transactions in this cycle.</p>}
      <div style={{maxHeight:456,overflowY:"auto"}} onScroll={e=>scroll(e.currentTarget.scrollTop)}><div style={{paddingTop:first*76,paddingBottom:(count-last)*76}}>{items.slice(first,last).map((t) => (
        <button
          className="row text-left w-full h-[76px] overflow-hidden"
          key={t.id}
          onClick={() => open({ type: "Edit transaction", t })}
        >
          <div>
            <b className="line-clamp-1">{t.name || t.merchant || category(t)}</b>
            <small className="block">
              {pretty(t.time.slice(0, 10))} · {t.method} · {category(t)}
            </small>
          </div>
          <b className={sign(t) > 0 ? "accent" : ""}>
            {money((sign(t) || 1) * t.amount)}
          </b>
        </button>
      ))}
      </div></div>{items.length > size && (
        <button onClick={() => more(size + 30)}>Load more</button>
      )}
      {!!d.templates.length && (
        <details>
          <summary>Quick templates</summary>
          {d.templates.map((t) => (
            <div className="row" key={t.id}>
              {t.name || t.kind} {money(t.amount)}
              <button
                className="red"
                onClick={() =>
                  update({
                    templates: d.templates.filter((x) => x.id !== t.id),
                  })
                }
              >
                Remove
              </button>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
const fingerprint = (t: Tx) =>
  [t.time.slice(0, 10), t.amount, sign(t), t.name.trim().toLowerCase()].join(
    "|",
  );
export function Import() {
  const { a, d, open, update, notify } = useApp(),
    [rows, set] = useState<Tx[]>([]),
    [skip, exclude] = useState<string[]>([]),
    [bad, count] = useState(0);
  const seen = new Set(d.tx.map(fingerprint)),
    duplicates = new Set<string>();
  rows.forEach((t) => {
    if (seen.has(fingerprint(t))) duplicates.add(t.id);
    seen.add(fingerprint(t));
  });
  async function read(file: File) {
    const parsed = Papa.parse<Record<string, string>>(await file.text(), {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim().toLowerCase(),
    });
    const next: Tx[] = [],
      ignore: string[] = [],
      known = new Set(d.tx.map(fingerprint));
    for (const r of parsed.data) {
      const raw = (r.date || r.time || "").trim().split(/[ T]/)[0],
        day = raw.replace(/^(\d\d)[/-](\d\d)[/-](\d{4})$/, "$3-$2-$1");
      const number = (s: string) => Number((s || "").replace(/[,₹ ]/g, ""));
      const amount = number(r.credit) || -number(r.debit) || number(r.amount);
      if (
        !/^\d{4}-\d\d-\d\d$/.test(day) ||
        !Number.isFinite(Date.parse(day)) ||
        new Date(day).toISOString().slice(0, 10) !== day ||
        (!d.demo && day > today()) ||
        day < a.start ||
        day >= a.end ||
        !amount ||
        Math.round(Math.abs(amount) * 100) === 0 ||
        !Number.isSafeInteger(Math.round(amount * 100))
      )
        continue;
      const kind: Kind = amount < 0 ? "Expense" : "Income";
      const t = {
        kind,
        id: uid(),
        amount: Math.round(Math.abs(amount) * 100),
        time: day + "T12:00",
        ref: kind === "Expense" ? "general" : "",
        name: r.description || r.name || r.narration || "",
        merchant: r.merchant || "",
        notes: r.notes || "",
        method: r.method || "Bank transfer",
      };
      if (known.has(fingerprint(t))) ignore.push(t.id);
      known.add(fingerprint(t));
      next.push(t);
    }
    count(parsed.data.length - next.length);
    exclude(ignore);
    set(next);
  }
  return (
    <Dialog title="CSV import">
      <p>
        Date (YYYY-MM-DD or DD/MM/YYYY), Description, Debit and Credit or signed
        Amount. Positive amounts become income. Exclude transfers or loan
        receipts and record them separately.
      </p>
      <input
        aria-label="Statement file"
        type="file"
        accept=".csv"
        onChange={(e) => e.target.files?.[0] && read(e.target.files[0])}
      />
      <p>
        {bad} invalid or earlier rows skipped · {duplicates.size} possible
        duplicates
      </p>
      {rows.map((t) => (
        <Check
          key={t.id}
          label={
            t.time.slice(0, 10) +
            " " +
            t.name +
            " " +
            money(t.amount * sign(t)) +
            (duplicates.has(t.id) ? " · duplicate" : "")
          }
          value={!skip.includes(t.id)}
          on={(b) =>
            exclude(b ? skip.filter((x) => x !== t.id) : [...skip, t.id])
          }
        />
      ))}
      <button
        disabled={rows.length === skip.length}
        className="primary"
        onClick={() => {
          update({
            tx: [...d.tx, ...rows.filter((x) => !skip.includes(x.id))],
          });
          open(null);
          notify("Imported " + (rows.length - skip.length) + " records");
        }}
      >
        Import selected ({rows.length - skip.length})
      </button>
    </Dialog>
  );
}
