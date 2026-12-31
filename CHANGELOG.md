# @ankhorage/supabase-db

## 2.3.44

### Patch Changes

- e687cfa: Update dependencies: `@ankhorage/contracts`.

## 2.3.43

### Patch Changes

- eea1cd9: Update dependencies: `@ankhorage/contracts`.

## 2.3.42

### Patch Changes

- 910fd4e: Update dependencies: `@ankhorage/contracts`.

## 2.3.41

### Patch Changes

- a7a4c9a: Update dependencies: `@ankhorage/contracts`.

## 2.3.40

### Patch Changes

- ae91c83: Update dependencies: `@ankhorage/contracts`.

## 2.3.39

### Patch Changes

- 28c215c: Update dependencies: `@ankhorage/contracts`.

## 2.3.38

### Patch Changes

- 57ba1d0: Update dependencies: `@ankhorage/contracts`.

## 2.3.37

### Patch Changes

- 7ac4cd0: Update dependencies: `@ankhorage/contracts`.

## 2.3.36

### Patch Changes

- 244b00d: Update dependencies: `@ankhorage/contracts`.

## 2.3.35

### Patch Changes

- f1afe27: Update dependencies: `@ankhorage/contracts`.

## 2.3.34

### Patch Changes

- 98d889e: Update dependencies: `@ankhorage/contracts`.

## 2.3.33

### Patch Changes

- 6b1f847: Update dependencies: `@ankhorage/contracts`.

## 2.3.32

### Patch Changes

- bcb3b39: Update dependencies: `@ankhorage/contracts`.

## 2.3.31

### Patch Changes

- 99579b6: Update dependencies: `@ankhorage/contracts`.

## 2.3.30

### Patch Changes

- 7472004: Update dependencies: `@ankhorage/contracts`.

## 2.3.29

### Patch Changes

- 3f07f0a: Update dependencies: `@ankhorage/contracts`.

## 2.3.28

### Patch Changes

- 2ddcc41: Update dependencies: `@ankhorage/contracts`.

## 2.3.27

### Patch Changes

- 385e90e: Update dependencies: `@ankhorage/contracts`.

## 2.3.26

### Patch Changes

- c322224: Update dependencies: `@ankhorage/contracts`.

## 2.3.25

### Patch Changes

- d5ced77: Update dependencies: `@ankhorage/contracts`.

## 2.3.24

### Patch Changes

- f11fc95: Update dependencies: `@ankhorage/contracts`.

## 2.3.23

### Patch Changes

- 4f00d4d: Update dependencies: `@ankhorage/contracts`.

## 2.3.22

### Patch Changes

- f2d55c0: Update dependencies: `@ankhorage/contracts`.

## 2.3.21

### Patch Changes

- 56e4cd6: Update dependencies: `@ankhorage/contracts`.

## 2.3.20

### Patch Changes

- 7027317: Update dependencies: `@ankhorage/contracts`.

## 2.3.19

### Patch Changes

- cbbcd9c: Update dependencies: `@ankhorage/contracts`.

## 2.3.18

### Patch Changes

- 66ba45c: Update dependencies: `@ankhorage/contracts`.

## 2.3.17

### Patch Changes

- 10191f7: Update dependencies: `@ankhorage/contracts`.

## 2.3.16

### Patch Changes

- 7fdc364: Update dependencies: `@ankhorage/contracts`.

## 2.3.15

### Patch Changes

- e7b8617: Update dependencies: `@ankhorage/contracts`.

## 2.3.14

### Patch Changes

- 4a08758: Update dependencies: `@ankhorage/contracts`.

## 2.3.13

### Patch Changes

- c4889a5: Update dependencies: `@ankhorage/contracts`.

## 2.3.12

### Patch Changes

- 69ec75f: Update dependencies: `@ankhorage/contracts`.

## 2.3.11

### Patch Changes

- d90d197: Update dependencies: `@ankhorage/contracts`.

## 2.3.10

### Patch Changes

