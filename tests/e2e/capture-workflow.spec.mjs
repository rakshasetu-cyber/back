import { test, expect } from "@playwright/test";

test("mobile navigation opens as an overlay and closes after navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/overview");

  await page.getByRole("button", { name: "Expand navigation menu" }).click();
  await expect(page.getByText("RakshaSetu", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Close navigation menu overlay" })).toBeVisible();

  await page.getByRole("link", { name: "Captures", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Captures", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Expand navigation menu" })).toBeVisible();
});

test("capture review flows from sample to evidence and export", async ({ page }) => {
  await page.goto("/captures");

  await page.getByRole("button", { name: "Legacy Demo" }).click();
  await expect(page.getByText("Synthetic_weak_sample.pcap", { exact: true }).last()).toBeVisible();

  await page.getByRole("link", { name: "Review analysis overview" }).click();
  await expect(page.getByRole("heading", { name: "Analysis Overview" })).toBeVisible();
  await expect(page.getByText("Policy findings").locator("..")).toContainText("4");

  await page.getByTitle("Red Team perspective").click();
  await expect(page.getByRole("heading", { name: "Attack Surface Overview" })).toBeVisible();
  await expect(page.getByText("Findings are test hypotheses, not proof of exploitability.", { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Attack Surface Overview" })).toBeVisible();
  await page.getByTitle("Blue Team perspective").click();
  await expect(page.getByRole("heading", { name: "Analysis Overview" })).toBeVisible();

  await page.getByRole("link", { name: "Investigate" }).first().click();
  await expect(page.getByRole("heading", { name: "Investigation Workspace" })).toBeVisible();
  await expect(page.getByText("Legacy or null encryption selected")).toBeVisible();

  await page.getByRole("link", { name: "Reports" }).click();
  await expect(page.getByRole("heading", { name: "Reports & Deliverables" })).toBeVisible();
  await expect(page.getByText("Synthetic_weak_sample.pcap", { exact: true }).last()).toBeVisible();
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Download JSON" })).toBeEnabled();
});

test("capture organization, exact search, and report preview stay connected", async ({ page }) => {
  await page.goto("/captures");
  await page.getByRole("button", { name: "Legacy Demo" }).click();

  const name = `review-${Date.now()}.pcap`;
  await page.getByRole("textbox", { name: "Capture name" }).fill(name);
  await page.getByTitle("Save capture name").click();
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible();

  await page.getByRole("textbox", { name: "Filter capture library" }).fill(name);
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
  await page.getByRole("textbox", { name: "Filter capture library" }).fill("no-such-capture");
  await expect(page.getByText("No captures match this filter.")).toBeVisible();

  const globalSearch = page.getByRole("textbox", { name: "Search captures, IP addresses, SPIs, sessions, and findings" });
  await globalSearch.fill("Legacy or null encryption selected");
  const result = page.getByRole("option").filter({ hasText: "Legacy or null encryption selected" }).first();
  await expect(result).toBeVisible();
  await result.click();
  await expect(page).toHaveURL(/\/posture#finding-/);
  await expect(page.getByRole("heading", { name: "Observed Security Posture" })).toBeVisible();

  await page.goto("/reports");
  await page.getByLabel("Analyst notes").fill("Controlled validation handoff note.");
  await page.getByRole("button", { name: "Preview report" }).click();
  await expect(page.getByRole("region", { name: "Report preview" })).toContainText("Controlled validation handoff note.");
});
