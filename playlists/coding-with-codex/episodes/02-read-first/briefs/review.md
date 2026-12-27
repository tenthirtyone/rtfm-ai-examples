# Review finding, then verification

The filter-stage fixture (`snapshots/03-filter-review.ts`) joins title arguments but does not trim whitespace. `add "   "` passes its truthiness check and saves a visually blank title.

Reproduce the finding with the CLI, record the before/after file contents, then trim before validating. Verify rejection with status 1 and unchanged saved data. This is an intentionally retained teaching defect, not an undisclosed production incident.

The review also notes the single-writer limitation. Multi-writer coordination is outside this requested CLI demo and is not added by the patch.
