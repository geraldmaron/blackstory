# Research harness tribunal, 2026-12-13

A three-seat review of the wave pipeline after two burn-down waves put 15 of 80 candidate rows live.
Seats: Anthropic Fable 5.2 (lead, adjudicator), OpenAI gpt-6.2-astra, Google gemini-4-neon-medium.
Two rounds: independent review, then cross-examination with seven disputes to rule on. The lead
read every code line cited below before accepting a claim about it. Build steps 1 to 5 are built
on branch `harness-tribunal-fixes`; see "What is built" at the end.

Paths are relative to `packages/ops-data/scripts/` unless they start with `packages/` or `docs/`.

## Verdict

Accepted with controls: keep the outside fact check, move it ahead of drafting for risky claims,
and close five holes that let a wrong or hollow record pass today. The harness is not yet reusable
for a second domain; two code locks and about a dozen hard-coded domain strings stand in the way,
and the existing kernel profile is the right place to put them.

## Defects confirmed in code

| # | Defect | Where | What goes wrong |
| --- | --- | --- | --- |
| 1 | The publisher does not enforce the outside fact check | `lib/incremental-publish.ts:1423` (no web-check gate anywhere in the file); verdicts live only in the work dir, `research-batch.ts:308` | A staged id published with the publisher directly, as the stage-only message advises (`research-batch.ts:655`), ships without the check |
| 2 | A correction to a live record skips text review | `lib/incremental-publish.ts:1429-1431` | `--republish --correct` rewrites live prose that no reviewer compared with its claims |
| 3 | A later review of another record voids an earlier approval | `lib/confidence.ts:194-198`, `lib/claim-review-ledger.ts:704-716` | Records that passed every review are skipped with `claim_assessment_required` |
| 4 | The record's name is outside the checked text and outside the cache key | `lib/web-fact-check.ts:65-71`, `:104`; `lib/public-text-review.ts:244` | A wrong name is live now; fixing a name would not rerun the check |
| 5 | Low findings and findings with no quote are dropped | `lib/web-fact-check.ts:136-148` | Four live records carry a finding the check already made; a malformed medium finding fails open |
| 6 | A pass has no warrant and cannot expire | `lib/web-fact-check.ts:121-126`, `research-batch.ts:310-314` | One opened page and no findings passes; a held text resent unchanged can pass on the next draw and stays passed |
| 7 | Three gates give three rules for a contested fact | drafting `lib/entity-enrichment-llm.ts:179-182` (attribute it by name), text review `lib/public-text-review.ts:211-215` (attribution makes the clause supported), web check `lib/web-fact-check.ts:85-86` and control 1 (attribution clears nothing) | A corrected record satisfies one gate by failing another; 10 records ended this way |
| 8 | "Solid" asks for two hosts, one citable, that agree on who the subject is | `lib/source-leads.ts:152-157`, `find-source-leads.ts:521` | 54 of 80 solid packets had one citable source; none is checked for the subject's main fact |
| 9 | Every captured page reaches the drafting prompt | `lib/entity-enrichment-fetch.ts:188-193` | Drafts cite hosts the claim review then refuses |
| 10 | `--check-only` validates less than apply does | `lib/session-enrichment-batch.ts:78-90` against `session-enrich-apply.ts:116-120` | A draft passes the self-check and is quarantined at apply |
| 11 | The living-person review reads evidence of any status | `burndown-wave.ts:458-461` | A quarantined page can approve a living person's record |
| 12 | The place check asks every subject to match the row's state and locality | `lib/evidence-collectors/subject-identity.ts:515`, `:677` | Pages about a battalion, a bank, a book and a national association were quarantined because they do not name the state the row is pinned in (corrected after a row-by-row look; the first reading, that the place was not yet known, was wrong) |
| 13 | Four fact checkers with live search share one work dir | `lib/web-fact-check.ts:160-177`; the text review isolates each record, `session-public-text-review.ts:167-170` | A hostile page could steer a checker to read a sibling's verdict |

