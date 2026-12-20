# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

If you discover a security vulnerability in @nodebug/restapi, please email us at **nodebug@outlook.com** instead of using the issue tracker.

Please include:

- Description of the vulnerability
- Steps to reproduce the issue
- Potential impact
- Suggested fix (if any)

We appreciate your responsible disclosure and will work to address the issue promptly.

## Security Considerations

### JWT Signing Secret

- The JWT signing secret defaults to `'secret'` unless a `secret` value is
  provided in the `restapi` configuration. Always set a strong secret in
  production.
- Do not commit secrets to `.config/*.json` files; prefer environment
  variables (e.g. `RESTAPI_SECRET`).

### Credentials

- Store API tokens and passwords in environment variables rather than
  configuration files.
- Do not commit the `.config/` directory to version control (use
  `.gitignore`).

### Best Practices

- Always validate and sanitize configuration values before use
- Keep Node.js and dependencies updated
- Review configuration files during security audits

## Vulnerability Disclosure Timeline

- Upon receipt, we will acknowledge your report within 48 hours
- We will provide an initial assessment within 1 week
- We aim to release a fix within 2 weeks of confirmation
- The vulnerability will not be disclosed publicly until a fix is available

Thank you for helping keep @nodebug/restapi secure!
