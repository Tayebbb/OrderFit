import type {
  AcceptanceEvidence, ActionView, ApprovalView, BundleView, ClauseAssessment, DealView,
  EvaluationResultV1, ExecutionRun, Operation, PreparedMessage, ReplyView,
} from "../generated-api";
import { demoBusinessId } from "./data";

export const demoApprovalCode = "demo";

export function emptyWorkflows() {
  return {
    messages: {} as Record<string, PreparedMessage>,
    replies: {} as Record<string, ReplyView>,
    acceptances: {} as Record<string, AcceptanceEvidence>,
    clauses: {} as Record<string, ClauseAssessment>,
    bundles: {} as Record<string, BundleView>,
    approvals: {} as Record<string, ApprovalView>,
    runs: {} as Record<string, ExecutionRun>,
  };
}

const now = () => new Date().toISOString();
export const expiresSoon = () => new Date(Date.now() + 30 * 60_000).toISOString();

export function draftMessage(order: DealView, evaluation: EvaluationResultV1, input: Record<string, unknown>): PreparedMessage {
  const id = crypto.randomUUID();
  const partyRole = input.party_role === "supplier" || input.party_role === "lender" ? input.party_role : "customer";
  return {
    identity: {
      message_id: id, business_id: demoBusinessId, deal_id: order.id, evaluation_id: evaluation.id,
      snapshot_id: evaluation.snapshot_id, snapshot_hash: evaluation.snapshot_hash,
      input_version: order.input_version, financial_revision: order.financial_revision,
      option: evaluation.as_is, party_id: String(input.party_id), party_role: partyRole, party_version: 1,
      recipient: String(input.recipient), channel: "email", subject: `Sample payment terms · ${order.public_ref}`,
      body: `Thanks for order ${order.public_ref}. Could you confirm a 30% advance and payment of the balance 30 days after delivery?`,
      terms_hash: id, previous_message_id: null, revision: 1, created_by: "demo-user",
      created_at: now(), expires_at: expiresSoon(), sandbox: true,
    },
    preparation_hash: id, provenance: "template", reviewed: false, is_stale: false, blockers: [], edit_sentences: [],
  };
}

export function sampleReply(message: PreparedMessage, body: string): ReplyView {
  const days = body.match(/\b(\d{1,3})\s*days?\b/i);
  const deposit = body.match(/\b(\d{1,3})\s*%/);
  const candidates: ReplyView["candidates"] = [
    ...(days ? [{ id: crypto.randomUUID(), field: "payment_days" as const, value: days[1], quote: days[0] }] : []),
    ...(deposit ? [{ id: crypto.randomUUID(), field: "deposit_pct" as const, value: deposit[1], quote: deposit[0] }] : []),
  ];
  return {
    id: crypto.randomUUID(), deal_id: message.identity.deal_id, ask_message_id: message.identity.message_id,
    party_id: message.identity.party_id, body, candidates, reviewed: false, bank_change: false,
    injection_flagged: false, provenance: "template", language_code: "en", language_supported: true,
  };
}

export function draftBundle(order: DealView, evaluation: EvaluationResultV1, kind: BundleView["manifest"]["kind"],
  messages: PreparedMessage[], reverse?: ActionView): BundleView {
  const id = crypto.randomUUID();
  const items: BundleView["manifest"]["items"] = kind === "send_message"
    ? messages.map(({ identity: message }) => ({
      kind: "message", key: message.message_id, message_id: message.message_id, party_id: message.party_id,
      party_version: message.party_version, recipient: message.recipient, channel: "email",
      subject: message.subject, body: message.body, terms_hash: message.terms_hash,
    }))
    : kind === "compensate" && reverse
      ? [{ kind: "cancellation", key: id, original_action_id: reverse.id, original_payload_hash: reverse.item_key, reason: "Demo reversal" }]
      : [{ kind: "commitment", key: id, evaluation_id: evaluation.id, option_key: evaluation.as_is.option_key, projections: [] }];
  return {
    manifest: {
      schema_version: "action-bundle.v1", id, business_id: demoBusinessId, deal_id: order.id, evaluation_id: evaluation.id,
      option_key: evaluation.as_is.option_key, snapshot_id: evaluation.snapshot_id, snapshot_hash: evaluation.snapshot_hash,
      input_version: order.input_version, financial_revision: order.financial_revision, source_revisions: [],
      calculator_version: "demo-fixture", kind, strategy: evaluation.as_is.parameters, required_acceptances: [],
      items, created_by: "demo-user", created_at: now(), expires_at: expiresSoon(), sandbox: true,
    },
    bundle_hash: id, allowed_actions: ["approve", "reject"], approval_id: null, run_id: null,
  };
}

export function demoApproval(bundle: BundleView, decision: ApprovalView["decision"]): ApprovalView {
  return {
    id: crypto.randomUUID(), bundle_id: bundle.manifest.id, bundle_hash: bundle.bundle_hash,
    action: bundle.manifest.kind, decision, approver_id: "demo-user", created_at: now(),
    expires_at: expiresSoon(), revoked_at: null, is_stale: false,
  };
}

export function demoRun(bundle: BundleView, approval: ApprovalView, operation: Operation): ExecutionRun {
  const id = operation.result?.kind === "completed" ? operation.result.resource_id : operation.operation_id;
  return {
    id, deal_id: bundle.manifest.deal_id, bundle_id: bundle.manifest.id,
    approval_id: approval.id, operation_id: operation.operation_id, run_kind: bundle.manifest.kind,
    status: "succeeded", sandbox: true, reconciliation_required: false, settlement: null,
    actions: bundle.manifest.items.map(item => ({
      id: crypto.randomUUID(), run_id: id, item_key: item.key, kind: item.kind,
      status: item.kind === "message" ? "sent" : item.kind === "cancellation" ? "voided" : "posted",
      failure: null, executed_at: now(),
    })),
    created_at: now(), started_at: now(), finished_at: now(),
  };
}
