const { log } = require('@nodebug/logger')
// @nodebug/config is an ESM package; under CJS require() it resolves to a
// namespace object, so the default export must be unwrapped explicitly.
const { default: getConfig } = require('@nodebug/config')
const config = getConfig('restapi')
const jsonfile = require('jsonfile')
const jsonwebtoken = require('jsonwebtoken')
const tough = require('tough-cookie')

// Dynamically imported so vitest's vi.mock can intercept it (CJS require is
// not intercepted by vi.mock for this package).
let rpModule

async function getRp() {
  if (!rpModule) {
    const mod = await import('request-promise-native')
    rpModule = mod.default
  }
  return rpModule
}

log.debug(JSON.stringify(config))

// Cookie cache shared across instances, keyed by a stable serialization of
// the JWT payload so structurally equal payloads reuse the same cookie.
const cookieMap = new Map()

function RestObject(fullFileName) {
  const my = {}
  my.spec = { ...jsonfile.readFileSync(fullFileName) }
  my.resource = null
  my.request = {}
  my.cookie = null
  my.response = null

  const api = {}

  my.getDomainFromURL = async (url) =>
    url.replace('http://', '').replace('https://', '').split('/')[0]

  my.setRequestOptions = async (requestType, url, jwt, body) => {
    log.info(`Constructing request options for request type ${requestType}`)
    my.request.method = requestType
    const endpoint = my.resource || my.spec.endpoint || ''
    my.request.uri = `${url}${endpoint}`
    my.request.jar = await my.cookieJar(jwt, await my.getDomainFromURL(url))
    my.request.json = my.spec.json
    my.request.body = { ...body }
    my.request.resolveWithFullResponse = true
  }

  my.cookieJar = async (payload, domain) => {
    // Strip any port so the cookie domain matches the request host;
    // tough-cookie rejects cookies whose domain does not match the URL host.
    const host = domain.split(':')[0]
    const cookie = await my.getCookie(payload, host)
    if (cookie !== null && cookie !== undefined) {
      const rp = await getRp()
      const cookieJar = rp.jar()
      // setCookie is synchronous but can still reject via a rejected promise
      // in some environments; catch it so it cannot escape as an unhandled
      // rejection. The request then proceeds without a cookie jar.
      try {
        await cookieJar.setCookie(cookie.toString(), `https://${host}`)
      } catch (err) {
        log.error(`Failed to set cookie for domain ${host}: ${err.message}`)
        return null
      }
      return cookieJar
    }
    log.error('Cookie is null or undefined. Please validate payload.')
    return null
  }

  my.getCookie = async (payload, domain) => {
    const cacheKey = JSON.stringify(payload)
    if (cookieMap.has(cacheKey)) {
      log.debug(`Cookie exists for payload ${cacheKey}. Using existing.`)
      return cookieMap.get(cacheKey)
    }
    log.debug(
      `Cookie does not exist for payload ${cacheKey}. Creating new cookie.`,
    )
    const cookie = new tough.Cookie({
      key: 'id_token',
      value: jsonwebtoken.sign(payload, config.secret || 'secret', {
        expiresIn: '1d',
      }),
      domain: domain || 'mldev.cloud',
    })
    cookieMap.set(cacheKey, cookie)
    return cookie
  }

  my.send = async () => {
    let status = false
    log.debug(`Sending request :\n${JSON.stringify(my.request)}`)

    try {
      const rp = await getRp()
      const fullresponse = await rp(my.request)
      my.response = fullresponse.body
      log.info('Request returned response.')
      status = true
    } catch (err) {
      my.response = err
      log.info('Request failed.')
    }

    log.info(`Status code ${my.response.statusCode || my.response.status}`)
    return status
  }

  api.post = async (url, payload, body) => {
    await my.setRequestOptions('POST', url, payload, body)
    await my.send()
    return my.response
  }

  api.put = async (url, payload, body) => {
    await my.setRequestOptions('PUT', url, payload, body)
    await my.send()
    return my.response
  }

  api.delete = async (url, payload, body) => {
    await my.setRequestOptions('DELETE', url, payload, body)
    await my.send()
    return my.response
  }

  api.getResource = async () => my.spec.endpoint

  api.setResource = async (resource) => {
    my.resource = resource
  }

  return api
}

module.exports = {
  RestObject,
}
