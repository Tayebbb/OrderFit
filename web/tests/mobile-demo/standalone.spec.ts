import { expect, test } from "@playwright/test";

test("mobile owner can use the offline FX and consultation screens", async ({ page }) => {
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
  await page.getByRole("button", { name: "owner", exact: true }).click();
  await page.getByText("Business", { exact: true }).last().click();
  await page.getByText("Currency converter", { exact: true }).click();
  await page.getByRole("textbox", { name: "Amount" }).fill("1000");
  await expect(page.getByText("9.10 USD", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Swap currencies" }).click();
  await expect(page.getByText("109890.11 BDT", { exact: true })).toBeVisible();
  await page.goBack();
  await page.getByText("My Consultations", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "My Consultations", exact: true })).toBeVisible();
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
});
