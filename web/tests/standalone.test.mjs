import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (["./data", "./workflows"].includes(specifier) && context.parentURL?.includes("/lib/mock/"))
      return nextResolve(`${specifier}.ts`, context);
    return nextResolve(specifier, context);
  },
});

const { createDemoService } = await import("../lib/mock/service.ts");
const { demoBusinessId, demoLogin, demoOrderIds } = await import("../lib/mock/data.ts");
const scope = `/businesses/${demoBusinessId}`;

test("demo roles control access and sign-out clears the local session", () => {
  const demo = createDemoService();
  assert.throws(() => demo.request("/auth/me", "GET"), { status: 401 });
  assert.throws(() => demo.request("/auth/signin", "POST", { ...demoLogin, password: "incorrect" }), { code: "INVALID_CREDENTIALS" });
  assert.throws(() => demo.request("/auth/me", "GET"), { status: 401 });
  assert.equal(demo.request("/auth/signin", "POST", demoLogin).memberships[0].role, "owner");
  demo.signIn("viewer");
  assert.throws(() => demo.request(`${scope}/deals`, "POST"), { status: 403 });
  assert.throws(() => demo.request("/admin/capabilities", "GET"), { status: 403 });
  demo.signIn("admin");
  assert.equal(demo.request("/auth/me", "GET").is_platform_admin, true);
  demo.request("/auth/signout", "POST");
  assert.throws(() => demo.request("/auth/me", "GET"), { status: 401 });
});

test("create, edit, review, evaluate and close an order using local state", () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const demo = createDemoService(storage);
  demo.signIn();
  const customer = demo.request(`${scope}/customers`, "POST", { customer: { name: "Demo buyer", known_domains: [], red_flags: [] } });
  const order = demo.request(`${scope}/deals`, "POST", { public_ref: "DEMO-NEW", customer_id: customer.id });
  const path = `${scope}/deals/${order.id}`;
  assert.equal(demo.request(`${path}/review`, "GET").candidate_snapshot, null);
  demo.request(path, "PATCH", { inputs: { order_value_minor: "50000", payment_days: 30, delivery_date: "2026-12-28", payment_basis: "delivery" } });
  const review = demo.request(`${path}/review`, "GET");
  assert.equal(review.candidate_snapshot.order.order_value_minor, "50000");
  assert.throws(() => demo.request(`${path}/confirm`, "POST", { snapshot_hash: "old" }), { status: 409 });
  const confirmed = demo.request(`${path}/confirm`, "POST", { snapshot_hash: review.snapshot_hash });
  const op = demo.request(`${path}/evaluations`, "POST", confirmed);
  assert.equal(demo.request(op.poll_url, "GET").status, "succeeded");
  assert.equal(demo.request(op.result_url, "GET").deal_id, order.id);
  const scenario = demo.request(`${path}/whatifs`, "POST", { instruction: "Payment delayed by 15 days" });
  assert.equal(demo.request(scenario.result_url, "GET").outcome.decision, "decline_or_renegotiate");
  assert.equal(demo.request(path, "GET").live_evaluation_id, op.result.resource_id);
  const doc = demo.request(`${path}/documents`, "POST", { name: "sample.pdf", size: 420, kind: "po", source_role: "customer_po" });
  demo.request(`${path}/documents/${doc.id}/extract`, "POST");
  assert.equal(demo.request(`${path}/fields`, "GET").items[0].value, "DEMO-NEW");
  const exported = demo.request(`${path}/decision-export`, "POST");
  const downloaded = demo.request(exported.download_url.replace("/api/v1", ""), "GET");
  assert.equal(JSON.parse(downloaded.content).order.id, order.id);
  demo.request(`${path}/close`, "POST");
  const reopened = createDemoService(storage);
  assert.equal(reopened.request(path, "GET").status, "closed");
  assert.equal(reopened.request(`${scope}/deals?limit=1`, "GET").items[0].id, order.id);
  assert.equal(reopened.request(`${scope}/deals/${demoOrderIds[0]}`, "GET").public_ref, "PO-2026-041");
});

test("overview chart keys are unique and customer archives are reflected in later reads", () => {
  const demo = createDemoService();
  demo.signIn();
  demo.request("/auth/profile", "PATCH", { profile: { full_name: "Demo Profile" } });
  assert.equal(demo.request("/auth/me", "GET").profile.full_name, "Demo Profile");
  const overview = demo.request(`${scope}/overview`, "GET");
  for (const keys of [overview.cashflow.timeline.map(point => point.period_key), overview.delay_sensitivity.map(point => point.label)]) {
    assert.ok(keys.every(Boolean));
    assert.equal(new Set(keys).size, keys.length);
  }
  const { items } = demo.request(`${scope}/customers`, "GET");
  demo.request(`${scope}/customers/${items[0].id}/archive`, "POST");
  assert.ok(demo.request(`${scope}/customers/${items[0].id}`, "GET").archived_at);
  assert.throws(() => demo.request(`${scope}/deals/${demoOrderIds[0]}/unknown`, "POST"), { code: "DEMO_UNAVAILABLE" });
});

test("a judge can draft, review, send, parse a response and confirm revised terms in the sandbox", () => {
  const demo = createDemoService();
  demo.signIn();
  const path = `${scope}/deals/${demoOrderIds[0]}`;
  const order = demo.request(path, "GET");
  const draft = demo.request(`${path}/drafts`, "POST", { recipient: "buyer@example.test", party_id: order.inputs.customer_id });
  const message = demo.request(draft.result_url, "GET");
  assert.equal(message.reviewed, false);
  demo.request(`${draft.result_url}/review`, "POST");
  const bundle = demo.request(`${path}/bundles`, "POST", { kind: "send_message", message_ids: [message.identity.message_id] });
  const bundlePath = `${scope}/bundles/${bundle.manifest.id}`;
  assert.throws(() => demo.request(`${bundlePath}/approvals`, "POST", { decision: "approved" }), { code: "STEP_UP_INVALID" });
  const grant = demo.request("/auth/step-up", "POST", { bundle_id: bundle.manifest.id, bundle_hash: bundle.bundle_hash, password: "demo" });
  const approval = demo.request(`${bundlePath}/approvals`, "POST", { decision: "approved", step_up_grant_id: grant.grant_id });
  const execute = demo.request(`${bundlePath}/execute`, "POST", { approval_id: approval.id });
  assert.equal(demo.request(execute.result_url, "GET").actions[0].status, "sent");
  assert.equal(demo.request(`${bundlePath}/execute`, "POST", { approval_id: approval.id }).operation_id, execute.operation_id);
  demo.request(`${path}/replies`, "POST", { ask_message_id: message.identity.message_id, body: "We can pay in 30 days with a 20% advance." });
  const [reply] = demo.request(`${path}/preparation`, "GET").replies;
  assert.deepEqual(reply.candidates.map(candidate => candidate.field), ["payment_days", "deposit_pct"]);
  demo.request(`${path}/replies/${reply.id}/review`, "POST", { decision: "apply", candidate_ids: [reply.candidates[0].id] });
  assert.equal(demo.request(path, "GET").inputs.payment_days, 30);
  assert.equal(demo.request(path, "GET").is_stale, true);
});
