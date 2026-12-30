import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { create } from "zustand";
import {
  Sun,
  CalendarRange,
  Plus,
  Target,
  UserRound,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  ArrowLeft,
  Moon,
  Timer,
  HandCoins,
  ChartPie,
  Wallet,
  SlidersHorizontal,
  ShoppingBag,
  History,
  Sparkles,
  Settings,
  ArrowRightLeft,
  Gift,
  ChartNoAxesCombined,
} from "lucide-react";
import {
  type Data,
  calculate,
  cycle,
  shift,
  pretty,
  today,
  iso,
  display,
  money,
} from "./model";
import {load,save,decrypt} from './store'
import {android,device,feedback} from './platform/device'
import {security,useDevice,type Security} from './platform/lifecycle'
import {schedule} from './platform/reminders'
import { Context, type Modal, Header } from "./ui";
import { rollover } from "./engine/rollover";
import { Welcome, Brand } from "./features/Landing";
import { Home } from "./Home";
import "@fontsource-variable/manrope/index.css";
import "./style.css";
const Budget = lazy(() =>
    import("./Plans").then((x) => ({ default: x.Budget })),
  ),
  Funds = lazy(() => import("./Plans").then((x) => ({ default: x.Funds }))),
  Editor = lazy(() => import("./Plans").then((x) => ({ default: x.Editor }))),
  Entry = lazy(() => import("./Ledger").then((x) => ({ default: x.Entry }))),
  Transactions = lazy(() =>
    import("./Ledger").then((x) => ({ default: x.Transactions })),
  ),
  Import = lazy(() => import("./Ledger").then((x) => ({ default: x.Import }))),
  Reports = lazy(() =>
    import("./Reports").then((x) => ({ default: x.Reports })),
  ),
  Preferences = lazy(() =>
    import("./Settings").then((x) => ({ default: x.Preferences })),
  ),
  Tools = lazy(() => import("./features/Tools"));
