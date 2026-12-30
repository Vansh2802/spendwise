import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first().click();
const user = async (p: Page, name: string) => {
  await click(p, "You");
  await click(p, name);
};
const fits = async (p: Page) =>
  expect(
    await p.evaluate(() => document.body.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0);
test.beforeEach(async ({ page: p }) => {
  p.on("request",req=>{if(/^https?:/.test(req.url())){expect(new URL(req.url()).origin).toBe("http://127.0.0.1:4173");expect(req.method()).toBe("GET")}})
  await p.clock.setFixedTime(new Date(2031, 0, 12, 12));
  await p.goto("/");
  await expect(p.getByText("Get started")).toBeVisible();
});
test("fresh welcome, responsive screens and accessibility", async ({
  page: p,
}) => {
  await p.waitForTimeout(500);
  await p.screenshot({ path: "test-results/welcome.png" });
  const result = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(result.violations.map((x) => x.id)).toEqual([]);
  for (const width of [320, 360, 390, 412]) {
    await p.setViewportSize({ width, height: 844 });
    await fits(p);
    if (width === 390) await p.screenshot({ path: "test-results/mobile.png" });
  }
  await click(p, "Try demo");
  await p.waitForTimeout(400);await p.screenshot({ path: "test-results/today.png" });
  for (const width of [320, 360, 390, 412]) {
    await p.setViewportSize({ width, height: 800 });
    for (const s of ["Plan", "Goals", "You", "Today"]) {
      await click(p, s);
      await p.waitForTimeout(100);
      await fits(p);
    }
  }
  await click(p, "Exit demo");
  await expect(p.getByText("Get started")).toBeVisible();
});
async function onboard(p: Page) {
  await click(p, "Get started");
  await p.getByLabel("Preferred name").fill("Mira");
  await click(p, "Continue");
  await expect(p.getByLabel("Monthly income")).toHaveValue("");await expect(p.getByLabel("Available cash")).toHaveValue("");await p.getByLabel("Monthly income").fill("27650");
  await p.getByLabel("Available cash").fill("23000");
  await click(p, "Continue");
  await p.getByLabel("Cash savings target").fill("4650");
  await click(p, "Continue");
  await click(p, "Groceries");
  await p.getByLabel("Amount (₹)").fill("2350");
  await click(p, "Add category");
  await click(p, "Continue");
  await click(p, "Skip for now");
  await click(p, "Save plan");
  await expect(p.getByText("Hey, Mira!")).toBeVisible();
}
test("onboarding, UPI, edit, undo and offline reload", async ({
  page: p,
  context,
}) => {
  await p.setViewportSize({ width: 320, height: 720 });
  await onboard(p);
  await click(p, "Add");
  await expect(p.getByLabel("Amount (₹)")).toBeFocused();
  await p.getByLabel("Amount (₹)").fill("81.50");
  await click(p, "Groceries");
  await p.locator("summary").filter({ hasText: "Details" }).click();
  await p.getByLabel("Description").fill("Chai");
  await click(p, "Save transaction");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await p.reload();
  await p.getByText("Chai").click();
  await p.getByLabel("Amount (₹)").fill("90");
  await click(p, "Save transaction");
  await user(p, "Transactions");
  await p.getByText("Chai").click();
  await click(p, "Delete transaction");
  await click(p, "Undo");
  await expect(p.getByText("Chai")).toBeVisible();
  await click(p, "Plan");
  await expect(p.getByText("₹22,910")).toBeVisible();
  await click(p, "Hide amounts");
  await expect(p.locator("body")).not.toContainText("₹");
  await click(p, "Reveal amounts");
  await fits(p);
});
test("category creation, simulation, optimizer and debt", async ({
  page: p,
}) => {
  await click(p, "Try demo");
  await click(p, "Plan");
  await click(p, "+ Category");
  await p.getByLabel("Name", { exact: true }).fill("Tea");
  await p.getByLabel("Base allocation").fill("500");
  await click(p, "Save");
  await click(p, "Simulate");
  await click(p, "Decrease");
  await click(p, "Cancel");
  await expect(p.getByLabel("Planned (₹)").first()).toHaveValue("9800");
  await click(p, "Simulate");
  await click(p, "Decrease");
  await click(p, "Apply changes");
  await expect(p.getByLabel("Planned (₹)").first()).toHaveValue("9700");
  await click(p, "Optimize budget");
  await p.getByText("Aggressive", { exact: false }).first().click();
  p.on("dialog", (d) => d.accept());
  await click(p, "Apply selected changes");
  await user(p, "Debt Manager");
  await click(p, "Record repayment");
  await click(p, "Save transaction");
  await expect(p.getByText(/₹8,740 left/)).toBeVisible();
  await click(p, "Confirm receipt");
  await click(p, "Save transaction");
});
test("Time Machine, cooldown, goals, reports and rollover", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 360, height: 780 });
  await onboard(p);
  await click(p, "Can I Buy It?");
  await p.getByLabel("Price").fill("1375");
  await p.getByLabel("What are you").fill("Art supplies");
  await expect(p.getByText("Within budget")).toBeVisible();
  await p.screenshot({path:"test-results/purchase.png"});await click(p, "Add to cooldown");
  await click(p, "Skip");
  await click(p, "Goals");
  await click(p, "+ Add");
  await p.getByLabel("Name", { exact: true }).fill("Laptop");
  await p.getByLabel("Target (₹)").fill("50000");
  await click(p, "Save");
  await click(p, "Add savings");
  await p.getByLabel("Amount (₹)").fill("1000");
  await click(p, "Save transaction");
  await expect(p.getByText(/2% ·/)).toBeVisible();
  await user(p, "Reports");
  await expect(p.getByText("Weekly review")).toBeVisible();
  await fits(p);
  await p.clock.setFixedTime(new Date(2031, 3, 7));
  await p.reload();
  await expect(p.getByText("New month. Fresh start.")).toBeVisible();
  await click(p, "Review last month");
  await expect(p.getByText("March 2031")).toBeVisible();
  await click(p, "Money Wrapped");
  await click(p, "Next");
});
test("CSV duplicate selection, encrypted restore and PIN", async ({
  page: p,
}) => {
  await onboard(p);
  await user(p, "Transactions");
  await click(p, "Import CSV");
  await p.getByLabel("Statement file").setInputFiles({
    name: "statement.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "Date,Description,Debit,Credit\n02/01/2031,Tea,20,\n02/01/2031,Tea,20,",
    ),
  });
  await expect(p.getByText(/1 possible duplicates/)).toBeVisible();
  await click(p, "Import selected (1)");
  await user(p, "Settings");
  await p.getByLabel("Backup password").fill(crypto.randomUUID());
  const download = p.waitForEvent("download");
  await click(p, "Export encrypted backup");
  const path = await (await download).path();
  await click(p, "Add");
  await p.getByLabel("Amount (₹)").fill("700");
  await click(p, "Save transaction");
  p.on("dialog", (d) => d.accept());
  const reload = p.waitForEvent("load");
  await p.locator("input[type=file]").setInputFiles(path!);
  await reload;
  await click(p, "Plan");
  await expect(p.getByText("₹22,980")).toBeVisible();
  await user(p, "Settings");
  const testCode=String(Math.floor(100000+Math.random()*900000));await p.getByLabel("New app PIN").fill(testCode);
  await click(p, "Set PIN");
  await expect(p.getByText("PIN set for next launch")).toBeVisible();
  await p.reload();
  await p.getByLabel("PIN").fill(testCode);
  await click(p, "Unlock");
  await expect(p.getByText("Hey, Mira!")).toBeVisible();
});
test("monthly cash, investments, transfers, refunds and one-tap template", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 820 });
  await onboard(p);
  await click(p, "Goals");
  await click(p, "+ Transfer");
  await p.getByLabel("Amount (₹)").fill("500");
  await click(p, "Save transaction");
  await expect(p.getByText(/Savings · ₹500/)).toBeVisible();
  await click(p, "Add");
  await p.getByLabel("Amount (₹)").fill("200");
  await p
    .getByRole("combobox", { name: "Type", exact: true })
    .selectOption("Investment");
  await p.getByLabel("Investment type").selectOption("Fixed deposit");
  await click(p, "Save transaction");
  await expect(p.getByText(/Fixed deposit/)).toBeVisible();
  await user(p, "Accounts");
  await click(p, "Internal transfer");
  await p.getByLabel("Amount (₹)").fill("100");
  await p.getByLabel("Destination").selectOption("vault");
  await click(p, "Save transaction");
  await expect(p.getByText("₹600", { exact: true })).toBeVisible();
  await click(p, "Add");
  await p.getByLabel("Amount (₹)").fill("75");
  await click(p, "Groceries");
  await p.getByText(/Details ·/).click();
  await p.getByLabel("Description").fill("Milk");
  await p.getByLabel("Save as quick template").check();
  await click(p, "Save transaction");
  await click(p, "Add");
  await click(p, "Milk ₹75");
  await click(p, "Add");
  await p
    .getByRole("combobox", { name: "Type", exact: true })
    .selectOption("Refund");
  await p.getByLabel("Amount (₹)").fill("50");
  await p
    .getByRole("combobox", { name: "Category", exact: true })
    .selectOption({ label: "Groceries" });
  await click(p, "Save transaction");
  await click(p, "Plan");
  await expect(p.getByText("₹22,100")).toBeVisible();
});
