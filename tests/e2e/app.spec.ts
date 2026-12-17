import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const BANNER =
  "DEMO VALUES - NOT ENGINEERING GUIDANCE. Rules not yet reviewed by a qualified professional.";

async function runExample(page: Page, name: string) {
  await page.goto("./#/");
  await page.getByRole("checkbox").check();
  await page.getByLabel("Fill in a made-up house").selectOption({ label: name });
  await page.getByRole("button", { name: "Compare options" }).click();
  await expect(page.getByText(BANNER)).toBeVisible();
}
const ruleIds = async (page: Page) =>
  (await page.locator(".option .trace").allTextContents()).map((t) => t.match(/R\d\d/)![0]);

test("without consent the form is locked and nothing is stored", async ({ page }) => {
  await page.goto("./");
  await expect(
    page.getByText("Consent is required before any assessment can be recorded."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Compare options" })).toBeDisabled();
  await page.getByRole("link", { name: "Saved records" }).click();
  await expect(page.getByText("No records are saved on this device.")).toBeVisible();
});

test("shallow flood shows five ranked options with their details", async ({ page }) => {
  await runExample(page, "Shallow flood, block house");
  expect(await ruleIds(page)).toEqual(["R02", "R04", "R03", "R08", "R05"]);
  await expect(page.getByText("This assumes")).toHaveCount(5);
  await expect(page.getByText("Caution", { exact: true })).toHaveCount(5);
});

test("deep flood and poor building show the referral and hide unsafe rules", async ({ page }) => {
  for (const name of ["Deep flood", "Building in poor condition"]) {
    await runExample(page, name);
    await expect(page.getByRole("alert")).toContainText("qualified professional");
    const ids = await ruleIds(page);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids).not.toContain("R05");
    expect(ids).not.toContain("R07");
    await expect(
      page.getByText("General information only. Not advice for your building."),
    ).toHaveCount(ids.length);
  }
});

test("missing evidence and no flooding show a message and no options", async ({ page }) => {
  await runExample(page, "Building condition not known");
  await expect(page.getByText("Please complete: how the building looks.")).toBeVisible();
  await expect(page.locator(".option")).toHaveCount(0);
  await runExample(page, "No flooding");
  await expect(page.getByText("No flooding was recorded")).toBeVisible();
  await expect(page.locator(".option")).toHaveCount(0);
});

test("impossible numbers are explained and not saved", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("checkbox").check();
  await page.getByLabel("Highest flood level").fill("999");
  await page.getByRole("button", { name: "Compare options" }).click();
  await expect(page.getByText("Enter a number from 0 to 300.")).toBeVisible();
  await expect(page.getByLabel("Highest flood level")).toBeFocused();
  await page.getByRole("link", { name: "Saved records" }).click();
  await expect(page.getByText("No records are saved on this device.")).toBeVisible();
});

test("a record can be shared, corrected, reloaded and deleted", async ({ page }) => {
  await runExample(page, "Shallow flood, block house");
  await page.getByRole("link", { name: "Correct answers" }).click();
  await page.getByLabel("Highest flood level").fill("120");
  await page.getByRole("button", { name: "Save and compare options" }).click();
  await expect(page.getByRole("alert")).toContainText("qualified professional");
  await page.getByRole("link", { name: "Saved records (1)" }).click();
  await page.getByRole("radio", { name: "Public" }).check();
  await expect(page.getByText("Fewer than 5")).toBeVisible();
  await expect(page.getByText("Sharing level saved for record 1.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("radio", { name: "Public" })).toBeChecked();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete record" }).click();
  await expect(page.getByText("Record 1 was deleted from this device.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("No records are saved on this device.")).toBeVisible();
});

test("works with the internet off, including after reopening", async ({ page, context, baseURL }) => {
  const outside: string[] = [];
  context.on("request", (r) => {
    // Web traffic only: Edge's own edge:// pages are not requests made by the app.
    if (/^(https?|wss?):/.test(r.url()) && !r.url().startsWith(baseURL!)) {
      outside.push(r.url());
    }
  });
  await page.goto("./");
  await expect(page.getByText("Ready to use without internet.")).toBeVisible();
  await context.setOffline(true);
  const reopened = await context.newPage();
  await page.close();
  await runExample(reopened, "Deep flood");
  const downloading = reopened.waitForEvent("download");
  await reopened.getByRole("button", { name: "Download report" }).click();
  const html = readFileSync(await (await downloading).path(), "utf8");
  expect(html).toContain(BANNER);
  expect(html).toContain("Professional referral");
  expect(html).toContain("R06");
  expect(outside).toEqual([]);
});

test("fits a phone without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.goto("./");
  expect(await overflow()).toBeLessThanOrEqual(0);
  await runExample(page, "Deep flood");
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByRole("link", { name: /Saved records \(/ }).click();
  expect(await overflow()).toBeLessThanOrEqual(0);
});
