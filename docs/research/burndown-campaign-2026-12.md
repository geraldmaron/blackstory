# Burn-down campaign, December 2026

Goal: publish up to 500 new history records from the pending research pool, each one able to stand
an outside fact check. 500 is a ceiling. The pool held 525 rows on 2026-12-12 and the last campaign
turned about 1 in 3 kept rows into a live record, so expect roughly 180 to 230. Do not lower any bar
to raise the count.

Read first: [burndown-wave-runbook.md](burndown-wave-runbook.md) (the command for each stage) and
[backlog-burndown.md](backlog-burndown.md) (why the stages exist). This page adds the campaign's
order, its controls and its stop rules.

## Where things are

| What | Where |
|---|---|
| Tooling | worktree `.claude/worktrees/burndown-waves`, branch `burndown-waves` (staging plus burndown-day1, merged 2026-12-12). Run every script from this worktree. Commits stay local; publishing data needs no push |
| Campaign state | `~/.cache/blackstory/waves/campaign-2026-12-12/` |
| Cohorts | `cohort-A-solid.txt` (157), `cohort-B-partial.txt` (191), `cohort-C-none.txt` (121, 26 NRHP), `cohort-D-conflict.txt` (24), `cohort-held-or-identity.txt` (32, not in this campaign). Shuffled once with a fixed seed; take ids in file order |
| Source packets | `finder/packets/<id>.json`, `finder/leads.json` (copied from the 2026-12-08 finder run) |
| New solid packets | `cohort-A2-solid-new.txt` (15), packets and leads in `finder-nopacket/` (finder run 2026-12-12 on 55 rows that had never been searched: 15 solid, 24 partial, 15 none, 1 conflict). Run after cohort A, same procedure; sweep with `finder-nopacket/leads.json` |
| One wave's work dir | `wave-NN/` inside the campaign dir. Keep it: `verdict-cache.jsonl` and `web-check.jsonl` there let corrections skip reviews already paid for |
| Ledger | `ledger.jsonl` (one line per record per outcome) and `waves.jsonl` (one summary line per wave) |

## Order

1. Cohort A in waves of 40. Wave 1 is the pilot and gets the full audit below.
2. Cohort B, with one Sonnet web-lead pass per row (URLs only, fed to the sweep; never drafted from).
3. Cohort C and the NRHP rows (nomination collector), only while cohort B's yield holds.
4. Cohort D only after its identity conflict is settled by `blackstory-entity-verify`.

## Controls (adversarial review 2026-12-12, Sol plus the campaign lead)

1. **Unconfirmed is held, not passed.** The web check now holds a record for every statement no page
   outside its own sources confirmed (`couldNotCheck`), as well as for contradicted ones. On the
   2026-12-09 wave 63 of 90 records carried such statements and published. A correcting agent cuts
   each statement back to what an outside page confirms or drops it. Attributing a statement does not
   clear it. Two correction passes, then `hold:review-not-converged`.
2. **Affirmative admission before any spend.** Two screeners read each row and its packet: a Sonnet
   subagent and `codex exec -m gpt-6-luna` (read-only). Each must state the subject's identity (one
   subject, its kind, years, a place), why it matters to Black American history, the place a source
   ties it to, and for a person whether they are living and in what public role. Admit only when both
   admit. Both drop: drop. Any split: `hold:screen-split`. No blanket category bans: a war or a
   commemoration can be a record when it has a place and something the catalog lacks.
3. **Drafting by Sonnet, not Haiku.** In the last campaign the orchestrator rewrote 74 of 83 Haiku
   drafts. Sonnet drafts, 8 to 10 rows per agent, from stored evidence only, self-check before reply.
   Summary 400 to 900 characters even though the validator now allows 160. No "first", "only",
   ranking or superlative unless two independent sources state it.
   Give drafters the list of evidence they may cite: registered hosts only, never Wikipedia. In
   wave 1, 16 of 27 drafts were blocked at claim review for citing Wikipedia or unregistered hosts
   because the brief did not say so.
4. **Stage, audit, then publish.** Run `research-batch.ts ... --apply --stage-only` first. It stops
   after both ledgers and the publisher dry run, before anything goes live. Then the audit:
   - Wave 1: every staged record, by independent Opus subagents with web search, 5 records each.
   - Later waves: every high-risk record (living person, any first/only/ranking, a record whose
     claims rest on one host) plus a random quarter of the rest.
   An auditor's finding counts only with a quote from a page it opened. A finding goes to a fresh
   correcting agent and the record reruns. Then publish the passing ids with the same work dir
   (`research-batch.ts ... --apply`, caches make it cheap) and run the live-page check.