Reported and not verified by the lead: the corrector prompt wording at `lib/web-fact-check.ts:99,134`
drives delete-to-pass corrections (the wording is verified; the causal share is not).

## Rulings on the seven disputes

1. **Who reviews claims and text.** Needs validation. gpt-6.1-sol stays until the bake-off below.
   Completeness and voice do not go into the text-review prompt, which already does four jobs;
   completeness is a deterministic check against the fact packet. Astra withdrew its view that Sol
   should own this role.
2. **Order.** Accepted, all three seats: challenge dated, ranked and outcome claims against outside
   pages before drafting. After drafting, check only assertions the packet did not contain. Control,
   from Astra: two warranted facts do not warrant the sentence that joins them with "so" or "which
   led to".
3. **Audit.** Accepted with controls: Opus with search on every high-risk record plus a blind random
   sample of the rest, on the finished rendering including the heading, with caches bypassed. The
   auditor gets the captured evidence, since it could not open the most common source host.
4. **"Solid".** Accepted, Astra's view; Neon conceded. Drop host counting. Grade a minimum fact
   packet claim by claim: verified public name, what the subject is, its defining act or outcome, a
   sourced place where the domain has one. Two hosts can reprint one obituary; one signed judgment
   establishes what it orders.
5. **Kernel.** Accepted with controls, Neon conceded: extend the existing profile, do not add a
   config type. It counts as reusable only after one second-domain case stages and one holds through
   the same runner.
6. **Screener disagreement.** Accepted, Astra's view; Neon conceded. Route by reason: a missing fact
   goes to retrieval, an ambiguous identity holds, and only a real difference of interpretation goes
   to a third reader. A third vote cannot supply a missing source.
7. **Campaign state.** Accepted: the existing research ledger holds verdicts and dispositions; files
   under `~/.cache` speed a rerun and authorize nothing. Defect 1 cannot be closed otherwise.

Lead positions changed by cross-examination:

- A cached pass binds to the capture revision as well as the claim, and can be invalidated (Astra).
- An official record confirms its own content, not that it is the right namesake or was never
  reversed; it still gets an identity and later-events check (Neon).
- A wave damaged by a pipeline defect stays in gross yield. The cohort decision waits until the
  affected rows are replayed (Astra).

## Build order

Each step names what it deletes and how to check it against the two waves already run.

| # | Change | Delete | Check on existing wave data |
| --- | --- | --- | --- |
| 1 | Findings keep a disposition (fixed, accepted with reason, holds). The name is in the checked text and, with cited hosts and a policy version, in the cache key. The latest verdict wins. A finding on the name holds at any severity | The silent low and no-quote filter | Replay the 15 live records: the wrong name and the three known lows surface |
| 2 | Store outside-check verdicts in the ledger; the publisher refuses a record without a current pass; corrections get text review | The `republishingLiveRow` exemption | A direct publisher dry run on wave 2's staged ids blocks any id without a stored pass |
| 3 | Void an approval only when its own supporting capture changes or contradicting evidence arrives | The cluster-wide timestamp veto | Replay Tuskegee, Plessy and Earl Little: none is skipped; an identical recapture does not void |
| 4 | Drafting prompts get only captures from standing hosts; `--check-only` runs the apply validation; the living-person review ignores quarantined evidence; an unknown place does not quarantine a page | The excerpt validator | Wave 1 pass 1 replays with no capture-blocked draft; the 10 quarantined pages are re-judged one by one |
| 5 | One contested-fact rule in drafting, text review and the outside check: state the disagreement with each value and its source; an official record in the packet confirms its own content | Attribution-only clearance; "cut it back or drop it" as the only repair | Re-score the contested items among the 76 findings; the National Register year no longer holds |
| 6 | Minimum fact packet replaces "solid"; screen routes by reason; a passage must distinguish the subject from its nearest namesake before drafting | `hasEnough`; "any split holds" | Blind regrade of the 80 packets: count avoidable drafts and recoverable rows |
| 7 | Challenge risky packet claims before drafting; a completeness gate requires the heading and core answers to match the packet; repair, acquire or hold | Delete-to-pass corrections; the 400-character floor | The live Plessy and Smith texts fail the completeness gate |
| 8 | Model ids move to a routing config; `profileId` is a parameter; place is profile-governed; one environmental-history case stages and one holds | Hard-coded `gpt-6.1-sol` in three files; the single-active-profile throw (`session-public-text-review.ts:221-225`); the unconditional `lat`/`lng` requirement (`lib/incremental-publish.ts:672`) | The bake-off runs with no script edits; the second-domain cases complete through the same runner |

