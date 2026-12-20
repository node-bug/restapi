# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- A spec without an `endpoint` no longer concatenates the string `"undefined"`
  into the request URI; the bare URL is used instead
- URLs with a port (e.g. `https://example.com:8443`) no longer break cookie
  setup: the port is stripped before the cookie is set, and a cookie failure
  is caught and logged instead of escaping as an unhandled rejection

## [1.0.0] - 2026-12-20

### Added

- `RestObject` factory (`index.js`) for spec-driven REST requests with JWT
  cookie authentication and a shared cookie cache
- `RestAPIObject` class (`api.js`) with `delete`, `send`, `parseResponse`,
  `getResource`, and `setResource`
- TypeScript definitions (`index.d.ts`, `api.d.ts`)
- Vitest test suite with mocked `request-promise-native`
- ESLint, Prettier, EditorConfig, and Husky/lint-staged tooling
- CI/CD workflow with lint, format check, tests, and npm publishing
- GitHub issue templates, dependabot, and CODEOWNERS

### Changed

- Migrated from Jest to Vitest
- JWT signing secret is configurable via the `restapi` configuration
  (`secret`), defaulting to `'secret'`
- Cookie domain is derived from the request URL instead of a hardcoded value

## [0.1.0] - 2026-04-11

### Added

- Initial commit with basic REST API helper functionality

[1.0.0]: https://github.com/node-bug/restapi/releases/tag/1.0.0
[0.1.0]: https://github.com/node-bug/restapi/releases/tag/0.1.0
