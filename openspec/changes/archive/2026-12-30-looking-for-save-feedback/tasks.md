# Tasks

## 1. Looking For save feedback

- [x] 1.1 Show visible “Saving Looking For…” feedback and a polite live status while the save request is pending; verify the status appears only during the request and existing success and failure messages remain correct.
- [x] 1.2 Add or update UI regression coverage for pending, success, and failure states; verify the live status is exposed accessibly, `aria-disabled` is exposed while pending, duplicate mouse and keyboard activation sends only one request, focus stays on the action, and it is usable again after the request settles.
- [x] 1.3 Run the relevant UI tests and web production build; verify both pass.
