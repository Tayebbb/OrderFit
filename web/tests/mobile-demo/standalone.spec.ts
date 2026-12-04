import { expect, test } from "@playwright/test";

test("mobile owner can use offline FX and download a report after simulated payment", async ({ page }) => {
  const requests: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== "http://localhost:8088" || url.pathname.startsWith("/api/")) {
      requests.push(url.href);
      return route.abort();
    }
    return route.continue();
  });
  await page.goto("/");
  await page.getByText("English", { exact: true }).click();
  await page.getByRole("button", { name: "Fill demo credentials" }).click();
  await page.getByLabel("Password", { exact: true }).fill("wrong-demo-password");
  await page.getByRole("button", { name: "Sign in securely", exact: true }).click();
  await expect(page.getByText("Email or password did not match", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Fill demo credentials" }).click();
  await page.getByRole("button", { name: "Sign in securely", exact: true }).click();
  await page.getByText("Business", { exact: true }).last().click();
  await page.getByText("Currency converter", { exact: true }).click();
  await page.getByRole("textbox", { name: "Amount" }).fill("1000");
  await expect(page.getByText("9.10 USD", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Swap currencies" }).click();
  await expect(page.getByText("109890.11 BDT", { exact: true })).toBeVisible();
  await page.goBack();
  await page.getByText("My Consultations", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "My Consultations", exact: true })).toBeVisible();
  await page.goBack();
  await page.getByRole("button", { name: "Your business plan Sandbox" }).click();
  await page.getByRole("button", { name: "Link Banglalink number" }).click();
  await page.getByRole("button", { name: "Use sample number" }).click();
  await page.getByText("I agree to simulate linking this number. No SMS will be sent.", { exact: true }).click();
  await page.getByRole("button", { name: "Get OTP" }).click();
  await page.getByRole("textbox", { name: "Enter OTP" }).fill("123456");
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await page.getByRole("button", { name: "Payment", exact: true }).click();
  await page.getByRole("button", { name: "Start demo payment" }).click();
  await page.getByRole("textbox", { name: "Demo verification code" }).fill("123456");
  await page.getByRole("button", { name: "Verify demo payment" }).click();
  await expect(page.getByText("Demo payment complete.", { exact: true })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download sample PDF" }).click();
  expect((await download).suggestedFilename()).toBe("decision-report-demo.pdf");
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
});

test("a judge can estimate Apparel packaging and book a consultation locally", async ({ page }) => {
  await page.goto("/");
  await page.getByText("English", { exact: true }).click();
  await page.getByRole("button", { name: "owner", exact: true }).click();
  await page.getByRole("button", { name: "New order", exact: true }).click();
  await page.getByRole("button", { name: "Use sample Apparel order" }).click();
  await page.getByRole("button", { name: "Continue to costs" }).click();
  await page.getByRole("button", { name: "Estimate apparel packaging" }).click();
  await expect(page.getByText(/Packaging estimate · BDT/)).toBeVisible();
  await page.getByRole("button", { name: "Not sure about this? Talk to a consultant" }).click();
  await page.getByRole("button", { name: "Want a second opinion" }).click();
  await page.getByRole("button", { name: /Appointment ·/ }).first().click();
  await page.getByRole("button", { name: "Submit Request" }).click();
  await expect(page.getByRole("heading", { name: "Request confirmed" })).toBeVisible();
  await page.getByRole("button", { name: "My Consultations" }).click();
  await expect(page.getByText("Pending", { exact: true })).toBeVisible();
});