Steps 1 to 5 are bug fixes the three seats agree on. Steps 2 and 3 change a publish gate, so they
need the owner's word. Steps 6 to 8 change the pipeline's shape.

## Reuse: where the domain is wired in

One engine: transitions, capture, selectors, challenge, invalidation, review, ledger. The profile
supplies the rest. Of 17 wave scripts and libs, one imports `@repo/research-kernel` today
(`lib/confidence.ts`), and `packages/research-harness/src/index.ts` re-exports four modules the wave
never calls.

| Profile slot | Wired in today at |
| --- | --- |
| Admission criteria and core questions per entity kind | the campaign brief's screener text; nothing in code |
| Search adapters and lead sources | `lib/source-leads.ts:22-40` (history encyclopedias) |
| Identity and place rules, place optional | `lib/evidence-collectors/subject-identity.ts:266-300` (US states), `lib/incremental-publish.ts:672` |
| Source policy | `lib/source-register.json`, `lib/confidence.ts:13-59` (US government and patent hosts) |
| Drafting voice and allowed topics | `lib/entity-enrichment-llm.ts:158`, `:193-220`, `:492-525` |
| Sensitivity and living-person rules | `burndown-wave.ts:446-470`; the profile's `sensitivityRules` already exist |
| Release destination | `burndown-wave.ts:498` (live-check defaults to this site) |
| Model routing (separate from the profile) | `research-batch.ts:62`, `lib/web-fact-check.ts:169`, `source-assess.ts:128` |

## Model roles

No role moves vendor on opinion. Interim assignments, and the test that decides them:

| Role | Interim | Challenger to test | Why interim |
| --- | --- | --- | --- |
| Runner | Deterministic script; Sonnet 5.5 handles exceptions and never approves its own edits | none | Orchestrators miscounted their own results twice |
| Admission screen | gpt-6-luna, then Sonnet 5.5 on reason-coded uncertainty | Neon low as the third reader on interpretation only | Dispute 6 |
| Lead search | Deterministic collectors, Sonnet 5.5 with search; local 35B ranks leads only | none | Codex search takes 30 minutes or more |
| Drafting and correction | Sonnet 5.5, a fresh agent per correction | Neon medium | Authoring stays on one vendor so review is always cross-vendor |
| Claim and text review | gpt-6.1-sol | Neon medium | Neon made the closest code and rule reading in this tribunal; that is one session, not a measurement |
| Outside fact check | gpt-6.1-sol with search | Opus 5.5 with search | Its 76 findings were nearly all real; it is also the slowest step |
| Audit | Opus 5.5 with search, high-risk plus a blind sample | gpt-6.2-astra | Must differ from the fact checker's vendor |
| Adjudication on frozen evidence | Neon medium | Opus 5.5, Sol | A third vendor when the two reviewers disagree |
| Host assessment | Sonnet 5.5 plus Sol | Neon medium for either seat | Two vendors already; approval of a host never settles a claim |
| Completeness check | Deterministic against the fact packet | none | No model needed once the packet names the core answers |

Three Sol calls are not three independent votes: claim review, text review and the outside check
run on one model today, and the audit is the only cross-vendor check.

**Bake-off.** Sample: the 39 first drafts, the 76 labeled findings, 40 unflagged clauses as
negatives, and 20 seeded failures (wrong name, omitted outcome, namesake). Split by subject and
source lineage. Freeze passages for drafting, fidelity and adjudication arms. Run outside-check arms
live in alternating order and save every passage opened and every access failure, so retrieval is
scored apart from judgment. Report paired counts of material errors caught, false holds, core
omissions caught, abstentions and elapsed time. A role flips when the challenger misses no identity
error, catches as many material errors, and is clearly better on false holds or time; a seat's
recommendation of its own vendor (Neon for review, Astra for both Sol baselines) counts for nothing
until then.

