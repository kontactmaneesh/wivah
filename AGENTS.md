# Wivaah Repository Guidance

## Product and MVP scope

- Build only the approved Wivaah MVP. Do not add Phase 2 or explicitly deferred capabilities without a product decision.
- Wivaah is an India-only matrimonial profile and discovery platform.
- The MVP includes email OTP authentication, profile drafts and revisions, guardian access and consent, admin review, private photo upload and moderation, manual search, preference-based recommendations, interests, shortlists, notifications, and audit history.
- New member registration requires verified email OTP before password creation. Returning members use password login; eligible legacy mobile/password accounts retain access. Mobile is optional and SMS verification is deferred.
- Keep contact details private. Do not add a contact exchange flow unless the product owner explicitly brings it into MVP scope and defines its consent workflow.
- Do not introduce microservices, Kubernetes, a separate admin backend, AI/ML matchmaking, paid ranking, chat, or Redis/queue infrastructure without an approved change.

## Source of truth

Before changing product behavior, check the relevant specifications under `docs/`.

- Product scope and journeys: `docs/01-product/PRD.md`
- Architecture and repository decisions: `docs/02-architecture/SDAD.md`
- Data model and persistence constraints: `docs/03-database/DDD.md`
- REST API contract: `docs/04-api/ADD.md`
- Profile fields: `docs/05-profile-specification/Wivaah_Profile_Field_Specification_v1.0.md`
- Privacy projections: `docs/06-privacy/Wivaah_Privacy_Matrix_v1.2.md`
- Authentication and sessions: `docs/07-authentication/Authentication_Session_Specification_v1.1.md` (v1.0 is historical)
- Admin role and permissions: `docs/08-admin/Admin_Roles_and_Permissions_v1.0.md`
- Discovery and matching: use the latest approved decision document and `docs/09-discovery/Recommendation_Behaviour_Specification_v1.0.md`.
- Reference data: `docs/10-reference-data/Reference_Data_and_Catalogue_Specification_v1.0.md`
- Photo lifecycle and moderation: `docs/11-photo-operations/Photo_Operations_MVP_Specification_v1.0.md`
- Record approved project decisions in `docs/DECISION_LOG.md` and update affected specs together.

When older text conflicts with a later, explicitly approved decision, follow the approved decision and flag the stale text for documentation cleanup. Do not invent product behavior to fill an unresolved decision.

For discovery, `docs/09-discovery/Discovery_and_Matching_Decisions_v1.1.md` and `Recommendation_Behaviour_Specification_v1.0.md` contain the approved MVP rules; older v1.0 discovery sections may be stale. For authentication, use `docs/07-authentication/Authentication_Session_Specification_v1.1.md` and the latest approved decisions in `docs/DECISION_LOG.md`. Keep one route inventory and one current contract in OpenAPI.

For changes planned with OpenSpec, reference the relevant approved docs from `openspec/changes/`. Review the proposal and resolve its open decisions before applying the change. Use `docs/IMPLEMENTATION_STATUS.md` to track what has shipped.

## Known MVP decisions that remain open

- Contact exchange is not defined as an MVP flow. Do not return phone/email or create contact-request endpoints unless its MVP scope and consent workflow are explicitly approved.
- General data retention, account deletion/anonymization, backup retention, RPO/RTO, and incident procedures remain open. Do not invent retention periods or permanent-deletion behavior. The 24-hour incomplete-photo-upload cleanup rule is specifically approved and does not define broader retention.
- Reference catalogue direction is approved, but source reuse/licensing verification and initial value curation are required before production imports.
- Admin MFA is required, but its factor/flow is not specified. Do not assume member email OTP alone satisfies administrator MFA; call out this gap before implementing admin login.
- Exact recommendation scoring curves and freshness decay can be implementation choices only if they preserve the approved weights, normalized score, missing-data rule, and bonus cap.

## Architecture

