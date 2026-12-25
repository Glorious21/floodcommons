import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";


async function runExample(page: Page, name: string) {
  await page.goto("./#/assess");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name, exact: true }).click();
  await expect(page).toHaveURL(/#\/results\//);
  await expect(page.locator(".verdict")).toBeVisible();
}
const ruleIds = async (page: Page) =>
  (await page.locator(".option .trace").allTextContents()).map((t) => t.match(/R\d\d/)![0]);

const next = (page: Page) => page.getByRole("button", { name: "Continue" }).click();

test("the landing page runs the real rules as the water rises", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("know your options");
  const slider = page.getByLabel("Drag to flood this sample house");
  await slider.fill("45");
  await expect(page.getByText("5 options match")).toBeVisible();
  await slider.fill("90");
  await expect(page.getByText("See a qualified professional first")).toBeVisible();
  await slider.fill("0");
  await expect(page.getByText("No flooding recorded")).toBeVisible();
  // Twice: the link must still work after scrolling away.
  for (let i = 0; i < 2; i++) {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "The rules" }).click();
    await expect(page.getByRole("heading", { name: "Every answer comes from a rule you can read" })).toBeInViewport();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(slider).toBeInViewport();
  }
});

test("a person can answer every step by hand", async ({ page }) => {
  await page.goto("./#/assess");
  await page.getByRole("checkbox").check();
  await next(page);
  await page.getByRole("radio", { name: "Block or brick" }).check();
  await page.getByRole("radio", { name: "Sandcrete block" }).check();
  await page.getByRole("radio", { name: "Fair" }).check();
  await next(page);
  await page.getByLabel("Highest flood level", { exact: true }).fill("45");
  await page.getByLabel("Indoor floor height", { exact: true }).fill("20");
  await page.getByLabel("Lowest electrical point, slider").fill("40");
  await next(page);
  await page.getByLabel("Floods per year", { exact: true }).fill("3");
  await page.getByRole("radio", { name: "Blocked", exact: true }).check();
  await next(page);
  await page.getByRole("button", { name: "See the options" }).click();
  await expect(page).toHaveURL(/#\/results\//);
  await expect(page.locator(".verdict")).toBeVisible();
  expect(await ruleIds(page)).toEqual(["R02", "R04", "R03", "R08", "R05"]);
});

test("without consent the form is locked and nothing is stored", async ({ page }) => {
  await page.goto("./#/assess");
  await expect(
    page.getByText("Consent is required before any assessment can be recorded."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Deep flood" })).toBeDisabled();
  await page.getByRole("link", { name: "Saved records" }).first().click();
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
  await page.goto("./#/assess");
  await page.getByRole("checkbox").check();
  await next(page);
  await next(page);
  await page.getByLabel("Highest flood level", { exact: true }).fill("999");
  await next(page);
  await expect(page.getByText("Enter a number from 0 to 300.")).toBeVisible();
  await expect(page.getByLabel("Highest flood level", { exact: true })).toBeFocused();
  await page.getByRole("link", { name: "Saved records" }).first().click();
  await expect(page.getByText("No records are saved on this device.")).toBeVisible();
});

test("a record can be shared, corrected, reloaded and deleted", async ({ page }) => {
  await runExample(page, "Shallow flood, block house");
  await page.getByRole("link", { name: "Correct answers" }).click();
  await next(page);
  await page.getByLabel("Highest flood level", { exact: true }).fill("120");
  await next(page);
  await next(page);
  await page.getByRole("button", { name: "Save and see the options" }).click();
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
    // The optional assistant looks for a model on this same computer, which is not the internet.
    const local = r.url().startsWith("http://localhost:11434/");
    if (/^(https?|wss?):/.test(r.url()) && !local && !r.url().startsWith(baseURL!)) {
      outside.push(r.url());
    }
  });
  await page.goto("./");
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await context.setOffline(true);
  const reopened = await context.newPage();
  await page.close();
  await runExample(reopened, "Deep flood");
  const downloading = reopened.waitForEvent("download");
  await reopened.getByRole("button", { name: "Download report" }).click();
  const html = readFileSync(await (await downloading).path(), "utf8");
  // Every option must still say whether a professional has reviewed its rule.
  expect(html).toContain("<strong>Professional review:</strong> Not reviewed");
  expect(html).toContain("Professional referral");
  expect(html).toContain("R06");
  expect(outside).toEqual([]);
});

test("fits a phone without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.goto("./#/assistant");
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.goto("./");
  expect(await overflow()).toBeLessThanOrEqual(0);
  await runExample(page, "Deep flood");
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByRole("link", { name: /Saved records \(/ }).click();
  expect(await overflow()).toBeLessThanOrEqual(0);
});

// A stand-in for the model, so this runs anywhere. The real model is tested by `npm run assistant:test`.
async function standInModel(page: Page, reply: (text: string) => object) {
  await page.route("http://localhost:11434/**", async (route) => {
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    if (route.request().url().endsWith("/api/tags")) {
      return route.fulfill({ headers, json: { models: [{ name: "qwen3:4b" }] } });
    }
    const { messages } = route.request().postDataJSON() as { messages: { content: string }[] };
    return route.fulfill({ headers, json: { message: { content: JSON.stringify(reply(messages.at(-1)!.content)) } } });
  });
  await page.goto("./#/assistant");
  const connect = page.getByRole("button", { name: "Connect" });
  await expect(connect.or(page.getByLabel("Your question"))).toBeVisible();
  if (await connect.isVisible()) await connect.click();
  await expect(page.getByLabel("Your question")).toBeVisible();
}

test("note suggestions need approval, and unsupported ones are dropped", async ({ page }) => {
  await standInModel(page, () => ({
    housing_type: { quote: "Block house", value: "masonry" },
    flood_depth_outside_cm: { quote: "45cm outside", value: 45, unit: "cm" },
    building_condition: { quote: "looks strong", value: "good" },
  }));
  await page.getByRole("link", { name: "Describe your house" }).first().click();
  await expect(page.getByLabel(/Have a field note/)).toHaveCount(0);
  await page.getByRole("checkbox").check();
  await page.getByLabel(/Have a field note/).fill("Block house. Water reach 45cm outside.");
  await page.getByRole("button", { name: "Suggest answers" }).click();
  await expect(page.locator(".suggestions li")).toHaveCount(2);
  const use = page.getByRole("button", { name: /in the form/ });
  await expect(use).toBeDisabled();
  await page.getByRole("checkbox", { name: /House type/ }).check();
  await use.click();
  await expect(page.getByRole("radio", { name: "Block or brick" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Good" })).not.toBeChecked();
  await next(page);
  await expect(page.getByLabel("Highest flood level", { exact: true })).toHaveValue("");
});

test("the assistant answers with the rule's words and refuses the rest", async ({ page }) => {
  await standInModel(page, (text) =>
    text.includes("socket") ? { kind: "rule", rule_ids: ["R02"] } : { kind: "rule", rule_ids: ["R99"] },
  );
  const ask = async (text: string) => {
    await page.getByLabel("Your question").fill(text);
    await page.getByRole("button", { name: "Ask", exact: true }).click();
  };
  await ask("Why raise the sockets?");
  await expect(page.getByText("Electrical work must be done by a qualified electrician")).toBeVisible();
  await ask("Is my house safe?");
  await expect(page.getByText("I cannot say whether a building is safe or sound.")).toBeVisible();
  await ask("What is a good pump?");
  await expect(page.getByText("No rule covers that")).toBeVisible();
});