**How the seats performed here.** Neon read the code most closely: nine defects with line numbers
that the lead confirmed, three of them missed by the other two seats, in under five minutes of
model time, and it conceded four disputes on the merits. It lost its first turn by trying a shell
command its mode denies. Astra was strongest on logic: the warrant, independence against host
count, the namesake failure mode and the gross-yield rule are its points. It lost file access in
round 2 and said so instead of citing unread code. The lead's part was measuring the wave data and
checking both seats' claims; neither delegate could see the campaign cache or the database.

## Strongest failure mode of this plan

A fact packet that is thin or about the wrong person makes every later check consistent with the
error: the draft follows the packet, the review confirms the draft, and cached warrants suppress a
second look. Controls: before drafting, require a passage that distinguishes the subject from its
nearest namesake; after publishing, audit a blind random sample of finished pages with caches
bypassed, and stop the wave when the sample turns up a material error.

## Evidence too thin to act on

- One-host records went live at 37% and multi-host at 36%: 39 rows, raw host counts, controls
  changing between waves. Stratify by claim kind and passage coverage before drawing anything.
- The audit's zero high or medium findings across 17 records: the auditors were blocked from the
  main source host and missed three hollow records and a wrong name.
- Check repeatability rests on two sentences. Rerun identical checks blind before sizing it.
- The 10 quarantined pages and the 15 city-level pins need a one-by-one look; neither count
  justifies a weaker identity check or sharper coordinates.
- Wall time has no per-stage breakdown; separate queue waits from active review before forecasting.

## What is built (2026-12-13, branch `harness-tribunal-fixes`)

Steps 1 to 5, each checked against data from the waves already run. Nothing is merged or deployed,
and wave 3 ran on the old code.

| Step | Built | Replay on real data |
| --- | --- | --- |
| 1 | Findings sorted into holds and notes; a finding on the name holds at any severity; a finding with no quote voids the review; verdicts filed under name, text, claims and rule-set version; the latest usable verdict stands, pass or hold; one empty directory per checker call | Four live records rechecked with the real reviewer: the wrong name surfaced as a name finding, the 1908 date surfaced as disputed, and three of the four were held. Two known low findings did not come back on this draw |
| 2 | `--step=web-apply` files verdicts in the ledger; the publisher requires a pass on file (`web_fact_check_required`); a republish is exempt from text review and the web check only while the live name and prose are unchanged | A direct publisher dry run on wave 3's two staged records, which had a cached pass and nothing in the ledger, skipped both |
| 3 | A later lineage row voids an approval only when it records a real lineage finding, not another record's page on the same host | In production, 534 approved claims on 96 records were void under the old rule and none under the new one. All 1,303 lineage rows are of the kind the old rule miscounted |
| 4 | Drafters see only captures on citable hosts; `--check-only` runs the apply validation and needs a read-only database; the living-person review refuses evidence that is not captured | Wave 1's 27 prompts rebuilt: 32 of 88 pages dropped (14 Wikipedia, 18 unregistered hosts), no subject left empty |
| 5 | One contested-fact rule in `lib/contested-fact-rule.ts`, quoted by drafting, text review and the web check, including the official-record clause | A test asserts all three prompts carry it. The re-score of the 76 findings has not been run |

Not built in step 4: the place rule (defect 12). The row-by-row look shows it is a rule about what
kind of subject needs a place match, which belongs with step 6.

Open after this build:

- The integration tests for the ledger queries need a local database with the current schema. The
  one on this machine is older, so the lineage change was checked against production with a
  read-only query and guarded by a unit test on the query text.
- An unregistered host that is in fact a good source (a magazine, a university guide) is now
  invisible to the drafter until its host is assessed, so host assessment has to finish first.
- Any lane that republishes a live record with changed prose now needs a text review and a web
  check on file. Republishing unchanged prose is not affected.