- 70d2492: Update dependencies: `@ankhorage/contracts`.

## 2.3.9

### Patch Changes

- 4eb4ff2: Update dependencies: `@ankhorage/contracts`.

## 2.3.8

### Patch Changes

- d07597f: Update dependencies: `@ankhorage/contracts`.

## 2.3.7

### Patch Changes

- 9f4c200: Update dependencies: `@ankhorage/contracts`.

## 2.3.6

### Patch Changes

- e3d89ef: Update dependencies: `@ankhorage/contracts`.

## 2.3.5

### Patch Changes

- 40f9754: Update dependencies: `@ankhorage/contracts`.

## 2.3.4

### Patch Changes

- 65a3647: Update dependencies: `@ankhorage/contracts`.

## 2.3.3

### Patch Changes

- fe9bb68: Update dependencies: `@ankhorage/contracts`.

## 2.3.2

### Patch Changes

- 5c8faf1: Update dependencies: `@ankhorage/contracts`.

## 2.3.1

### Patch Changes

- 7046eb5: Update dependencies: `@ankhorage/contracts`.

## 2.3.0

### Minor Changes

- 9c36363: `createCollection` reports a verified `DbAdminResult.provisioning` outcome (`created`, `compatible`, `incompatible`, `failed`) from Contracts 29.9.0 when the host supplies a read-only `querySql` introspection callback. Without `querySql`, `executeSql` keeps executing the generated SQL as an unverified path without `provisioning`, and `capabilities.directExecution` and `deleteCollection` are unchanged. Existing collections are compared and never altered.

## 2.2.7

### Patch Changes

- e633358: Update dependencies: `@ankhorage/contracts`.

## 2.2.6

### Patch Changes

- 3b87f10: Update dependencies: `@ankhorage/contracts`.

## 2.2.5

### Patch Changes

- 8b00f3c: Update dependencies: `@ankhorage/contracts`.

## 2.2.4

### Patch Changes

- a81980c: Update dependencies: `@ankhorage/contracts`.

## 2.2.3

### Patch Changes

- a911490: Update dependencies: `@ankhorage/contracts`.

## 2.2.2

### Patch Changes

- e368378: Update dependencies: `@ankhorage/contracts`.

## 2.2.1

### Patch Changes

- ef1f496: Document the DbAdapter provider boundary and the public adapter APIs through Paradox `@readme` source comments.

## 2.2.0

### Minor Changes

- 08b6ca3: Add `createSupabaseOperationAccessTokenIssuer`, which turns a trusted host's authorization request and explicit allow decision into a short-lived Supabase access token bound to one exact action and tenant-qualified resource. The token carries a dedicated, composition-configured technical enforcement role and is signed by a host-owned signer, so this package never holds a signing secret and row level security stays the enforcement point.

### Patch Changes

- bcd95e0: Update dependencies: `@ankhorage/contracts`.

## 2.1.2

### Patch Changes

- f636295: Update dependencies: `@ankhorage/contracts`.

## 2.1.1

### Patch Changes

- 7d3ee35: Update dependencies: `@ankhorage/contracts`.

## 2.1.0

### Minor Changes

- e2b48f3: Add an optional caller-scoped `accessToken` adapter option, sent as the bearer token so row level security evaluates the verified caller, and map duplicate-key failures to a stable `conflict` error code.

## 2.0.14

### Patch Changes

- 5439925: Update dependencies: `@ankhorage/contracts`.

## 2.0.13

### Patch Changes

- e63ae16: Update dependencies: `@ankhorage/contracts`.

## 2.0.12

### Patch Changes

- 4905fe0: Update dependencies: `@ankhorage/contracts`.

## 2.0.11

### Patch Changes

- 0da4d6f: Update dependencies: `@ankhorage/contracts`.

## 2.0.10

### Patch Changes

- 259ecd6: Update dependencies: `@ankhorage/contracts`.

## 2.0.9

### Patch Changes

- 394254f: Update dependencies: `@ankhorage/contracts`.

