import type { AccountView, ConfirmedInputV1, CustomerView, DealView, DraftInputs, EvaluationResultV1, ExportView, ForkRequest, ForkView, InvoiceInput, InvoiceView, Member, Notification, Operation, Review, SessionView, UserProfile } from "../generated-api";
import type { DocumentView, ExtractedField } from "../documents-api";
import {
  demoBusinessId, demoLogin, demoRoles, draft, mockBaseline, mockBusiness, mockConstraints,
  mockCustomers, mockDeals, mockEvaluation, mockOverview, mockSession, series, type DemoRole,
} from "./data";
import { demoApproval, demoApprovalCode, demoRun, draftBundle, draftMessage, emptyWorkflows, expiresSoon, sampleReply } from "./workflows";

export class DemoError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(message: string, code: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function createDemoService(storage?: Pick<Storage, "getItem" | "setItem">) {
  const key = "orderfit.demo.state.v1";
  type Row = { id: string; version?: number; archived_at?: string | null };
  const initial = {
    session: null as SessionView | null,
    deals: structuredClone(mockDeals),
    customers: structuredClone(mockCustomers),
    business: structuredClone(mockBusiness),
    baseline: structuredClone(mockBaseline),
    policies: structuredClone(mockConstraints.items),
    collections: {} as Record<string, Row[]>,
    operations: {} as Record<string, Operation>,
    evaluations: {} as Record<string, EvaluationResultV1>,
    documents: {} as Record<string, DocumentView[]>,
    fields: {} as Record<string, ExtractedField[]>,
    forks: {} as Record<string, ForkView>,
    exports: {} as Record<string, { content: string; type: string }>,
    workflow: emptyWorkflows(),
    invoices: {} as Record<string, InvoiceView[]>,
    accounts: {} as Record<string, AccountView[]>,
    members: demoRoles.filter(role => role !== "admin").map((role): Member => ({
      user_id: `demo-${role}`, email: `${role}@orderfit.example`, role,
      full_name: `Demo ${role.replaceAll("_", " ")}`, version: 1, revoked_at: null,
    })),
    notifications: [{
      id: "demo-welcome", user_id: "demo-user", deal_id: null, severity: "info",
      title: "Your demo workspace is ready", message: "Start by opening a sample order from the Deals Pipeline.",
      action_url: null, created_at: mockOverview.as_of, read_at: null,
    }] as Notification[],
    adminOverrides: {} as Record<string, boolean>,
  };
  let state = initial;
  try {
    const saved = storage?.getItem(key);
    if (saved) state = { ...initial, ...JSON.parse(saved) };
  } catch { /* Keep a local session if storage is unavailable. */ }
  const save = <T,>(result: T): T => {
    try { storage?.setItem(key, JSON.stringify(state)); } catch { /* Retain in-memory changes. */ }
    return structuredClone(result);
  };
  const find = <T extends Row>(items: T[], id: string): T => {
    const value = items.find(item => item.id === id);
    if (!value) throw new DemoError("This demo record could not be found.", "NOT_FOUND", 404);
    return value;
  };
  const replace = <T extends Row>(items: T[], value: T) => {
    items[items.findIndex(item => item.id === value.id)] = value;
    return save(value);
  };
  function sessionFor(role: DemoRole, email = mockSession.email): SessionView {
    return {
      ...mockSession, email, is_platform_admin: role === "admin",
      memberships: [{ ...mockSession.memberships[0], role: role === "admin" ? "owner" : role }],
    };
  }
  const signIn = (role: DemoRole = "owner", email?: string) => save(state.session = sessionFor(role, email));
  const page = <T,>(items: T[], query: URLSearchParams) => {
    const offset = Number(query.get("offset") ?? query.get("cursor") ?? 0);
    const limit = Number(query.get("limit") ?? 50);
    return { items: items.slice(offset, offset + limit), next_cursor: offset + limit < items.length ? String(offset + limit) : null };
  };
  const grants = new Map<string, string>();
  const required = <T,>(item: T | undefined, noun: string): T => {
    if (!item) throw new DemoError(`Demo ${noun} could not be found.`, "NOT_FOUND", 404);
    return item;
  };
  const evaluationFor = (order: DealView) => {
    const id = required(order.live_evaluation_id ?? undefined, "evaluation");
    return state.evaluations[id] ?? mockEvaluation(order, id);
  };
  const canApprove = () => {
    if (state.session?.memberships[0].role !== "owner")
      throw new DemoError("Switch to the owner role to approve the demo bundle.", "FORBIDDEN", 403);
  };
  function complete(order: DealView, kind: Operation["kind"], resourceId: string, resourceUrl: string) {
    const operationId = crypto.randomUUID();
    const now = new Date().toISOString();
    const operation: Operation = {
      operation_id: operationId, deal_id: order.id, status: "succeeded", kind,
      input_version: order.input_version, financial_revision: order.financial_revision,
      poll_url: `/businesses/${demoBusinessId}/operations/${operationId}`, result_url: resourceUrl,
      version: 1, subphase: "complete", queued_at: now, started_at: now, finished_at: now,
      attempt: 1, cancellation_requested: false,
      result: { kind: "completed", resource_id: resourceId, resource_url: resourceUrl },
    };
    state.operations[operationId] = operation;
    return save(operation);
  }
  function createExport(format: ExportView["schema_version"], content: string, type: string): ExportView {
    const id = crypto.randomUUID();
    state.exports[id] = { content, type };
    return save({
      id, schema_version: format, content_hash: `demo-${id}`,
      download_url: `/api/v1/businesses/${demoBusinessId}/exports/${id}/download`,
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    });
  }
  function request(path: string, method: string, body?: unknown): unknown {
    const url = new URL(path, "https://demo.invalid");
    const [, scope, business, resource, id, action, itemId, command] = url.pathname.split("/");
    const read = method === "GET";
    const input = (body ?? {}) as Record<string, unknown>;
    const workflow = state.workflow;
    if (scope === "auth") {
      if (business === "me") {
        if (!state.session) throw new DemoError("Sign in to the demo.", "UNAUTHENTICATED", 401);
        return state.session;
      }
      if (business === "signin" || business === "signup" || (business === "invitations" && resource === "accept")) {
        const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : undefined;
        if (business === "signin" && email === demoLogin.email && input.password !== demoLogin.password)
          throw new DemoError("Use the displayed demo password.", "INVALID_CREDENTIALS", 401);
        return signIn("owner", email);
      }
      if (business === "signout") return save(state.session = null);
      if (business === "profile" && state.session) {
        const { full_name, preferences } = (input.profile ?? {}) as Partial<UserProfile>;
        const { profile } = state.session;
        return save(state.session = {
          ...state.session, profile_version: state.session.profile_version + 1,
          profile: { full_name: full_name ?? profile.full_name, preferences: { ...profile.preferences, ...preferences } },
        });
      }
      if (business === "csrf") return { csrf_token: "demo-csrf" };
      if (business === "account-access") return {
        contract_version: "account-access.v1", password_recovery: "available", email_verification: "available",
        invitation_email: "disabled", invitation_registration: "available",
      };
      if (business === "step-up") {
        canApprove();
        const bundle = required(workflow.bundles[String(input.bundle_id)], "bundle");
        if (input.password !== demoApprovalCode || input.bundle_hash !== bundle.bundle_hash)
          throw new DemoError("Use the displayed demo approval code.", "INVALID_CREDENTIALS", 401);
        const grantId = crypto.randomUUID();
        grants.set(grantId, bundle.bundle_hash);
        return { grant_id: grantId, bundle_hash: bundle.bundle_hash, expires_at: expiresSoon() };
      }
      return read ? {} : { request_id: crypto.randomUUID(), completed: true };
    }
    if (!state.session) throw new DemoError("Sign in to the demo.", "UNAUTHENTICATED", 401);
    if (scope === "admin") {
      if (!state.session.is_platform_admin) throw new DemoError("Choose the demo admin role.", "FORBIDDEN", 403);
      if (business === "capabilities") return { read_enabled: true, reason: null };
      if (business === "overview") return {
        as_of: mockOverview.as_of, total_users: 6, total_tenants: 1, active_tenants: 1,
        total_orders: state.deals.length, orders_without_value: state.deals.filter(item => item.order_value_minor === null).length,
        order_value_by_currency: [{
          currency: "BDT", amount_minor: state.deals.reduce((total, item) => total + BigInt(item.order_value_minor ?? "0"), BigInt(0)).toString(),
          orders_with_value: state.deals.filter(item => item.order_value_minor !== null).length,
        }],
      };
      if (business === "system") return { checked_at: new Date().toISOString(), status: "ready", checks: { database: null, schema_current: null, storage_writable: null, worker_active: null } };
      if (business === "orders") return page(state.deals.map(order => ({ ...order, business_id: demoBusinessId, created_at: order.start_date })), url.searchParams);
      if (business === "tenants") return page([{ id: demoBusinessId, name: state.business.profile.name, currency: "BDT", timezone: state.business.profile.timezone, status: "active", created_at: mockOverview.as_of }], url.searchParams);
      if (business === "users") {
        if (resource && id === "role" && method === "PATCH") state.adminOverrides[resource] = input.is_platform_admin === true;
        const users = demoRoles.map(role => ({
          id: role, version: role in state.adminOverrides ? 2 : 1, full_name: `Demo ${role.replaceAll("_", " ")}`,
          email: `${role}@orderfit.example`, is_platform_admin: state.adminOverrides[role] ?? (role === "admin"),
        }));
        return read ? page(users, url.searchParams) : save(find(users, resource));
      }
      return { items: [], next_cursor: null };
    }
    if (scope !== "businesses" || business !== demoBusinessId)
      throw new DemoError("This demo business could not be found.", "NOT_FOUND", 404);
    if (!read && state.session.memberships[0].role === "viewer")
      throw new DemoError("Switch to an editable demo role to save changes.", "FORBIDDEN", 403);
    switch (resource) {
      case "overview": return mockOverview;
      case "profile": {
        if (!read) return save(state.business = { ...state.business, profile: { ...state.business.profile, ...(input.profile as object ?? {}) }, version: state.business.version + 1 });
        return state.business;
      }
      case "baseline": {
        if (!read) return save(state.baseline = { ...state.baseline, balance: { ...state.baseline.balance, ...(input.balance as object ?? {}) }, version: state.baseline.version + 1 });
        return state.baseline;
      }
      case "constraints": {
        if (read) return page(state.policies.filter(policy => url.searchParams.get("default_only") !== "true" || policy.is_default), url.searchParams);
        const current = state.policies.find(policy => policy.is_default) ?? state.policies[0];
        const policy = { ...current, ...input, id: crypto.randomUUID(), version: current.version + 1, is_default: true };
        state.policies = [...state.policies.map(item => ({ ...item, is_default: false })), policy];
        return save(policy);
      }
      case "customers": {
        if (id) {
          const customer = find(state.customers, id);
          if (action === "archive" && !read) return replace(state.customers, { ...customer, version: customer.version + 1, archived_at: new Date().toISOString() });
          if (action === "invoices") {
            const invoices = state.invoices[id] ??= [];
            if (read) return page(invoices, url.searchParams);
            const added = ((input.invoices ?? []) as InvoiceInput[]).map(invoice => ({ id: crypto.randomUUID(), customer_id: id, invoice }));
            invoices.push(...added);
            return save(page(added, url.searchParams));
          }
          if (action === "history") {
            const asOf = url.searchParams.get("as_of") ?? mockOverview.as_of;
            const invoices = state.invoices[id] ?? [];
            const overdue = invoices.reduce((total, { invoice }) => {
              const balance = BigInt(invoice.amount_minor) - BigInt(invoice.paid_minor);
              return invoice.due_date < asOf && balance > BigInt(0) ? total + balance : total;
            }, BigInt(0));
            return { as_of: asOf, customer_id: id, paid_count: invoices.filter(row => row.invoice.paid_date).length, open_overdue_minor: overdue.toString(), context_only: true };
          }
          if (method === "PATCH") return replace(state.customers, { ...customer, version: customer.version + 1, customer: { ...customer.customer, ...(input.customer as object ?? {}) } });
          return customer;
        }
        if (read) return page(state.customers, url.searchParams);
        const customer: CustomerView = {
          id: crypto.randomUUID(), version: 1, financial_revision: 1, archived_at: null,
          customer: input.customer as CustomerView["customer"],
        };
        state.customers.push(customer);
        return save(customer);
      }
      case "deals": {
        if (!id) {
          if (read) return page(state.deals, url.searchParams);
          const order = draft(crypto.randomUUID(), String(input.public_ref ?? "Demo order"), typeof input.customer_id === "string" ? input.customer_id : null, String(input.start_date ?? "2026-12-04"));
          state.deals.unshift(order);
          return save(order);
        }
        const order = find(state.deals, id);
        if (action === "review") {
          const inputs = order.inputs;
          const { customer_id, order_value_minor, delivery_date, payment_basis, payment_days } = inputs;
          const policy = state.policies.find(item => item.is_default) ?? state.policies[0];
          const candidate: ConfirmedInputV1 | null = customer_id && order_value_minor && delivery_date && payment_basis && payment_days !== null ? {
            schema_version: "confirmed-input.v1", business_id: business, deal_id: order.id,
            input_version: order.input_version, financial_revision: order.financial_revision, source_revisions: [],
            start_date: order.start_date, currency: order.currency, exponent: 2,
            opening_cash_minor: state.baseline.balance.opening_cash_minor, reserve_minor: policy.reserve_minor,
            baseline_revision: state.baseline.version, coverage_through: state.baseline.balance.coverage_through,
            balance_evidence: [], baseline_events: [],
            order: {
              customer_id, order_value_minor, delivery_date, payment_basis, payment_days,
              customer_version: find(state.customers, customer_id).version, po_number: order.public_ref,
              order_date: inputs.order_date, invoice_date: inputs.invoice_date, costs: inputs.costs,
              convention: "calendar", deposit_discount_bps: 0, deposit_discount_bps_per_10pct: 0,
              cancellation_clause: null, late_penalty_bps_per_day: null,
            },
            offers: [], owner: policy.owner, strategy_space: policy.strategy_space, scenarios: policy.scenarios,
            analysis: { scan_days: 7, max_horizon_days: 1095, max_work_units: 100, sensitivity: [], uncertainty_questions: [] },
            assumptions: ["Synthetic demo data"], conflict_resolutions: [], coverage_acknowledgement: null,
          } : null;
          const review: Review = {
            deal_id: order.id, version: order.version, input_version: order.input_version,
            financial_revision: order.financial_revision,
            candidate_snapshot: candidate,
            snapshot_hash: candidate ? `demo-${order.id}-${order.input_version}` : null, findings: [], required_field_ids: [],
          };
          return review;
        }
        if (!action && method === "PATCH") {
          const inputs: DraftInputs = { ...order.inputs, ...(input.inputs as Partial<DraftInputs>) };
          return replace(state.deals, { ...order, inputs, order_value_minor: inputs.order_value_minor, version: order.version + 1, input_version: order.input_version + 1, is_stale: Boolean(order.live_evaluation_id) });
        }
        if (action === "close" && !read) return replace(state.deals, { ...order, status: "closed", allowed_actions: [], version: order.version + 1 });
        if (action === "decision-export" && !read) {
          const evaluationId = order.live_evaluation_id;
          const evaluation = evaluationId ? state.evaluations[evaluationId] ?? mockEvaluation(order, evaluationId) : null;
          return createExport("decision-export.v1", JSON.stringify({ demo: true, order, evaluation }, null, 2), "application/json");
        }
        if (action === "confirm" && !read) {
          const hash = `demo-${order.id}-${order.input_version}`;
          if (input.snapshot_hash !== hash) throw new DemoError("Refresh the order review before confirming.", "STALE_INPUTS", 409);
          return { snapshot_id: hash, snapshot_hash: hash, input_version: order.input_version, financial_revision: order.financial_revision };
        }
        if (action === "evaluations" && !read) {
          if (input.snapshot_id !== `demo-${order.id}-${order.input_version}`)
            throw new DemoError("Confirm the current order inputs before evaluating.", "STALE_INPUTS", 409);
          const evaluationId = crypto.randomUUID();
          const updated: DealView = { ...order, live_evaluation_id: evaluationId, is_stale: false, status: "awaiting_approval", version: order.version + 1 };
          state.evaluations[evaluationId] = mockEvaluation(updated, evaluationId, String(input.snapshot_id));
          replace(state.deals, updated);
          return complete(updated, "evaluate", evaluationId, `/businesses/${business}/evaluations/${evaluationId}`);
        }
        if (action === "documents") {
          const documents = state.documents[id] ??= [];
          if (read) return page(documents, url.searchParams);
          if (!itemId) {
            const docId = crypto.randomUUID();
            const document: DocumentView = {
              id: docId, deal_id: id, kind: String(input.kind), source_role: String(input.source_role),
              original_filename: String(input.name), mime_type: String(input.type || "application/octet-stream"),
              size_bytes: Number(input.size), uploaded_at: new Date().toISOString(), parse_status: "pending",
              untrusted: true, content_hash: `demo-${docId}`, download_url: `/api/v1/businesses/${business}/deals/${id}/documents/${docId}/download`,
            };
            documents.push(document);
            return save(document);
          }
          if (command === "extract") {
            const document = find(documents, itemId);
            const fields = state.fields[id] ??= [];
            if (!fields.some(field => field.document_id === itemId)) {
              const candidateId = crypto.randomUUID();
              fields.push({
                field_id: crypto.randomUUID(), document_id: itemId, field: "po_number",
                value: order.public_ref, candidate_id: candidateId, status: "extracted", version: 1,
                candidates: [{ id: candidateId, field: "po_number", value: order.public_ref, status: "extracted",
                  source_page: 1, source_quote: "Synthetic demo extraction", confidence: 0.95,
                  source_role: document.source_role, flags: [], provenance: "recorded" }],
              });
            }
            replace(documents, { ...document, parse_status: "parsed" });
            return complete(order, "extract", itemId, document.download_url);
          }
        }
        if (action === "fields") {
          const fields = state.fields[id] ??= [];
          if (read) return { items: fields };
          if (itemId === "resolve") {
            const index = fields.findIndex(field => field.field_id === input.field_id);
            if (index < 0) throw new DemoError("This demo field could not be found.", "NOT_FOUND", 404);
            const field = fields[index];
            const resolution = input.resolution;
            const status = resolution === "rejected" || resolution === "overridden" ? resolution : "confirmed";
            fields[index] = { ...field, status, version: field.version + 1 };
            return save(fields[index]);
          }
        }
        if (action === "actions") return page(Object.values(workflow.runs).filter(run => run.deal_id === id).flatMap(run => run.actions), url.searchParams);
        if (action === "drafts" && !read) {
          const message = draftMessage(order, evaluationFor(order), input);
          workflow.messages[message.identity.message_id] = message;
          return complete(order, "draft", message.identity.message_id, `/businesses/${business}/messages/${message.identity.message_id}`);
        }
        if (action === "explanations" && !read)
          return complete(order, "explain", evaluationFor(order).id, `/businesses/${business}/evaluations/${evaluationFor(order).id}/explanation`);
        if (action === "clause-assessments" && !read) {
          const evaluation = evaluationFor(order);
          const clauseId = crypto.randomUUID();
          workflow.clauses[clauseId] = {
            id: clauseId, deal_id: id, evaluation_id: evaluation.id, clause_text: String(input.clause_text),
            confirmed: { reading: null, evaluable: true, decision: evaluation.decision, recommended_option_key: null, recommended_profit_minor: evaluation.as_is.base_incremental_profit_minor },
            readings: [], decision_changes: false, question: "Confirm the payment trigger and due date with the buyer.",
            provenance: "template", hypotheses_only: true, canonical_changed: false,
          };
          return complete(order, "advisory", clauseId, `/businesses/${business}/deals/${id}/preparation`);
        }
        if (action === "replies" && !read) {
          if (!itemId) {
            const message = required(workflow.messages[String(input.ask_message_id)], "message");
            const reply = sampleReply(message, String(input.body));
            workflow.replies[reply.id] = reply;
            return complete(order, "reply", reply.id, `/businesses/${business}/deals/${id}/preparation`);
          }
          if (command === "review") {
            const reply = required(workflow.replies[itemId], "reply");
            const ids = Array.isArray(input.candidate_ids) ? input.candidate_ids : [];
            const days = reply.candidates.find(candidate => candidate.field === "payment_days" && ids.includes(candidate.id));
            if (input.decision === "apply" && days)
              replace(state.deals, { ...order, inputs: { ...order.inputs, payment_days: Number(days.value) }, input_version: order.input_version + 1, version: order.version + 1, is_stale: true });
            return save(workflow.replies[itemId] = { ...reply, reviewed: true });
          }
        }
        if (action === "acceptances" && !read) {
          const message = required(workflow.messages[String(input.message_id)], "message");
          const acceptanceId = crypto.randomUUID();
          return save(workflow.acceptances[acceptanceId] = {
            id: acceptanceId, deal_id: id, message_id: message.identity.message_id,
            party_id: message.identity.party_id, party_role: message.identity.party_role,
            terms_hash: message.identity.terms_hash, preparation_hash: message.preparation_hash,
            reply_id: typeof input.reply_id === "string" ? input.reply_id : null,
            attestation: String(input.attestation), valid_until: String(input.valid_until),
            recorded_by: "demo-user", recorded_at: new Date().toISOString(), supersedes_id: null, is_stale: false,
            attested_not_independently_verified: true,
          });
        }
        if ((action === "bundles" || action === "compensation-bundles") && !read) {
          const kind = action === "compensation-bundles" ? "compensate" : input.kind === "send_message" ? "send_message" : "commit_plan";
          const messages = (Array.isArray(input.message_ids) ? input.message_ids : []).map(messageId => required(workflow.messages[String(messageId)], "message"));
          if (kind === "send_message" && (!messages.length || messages.some(message => !message.reviewed || message.identity.evaluation_id !== order.live_evaluation_id)))
            throw new DemoError("Review a current demo message before preparing the send bundle.", "INVALID_INPUT", 422);
          const run = workflow.runs[String(input.original_run_id)];
          const actions = Array.isArray(input.original_action_ids) ? input.original_action_ids : [];
          const original = kind === "compensate" && run?.deal_id === id
            ? required(run.actions.find(item => actions.includes(item.id)), "completed action")
            : undefined;
          if (kind === "compensate" && !original)
            throw new DemoError("Select a completed action from this order.", "INVALID_INPUT", 422);
          const bundle = draftBundle(order, evaluationFor(order), kind, messages, original);
          return save(workflow.bundles[bundle.manifest.id] = bundle);
        }
        if (action === "whatifs" && !read && order.live_evaluation_id) {
          const request = input as ForkRequest;
          const forkId = crypto.randomUUID();
          const source = state.evaluations[order.live_evaluation_id] ?? mockEvaluation(order, order.live_evaluation_id);
          const changes = [...(request.changes ?? [])];
          if (!changes.length && request.instruction) {
            const days = request.instruction.match(/\b(\d{1,2})\s*days?\b/i);
            if (days) changes.push({ kind: "customer_delay_days", value: Number(days[1]) });
          }
          if (!changes.length) throw new DemoError("For a demo preview, enter a typed change or a payment delay in days.", "DEMO_INPUT_REQUIRED", 422);
          const stressed = changes.some(change =>
            (change.kind === "customer_delay_days" || change.kind === "ar_delay_days" || change.kind === "cost_overrun_bps") && change.value > 0,
          );
          const outcome: EvaluationResultV1 = {
            ...mockEvaluation(order, stressed ? "evaluation-2" : "evaluation-1"), id: forkId,
          };
          state.forks[forkId] = {
            id: forkId, deal_id: id, request, changes, fork_snapshot: null, outcome, source_result: source,
            source_evaluation_id: source.id, series: [], provenance: request.instruction ? "template" : "typed",
            language_code: request.instruction ? "en" : null, is_stale: false, canonical_changed: false,
          };
          return complete(order, "whatif", forkId, `/businesses/${business}/whatifs/${forkId}`);
        }
        if (action === "preparation") return {
          deal_id: id,
          forks: Object.values(state.forks).filter(fork => fork.deal_id === id).map(fork => ({ ...fork, is_stale: fork.source_evaluation_id !== order.live_evaluation_id })),
          messages: Object.values(workflow.messages).filter(message => message.identity.deal_id === id).map(message => ({
            ...message, is_stale: order.is_stale || message.identity.evaluation_id !== order.live_evaluation_id,
          })),
          replies: Object.values(workflow.replies).filter(reply => reply.deal_id === id),
          acceptances: Object.values(workflow.acceptances).filter(acceptance => acceptance.deal_id === id),
          clause_assessments: Object.values(workflow.clauses).filter(clause => clause.deal_id === id),
          operations: Object.values(state.operations).filter(operation => operation.deal_id === id), has_more: false,
        };
        if (action === "preparation-settings" && itemId === "reset" && !read) {
          for (const [key, message] of Object.entries(workflow.messages))
            if (message.identity.deal_id === id) delete workflow.messages[key];
          return save({ acknowledged: true });
        }
        if (!action) return order;
        break;
      }
      case "operations": if (state.operations[id]) return state.operations[id]; break;
      case "whatifs": {
        const fork = required(state.forks[id], "scenario");
        if (read) return fork;
        if (action === "apply") {
          const order = find(state.deals, fork.deal_id);
          if (order.is_stale || order.live_evaluation_id !== fork.source_evaluation_id)
            throw new DemoError("Re-evaluate the current order before applying a scenario.", "STALE_INPUTS", 409);
          const delay = fork.changes.find(change => change.kind === "customer_delay_days");
          const paymentDays = delay?.kind === "customer_delay_days" ? (order.inputs.payment_days ?? 0) + delay.value : order.inputs.payment_days;
          return replace(state.deals, { ...order, inputs: { ...order.inputs, payment_days: paymentDays }, is_stale: true, version: order.version + 1, input_version: order.input_version + 1 });
        }
        break;
      }
      case "messages": {
        const message = required(workflow.messages[id], "message");
        if (read) return message;
        if (action === "review") return save(workflow.messages[id] = { ...message, reviewed: true });
        if (method === "PATCH") {
          const identity = { ...message.identity, revision: message.identity.revision + 1 };
          for (const key of ["subject", "body", "recipient"] as const)
            if (typeof input[key] === "string") identity[key] = input[key];
          return save(workflow.messages[id] = { ...message, identity, reviewed: false, preparation_hash: crypto.randomUUID() });
        }
        break;
      }
      case "bundles": {
        const bundle = required(workflow.bundles[id], "bundle");
        if (read) return bundle;
        canApprove();
        const order = find(state.deals, bundle.manifest.deal_id);
        if (bundle.manifest.evaluation_id !== order.live_evaluation_id || order.is_stale)
          throw new DemoError("Prepare a fresh bundle for the current evaluation.", "STALE_INPUTS", 409);
        if (action === "approvals") {
          const decision = input.decision === "approved" ? "approved" : "rejected";
          const grant = String(input.step_up_grant_id);
          if (decision === "approved" && grants.get(grant) !== bundle.bundle_hash)
            throw new DemoError("Enter the demo approval code again.", "STEP_UP_INVALID", 422);
          grants.delete(grant);
          const approval = demoApproval(bundle, decision);
          workflow.approvals[approval.id] = approval;
          workflow.bundles[id] = { ...bundle, approval_id: approval.id, allowed_actions: decision === "approved" ? ["execute", "revoke"] : [] };
          return save(approval);
        }
        if (action === "execute") {
          const approval = required(workflow.approvals[bundle.approval_id ?? ""], "approval");
          if (approval.id !== input.approval_id || approval.revoked_at || approval.decision !== "approved")
            throw new DemoError("Approve the bundle before running this simulation.", "FORBIDDEN", 403);
          if (bundle.run_id) return required(state.operations[required(workflow.runs[bundle.run_id], "run").operation_id], "operation");
          const runId = crypto.randomUUID();
          const op = complete(order, "execute", runId, `/businesses/${business}/execution-runs/${runId}`);
          workflow.runs[runId] = demoRun(bundle, approval, op);
          workflow.bundles[id] = { ...bundle, run_id: runId, allowed_actions: [] };
          const status = bundle.manifest.kind === "commit_plan" ? "committed" : bundle.manifest.kind === "send_message" ? "awaiting_reply" : "awaiting_approval";
          const negotiationRound = (order.negotiation_round ?? 0) + (bundle.manifest.kind === "send_message" ? 1 : 0);
          replace(state.deals, { ...order, status, negotiation_round: negotiationRound, version: order.version + 1 });
          return op;
        }
        break;
      }
      case "approvals": {
        const approval = required(workflow.approvals[id], "approval");
        if (read) return approval;
        canApprove();
        if (action === "revoke") {
          const bundle = required(workflow.bundles[approval.bundle_id], "bundle");
          workflow.bundles[approval.bundle_id] = { ...bundle, allowed_actions: ["approve", "reject"] };
          return save(workflow.approvals[id] = { ...approval, revoked_at: new Date().toISOString() });
        }
        break;
      }
      case "execution-runs": if (read) return required(workflow.runs[id], "run"); break;
      case "evaluations": {
        const order = state.deals.find(deal => deal.live_evaluation_id === id);
        if (!order) break;
        const evaluation = { ...(state.evaluations[id] ?? mockEvaluation(order, id)), is_stale: order.is_stale };
        if (action === "catalogue") return { evaluation_id: id, options: [evaluation.as_is], is_stale: evaluation.is_stale };
        if (action === "series") return {
          evaluation_id: id, option_key: "as_is", scenario: "base", currency: "BDT", exponent: 2,
          points: series.map(point => ({
            date: point.date, reserve_minor: point.reserve_minor, effective_floor_minor: point.reserve_minor,
            baseline_close_minor: point.balance_minor, baseline_trough_minor: point.balance_minor,
            candidate_close_minor: point.balance_minor, candidate_trough_minor: evaluation.as_is.scenarios[0].lowest_balance_minor,
          })),
        };
        if (action === "explanation") return {
          evaluation_id: id, option_key: "as_is", sentences: evaluation.assumptions,
          fact_ids: [], provenance: "template", is_stale: evaluation.is_stale,
        };
        return evaluation;
      }
      case "cash-flow": return {
        points: series.map(point => ({ ...point, baseline_close_minor: point.balance_minor, baseline_trough_minor: point.balance_minor })),
        currency: "BDT", exponent: 2,
      };
      case "exports": if (read && action === "download" && state.exports[id]) return state.exports[id]; break;
      case "capabilities": return {
        contract_version: "api.v1", sandbox_only: true, llm_mode: "recorded",
        capabilities: ["order_evaluation", "what_if", "document_extraction", "sandbox_execution"].map(name => ({
          name, status: "implemented", reason: "Local demo simulation", phase: "P7",
        })),
      };
      case "payees":
      case "financing-offers":
      case "cash-events":
      case "invitations": {
        const items = state.collections[resource] ??= [];
        if (resource === "payees" && id && action === "accounts") {
          find(items, id);
          const accounts = state.accounts[id] ??= [];
          if (read) return page(accounts, url.searchParams);
          if (!itemId) {
            const account: AccountView = {
              id: crypto.randomUUID(), payee_id: id, version: 1, last4: String(input.account_number ?? "").slice(-4),
              bank_name: String(input.bank_name), status: "pending", verified_by: null, verified_at: null, verification_source: null,
            };
            accounts.push(account);
            return save(account);
          }
          const account = find(accounts, itemId);
          return replace(accounts, {
            ...account, version: account.version + 1, status: command === "verify" ? "verified" : "revoked",
            verified_by: command === "verify" ? "demo-user" : account.verified_by,
            verified_at: command === "verify" ? new Date().toISOString() : account.verified_at,
            verification_source: command === "verify" ? "owner_attestation" : account.verification_source,
          });
        }
        if (resource === "cash-events" && id === "export" && !read) {
          const rows = ["date,inflow_minor,outflow_minor,net_minor", ...series.map(point =>
            [point.date, point.inflow_minor, point.outflow_minor, point.net_minor].join(","),
          )];
          return createExport("cash-csv.v1", rows.join("\n"), "text/csv");
        }
        if (!id && read) return page(items, url.searchParams);
        if (!id) {
          const itemId = crypto.randomUUID();
          const invitation = resource === "invitations" ? {
            expires_at: expiresSoon(), accepted_at: null, revoked_at: null,
            invitation_url: `/auth/invitations/accept#token=${itemId}`,
            delivery: { status: "not_requested", attempts: 0, last_attempt_at: null, accepted_at: null, delivered_at: null, failure_code: null },
          } : {};
          const item = { ...input, ...invitation, id: itemId, version: 1, archived_at: null };
          items.push(item);
          return save(item);
        }
        if (resource === "invitations" && !read && ["reissue", "revoke"].includes(action)) {
          const item = find(items, id);
          const next = {
            ...item, version: (item.version ?? 0) + 1,
            ...(action === "reissue" ? { expires_at: expiresSoon(), revoked_at: null } : { revoked_at: new Date().toISOString() }),
          };
          return replace(items, next);
        }
        if (action === "archive" || action === "void" || action === "revoke")
          return replace(items, { ...find(items, id), archived_at: new Date().toISOString() });
        if (method === "PATCH") {
          const current = find(items, id);
          return replace(items, { ...current, ...input, version: (current.version ?? 0) + 1 });
        }
        if (!action) return find(items, id);
        return page([], url.searchParams);
      }
      case "members": {
        if (read) return page(state.members, url.searchParams);
        const index = state.members.findIndex(member => member.user_id === id);
        const member = required(state.members[index], "member");
        return save(state.members[index] = {
          ...member, version: member.version + 1, revoked_at: action === "revoke" ? new Date().toISOString() : member.revoked_at,
          role: demoRoles.find((role): role is Member["role"] => role !== "admin" && role === input.role) ?? member.role,
        });
      }
      case "notifications": {
        if (read) return page(state.notifications, url.searchParams);
        const readAt = new Date().toISOString();
        if (id === "read") {
          state.notifications = state.notifications.map(notification => ({ ...notification, read_at: readAt }));
          return save({ request_id: crypto.randomUUID(), completed: true });
        }
        return replace(state.notifications, { ...find(state.notifications, id), read_at: readAt });
      }
      case "audit": return page([], url.searchParams);
    }
    throw new DemoError("This action has no simulation in the frontend demo.", "DEMO_UNAVAILABLE", 422);
  }
  return { request, signIn };
}

let service: ReturnType<typeof createDemoService> | undefined;
export function demoService() {
  if (service) return service;
  let storage: Storage | undefined;
  try { storage = globalThis.localStorage; } catch { /* Optional storage. */ }
  return service = createDemoService(storage);
}
