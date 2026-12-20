# @nodebug/restapi

Helper for using REST APIs in test automation. It reads an API spec from a
JSON file, builds authenticated requests (JWT cookie + cookie jar), and
sends them via `request-promise-native`.

The package exposes two complementary APIs:

- **`RestObject`** — a factory function that returns a spec-driven request
  helper with JWT cookie authentication and a shared cookie cache.
- **`RestAPIObject`** — a constructor-based class that builds a full resource
  URL from a server + spec endpoint and returns status codes.

## Features

- Spec-driven requests: endpoint, JSON flag, and default body come from a
  JSON spec file
- JWT cookie authentication: each request carries an `id_token` cookie
  signed with `jsonwebtoken`
- Shared cookie cache: structurally equal JWT payloads reuse the same cookie
  across instances (module-level cache)
- Cookie jar per request domain, built with `tough-cookie`
- Port-aware URLs: the port is stripped before the cookie is set, so
  `https://example.com:8443` works correctly
- Two API styles: factory function (`RestObject`) and class (`RestAPIObject`)
- TypeScript definitions shipped with the package
- Configurable JWT signing secret via `@nodebug/config`
- Structured logging via `@nodebug/logger`

## Requirements

- Node.js >= 26
- [pnpm](https://pnpm.io) for local development

## Installation

```bash
pnpm add @nodebug/restapi
```

## Configuration

`RestObject` reads its configuration through
[`@nodebug/config`](https://www.npmjs.com/package/@nodebug/config) using the
`restapi` key. Provide a `.config/restapi.json` file (or equivalent config
source) with your instance details:

```json
{
  "restapi": {
    "url": "https://your-instance.example.com/",
    "user": "you@example.com",
    "password": "your-api-token",
    "secret": "your-jwt-signing-secret"
  }
}
```

| Key        | Required | Description                                                         |
| ---------- | -------- | ------------------------------------------------------------------- |
| `url`      | no       | Base URL of your API instance                                       |
| `user`     | no       | Username for basic auth (if used by your API)                       |
| `password` | no       | Password or API token for basic auth                                |
| `secret`   | no       | Secret used to sign JWT cookies. Defaults to `'secret'` if omitted. |

## Usage

### RestObject

```js
const { RestObject } = require('@nodebug/restapi')

// specPath points to a JSON file with at least { "endpoint": "/things", "json": true }
const api = RestObject('./spec.json')

const response = await api.post(
  'https://your-instance.example.com',
  { sub: 'user-id' }, // JWT payload
  { name: 'example' }, // request body
)
```

#### API

| Method                       | Description                                                                  |
| ---------------------------- | ---------------------------------------------------------------------------- |
| `post(url, payload, body)`   | Sends a POST request. `payload` is the JWT payload, `body` the request body. |
| `put(url, payload, body)`    | Sends a PUT request.                                                         |
| `delete(url, payload, body)` | Sends a DELETE request.                                                      |
| `getResource()`              | Returns the endpoint from the spec file.                                     |
| `setResource(resource)`      | Overrides the endpoint used for subsequent requests.                         |

#### Return values

- On success: the response **body** (the HTTP status code is not exposed).
- On failure: the `Error` object thrown by the underlying request.

#### Cookie behavior

- Each request gets a fresh `tough-cookie` jar keyed by the request URL's
  domain (port stripped).
- The `id_token` cookie is a JWT signed with the configured `secret` (or
  `'secret'` by default) and expires after 1 day.
- Cookies are cached module-level by the JSON serialization of the JWT
  payload, so equal payloads reuse the same cookie across instances.

### RestAPIObject

```js
const RestAPIObject = require('@nodebug/restapi/api')

const api = new RestAPIObject({
  specPath: './spec.json',
  server: 'https://your-instance.example.com',
  jwtPayload: { sub: 'user-id' },
})

const statusCode = await api.delete({ id: 42 })
console.log(api.statusCode, api.statusMessage, api.responseBody)
```

#### API

| Method                  | Description                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------- |
| `constructor(options)`  | `options.specPath`, `options.server`, `options.jwtPayload`. Throws if the spec file is missing. |
| `getResource()`         | Returns the full resource URL (server + endpoint).                                              |
| `setResource(resource)` | Overrides the resource URL.                                                                     |
| `delete(body)`          | Sends a DELETE request and returns the status code.                                             |
| `send()`                | Sends the configured request and returns the status code.                                       |
| `parseResponse(res)`    | Stores `statusCode`, `statusMessage`, `responseBody`, and `response` on the instance.           |

#### Instance properties

| Property        | Description                                                  |
| --------------- | ------------------------------------------------------------ |
| `spec`          | Parsed spec file contents                                    |
| `server`        | Base server URL                                              |
| `resource`      | Full resource URL (server + endpoint, or overridden value)   |
| `requestBody`   | Default request body from the spec                           |
| `statusCode`    | Status code of the last response (`0` if the request failed) |
| `statusMessage` | Status message of the last response                          |
| `responseBody`  | Body of the last response                                    |
| `response`      | Full response object of the last response                    |

#### Return values

- `delete()` and `send()` resolve to the HTTP **status code**.
- If the request fails with an error that carries no status code, `0` is
  returned as a sentinel so callers can detect failure.

## Spec file format

```json
{
  "endpoint": "/things",
  "json": true,
  "body": {}
}
```

| Field      | Type    | Description                                           |
| ---------- | ------- | ----------------------------------------------------- |
| `endpoint` | string  | Path appended to the base URL. Optional.              |
| `json`     | boolean | Passed through to `request-promise-native` as `json`. |
| `body`     | object  | Default request body used when no body is provided.   |

## TypeScript

TypeScript definitions ship with the package:

```ts
import { RestObject } from '@nodebug/restapi'
import RestAPIObject from '@nodebug/restapi/api'
```

## Known issues

This package is a work in progress. The following behaviours are known:

- `RestObject` methods (`post`/`put`/`delete`) return the response body on
  success and the `Error` object on failure; the HTTP status code is not
  exposed.
- The JWT signing secret defaults to `'secret'` unless a `secret` value is
  provided in the `restapi` configuration.
- `RestAPIObject#send` returns `0` when the request fails with an error that
  carries no status code.

## Development

```bash
pnpm install
pnpm test            # run tests
pnpm test:coverage   # run tests with coverage
pnpm lint            # lint
pnpm format:check    # check formatting
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) for details.

## Security

Supported: 1.0.x. Report vulnerabilities to nodebug@outlook.com; we respond
within 48 hours. See [SECURITY.md](./SECURITY.md).

## License

MPL-2.0