## 2.0.8

### Patch Changes

- 722b95c: Update dependencies: `@ankhorage/contracts`.

## 2.0.7

### Patch Changes

- 73cdbde: Update dependencies: `@ankhorage/contracts`.

## 2.0.6

### Patch Changes

- caeb4d0: Update dependencies: `@ankhorage/contracts`.

## 2.0.5

### Patch Changes

- a03d99e: Update dependencies: `@ankhorage/contracts`.

## 2.0.4

### Patch Changes

- b7f7367: Update dependencies: `@ankhorage/contracts`.

## 2.0.3

### Patch Changes

- 25a7dd3: Update dependencies: `@ankhorage/contracts`.

## 2.0.2

### Patch Changes

- 289929c: Update dependencies: `@ankhorage/contracts`.

## 2.0.1

### Patch Changes

- b0107e1: Update dependencies: `@ankhorage/contracts`.

## 2.0.0

### Major Changes

- d37d432: Rename the Supabase database adapter package from `@ankhorage/supabase-db` to `@ankhorage/db-supabase`.

### Patch Changes

- f048ff1: Update Ankhorage dependencies: `@ankhorage/contracts`.
- 06e1f4e: Update Renovate-managed workflows.
- a0aa750: Update dependencies: `@ankhorage/devtools`.
- d261579: Update dependencies: `@ankhorage/contracts`.
- 7c593b3: Update Renovate-managed workflows.
- d18b18a: Update dependencies: `@ankhorage/devtools`.
- 64c37b1: Update dependencies: `@ankhorage/contracts`.
- 561db5e: Update Renovate-managed workflows.
- dd258ac: Update Renovate-managed workflows.
- 1992dce: Update dependencies: `@ankhorage/devtools`.
- f816497: Update Renovate-managed workflows.
- f82d82e: Update dependencies: `@ankhorage/devtools`.
- a9ed378: Update dependencies: `@ankhorage/contracts`.
- 44a0e50: Update Renovate-managed workflows.
- 211f539: Update Renovate-managed workflows.
- b81c649: Update dependencies: `@ankhorage/devtools`.
- d51b2ed: Update dependencies: `@ankhorage/contracts`.
- ed1e768: Update dependencies: `@ankhorage/contracts`.
- fd176fe: Update Renovate-managed workflows.
- 0298360: Update dependencies: `@ankhorage/devtools`.
- 4431071: Update dependencies: `@ankhorage/contracts`.
- b3a29e5: Update Renovate-managed workflows.
- 2abb8a9: Update dependencies: `@ankhorage/devtools`.
- b122e78: Update dependencies: `@ankhorage/contracts`.
- a916cc3: Update Renovate-managed workflows.
- 8c6668b: Update dependencies: `@ankhorage/devtools`.
- 61ba6f5: Update Renovate-managed workflows.
- e687d30: Update dependencies: `@ankhorage/devtools`.
- a86383c: Update dependencies: `@ankhorage/contracts`.
- f2a7dd1: Update dependencies: `@ankhorage/devtools`.
- e2b456a: Update Renovate-managed workflows.
- 7918cd6: Update dependencies: `@ankhorage/contracts`.
- 7993551: Update dependencies: `@ankhorage/contracts`.
- 7085074: Update dependencies: `@ankhorage/devtools`.
- a43c510: Update dependencies: `@ankhorage/contracts`.
- 5e85bc7: Update dependencies: `@ankhorage/contracts`.
- da91b23: Update dependencies: `@ankhorage/contracts`.
- e63d660: Update Renovate-managed workflows.
- 8c738a5: Update dependencies: `@ankhorage/contracts`.
- f252e2a: Update dependencies: `@ankhorage/contracts`, `@ankhorage/paradox`.
- 446de15: Update Renovate-managed workflows.
- f642ba2: Update dependencies: `@ankhorage/devtools`.
- f6766ec: Update Renovate-managed workflows.
- a926329: Update dependencies: `@ankhorage/devtools`.
- 8f3d61c: Update Renovate-managed workflows.
- f3f2c29: Update dependencies: `@ankhorage/contracts`.
- 2cbedf2: Update dependencies: `@ankhorage/contracts`.
- a90678d: Update dependencies: `@ankhorage/contracts`, `@ankhorage/paradox`.
- 25e78a7: Update Renovate-managed workflows.
- 21132d0: Update dependencies: `@ankhorage/contracts`, `@ankhorage/paradox`.
- 2e37969: Update Renovate-managed workflows.
- 143bb3d: Update dependencies: `@ankhorage/devtools`.
- 29f8d80: Update Renovate-managed workflows.
- 80582d1: Update dependencies: `@ankhorage/devtools`.
- 17d01b0: Update dependencies: `@types/node`.
- 73078b0: Update dependencies: `@ankhorage/devtools`.
- aa99016: Update dependencies: `@ankhorage/contracts`, `@ankhorage/paradox`.
- f712d7f: Update Renovate-managed workflows.
- 69963d9: Update Renovate-managed workflows.
- e8008be: Update dependencies: `@ankhorage/contracts`, `@ankhorage/paradox`.
- 2bcaa96: Update dependencies: `@ankhorage/contracts`, `@ankhorage/paradox`.
- 3ccef0d: Update Renovate-managed workflows.
- ca48d27: Update dependencies: `@ankhorage/contracts`, `@ankhorage/devtools`.
- d7f380a: Update Renovate-managed workflows.
- 63de714: Update dependencies: `@ankhorage/paradox`.
- f5d8e89: Update Renovate-managed workflows.
- 451eb59: Update dependencies: `@ankhorage/devtools`.
- 5af9a99: Update dependencies: `@ankhorage/contracts`, `@ankhorage/paradox`.
- 13a9c27: Update Renovate-managed workflows.
- 083625e: Update dependencies: `@ankhorage/contracts`.
- e6082cf: Update Renovate-managed workflows.
- 2f13be0: Update dependencies: `@ankhorage/devtools`.
- 1898f73: Update dependencies: `@ankhorage/contracts`.
- ca551f6: Update dependencies: `@ankhorage/devtools`.
- 8a2b82b: Update dependencies: `@ankhorage/contracts`, `@ankhorage/paradox`.
- 5d8f2d6: Update Renovate-managed workflows.
- 4b4e88a: Update dependencies: `@ankhorage/devtools`.
- 87c295b: Update Renovate-managed workflows.
- bfcfa7d: Update dependencies: `@ankhorage/contracts`.
- bdf5c34: Update Renovate-managed workflows.
- ab7105f: Update dependencies: `@ankhorage/devtools`.
- 838a4d0: Update dependencies: `@ankhorage/contracts`, `@ankhorage/paradox`.
- 0a511dc: Update Renovate-managed workflows.
- 40284bc: Update dependencies: `@ankhorage/contracts`.
- dbf04a2: Update dependencies: `@ankhorage/contracts`.
- 1f0ee94: Update Renovate-managed workflows.
- 64ae025: Update dependencies: `@ankhorage/devtools`.
- 0908c1b: Update dependencies: `@ankhorage/contracts`.
- c59781a: Update dependencies: `@ankhorage/contracts`.
- ac547c8: Update dependencies: `@ankhorage/contracts`, `@ankhorage/devtools`.
- 2a7934e: Update Renovate-managed workflows.
- 220902f: Update dependencies: `@ankhorage/devtools`.
- 4dc57a3: Update dependencies: `@ankhorage/contracts`.
- fad9105: Update Renovate-managed workflows.
- 7f27afa: Update dependencies: `@ankhorage/devtools`.
- 84e9548: Update dependencies: `@ankhorage/contracts`.
- 415bdc5: Update dependencies: `@ankhorage/devtools`.
- 3f1eac0: Update dependencies: `@ankhorage/contracts`.
- 5a50bdc: Update Renovate-managed workflows.
- 8a8b31f: Update dependencies: `@ankhorage/devtools`.
- 66d048a: Update Renovate-managed workflows.
- deda86b: Update dependencies: `@ankhorage/devtools`.
- 95a6763: Update dependencies: `@ankhorage/contracts`, `@ankhorage/paradox`.
- be3713e: Update dependencies: `@ankhorage/devtools`.
- 2164f84: Update Renovate-managed workflows.
- dd9007c: Update dependencies: `@ankhorage/devtools`.
- 330588b: Update Renovate-managed workflows.
- 7f69b3b: Update dependencies: `@ankhorage/devtools`.
- 02cf298: Update Renovate-managed workflows.
- 9a03403: Update dependencies: `@ankhorage/devtools`.
- e7277ae: Update Renovate-managed workflows.
- 90211e2: Update dependencies: `@ankhorage/devtools`.
- d8d70dd: Update Renovate-managed workflows.
- 0f37268: Update dependencies: `@ankhorage/devtools`.
- 6db3108: Update Renovate-managed workflows.
- e5c7e97: Update dependencies: `@ankhorage/devtools`.
- 6331c9b: Update dependencies: `@ankhorage/contracts`.
- c540aba: Update Renovate-managed workflows.
- 681ca05: Update dependencies: `@ankhorage/devtools`.
- 3e10440: Update Renovate-managed workflows.
- d4539c5: Update dependencies: `@ankhorage/devtools`.
- acb4865: Update dependencies: `@ankhorage/contracts`.
- 93d5356: Update dependencies: `@ankhorage/devtools`.
- 3e63da6: Update dependencies: `@ankhorage/contracts`.
- 1cd40a0: Update Renovate-managed workflows.
- f36f0d4: Update dependencies: `@ankhorage/devtools`.
- de77508: Update dependencies: `@ankhorage/contracts`.
- 0212e7c: Update Renovate-managed workflows.
- eef2696: Update dependencies: `@ankhorage/devtools`.
- a723a19: Update Renovate-managed workflows.
- b4c004e: Update dependencies: `@ankhorage/devtools`.
- b0294dd: Update dependencies: `@ankhorage/contracts`.
- 60aea84: Update Renovate-managed workflows.
- 6dc530b: Update dependencies: `@ankhorage/devtools`.
- 1c2aeb5: Update dependencies: `@ankhorage/contracts`.
- c8d45ca: Update Renovate-managed workflows.
- c2af41c: Update dependencies: `@ankhorage/devtools`.
- 5460433: Update Renovate-managed workflows.
- 2412b51: Update dependencies: `@ankhorage/devtools`.
- c6239e8: Update dependencies: `@ankhorage/contracts`.
- 69cab0b: Update Renovate-managed workflows.
- c0a3254: Update dependencies: `@ankhorage/devtools`.
- f90d4a5: Update dependencies: `@ankhorage/contracts`.
- 280d375: Update dependencies: `@ankhorage/devtools`.
- d697cba: Update dependencies: `@ankhorage/contracts`.
- 4f8e151: Update Renovate-managed workflows.
- d7aea73: Update dependencies: `@ankhorage/devtools`.
- c410cde: Update Renovate-managed workflows.
- 756ceaf: Update dependencies: `@ankhorage/contracts`, `@ankhorage/paradox`.
- 386254d: Update dependencies: `@ankhorage/contracts`.
- 33d9673: Update dependencies: `@ankhorage/contracts`.
- 67e4f9e: Update dependencies: `@ankhorage/contracts`.
- 668319c: Update dependencies: `@ankhorage/contracts`.
- f40dd4c: Update dependencies: `@ankhorage/contracts`.
- 8e61486: Update dependencies: `@ankhorage/contracts`.
- e632467: Update dependencies: `@ankhorage/contracts`.
- 4b2ab60: Update dependencies: `@ankhorage/contracts`.
- d5b0cc2: Update dependencies: `@ankhorage/contracts`.
- 29a1e31: Update dependencies: `@ankhorage/contracts`.
- 87a8192: Update dependencies: `@ankhorage/contracts`.
- 5f93b6a: Update dependencies: `@ankhorage/contracts`.
- f63450b: Update dependencies: `@ankhorage/contracts`.
- d381517: Update dependencies: `@ankhorage/contracts`, `@ankhorage/paradox`.
- ace45a3: Update dependencies: `@ankhorage/contracts`.
- 82fa552: Update dependencies: `@ankhorage/contracts`.
- 1633737: Update dependencies: `@ankhorage/contracts`.
- 46703cd: Update dependencies: `@ankhorage/contracts`, `@ankhorage/paradox`.
- 96f6fc5: Update dependencies: `@ankhorage/contracts`.
- cb6a3f7: Update dependencies: `@ankhorage/contracts`.
- b4a2d56: Update dependencies: `@ankhorage/contracts`.
- a9ba898: Update dependencies: `@ankhorage/contracts`.
- f4f3413: Update dependencies: `@ankhorage/contracts`.
- 2b9ed30: Update dependencies: `@ankhorage/contracts`.
- 0de28ba: Update dependencies: `@ankhorage/contracts`.
- 5d06e20: Update dependencies: `@ankhorage/contracts`.
- d2af64b: Update dependencies: `@ankhorage/contracts`.
- 7de76b9: Update dependencies: `@ankhorage/contracts`.
- 6750dd7: Update dependencies: `@ankhorage/contracts`.
- c464368: Update dependencies: `@ankhorage/contracts`.
- ae8d9dd: Update dependencies: `@ankhorage/contracts`.
- 32c5f85: Update dependencies: `@ankhorage/contracts`.
- 48cd629: Update dependencies: `@ankhorage/contracts`.
- c4539b8: Update dependencies: `@ankhorage/contracts`.
- 2545441: Update dependencies: `@ankhorage/contracts`.
- ce0461c: Update dependencies: `@ankhorage/contracts`.
- e5dca6d: Update dependencies: `@ankhorage/contracts`.

