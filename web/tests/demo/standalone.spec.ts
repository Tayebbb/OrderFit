import { expect, test } from "@playwright/test";
import { demoOrderIds } from "../../lib/mock/data";

test("demo routes, pipeline search and role switching work without network services", async ({ page }) => {
  const errors: string[] = [];
  const serviceRequests: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== "http://127.0.0.1:3011" || url.pathname.startsWith("/api/")) {
      serviceRequests.push(url.href);
      await route.abort();
    } else await route.continue();
  });
  await page.goto("/auth/signin");
  await page.getByRole("button", { name: "Fill demo credentials" }).click();
  await page.getByLabel("Password", { exact: true }).fill("wrong-demo-password");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.getByRole("alert").getByText("Invalid email or password.")).toBeVisible();
  await page.getByRole("button", { name: "Fill demo credentials" }).click();
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Cash Flow", exact: true })).toBeVisible();
  const skipTour = page.getByRole("button", { name: "Skip Tour" }).first();
  if (await skipTour.isVisible()) await skipTour.click();
  await page.goto("/deals");
  const search = page.getByRole("textbox", { name: "Search orders" });
  await expect(page.getByText("PO-2026-041", { exact: true })).toBeVisible();
  await search.fill("Harbor");
  await expect(page.getByText("PO-2026-039", { exact: true })).toBeVisible();
  await expect(page.getByText("PO-2026-041", { exact: true })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Demo role" }).selectOption("viewer");
  await expect(page.getByRole("link", { name: "Evaluate New Order", exact: true })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Demo role" }).selectOption("owner");
  await page.goto(`/deals/${demoOrderIds[0]}`);
  await expect(page.getByRole("button", { name: "Re-evaluate" })).toBeEnabled();
  await page.getByRole("button", { name: "Re-evaluate" }).click();
  await expect(page.getByRole("button", { name: "Re-evaluate" })).toBeEnabled();
  await page.goto(`/deals/${demoOrderIds[0]}/negotiate`);
  await page.getByRole("button", { name: "Use sample recipient" }).click();
  await page.getByRole("button", { name: "Generate Message Draft" }).click();
  await page.getByPlaceholder("Sign off: 'I reviewed terms and recipient.'").fill("I reviewed the sample terms and recipient.");
  await page.getByRole("button", { name: "Approve Draft" }).click();
  await page.getByRole("button", { name: "Prepare send bundle" }).click();
  await page.getByLabel("Demo approval code").fill("demo");
  await page.getByRole("button", { name: "Re-authenticate and approve this exact bundle" }).click();
  await page.getByRole("button", { name: "Execute in sandbox" }).click();
  await expect(page.getByText("Run succeeded", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Record incoming reply" }).click();
  await page.getByRole("button", { name: "Use sample reply" }).click();
  await page.getByRole("button", { name: "Submit Reply for Parsing" }).click();
  await expect(page.getByRole("heading", { name: "Incoming Counter-Proposals (1)" })).toBeVisible();
  for (const path of [
    "/cash-flow", "/deals/customers", "/deals/new", "/deals/sources", "/financing",
    "/payees", "/risk-constraints", "/audit-log", "/settings", "/users", "/useraccess",
    "/orders", "/sandbox", `/deals/${demoOrderIds[0]}/documents`,
    `/deals/${demoOrderIds[0]}/negotiate`, `/deals/${demoOrderIds[0]}/reply`,
    "/deals/new/validate", `/deals/${demoOrderIds[0]}/confirm`,
  ]) {
    await page.goto(path);
    await expect(page.getByRole("main").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "This page couldn’t load" })).toHaveCount(0);
  }
  await page.goto("/overview");
  await page.getByRole("combobox", { name: "Demo role" }).selectOption("admin");
  for (const path of ["/admin", "/admin/engine", "/admin/logs", "/admin/orders", "/admin/security", "/admin/system", "/admin/tenants", "/admin/users"]) {
    await page.goto(path);
    await expect(page.getByText("Demo admin access", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "This page couldn’t load" })).toHaveCount(0);
  }
  for (const path of ["/", "/auth/signup", "/auth/forgot-password", "/auth/reset-password", "/auth/verify-email", "/auth/invitations/accept"]) {
    const response = await page.goto(path);
    expect(response?.ok()).toBe(true);
    await expect(page.getByRole("heading", { name: "This page couldn’t load" })).toHaveCount(0);
  }
  expect(serviceRequests).toEqual([]);
  expect(errors).toEqual([]);
});
