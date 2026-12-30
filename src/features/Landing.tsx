import { lazy, useState, Suspense } from "react";
import {
  ArrowRight,
  Sun,
  Moon,
  LockKeyhole,
  WifiOff,
  UserRoundCheck,
  Play,
} from "lucide-react";
import { seed, fresh, type Data } from "../model";
const Wizard = lazy(() => import("./Welcome"));
export function Brand() {
  return (
    <div className="wordmark">
      <svg viewBox="0 0 40 40" width="40" height="40" fill="currentColor">
        <path
          d="M4 16A14 14 0 0 1 18 2h19l-7 10H18q-4 0-5 4zM36 24a14 14 0 0 1-14 14H3l7-10h12q4 0 5-4zM4 20h32l-6 6H4z"
          transform="translate(0 -2)"
        />
        <path d="M4 16h32l-5 5H4z" />
      </svg>
      SpendWise
    </div>
  );
}
export function Welcome({
  initial,
  finish,
  back,
}: {
  initial?: Data;
  finish: (x: Data) => void;
  back?: () => void;
}) {
  const [step, to] = useState(initial ? 1 : 0),
    [v, patch] = useState(initial || fresh);
  if (step)
    return (
      <Suspense
        fallback={
          <div className={"app p-6 " + (v.dark ? "dark" : "")}>
            <Brand />
            <div className="skeleton mt-5">Loading setup…</div>
          </div>
        }
      >
        <Wizard initial={v} finish={finish} back={back || (() => to(0))} />
      </Suspense>
    );
  return (
    <div className={"app welcome " + (v.dark ? "dark" : "")}>
      <div className="welcomeBox">
        <div className="row">
          <Brand />
          <button
            className="circle"
            aria-label="Toggle theme"
            onClick={() => patch({ ...v, dark: !v.dark })}
          >
            {v.dark ? <Sun /> : <Moon />}
          </button>
        </div>
        <>
          <div className="landing">
            <div className="copy">
              <div className="eyebrow">
                <i />
                Spend smarter. Live better.
              </div>
              <h1>
                Take control of
                <br />
                your money,
                <br />
                <span>
                  without
                  <br className="phoneBreak" /> overthinking it.
                </span>
              </h1>
              <p>
                Plan your month, check before you spend, and build savings at
                your own pace.
              </p>
              <div className="actions">
                <button className="primary" onClick={() => to(1)}>
                  Get started <ArrowRight />
                </button>
                <button className="secondary" onClick={() => finish(seed())}>
                  <Play size={17} fill="currentColor" />
                  Try demo
                </button>
              </div>
            </div>
            <div className="art">
              <div className="orbit" />
              <div className="orbit second" />
              <picture>
                <source media="(max-width:730px)" srcSet="/compact.webp" />
                <img
                  src="/wallet.webp"
                  alt=""
                  width={990}
                  height={990}
                  fetchPriority="high"
                />
              </picture>
            </div>
          </div>
          <footer>
            <span>
              <LockKeyhole />
              Private by design
            </span>
            <span>
              <WifiOff />
              Works offline
            </span>
            <span>
              <UserRoundCheck />
              No sign-up
            </span>
          </footer>
        </>
      </div>
    </div>
  );
}
