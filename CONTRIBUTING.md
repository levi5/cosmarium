# Contributing

## Code style

- Do not write comments in code. Code must be expressive enough to be understood on its own.
- Use clear, intention-revealing names for variables, functions, types and files instead of explanatory comments.
- Extract complex logic into well-named functions rather than describing it in a comment.
- Never use single-letter or abbreviated names such as `a`, `b`, `c`, `i`, `e`, `p`, `fn` or `tmp`, not even for loop counters, destructured props, callback parameters or catch clauses. Name what the value holds: `index`, `entry`, `browser`, `props`, `reason`.
- Do not alias an import or a destructured value to a shorter name. `const { transfers } = browser` instead of `const { transfers: x } = browser`.
- Write all code, identifiers, strings and documentation in English.
- Exceptions: keep license headers, and directives required by tooling (for example `@ts-expect-error`, `biome-ignore`, `eslint-disable`).
