/**
 * REST API helper for test automation (class-based API)
 */

export interface RestAPIObjectOptions {
  /** Path to a JSON spec file. Required; throws if missing or unreadable. */
  specPath: string
  /** Base server URL prepended to the spec endpoint. */
  server: string
  /** JWT payload stored on the instance. */
  jwtPayload?: object
}

export default class RestAPIObject {
  constructor(options: RestAPIObjectOptions)

  spec: Record<string, unknown>
  jwtPayload?: object
  server: string
  resource: string
  requestBody?: unknown
  request?: Record<string, unknown>
  statusCode?: number
  statusMessage?: string
  responseBody?: unknown
  response?: unknown

  /** Returns the full resource URL (server + endpoint). */
  getResource(): string
  /** Overrides the resource URL. */
  setResource(resource: string): void
  /** Sends the configured request and returns the status code (0 on failure). */
  send(): Promise<number>
  /** Sends a DELETE request and returns the status code. */
  delete(body?: object): Promise<number>
  /** Stores the parsed response fields on the instance. */
  parseResponse(response: unknown): void
}
