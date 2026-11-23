# Diagram render after audit round 3 (AI assistant, 2026-11-20)

- Tool: Mermaid 11.4.1 (jsDelivr) in the Claude desktop app's browser pane, served from a local page.
- Input: `docs/architecture/salon-erd.mmd` **exactly as saved, including its comment block**; the components flowchart (architecture §3); the navigation map (wireframes).
- Result string shown by the page:

```text
MERMAID_RESULT {"erd":"ok","arch0":"ok","wf0":"ok"}
```

**Problem found and fixed while rendering:** the first try failed with `Parse error on line 1 … Expecting 'ER_DIAGRAM', got '%'`. Five comment lines in the ERD were a bare `%%` with nothing after it, which Mermaid does not accept. They now read `%% ---` (backup: `backup/salon-erd.mmd.before-render-fix`).

**Correction to the round-2 evidence** (`mermaid-render-2026-11-20.md`): that render passed the ERD **without** its leading comment block, so it never tested the file exactly as saved. That is why the bare `%%` lines were not noticed then.

No screenshot was saved for this run. `[YOU]` open `salon-erd.mmd` in the Mermaid Live Editor (paste the whole file) and confirm it draws.

## Re-render 2026-11-21 (after the UI-to-now audit fixes: `whatsapp_inbound` table, `orgs.meta_phone_number_id`)
Same method, ERD file exactly as saved. Result string:

```text
MERMAID_RESULT {"erd":"ok","arch0":"ok","wf0":"ok"}
```
