# Design

## Context

The browser reads static HTML before React starts. NestJS builds verification messages independently. The shared package currently exposes TypeScript source, so both build paths need verification.

## Goals / Non-Goals

Use Wivaah consistently across channels while preserving the [design system](../../../docs/02-architecture/UI_Design_System.md), profile codes and session continuity. Scope covers one deployment. Multi-brand administration and infrastructure renames are outside this change.

## Decisions

- Use a public JSON file under packages/shared for the name and both taglines. Import the data directly in Vite configuration and expose it to React and the initial HTML in development and production. Keep the existing site address. Avoid importing the TypeScript package entry from the CommonJS API. Use a build-compatible JSON export or copied asset and check the compiled API from its runtime directory. This avoids separate environment defaults drifting between builds.
- Reuse wordmark markup where layouts match. Derive accessible names and ID labels from the same value. Use the brand only in authored text to protect member names and profile content.
- Keep npm scopes, event names, cookies, storage keys, databases and WV- codes stable. A global replacement would break references in files containing both UI text and technical strings.
- In apps/api/src/auth/auth.service.ts, the normal challenge includes text and HTML. The suppressed branch builds text only. Test the payloads before encryption with synthetic inputs and delivery disabled. Fixed local codes skip payload creation. Preserve that bypass, neutral responses, suppression, and existing encrypted outbox entries. Already queued messages may carry the previous spelling.
- Resend passes RESEND_FROM_EMAIL through directly. Document Wivaah as the display name with the existing mailbox and verify with a mock. A live inbox check depends on future delivery enablement.

## Risks / Trade-offs

- Independent builds can show different names during rollout. Release web and API from the same revision and verify both outputs.
- Longer text can crowd mobile controls. Check narrow layouts and accessible home links.
- Roll back by redeploying the previous builds together and restore any previous sender display setting. Existing records require no migration.