## 1.0.20

### Patch Changes

- a57b44e: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.19

### Patch Changes

- 048b747: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.18

### Patch Changes

- 1524240: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.17

### Patch Changes

- dca9d9e: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.16

### Patch Changes

- 2fc0b01: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.15

### Patch Changes

- 15863e8: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.14

### Patch Changes

- d7f85b4: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.13

### Patch Changes

- 890f927: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.12

### Patch Changes

- a8db26d: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.11

### Patch Changes

- abe7e82: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.10

### Patch Changes

- 1f22283: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.9

### Patch Changes

- 9fc3c52: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.8

### Patch Changes

- 8b34408: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.7

### Patch Changes

- 2319745: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.6

### Patch Changes

- cd3e0bf: Update Ankhorage dependencies: `@ankhorage/contracts`.
- c4e6c33: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.5

### Patch Changes

- b9bd9c2: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.4

### Patch Changes

- 383df35: Update Ankhorage dependencies: `@ankhorage/contracts`.
- e5ff046: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.3

### Patch Changes

- 5c0d97e: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.2

### Patch Changes

- fb8cbd4: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.1

### Patch Changes

- 21cec50: Update Ankhorage dependencies: `@ankhorage/contracts`.

## 1.0.0

### Major Changes

- 15c9ed6: Move the public database adapter contract boundary from Contracts 2 to Contracts 4 so generated Runtime 1 database operations consume one canonical DbAdapter type surface.

## 0.3.0

### Minor Changes

- 8eff108: Align the Supabase database adapter with the canonical database realtime and admin/schema contracts from `@ankhorage/contracts/db`.

### Patch Changes

- 3897e95: Fix CI pipeline

## 0.2.1

### Patch Changes

- Release trigger

## 0.2.0

### Minor Changes

- 8d13cfd: Implement the initial Supabase database adapter package with provider-neutral CRUD operations, optional realtime subscriptions, guarded schema/admin SQL generation, offline tests, README documentation, and agent rules.
