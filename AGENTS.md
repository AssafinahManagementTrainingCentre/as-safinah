# As Safinah project rules

## Workflow

- Work in a feature or automation branch; never edit `main` directly.
- Do not merge or publish without explicit user approval.
- Run the relevant checks before presenting a change for approval.
- Keep changes small and explain what changed, why, and how it was verified.

## Reference materials

- PDFs and screenshots are source materials for content and design discussion, not approved visual baselines.
- Do not reuse an image or copy a layout from a reference without explicit approval.
- Show a preview for visual changes and wait for approval before updating visual baselines.

## Localization

- Preserve English, Arabic, Turkish, and Russian support.
- Every new user-facing translation key must have all four language values.
- Check Arabic RTL after layout changes.
- Never display a translation key as user-facing text.

## Security and release

- Never commit secrets, Supabase service keys, passwords, or private course materials.
- Full course materials must remain outside the public site and public URLs.
- GitHub Pages is for the public client only.

## Verification

- Use `node --check` for changed JavaScript files.
- Use Playwright for route, language, responsive, and approved visual checks.
- Do not update Playwright screenshots automatically; update them only after explicit approval.