- Use the npm-workspaces monorepo: `apps/web`, `apps/api`, and `packages/shared`.
- The frontend is React + TypeScript + Vite. The backend is one NestJS modular monolith exposing REST APIs under `/api/v1`.
- Use Tailwind CSS for new frontend styling, as specified in the architecture document. Keep feature code under `apps/web/src/features`; add route/layout/shared UI structure as features are implemented rather than building speculative empty layers.
- Keep backend business logic in domain modules/services; controllers should handle HTTP concerns and delegate to services.
- PostgreSQL is the system of record and Prisma is the ORM. Keep schema and migrations in the API application; never import Prisma models into frontend code or `packages/shared`.
- Use OpenAPI as the API contract and generate frontend API types/client definitions from it where practical.
- Follow [`docs/02-architecture/UI_Design_System.md`](docs/02-architecture/UI_Design_System.md) for shared typography, color, control, focus, responsive and accessibility rules when changing frontend UI.
- Keep modules cohesive by domain. Do not split modules into deployable services for the MVP.

## Security and privacy

- The backend is authoritative for authentication, account status, role checks, profile-level permissions, consent, publication state, and field visibility. UI guards only improve navigation and are not security controls.
- Apply the approved viewer-specific privacy projection consistently to search, cards, profile details, recommendations, shared links, exports, and photo URL issuance. Never serialize persistence entities directly to clients.
- Use secure, HttpOnly session cookies and the approved session/CSRF rules. Never return session secrets in JSON or store them in browser local storage.
- Validate request bodies, query parameters, and route parameters server-side with DTOs and validation pipes.
- Keep R2 private. Issue short-lived signed upload/read URLs only after authorization; never expose storage credentials or permanent public URLs for private photos.
- Do not log passwords, OTPs, session secrets, signed URLs, or unnecessary sensitive profile data. Store OTP verifiers and session identifiers in protected/hashed form as specified.
- Admin actions require backend authorization, MFA, reasons where required, and audit records.
- Store secrets in local environment configuration or the hosting provider’s secret store. Never commit `.env` files or real credentials.

## Code conventions

- Use TypeScript and preserve the strict compiler settings already configured.
- Keep shared package exports limited to stable, cross-application contracts and small domain-independent utilities.
- Follow the established API success/error envelopes and status conventions in `docs/04-api/ADD.md`.
- Keep configuration environment-specific. Update `.env.example` when introducing a new required environment variable, without placing real values there.
- Do not assume `.env.example` or `.env` is loaded automatically. Add and configure an explicit environment loader/config module before relying on local `.env` values. Keep the frontend origin and API CORS allowlist identical; the current Vite dev origin is `http://127.0.0.1:5173`.
- Make database changes through reviewed Prisma migrations; use transactions for multi-record publication, approval, and consent workflows.
- Keep asynchronous work retryable and idempotent through the PostgreSQL outbox/job design approved for MVP.

## Local development

- Install dependencies from the repository root with `npm install`.
- Start both applications with `npm run dev`; run one app with `npm run dev:web` or `npm run dev:api`.
- Build workspaces with `npm run build`.
- Do not add unrelated dependencies. Prefer the existing stack and explain any new package that is needed.

## Current scaffold state

- The React/Vite frontend includes the public landing/guest discovery, password pilot authentication, signed-in dashboard/profile draft, development-only profile preview, and OpenSpec-managed member discovery work. See `docs/IMPLEMENTATION_STATUS.md` for local versus pushed work.
- The NestJS modular monolith exposes the `/api/v1` health, auth, profile draft, and public profile search/summary routes. Keep OpenAPI and API documentation aligned when contracts change.
- Prisma schema, migrations, and local PostgreSQL setup are in place. Apply future schema changes through reviewed migrations.
- The shared package currently exposes source TypeScript directly and has no build pipeline. Decide package exports/build behavior before making either app depend on it at runtime.
- The dev frontend binds to `127.0.0.1:5173`; keep API CORS configuration aligned with that exact origin.

## Documentation and review

- Keep changes focused on the requested MVP feature.
- Update the relevant docs when an approved decision or API/data contract changes.
- Call out unresolved product decisions instead of silently choosing defaults.
- Summarize changed files and validation performed; distinguish build/startup checks from automated tests.
