import { createHmac, timingSafeEqual } from 'node:crypto'

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
const signature = (text: string, secret: string) => createHmac('sha256', secret).update(text).digest('base64url')

export interface Claims {
  /** user id */
  sub: string
  /** session id */
  sid: string
  /** end of validity, in seconds */
  exp: number
}

/** A JWT signed with HS256. */
export function sign(claims: Claims, secret: string): string {
  const text = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}`
  return `${text}.${signature(text, secret)}`
}

export function verify(token: string, secret: string, now: number): Claims | null {
  const [header, payload, given, ...rest] = token.split('.')
  if (!header || !payload || !given || rest.length) return null
  // The signature is always checked as HS256, whatever algorithm the header claims.
  const expected = Buffer.from(signature(`${header}.${payload}`, secret))
  const actual = Buffer.from(given)
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Claims
  return claims.exp * 1000 > now ? claims : null
}
