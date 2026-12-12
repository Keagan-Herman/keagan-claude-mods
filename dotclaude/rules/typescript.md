---
paths:
  - "**/*.ts"
  - "**/*.tsx"
---

# TypeScript and React

- Keep `strict` type safety: no `any`, no `@ts-ignore` without a comment saying why.
- Run the project's type-check (`tsc --noEmit` or its script) and the tests for what changed.
- Follow the project's component and data-fetching patterns; server code stays out of client components.
- Validate input at API boundaries and never log secrets or tokens.
