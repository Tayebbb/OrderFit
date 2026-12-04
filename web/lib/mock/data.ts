import type { BusinessOverviewView, ConstraintsView, CustomerView, DealView, EvaluationResultV1, SessionView } from "../generated-api";

/** Synthetic data for the standalone web build. */
export const demoBusinessId = "00000000-0000-4000-8000-000000000001";
export const demoLogin = { email: "demo@orderfit.local", password: "demo" } as const;
export const demoRoles = ["owner", "commercial_lead", "risk_officer", "auditor", "viewer", "admin"] as const;
export type DemoRole = typeof demoRoles[number];
export const demoOrderIds = ["00000000-0000-4000-8000-000000000041", "00000000-0000-4000-8000-000000000039"];
export const mockSession: SessionView = {
  user_id: "demo-user",
  email: demoLogin.email,
  profile: { full_name: "Demo Owner", preferences: { timezone: "Asia/Dhaka", language: "en", in_app_notifications: true } },
  profile_version: 1,
  memberships: [{ business_id: demoBusinessId, business_name: "Sunrise Apparel", role: "owner" }],
  csrf_token: "demo-csrf",
  expires_at: "2099-01-01T00:00:00Z",
  mfa_supported: false,
  email_verified: true,
  password_recovery_eligible: true,
  is_platform_admin: false,
};

export const mockBusiness = {
  id: demoBusinessId, currency: "BDT", exponent: 2, version: 1, financial_revision: 1,
  profile: { name: "Sunrise Apparel", timezone: "Asia/Dhaka", address: null, phone: null, trade_registration: null, tax_id: null },
};

export const mockCustomers: CustomerView[] = ["Northstar Outfitters", "Harbor & Loom"].map((name, i) => ({
  id: `00000000-0000-4000-8100-00000000000${i + 1}`, version: 1, financial_revision: 1, archived_at: null,
  customer: { name, known_domains: [], red_flags: [] },
}));

export function draft(id: string, reference: string, customerId: string | null, startDate: string): DealView {
  return {
    id, public_ref: reference, status: "awaiting_confirm", version: 1, input_version: 1, financial_revision: 1,
    is_stale: false, live_evaluation_id: null, order_value_minor: null, currency: "BDT", exponent: 2,
    start_date: startDate, opening_cash_minor: "420000", findings: [],
    allowed_actions: ["edit", "confirm", "close"],
    inputs: {
      customer_id: customerId, delivery_date: null, order_date: null, invoice_date: null,
      payment_basis: null, payment_days: null, order_value_minor: null,
      constraints_id: "policy-1", costs: [], opening_cash_minor: "420000", reserve_minor: "150000",
    },
  };
}
export const mockDeals = demoOrderIds.map((id, i): DealView => {
  const order = draft(id, i === 0 ? "PO-2026-041" : "PO-2026-039", mockCustomers[i].id, "2026-12-04");
  const amount = i === 0 ? "1850000" : "920000";
  return {
    ...order, order_value_minor: amount, live_evaluation_id: `evaluation-${i + 1}`,
    status: "awaiting_approval", allowed_actions: ["edit", "confirm", "whatif", "close"],
    inputs: { ...order.inputs, order_value_minor: amount, delivery_date: "2026-12-28", payment_basis: "delivery", payment_days: 45 },
  };
});

const series = ["2026-12-04", "2026-12-11", "2026-12-18", "2026-12-25", "2027-01-01"].map((date, i) => ({ date, balance_minor: String(420000 + i * 35000), reserve_minor: "150000", inflow_minor: "180000", outflow_minor: "145000", net_minor: "35000" }));

