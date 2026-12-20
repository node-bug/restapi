/**
 * Test suite for @nodebug/restapi.
 *
 * Strategy:
 *  - `request-promise-native` is mocked with vi.mock so no real HTTP
 *    traffic leaves the test process. The mock keeps a `.jar()` factory
 *    (backed by tough-cookie's CookieJar) because index.js calls rp.jar().
 *  - Tests exercise the PUBLIC API only (post/put/delete/getResource/
 *    setResource for index.js; constructor/setResource/delete/parseResponse
 *    for api.js). Internal helpers (getDomainFromURL, cookieJar, send, ...)
 *    are not exported and are covered indirectly through the public calls.
 *  - Tests marked "KNOWN BUG" document current (buggy) behaviour so the
 *    suite fails loudly if the bugs are fixed without updating expectations.
 */

import { vi, describe, test, expect, beforeEach, afterEach } from 'vitest'
import { createRequire } from 'module'

const nodeRequire = createRequire(import.meta.url)

vi.mock('request-promise-native', async () => {
  const { CookieJar } = await vi.importActual('tough-cookie')
  const fn = vi.fn(async () => ({ statusCode: 200, body: {} }))
  fn.jar = () => new CookieJar()
  // vitest requires an object from the factory; `default` is what CJS
  // `require()` of the mocked module resolves to, `jar` stays a named export.
  return { default: fn, jar: fn.jar }
})

const fs = nodeRequire('fs')
const os = nodeRequire('os')
const path = nodeRequire('path')

const SPEC = { endpoint: '/things', json: true }

let specPath
let rp // the mocked request-promise-native (default export), re-imported per test

function writeSpec(spec = SPEC) {
  const file = path.join(
    os.tmpdir(),
    `restapi-spec-${Date.now()}-${Math.random().toString(36).slice(2)}.json`,
  )
  fs.writeFileSync(file, JSON.stringify(spec))
  return file
}

beforeEach(async () => {
  vi.resetModules()
  // Re-import the mock AFTER resetModules so it is the same instance the
  // module under test will receive (vi.mock factories re-run per registry).
  // Both index.js/api.js and this test load request-promise-native via ESM
  // import(), which vitest intercepts.
  rp = (await import('request-promise-native')).default
  specPath = writeSpec()
})

afterEach(() => {
  try {
    fs.unlinkSync(specPath)
  } catch {
    /* ignore */
  }
})

// ---------------------------------------------------------------------------
// index.js — RestObject
// ---------------------------------------------------------------------------

