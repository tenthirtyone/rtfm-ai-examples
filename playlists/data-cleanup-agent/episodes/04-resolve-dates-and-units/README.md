# Resolve Ambiguous Dates and Units Explicitly

Companion implementation for [planned video #122](https://github.com/tenthirtyone/rtfm_ai/issues/122). Video production remains pending.

Run once without decisions, then supply the explicit teaching decisions. Compare B record 3’s date and B record 4’s amount. The missing global ID, missing date and invalid amount still require source correction.

## Run the lesson

Requires Node.js 24 or newer. No npm dependencies are needed. From the examples repository root:

```sh
cd playlists/data-cleanup-agent/episodes/04-resolve-dates-and-units
npm run demo -- ambiguity
npm run demo -- ambiguity --decisions fixtures/decisions.json
npm test
```

Inspect `data/ambiguity/unresolved/report.json`. Runs supplied with `--decisions` use the separate `explicit-decisions/` directory. Apply and reconcile stages also save `cleaned.csv`. Reports include original values, normalized values, cell-level conversion rules and evidence, retained extra columns, matching proposals, unresolved questions, and tool events. Apply results include every original row’s disposition. Repeating a run overwrites only that scenario’s generated artifacts.

## What executes

The model decisions are **authored demonstrations**, not captured API responses. Parsing, profiling, mapping validation, conversion, entity matching, CSV generation and reconciliation execute against the actual local fictional files. The optional live model chooses the same tools; it cannot edit supplied decisions or source-owner notes.

`fixtures/a.csv` and `fixtures/b.csv` are conflicting customer-balance snapshots. A stores integer USD cents and ISO dates. B stores explicit per-row amount units and date locale. Its `row_id` identifies an export row; its `client_ref` uses the shared customer namespace. These meanings come from `source-notes.json`, not guesses from values. The canonical schema is `entityId`, `name`, `email`, `joinedDate` (ISO date), and `balanceCents` (integer USD cents).

The explicitly supplied `decisions.json` contains **authored teaching choices**, not approval from the current user. It establishes DMY for one legacy date and USD major units for one amount. With no decisions, those fields remain unresolved. The model cannot silently supply its own choices. Change or omit this file to explore how the result changes.

## Identity and traceability

A shared global ID and normalized email support an identity match. Date and amount must agree before merging. Latest-source metadata selects the updated name while preserving aliases. Conflicting observations quarantine the entire identity group. A matching name alone never merges different global IDs. A missing global ID leaves the likely email match unresolved.

Each original record has a stable file/record reference and physical starting line. The report retains raw cells, original and converted values, source-note or explicit-decision evidence, unmapped columns and final disposition. The export retains all contributing source references. Original CSV files are never overwritten. Preview a rerun from the same originals and choices to reproduce the transformation.

## Expected results

With supplied teaching decisions: 11 source observations = 6 exported customers + 2 merged/duplicate observations + 3 quarantined observations. Known input amounts of 10,850 cents = 7,350 exported + 2,500 merged observations + 1,000 quarantined. One amount is unknown and counted separately. These are **snapshot row-accounting totals**, not additive revenue; repeated snapshots are intentionally included in the original accounting.

Without decisions: 5 exported, 2 merged, 4 quarantined; two unknown amounts. Zero is a valid balance. Missing and invalid amounts remain null in the report and do not become asserted zero balances. Reconciliation rebuilds the expected transformation, checks complete row disposition, and checks the amount equation; tests independently assert the fixture counts and totals and deliberately corrupt the result.

## Try model-selected tool calls

```sh
cp .env.example .env
# Set your own key and an accessible tool-capable model.
npm run demo -- ambiguity --live
```

Optional live mode calls the OpenAI Responses API and may incur charges. It has not been verified with a paid request. The helper has an 18-tool-call limit and a 45-second model-request timeout. A model that stops before the required stage completes produces a nonzero exit and records its stop reason.

## Read the implementation

- `csv.ts`: quoted CSV parsing and export, including embedded newlines.
- `pipeline.ts`: source profiles, mapping validation, normalization, matching, quarantine, lineage and reconciliation.
- `agent.ts`: stage requirements, tools and authored offline calls.
- `model.ts`: optional live client and scripted substitute.
- `demo.ts`: CLI and scenario outputs.
- `agent.test.ts`: CSV edge cases, units/dates, identity boundaries, exact accounting, tamper detection, source immutability and stage gates.

## Limits

This companion handles the two documented source formats, USD amounts and one shared customer-ID namespace. It does not infer arbitrary schemas, exchange currencies, resolve missing identities, correct source errors or validate contact ownership. The fixtures are small enough to process in memory. A real source correction should be recorded with evidence and rerun from preserved originals. No production dataset or external system is changed.