if (!android && import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register("/sw.js")
    .catch(() => console.warn("Offline cache unavailable"));
const tools = [
  "Can I Buy It?",
  "Think Twice",
  "Optimizer",
  "Money Coach",
  "Transactions",
  "Debt Manager",
  "Investments",
  "Accounts",
  "Reports",
  "Money Wrapped",
  "History",
  "Settings",
];
const icons = [
  ShoppingBag,
  Timer,
  SlidersHorizontal,
  Sparkles,
  ArrowRightLeft,
  HandCoins,
  ChartNoAxesCombined,
  Wallet,
  ChartPie,
  Gift,
  History,
  Settings,
];
const useSession = create<{
  page: string;
  modal: Modal | null;
  profile: boolean;
}>(() => ({ page: "Today", modal: null, profile: false }));
const open = (modal: Modal | null) =>
  modal?.type === "Set up SpendWise"
    ? useSession.setState({ profile: true })
    : useSession.setState({ modal });
const go = (page: string) => {
  useSession.setState({ page, modal: null, profile: false });
  window.scrollTo(0, 0);
};
function App({ initial, hash }: { initial: Data; hash: Security }) {
  const [d, set] = useState(initial),

    [now, tick] = useState(today()),
    [m, select] = useState(initial.active || initial.start);
  const page = useSession((x) => x.page),
    modal = useSession((x) => x.modal),
    profile = useSession((x) => x.profile);
  const [toast, message] = useState<{ s: string; undo?: () => void }>();
  const {locked,auth,unlock}=useDevice(d,hash,()=>{
 if(modal){open(null);return true}
 if(profile||!d.setup){const btn=document.querySelector<HTMLButtonElement>('button[aria-label="Back"]');if(btn){btn.click();return true}return false}
 if(page!=='Today'){navigate(tools.includes(page)?'You':'Today');return true}
 return false
 },action=>{go('Today');navigate(action==='ADD'?'Add':action==='BUY'?'Can I Buy It?':'Plan')})
 useEffect(()=>{if(!android||!d.setup||d.demo)return
 const t=setTimeout(()=>{schedule(d).catch(()=>notify("Could not refresh reminders. Check Android settings."))},800)
 return ()=>clearTimeout(t)},[d,now])
 const history = !!d.archives?.[m];
  display(d.currency, d.hidden);
  function notify(s: string, undo?: () => void) {
    message({ s, undo });
  }
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => message(undefined), 7000);
      return () => clearTimeout(t);
    }
  }, [toast]);
  function persist(next: Data) {
    set(next);
    if (next.setup && !next.demo)
      save(next).catch(() =>
        alert("Storage failed. Export a backup before closing."),
      );
  }
  function update(v: Partial<Data>) {
    message(undefined);
    persist({ ...d, ...v });
  }
  useEffect(() => {
    const refresh = () => {
      tick(today());
      const time = iso();
      if (!modal && !profile && !locked) {
        const next = rollover(d);
        if (next !== d) {
          select(next.active!);
          persist(next);
          go("Today");
        }
      }
      if (
        !android && d.reminder &&
        time.endsWith(d.reminder) &&
        "Notification" in window &&
        Notification.permission === "granted" &&
        localStorage.reminded !== today()
      ) {
        localStorage.reminded = today();
        navigator.serviceWorker?.ready.then((r) =>
          r.showNotification("SpendWise", {
            body: "Remember to log today’s payments.",
          }),
        );
      }
    };
    const t = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", refresh);
    };
  }, [d, modal, profile, locked]);
  useEffect(() => {
    if (!android && d.setup && !d.demo) navigator.storage?.persist?.().catch(() => {});
  }, [d.setup, d.demo]);
  const a = useMemo(
    () => calculate(d, m, d.demo ? "2031-01-01" : now),
    [d, m, now],
  );
  if (locked)
    return (
      <div className="app dark p-5">
        <form
          className="card stack max-w-sm mx-auto mt-24"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await decrypt(
                auth.hash!,
                String(new FormData(e.currentTarget).get("pin")),
              );
              unlock();
            } catch {
              alert("Incorrect PIN");
            }
          }}
        >
          <h2>Unlock SpendWise</h2>
          {auth.biometric&&<button type="button" className="primary" onClick={()=>device.authenticate().then(unlock).catch(()=>alert("Use your device lock or try again."))}>Unlock with device</button>}
          {auth.hash&&<><input
            type="password"
            aria-label="PIN"
            name="pin"
            inputMode="numeric"
            required
          />
          <button className="primary">Unlock</button></>}
        </form>
      </div>
    );
  if (!d.setup || profile)
    return (
      <Welcome
        initial={profile ? d : undefined}
        back={
          profile ? () => useSession.setState({ profile: false }) : undefined
        }
        finish={(x) => {
          select(x.active || x.start);
          persist(x);
          go("Today");
        }}
      />
    );
  function navigate(s: string) {
    feedback();
    select(d.active || d.start);
    if (s === "Add") {
      if (d.hidden) return notify("Reveal amounts first");
      open({ type: "Quick Expense" });
    } else go(s);
  }
  const reveal = () => update({ hidden: !d.hidden });
  const menu = (
    <div className="stack">
      <div className="card row">
        <div>
          <h2>{d.name || "Your profile"}</h2>
          <p>{d.currency || "INR"} · Private on this device</p>
        </div>
        <button
          className="tint"
          onClick={() =>
            !d.hidden ? open({ type: "Set up SpendWise" }) : reveal()
          }
        >
          {d.hidden ? "Reveal" : "Edit profile"}
        </button>
      </div>
      <div className="toolGrid">
        {tools.map((s, i) => {
          const Icon = icons[i];
          return (
            <button key={s} onClick={() => go(s)}>
              <Icon />
              {s}
              <ChevronRight className="ml-auto" />
            </button>
          );
        })}
      </div>
      <details className="card">
        <summary>Help & privacy</summary>
        <p>
          Use Plan for allocations and Add for confirmed money movements. Record
          incoming salary as Income. Reserve upcoming payments before you shop.
          Internal transfers only move money between your accounts.
        </p>
        <p>
          Export a backup before clearing browser storage. Your data stays on this device. No bank, SMS or contact access is needed.
        </p>
      </details>
    </div>
  );
  const body =
    page === "Today" ? (
      <Home />
    ) : page === "You" ? (
      menu
    ) : d.hidden ? (
      <section className="card stack">
        <h2>Amounts are hidden</h2>
        <p>Reveal amounts to view or edit financial details.</p>
        <button className="primary" onClick={reveal}>
          Reveal amounts
        </button>
      </section>
    ) : page === "Plan" ? (
      <Budget key={m} />
    ) : page === "Goals" ||
      page === "Debt Manager" ||
      page === "Investments" ? (
      <Funds
        debt={page === "Debt Manager"}
        investments={page === "Investments"}
      />
    ) : page === "Reports" ? (
      <Reports />
    ) : page === "Settings" ? (
      <Preferences />
    ) : page === "Transactions" ? (
      <Transactions />
    ) : (
      <Tools page={page} />
    );
  return (
    <Context.Provider
      value={{
        d,
        m,
        a,
        update,
        open: d.hidden ? () => notify("Reveal amounts first") : open,
        go: (page) => {
          if (history && !["Reports", "Money Wrapped", "Plan"].includes(page))
            select(d.active!);
          go(page);
        },
        notify,
        select,
      }}
    >
      <div className={"app " + (d.dark ? "dark" : "")}>
        <header className="topbar">
          <Brand />
          <nav>
            {["Today", "Plan", "Add", "Goals", "You"].map((s, i) => {
              const Icon = [Sun, CalendarRange, Plus, Target, UserRound][i];
              return (
                <button
                  key={s}
                  className={i === 2 ? "add" : page === s ? "active" : ""}
                  aria-label={s}
                  onClick={() => navigate(s)}
                >
                  <Icon />
                  <span>{s}</span>
                </button>
              );
            })}
          </nav>
          <div className="flex gap-2">
            <button
              className="circle"
              aria-label={d.hidden ? "Reveal amounts" : "Hide amounts"}
              onClick={reveal}
            >
              {d.hidden ? <EyeOff /> : <Eye />}
            </button>
            <button
              aria-label="Toggle theme"
              className="circle"
              onClick={() => update({ dark: !d.dark })}
            >
              {d.dark ? <Sun /> : <Moon />}
            </button>
          </div>
        </header>
        <main>
          {d.demo && (
            <div className="row demo">
              Demo · January 2031
              <button onClick={() => location.reload()}>Exit demo</button>
            </div>
          )}
          {d.review && !d.hidden && (
            <section className="card mb-5">
              <h2>New month. Fresh start.</h2>
              <p>Recurring plans are ready. Confirm income when it arrives.</p>
              <div className="chips">
                <button onClick={() => update({ review: false })}>
                  Keep budget
                </button>
                <button onClick={() => open({ type: "Set up SpendWise" })}>
                  Change income or target
                </button>
                <button onClick={() => go("Optimizer")}>Optimize</button>
                <button onClick={() => go("History")}>Review last month</button>
              </div>
            </section>
          )}
          {page !== "Today" && (
            <div className="row wrap mb-6">
              <div className="flex gap-3 items-center">
                {tools.includes(page) && (
                  <button aria-label="Back" onClick={() => navigate("You")}>
                    <ArrowLeft />
                  </button>
                )}
                <h1>{page}</h1>
              </div>
              {["Plan", "Reports", "Money Wrapped"].includes(page) && (
                <div className="row">
                  <button
                    aria-label="Previous month"
                    disabled={!d.archives?.[shift(m, -1)]}
                    onClick={() => select(shift(m, -1))}
                  >
                    <ChevronLeft />
                  </button>
                  {pretty(m, true)}
                  <button
                    aria-label="Next month"
                    disabled={!history}
                    onClick={() => select(shift(m, 1))}
                  >
                    <ChevronRight />
                  </button>
                </div>
              )}
            </div>
          )}
          {history && (
            <button className="tint mb-4" onClick={() => select(d.active!)}>
              Archived · Return to current cycle
            </button>
          )}
          <Suspense
            fallback={
              <div className="skeleton" role="status">
                Loading…
              </div>
            }
          >
            <div className="view" key={page}>
              {body}
            </div>
            {modal &&
              (modal.type === "CSV import" ? (
                <Import />
              ) : modal.type.includes("category") || modal.f ? (
                <Editor {...modal} />
              ) : (
                <Entry {...modal} />
              ))}
          </Suspense>
        </main>
        {toast && (
          <div role="status" className="toast">
            {toast.s}
            {toast.undo && (
              <button
                onClick={() => {
                  toast.undo?.();
                  message(undefined);
                }}
              >
                Undo
              </button>
            )}
          </div>
        )}
      </div>
    </Context.Provider>
  );
}
Promise.all([load(), security()])
  .then(([initial, hash]) =>
    createRoot(document.getElementById("root")!).render(
      <App initial={initial} hash={hash} />,
    ),
  )
  .catch(
    () =>
      (document.body.textContent =
        android?"Unable to open encrypted storage. Your files have not been reset. Close and reopen SpendWise.":"Allow browser storage and reload SpendWise."),
  );
