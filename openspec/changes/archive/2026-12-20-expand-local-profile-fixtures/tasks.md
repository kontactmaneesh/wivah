# Tasks

## 1. Expand the local fixture seed

- [x] 1.1 Add six fictional Bride and six fictional Groom entries with varied ages, cities, professions, education and longer text; assign stable explicit seed indices 7–18, independent of array order. Verify IDs do not overlap, reordering does not change IDs, and the existing six image-mapped IDs remain unchanged.
- [x] 1.2 Keep the existing production and non-local database guards and idempotent upserts. Run the seed twice on local PostgreSQL and verify the named demo fixtures contain exactly nine profiles per category, without duplicates or changes to unrelated accounts.

## 2. Verify and document fixture coverage

- [x] 2.1 Query both categories at the web page size and verify page one returns eight profiles and page two returns one for each category; check representative age, city and keyword filters against the seeded fields.
- [x] 2.2 Add distinct local AI sample portraits for the twelve new fixture IDs, review both categories in the browser, confirm all added portraits load with the existing AI sample label and long card text remains readable, then document the image assets and 18-profile coverage in the README and implementation status. Confirm no API, schema, migration or production configuration changed.

## Workflow follow-up

- Review and verify the completed change before archiving it.
