---
name: new-feature
description: Turn a Musigo feature idea into a PRD proposal and backlog epic for human review. Use when the user invokes new-feature or asks to document a feature in the PRD and backlog. Not for brainstorming alone or implementing approved work.
---

# New feature

Prepare a proposal, not an approval. Edit only `PRD.md` and `backlog.md`.
Do not implement the feature, change `tasks.json`, or create issues.

## Understand the request

1. Start with the invocation, conversation, and supplied references. If no
   feature was given, ask what the user wants to do in Musigo and wait.
2. Read `AGENTS.md`, `PRD.md`, `HANDOFF.md`, `CONTEXT.md`, and `backlog.md`.
   Read `DESIGN.md` for UI changes. Check the working tree so you preserve
   in-progress edits.
3. Trace the closest existing flow through the relevant code and tests.
   Identify what works today, what is approved or deferred, and what would
   change. Check primary sources when a platform or API constraint matters.
   If the request is already covered, point to the existing sections rather
   than duplicating them.
4. Ask one focused question at a time only if the answer changes scope,
   acceptance, or an existing constraint. Recommend a default and wait for
   the answer before editing. For example, distinguish a temporary Library
   sort from a saved playlist reorder. If the scope is clear, proceed.

## Draft for human review

- In `PRD.md`, add the next numbered feature before `## Design system`, or
  revise the matching draft. Mark it **Proposed — pending human review**.
  Describe the user outcome, observable behavior, boundaries, and a concrete
  acceptance scenario covering the main flow and a meaningful edge case.
- Keep approved requirements and the approved status list intact. For a
  change to approved behavior, link to the affected rule and describe the
  proposed difference separately. Keep future work outside V1.
- In `backlog.md`, extend the matching open epic or add `## Epic: <feature>`.
  Label the proposal pending review and link to its actual `PRD.md#…` anchor.
  Add unchecked `- [ ]` items for the work and verification needed to meet
  the acceptance criteria. Preserve completed work and unrelated items.
- Review the diff against the starting state. Check the link, consistent
  terminology, and coverage of each requirement by a backlog item. Run
  `git diff --check -- PRD.md backlog.md`.

Summarize the proposed change and any assumptions, link both sections, and
ask the human to approve or request changes. Stop there.