export function mockEvaluation(order: DealView, id: string, snapshotId = "demo-snapshot"): EvaluationResultV1 {
  const safe = id !== "evaluation-2";
  return {
    schema_version: "evaluation.v1", id, business_id: demoBusinessId, deal_id: order.id,
    snapshot_id: snapshotId, snapshot_hash: snapshotId, reference_input_hash: snapshotId,
    input_version: order.input_version, financial_revision: order.financial_revision,
    calculator_version: "demo-fixture", start_date: order.start_date, evaluated_at: "2026-12-04T09:00:00Z",
    is_stale: order.is_stale, stale_reasons: [], decision: safe ? "accept_as_is" : "decline_or_renegotiate",
    as_is: {
      option_key: "as_is", rank: null,
      parameters: { kind: "accept", deposit_pct: 0, extension: { days: 0, surcharge_bps: 0 }, eligible_cost_keys: [], offer_id: null, draw_minor: "0" },
      base_incremental_profit_minor: safe ? "260000" : "78000",
      financing_cost_minor: "0", borrowed_minor: "0", profit_given_up_minor: "0",
      scenarios: [{
        scenario: "base", lowest_balance_minor: safe ? "210000" : "90000",
        lowest_headroom_minor: safe ? "60000" : "-60000", hard_feasible: safe, meets_target: safe,
        first_breach_date: safe ? null : "2026-12-18", breaches: [], inherited_baseline_breaches: [],
      }],
      tolerance: { status: safe ? "capped_scan" : "fails_on_time", observed_safe_days: safe ? 7 : null, first_failure_days: safe ? null : 0, scan_cap_days: 7 },
      hard_feasible: safe, meets_target: safe,
    },
    baseline: [], ranked_candidates: [], recommended_option_key: null, summary_scope: "as_is_base",
    assumptions: ["Synthetic demo outcome. Values illustrate the interface."],
    coverage_through: "2027-01-31", coverage_gaps: [], voi_questions: [], sensitivity: [], alerts: [],
    reason_codes: [], allowed_actions: [],
  };
}

export const mockOverview: BusinessOverviewView = {
  business_id: demoBusinessId, as_of: "2026-12-04", primary_currency: "BDT", reserve_floor_minor: "150000", data_warnings: [],
  kpis: { total_balance_minor: "420000", total_balance_change_pct: 8.4, volume_30d_minor: "2770000", total_orders_tested: 2, volume_30d_change_pct: 12.2, pending_reviews_count: 1, pending_reviews_change_pct: -10, protected_headroom_minor: "270000", protected_headroom_status: "safe", protected_headroom_change_pct: 5.1 },
  cashflow: {
    total_inflow_minor: "900000", total_outflow_minor: "725000", total_net_minor: "175000",
    timeline: series.map(({ date, inflow_minor, outflow_minor, net_minor }) => ({ period_key: date, date_range: date, inflow_minor, outflow_minor, net_minor, highlight_note: null })),
  },
  currency_balances: [{ code: "BDT", name: "Bangladeshi taka", symbol: "৳", amount_minor: "420000", pct_allocation: 100, tag: "Demo balance" }],
  delay_sensitivity: [{ delay_days: 0, label: "On time", projected_trough_minor: "210000", reserve_floor_minor: "150000", status: "safe", recommendation: "The sample order stays above reserve." }, { delay_days: 15, label: "15 days late", projected_trough_minor: "145000", reserve_floor_minor: "150000", status: "warning", recommendation: "Request an advance to protect the cash reserve." }],
  verdict_distribution: { feasible_as_is_pct: 50, deposit_required_pct: 50, split_milestones_pct: 0, financing_needed_pct: 0, feasible_as_is_count: 1, deposit_required_count: 1, split_milestones_count: 0, financing_needed_count: 0 },
  recent_settlements: [],
};

export const mockBaseline = { balance: { opening_date: "2026-12-01", opening_cash_minor: "420000", coverage_through: "2027-01-31" }, version: 1, financial_revision: 1 };
export const mockConstraints: { items: ConstraintsView[]; next_cursor: null } = {
  items: [{
    id: "policy-1", version: 1, financial_revision: 1, is_default: true, reserve_minor: "150000",
    owner: { priorities: ["robustness"], target_scenario: "base", min_order_profit_minor: "0", max_financing_cost_minor: "5000", close_call_bps: 500, max_deposit_concession_bps: 1000, max_supplier_extension_days: 30, max_negotiation_rounds: 3, constraints_id: "policy-1", version: 1 },
    scenarios: {
      downside: { order_receipt_delay_days: 7, ar_delay_days: 15, cost_overrun_bps: 500, deposit_follows_delay: false, order_receipt_haircut_bps: 0 },
      severe: { order_receipt_delay_days: 15, ar_delay_days: 30, cost_overrun_bps: 1000, deposit_follows_delay: false, order_receipt_haircut_bps: 0 },
    },
    strategy_space: { offer_ids: [], deposit_pcts: [20, 30, 50], deposit_lead_days: 5, extensions: [] },
  }],
  next_cursor: null,
};

export { series };
