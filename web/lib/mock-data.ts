/** Local-only fixtures used by the standalone web build. Shapes mirror the generated API contracts. */
export const mockSession = {
  user_id: "demo-user",
  email: "demo@orderfit.local",
  profile: { full_name: "Demo Owner", locale: "en", timezone: "Asia/Dhaka", preferences: { timezone: "Asia/Dhaka", language: "en", in_app_notifications: true } },
  profile_version: 1,
  memberships: [{ business_id: "demo-business", business_name: "Sunrise Apparel", role: "owner" }],
  csrf_token: "demo-csrf",
  expires_at: "2099-01-01T00:00:00Z",
  mfa_supported: false,
  email_verified: true,
  password_recovery_eligible: true,
  is_platform_admin: true,
};

export const mockBusiness = {
  id: "demo-business", name: "Sunrise Apparel", currency: "BDT", version: 1,
  financial_revision: 1, sector: "apparel", status: "active",
};

export const mockCustomers = [
  { id: "customer-1", customer: { name: "Northstar Outfitters", email: "buyer@northstar.example" }, status: "active" },
  { id: "customer-2", customer: { name: "Harbor & Loom", email: "buying@harbor.example" }, status: "active" },
];

export const mockDeals = [
  {
    id: "deal-1", public_ref: "PO-2026-041", status: "open", version: 1, input_version: 1, financial_revision: 1,
    is_stale: false, live_evaluation_id: "evaluation-1", order_value_minor: "1850000", currency: "BDT",
    findings: [], allowed_actions: ["whatif", "review", "accept"],
    inputs: { customer_id: "customer-1", delivery_date: "2026-12-28", payment_days: 45, payment_basis: "delivery", order_value_minor: "1850000" },
  },
  {
    id: "deal-2", public_ref: "PO-2026-039", status: "open", version: 1, input_version: 1, financial_revision: 1,
    is_stale: false, live_evaluation_id: "evaluation-2", order_value_minor: "920000", currency: "BDT",
    findings: [], allowed_actions: ["whatif", "review"],
    inputs: { customer_id: "customer-2", delivery_date: "2027-01-14", payment_days: 30, payment_basis: "shipment", order_value_minor: "920000" },
  },
];

const series = ["2026-12-04", "2026-12-11", "2026-12-18", "2026-12-25", "2027-01-01"].map((date, i) => ({ date, balance_minor: String(420000 + i * 35000), reserve_minor: "150000", inflow_minor: "180000", outflow_minor: "145000", net_minor: "35000" }));

export const mockEvaluation = (id: string) => ({
  id, is_stale: false, decision: id === "evaluation-1" ? "accept_as_is" : "review",
  as_is: { base_incremental_profit_minor: id === "evaluation-1" ? "260000" : "78000", scenarios: [{ scenario: "base", lowest_balance_minor: id === "evaluation-1" ? "210000" : "90000", hard_feasible: id === "evaluation-1" }] },
  scenarios: [], evaluated_at: "2026-12-04T09:00:00Z", provenance: { sector: "apparel", engine: "demo-mock" },
});

export const mockOverview = {
  as_of: "2026-12-04", primary_currency: "BDT", reserve_floor_minor: "150000", data_warnings: [],
  kpis: { total_balance_minor: "420000", total_balance_change_pct: 8.4, evaluated_volume_minor: "2770000", volume_30d_change_pct: 12.2, pending_reviews: 1, pending_reviews_change_pct: -10, protected_headroom_minor: "270000", protected_headroom_change_pct: 5.1 },
  cashflow: { timeline: series },
  currency_balances: [],
  delay_sensitivity: [{ delay_days: 0, lowest_balance_minor: "210000", projected_trough_minor: "210000", reserve_floor_minor: "150000", status: "safe" }, { delay_days: 15, lowest_balance_minor: "145000", projected_trough_minor: "145000", reserve_floor_minor: "150000", status: "warning" }],
  verdict_distribution: { accept_as_is: 1, accept_with_terms: 0, review: 1, decline: 0 },
  recent_settlements: [],
};

export const mockBaseline = { balance: { opening_date: "2026-12-01", opening_cash_minor: "420000", coverage_through: "2027-01-31" }, version: 1, financial_revision: 1 };
export const mockConstraints = { items: [{ id: "policy-1", version: 1, is_default: true, reserve_minor: "150000", owner: { kind: "owner", priorities: ["cash_preservation"], target_scenario: "base", min_order_profit_minor: "0", max_financing_cost_minor: "5000", close_call_bps: 500, max_deposit_concession_bps: 1000, max_supplier_extension_days: 30, max_negotiation_rounds: 3 }, scenarios: { downside: { order_receipt_delay_days: 7, ar_delay_days: 15, cost_overrun_bps: 500 }, severe: { order_receipt_delay_days: 15, ar_delay_days: 30, cost_overrun_bps: 1000 } }, strategy_space: { offer_ids: [], deposit_pcts: [20, 30, 50] } }], next_cursor: null };

export function mockResponse<T>(path: string, method: string, body?: unknown): T {
  if (path === "/auth/me" || path === "/auth/signin" || path === "/auth/signup") return mockSession as T;
  if (path === "/auth/csrf") return { csrf_token: "demo-csrf" } as T;
  if (path.includes("/overview")) return mockOverview as T;
  if (path.endsWith("/profile")) return mockBusiness as T;
  if (path.endsWith("/baseline")) return mockBaseline as T;
  if (path.includes("/constraints")) return mockConstraints as T;
  if (path.includes("/customers/") && !path.endsWith("/customers")) return mockCustomers[0] as T;
  if (path.endsWith("/customers")) return { items: mockCustomers, next_cursor: null } as T;
  if (path.endsWith("/deals") || path.includes("/deals?")) return { items: mockDeals, next_cursor: null } as T;
  const deal = mockDeals.find(item => path.includes(`/deals/${item.id}`));
  if (deal) {
    if (path.includes("/review")) return { status: "ready", findings: [], version: 1 } as T;
    if (path.includes("/evaluations/")) return mockEvaluation(deal.live_evaluation_id) as T;
    return deal as T;
  }
  if (path.includes("/evaluations/")) return mockEvaluation("evaluation-1") as T;
  if (path.includes("/payees") || path.includes("/financing-offers") || path.includes("/members") || path.includes("/notifications") || path.includes("/audit")) return { items: [], next_cursor: null } as T;
  if (path.includes("cash-flow")) return { points: series, currency: "BDT" } as T;
  if (method !== "GET") return { ...((body && typeof body === "object") ? body : {}), id: "demo-operation", status: "accepted" } as T;
  return { items: [], next_cursor: null } as T;
}
