/**
 * REST API helper for test automation
 *
 * Reads an API spec from a JSON file, builds authenticated requests
 * (JWT cookie + cookie jar), and sends them via `request-promise-native`.
 */

export interface RestObjectApi {
  /** Sends a POST request. `payload` is the JWT payload, `body` the request body. */
  post(url: string, payload: object, body?: object): Promise<unknown>
  /** Sends a PUT request. */
  put(url: string, payload: object, body?: object): Promise<unknown>
  /** Sends a DELETE request. */
  delete(url: string, payload: object, body?: object): Promise<unknown>
  /** Returns the endpoint from the spec file. */
  getResource(): Promise<string>
  /** Overrides the endpoint used for subsequent requests. */
  setResource(resource: string): Promise<void>
}

/**
 * Creates a REST API helper from a spec file.
 *
 * @param fullFileName - Path to a JSON spec file with at least
 * `{ "endpoint": "/things", "json": true }`
 */
export declare function RestObject(fullFileName: string): RestObjectApi