describe('RestObject (index.js)', () => {
  let RestObject

  beforeEach(async () => {
    // No resetModules here: the global beforeEach already reset the registry
    // and re-imported the mock; resetting again would orphan that mock.
    RestObject = (await import('../index.js')).RestObject
  })

  test('exports a RestObject factory returning an object with the public API', () => {
    const api = RestObject(specPath)
    expect(typeof api.post).toBe('function')
    expect(typeof api.put).toBe('function')
    expect(typeof api.delete).toBe('function')
    expect(typeof api.getResource).toBe('function')
    expect(typeof api.setResource).toBe('function')
  })

  test('KNOWN BUG: the module-level `that` object is shared, so every RestObject instance is the same object', () => {
    const a = RestObject(specPath)
    const b = RestObject(writeSpec())
    expect(a).toBe(b) // documents the bug: instances are not independent
  })

  test('KNOWN BUG: `that.delete` is defined twice — the second definition wins, so delete() returns the last response instead of issuing a DELETE request', async () => {
    const api = RestObject(specPath)
    rp.mockImplementation(async () => ({
      statusCode: 200,
      body: { first: true },
    }))
    await api.post('https://example.com', { sub: 'x' }, {})
    rp.mockClear()

    const result = await api.delete('https://example.com', { sub: 'x' }, {})
    expect(result).toEqual({ first: true }) // stale response, not a fresh request
    expect(rp).not.toHaveBeenCalled() // no DELETE was ever sent
  })

  test('getResource returns the endpoint from the spec file', async () => {
    const api = RestObject(specPath)
    await expect(api.getResource()).resolves.toBe('/things')
  })

  test('setResource overrides the endpoint used in request URIs', async () => {
    const api = RestObject(specPath)
    await api.setResource('/custom')
    await api.post('https://example.com', { sub: 'x' }, {})
    expect(rp.mock.calls[0][0].uri).toBe('https://example.com/custom')
  })

  test('post sends a POST request with method, uri, json, body and resolveWithFullResponse', async () => {
    const api = RestObject(specPath)
    await api.post('https://example.com', { sub: 'user' }, { a: 1 })

    expect(rp).toHaveBeenCalledTimes(1)
    const options = rp.mock.calls[0][0]
    expect(options.method).toBe('POST')
    expect(options.uri).toBe('https://example.com/things')
    expect(options.json).toBe(true)
    expect(options.body).toEqual({ a: 1 })
    expect(options.resolveWithFullResponse).toBe(true)
  })

  test('put sends a PUT request', async () => {
    const api = RestObject(specPath)
    await api.put('https://example.com', { sub: 'user' }, { b: 2 })

    expect(rp).toHaveBeenCalledTimes(1)
    expect(rp.mock.calls[0][0].method).toBe('PUT')
    expect(rp.mock.calls[0][0].body).toEqual({ b: 2 })
  })

  test('post resolves to the response body (statusCode is discarded by send())', async () => {
    const api = RestObject(specPath)
    rp.mockImplementation(async () => ({ statusCode: 201, body: { id: 7 } }))
    const result = await api.post('https://example.com', { sub: 'user' }, {})
    expect(result).toEqual({ id: 7 })
    expect(result.statusCode).toBeUndefined() // KNOWN BUG: status is lost
  })

  test('post attaches an id_token cookie JWT signed with the hardcoded secret', async () => {
    const api = RestObject(specPath)
    await api.post('https://example.com', { sub: 'user' }, {})

    const jar = rp.mock.calls[0][0].jar
    const cookie = jar.store.idx['mldev.cloud']['/'].id_token
    expect(cookie).toBeDefined()
    expect(cookie.key).toBe('id_token')
    // KNOWN BUG: domain is hardcoded to mldev.cloud regardless of the URL
    expect(cookie.domain).toBe('mldev.cloud')

    const jwt = nodeRequire('jsonwebtoken')
    const decoded = jwt.verify(cookie.value, 'secret') // KNOWN BUG: hardcoded secret
    expect(decoded.sub).toBe('user')
  })

  test('KNOWN BUG: cookies are cached by payload reference, so equal-but-distinct payloads bypass the cache', async () => {
    const api = RestObject(specPath)
    // Two calls with structurally equal but distinct payload objects.
    // cookieMap is keyed by object reference, so the cache never hits and a
    // fresh cookie/JWT is created on every call.
    await api.post('https://example.com', { sub: 'user' }, {})
    await api.post('https://example.com', { sub: 'user' }, {})

    expect(rp).toHaveBeenCalledTimes(2)
    const tokenOf = (jar) => jar.store.idx['mldev.cloud']['/'].id_token.value
    const token1 = tokenOf(rp.mock.calls[0][0].jar)
    const token2 = tokenOf(rp.mock.calls[1][0].jar)
    // Both jars carry an id_token cookie; the cache provided no reuse.
    expect(token1).toBeDefined()
    expect(token2).toBeDefined()

    // Contrast: reusing the SAME payload object hits the cache and reuses
    // the identical cookie value.
    const payload = { sub: 'cached' }
    await api.post('https://example.com', payload, {})
    await api.post('https://example.com', payload, {})
    const token3 = tokenOf(rp.mock.calls[2][0].jar)
    const token4 = tokenOf(rp.mock.calls[3][0].jar)
    expect(token3).toBe(token4)
  })

  test('send() swallows request errors and returns the error object as the response', async () => {
    const api = RestObject(specPath)
    const boom = new Error('network down')
    rp.mockImplementation(async () => {
      throw boom
    })
    const result = await api.post('https://example.com', { sub: 'user' }, {})
    expect(result).toBe(boom) // KNOWN BUG: errors are returned as if they were responses
  })
})

