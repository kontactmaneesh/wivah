# Tasks

## 1. Notification contract and event integration

- [ ] 1.1 Confirm delivery channel and member preference behavior with the owner before implementing delivery.
- [ ] 1.2 Connect account contact updates to a notification event that carries no old or new contact values, and verify the event schema.

## 2. Authorized notification delivery

- [ ] 2.1 Resolve accepted interests and both current consent policy versions when processing a contact-change event, and verify notices are sent only to eligible counterparts.
- [ ] 2.2 Deliver one notice per eligible counterpart with a link to the accepted interest, and verify opening the link rechecks current authorization.
- [ ] 2.3 Verify notice content and delivery payload contain no email address, mobile number, or other actual contact value.

## 3. Integration verification and documentation

- [ ] 3.1 Cover pending, rejected, withdrawn, one-sided, outdated-policy, and accepted bilateral-consent cases, including multiple eligible counterparts and delivery retry behavior.
- [ ] 3.2 Update the notification API contract and implementation status with verified channels, privacy behavior, and remaining delivery limits.
