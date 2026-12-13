# API contracts

The product contract is `api/openapi.yaml` (OpenAPI 3.1), the only copy in the
repository (ADR 0018; before the monorepo it was copied from `mikairo-docs`,
ADR 0012). A change to an endpoint changes it first, in the pull request that
implements the change. It is also the reference served at `/api/v1/schema/`
(`core/services/api_reference.py`), and `web` generates its types and mock
examples from it (`pnpm run web:types`).

`core/tests/test_contract.py` compares the schema drf-spectacular generates
with that file:

- Every operation the api serves (allauth headless excluded) must exist in
  the contract with the same parameters, request body and 2xx responses
  (properties, required fields, types, enums and nullability).
- Contract operations the api does not serve yet are reported as pending. The
  test is strict on completeness with `CONTRACT_REQUIRE_COMPLETE=1`, which CI
  sets.

This folder holds the contracts vendored from outside the product:
`catalog/v1/` and `internal-commercial/v1/` (from
`lumina-w/engineering-standards`), each checked by the contract test of its
app.
