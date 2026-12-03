# Management request review

The private `/admin/work` inbox uses the admin shell and shared light/dark tokens. It is a reading and decision surface, with one column and no fixed-width evidence tables.

Show the request, execution status, interpretation and exceptions before individual records. A saved request is not a running job. Session research is the default. Explain that work is saved and can resume in another authorized assistant, while computation pauses if its session stops. Offer background research only when the dispatcher is configured. Do not show a background-dispatch error for session work. Approval remains approval to publish the exact changes, but display an approved state until an authorized executor actually publishes and verifies them. Dispatch failure and failed public verification remain visible, with an idempotent retry action.

Each proposed record shows its operation, existing summary when present, proposed summary, jurisdiction, map precision, topics, periods, omissions and blockers. Corrections show the old assertion beside its proposed replacement, the context replacement or removal, and the reason for a changed or withheld map point. Existing coordinates and context remain available in the current-record disclosure. Evidence sits in native disclosures with citations, exact passages, limitations and the basis of review. A self-review must never be presented as a separate reviewer.

Selection binds a decision to the displayed version and hash. Approving means applying and publishing that selected content. Requesting changes needs a reason. Holding a record leaves the other approved records eligible. Blocked records can be selected for changes or hold, but cannot be approved. Published selections cannot be approved again. A changed proposal returns a conflict and requires the affected selection to be reviewed again.

Use labeled fields, visible keyboard focus, 44px minimum action targets, wrapping action rows and readable evidence on narrow screens. Status announcements must not repeatedly announce the whole record during polling. Stop polling hidden tabs. Failed loading must retain a readable error, not appear as an empty inbox. Completion shows verified record links and remaining held items, never a JSON dump.

## Critical journeys and failure checks

Acceptance requirements below do not establish production verification. Cross-proposal phone
selection and queued publication are proposed under the [delivery plan](../plans/work-continuity-and-approval.md).

| ID | Journey | Failure to test | Success evidence |
|---|---|---|---|
| W1 | Stage and resume in a different authorized session | Lost worker, expired lease, wrong client or owner | Same exact revision resumes from the durable checkpoint; stale writes denied. |
| W2 | Audit candidate or live record | Duplicate, expired or contradictory evidence, unsupported address, privacy or policy change | Independently supported decision, or a named hold and reopen trigger. Passed unchanged checks can be reused. |
| W3 | Owner reviews and confirms on a phone | Changed filters or baseline, blocked or duplicated targets, auth expiry, double tap, lost response | Explicit frozen IDs and versions, visible count and exclusions; changed selection requires re-review; same retry finds one receipt. Max 500; 501 rejected. |
| W4 | Publish and confirm | Duplicate job, competing publisher, failure before commit or after activation | Per-record results; public page, API, search and map verified as applicable. Retry readback, not the committed write. Mobile release proof is separate. |
| W5 | Close, merge, hold or retract | Incorrect disposition, broken redirects, privacy leakage or unsafe rollback | Separate intake and public outcomes with reasons, references and verified dependent surfaces. |
| W6 | Open review notification and recover | Missing, duplicated or stale alert | Sign-in-gated inbox remains authoritative; opening a link never approves. |

Test on actual iPhone Safari with VoiceOver, flaky network, refresh and re-authentication.
Record build, environment, fixture, result and next owner in dated evidence, not in this matrix.

## Implementation baseline

Implemented in `apps/web/src/admin/work/`. The actual inbox was exercised at 390px in both themes and at 1280px against an isolated database. Evidence disclosure, claim/context/map corrections, disabled approval for blocked records, hold, request submission, keyboard focus and failed dispatch were checked. Hosted continuation and native-device behavior remain unverified.

Inline links and checkbox accents use the theme-aware accent token. The shared admin footer
uses surface/ink/accent tokens together; never invert its background token while retaining
fixed pale text. This was observed to hide the footer label in dark mode during review QA.