// ---------------------------------------------------------------------------
// api.js — RestAPIObject
// ---------------------------------------------------------------------------

describe('RestAPIObject (api.js)', () => {
  let RestAPIObject

  beforeEach(async () => {
    RestAPIObject = (await import('../api.js')).default
  })

  test('constructor builds resource URL from server + spec endpoint', () => {
    const api = new RestAPIObject({ specPath, server: 'https://example.com' })
    expect(api.getResource()).toBe('https://example.com/things')
  })

  test('KNOWN BUG: constructor throws TypeError (not ReferenceError) when specPath is missing', () => {
    // path.resolve(undefined) throws a TypeError before the intended
    // ReferenceError branch is ever reached.
    expect(() => new RestAPIObject({ server: 'https://example.com' })).toThrow(
      /paths\[0\]/,
    )
  })

  test('constructor throws ReferenceError when the spec file does not exist', () => {
    expect(
      () =>
        new RestAPIObject({
          specPath: path.join(os.tmpdir(), 'does-not-exist.json'),
          server: 'https://example.com',
        }),
    ).toThrow(ReferenceError)
  })

  test('setResource overrides the resource URL', () => {
    const api = new RestAPIObject({ specPath, server: 'https://example.com' })
    api.setResource('https://other.com/items')
    expect(api.getResource()).toBe('https://other.com/items')
  })

  test('delete sends a DELETE request and returns the status code', async () => {
    const api = new RestAPIObject({ specPath, server: 'https://example.com' })
    rp.mockImplementation(async () => ({
      statusCode: 204,
      statusMessage: 'No Content',
      body: '',
    }))

    const statusCode = await api.delete({ id: 1 })
    expect(statusCode).toBe(204)
    expect(rp).toHaveBeenCalledTimes(1)
    const options = rp.mock.calls[0][0]
    expect(options.method).toBe('DELETE')
    expect(options.uri).toBe('https://example.com/things')
    expect(options.body).toEqual({ id: 1 })
    expect(options.json).toBe(true)
    expect(options.resolveWithFullResponse).toBe(true)
  })

  test('delete without a body reuses the spec body', async () => {
    const specFile = writeSpec({
      endpoint: '/things',
      json: true,
      body: { seed: true },
    })
    const api = new RestAPIObject({
      specPath: specFile,
      server: 'https://example.com',
    })
    await api.delete()
    expect(rp.mock.calls[0][0].body).toEqual({ seed: true })
  })

  test('delete stores the parsed response fields on the instance', async () => {
    const api = new RestAPIObject({ specPath, server: 'https://example.com' })
    rp.mockImplementation(async () => ({
      statusCode: 200,
      statusMessage: 'OK',
      body: { ok: true },
    }))
    await api.delete()
    expect(api.statusCode).toBe(200)
    expect(api.statusMessage).toBe('OK')
    expect(api.responseBody).toEqual({ ok: true })
  })

  test('parseResponse ignores responses without a statusCode', () => {
    const api = new RestAPIObject({ specPath, server: 'https://example.com' })
    api.statusCode = 999
    api.parseResponse({ body: 'no status here' })
    expect(api.statusCode).toBe(999) // unchanged
    expect(api.responseBody).toBeUndefined()
  })

  test('send returns undefined statusCode when the request fails with a non-response error', async () => {
    const api = new RestAPIObject({ specPath, server: 'https://example.com' })
    rp.mockImplementation(async () => {
      const err = new Error('network down')
      throw err
    })
    const statusCode = await api.delete()
    expect(statusCode).toBeUndefined() // KNOWN BUG: error has no statusCode
  })
})
