# ADR 0003 — `@minik/schema` leaf package and the core external dependency allowlist

- Status: accepted
- Date: 2026-10-01

## Context

`docs/46` §3.2 requires core to depend only on the content schemas (Zod) and describes them as the `@minik/content/schema` subpath. A subpath also pulls the `content` package's compiler and loader into the dependency graph, which makes the layering rule harder to enforce with tooling.

## Options

1. A `./schema` subpath inside `@minik/content`. Pro: a single package. Con: core appears to depend on the `content` package; dependency-cruiser needs a subpath exception.
2. A separate leaf package `@minik/schema` (`packages/schema`). Pro: depends on no other package, so the matrix is enforced with a single rule. Con: one more package.

## Decision

Option 2. `packages/schema` = Zod schemas, derived types and fixed units; no IO and no game rules. Core's external dependency allowlist: `zod`, `@msgpack/msgpack`, `fflate` (`fast-check` for tests only). The rule is `core/dep-allowlist` in `.dependency-cruiser.cjs`.

## Consequences

- Positive: the layer matrix is enforced by tooling (CI).
- Negative: the `content/schema` path in `docs/46` §3.1 and §3.10 must be read as `packages/schema`.
- Low cost to reverse (re-export).

## Affected documents

`docs/46` §3.1, §3.2, §3.10.
