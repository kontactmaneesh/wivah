# Proposal

## Why

Members can search approved public profiles and open summaries, but cannot save a promising profile to revisit. A private shortlist completes that discovery loop without contacting the other member.

## What Changes

- Let signed-in local pilot members save or remove an eligible public profile from dashboard preview cards, discovery cards, and member summaries, including while their own draft is incomplete. Show the saved state consistently after refresh and across devices.
- Add a Shortlisted destination to the member navigation. List saved profiles with a View summary action, removal, an empty state, and a safe unavailable state if a saved profile loses public eligibility.
- Persist one private shortlist entry per member and target profile in PostgreSQL. Add authenticated add, list, and remove API operations; keep profile reads under the existing public projection and eligibility rules.
- Update the API contract, product decisions, and implementation record when the behavior is approved and delivered. The mockup is a layout reference; the established Wivah typography, colors, responsive behavior, and accessibility rules remain authoritative.
- Keep expressing interest, notifications, contact exchange, recommendations, and profile publication as separate capabilities.

## Capabilities

### New Capabilities

- `member-shortlists`: Private, persistent saving, listing, and removing of public profiles by an authenticated member.

### Modified Capabilities

None. The existing durable accessible UI specification already covers the new controls and states; the completed member-dashboard-discovery change remains the baseline for the current three-route pilot.

## Impact

- Web: member shell navigation, dashboard preview and discovery cards, member summary, and a new Shortlisted page. Guest browsing stays read-only.
- API: authenticated `/api/v1/shortlists` create/list/remove operations in the NestJS monolith, ownership and CSRF checks for writes, and reuse of the public profile projection.
- Data: Prisma shortlist model, unique member/profile pair, and reviewed migration. No profile fields or public search response changes are needed.
- Approved context: [PRD](../../../docs/01-product/PRD.md), [privacy matrix](../../../docs/06-privacy/Wivah_Privacy_Matrix_v1.2.md), [API design](../../../docs/04-api/ADD.md), [decision log](../../../docs/DECISION_LOG.md), and [current member discovery change](../member-dashboard-discovery/proposal.md).
- Decision to record at approval: this expands the deliberately read-only local password pilot. Permit its signed-in fictional test accounts to save public profiles before their own draft is complete; saving does not notify the candidate. Production account eligibility and verified-contact policy remain to be confirmed before real-user rollout.