5. **Containment.** A confirmed factual error in a live record pauses the campaign. Correct or
   withdraw the record, check every live record that shares its source or failure, republish the
   catalog, purge Cloudflare, and write what happened to `waves.jsonl` before the next wave.
6. **The orchestrator never edits record text.** Corrections come from a fresh agent given the finding
   and the evidence. `--drafter-actor` names the model that wrote the final text.

### Added after wave 1 (5 of 28 admitted rows live, 18%)

7. **Register hosts before drafting, then filter the prompt.** Assess and register every host the
   sweep captured before `session-enrich-prepare.ts` runs, and strip evidence from unregistered hosts
   and Wikipedia out of the prompt itself, not only the brief. Wave 1 lost a whole pass to this.
8. **Whole-evidence copy check before staging.** Run the `session-enrich-apply.ts` dry run (not only
   `--check-only`) before `research-batch.ts`. `--check-only` passed a draft that the apply step then
   quarantined for 18% copied text.
9. **Few safe facts.** Tell drafters that years, counts, amounts, "first", causes and role titles taken
   from one encyclopedia entry are what the web check contradicts. A shorter summary of facts two
   sources share beats a longer one. When the web check's finding is a contested date, one
   correction pass, then hold.
10. **Drop thin rows early.** A row whose only capturable sources are a bare NRHP metadata page or a
    citation page drops before drafting (`hold:thin-evidence`). In wave 1 these cost passes and would
    have ended as 300-character entries.

### Added after wave 2 (9 of 27 admitted rows live, 1 in 3)

11. **Live-name check before screening.** Run the duplicates stage and a name-overlap check against
    live records before the screeners see a row. Wave 2's screeners admitted two records already live,
    and an NRHP church held at publish for sharing a live record's name.
12. **Rerun ids the publisher skips.** `claim_assessment_required` on a record that passed everything
    is a timing race: a later claim review of another record citing the same host adds a lineage
    member and voids the earlier approvals. Rerun the skipped id alone with the same work dir; the
    cached verdicts restamp it. Loosening that check is a gate change for the owner, not a wave.
13. **Hard cycle cap.** Two correction passes per record. An audit finding earns one more, then the
    record holds. Tell correctors the summary floor is 400 characters. A row whose draft draws many
    unconfirmed statements is thin: hold it, do not correct it.
14. **Parallel early work.** Assess hosts and sweep evidence in parallel (three sweep processes) from
    the start; serial sweeping ran about 3 minutes a row.

Reversed by the tribunal (`harness-tribunal-2026-12.md`): the web-check verdict is now filed under
the record's name, text and claims with their citations, so a renamed record or a changed citation
is checked again.

## Workers

At most 10 subagents at once. One `research-batch.ts` process at a time (it runs 4 Sol calls in
parallel and the ChatGPT plan's limit is the bottleneck). Name the model on every spawn.

| Work | Model |
|---|---|
| Admission screen | Sonnet subagent plus `gpt-6-luna` |
| Web leads for rows without a solid packet | Sonnet with web search, 6 to 8 rows each, URLs only |
| Drafting and corrections | Sonnet, fresh agent each time |
| Audit | Opus with web search |
| Claim review, text review, web check | Sol inside `research-batch.ts` |

## Stop rules

- A cohort where fewer than 1 in 4 admitted rows go live stops; report it. Cohort A hit this in
  wave 1 (18%) before controls 7 to 10 existed; the owner chose one re-pilot (wave 2, ids 41 to 80).
  If wave 2 is also under 1 in 4, cohort A stops for good.
- Any confirmed error in a live record: containment (control 5) before anything else.
- The free Exa allowance (about 150 searches a day) runs out: use subagent web search into
  `find-source-leads.ts --search-results`, never paste results into `leadUrls`.

## One orchestrator at a time

The campaign lead starts one wave orchestrator session at a time and waits for its report. Each wave
orchestrator starts fresh, runs exactly one wave, appends its line to `waves.jsonl`, and ends with a
report: admitted, dropped, held (by reason), staged, audit findings, published, live-check result, and
anything the next wave must change.
