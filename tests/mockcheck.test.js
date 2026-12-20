import { vi, test, expect } from 'vitest'

vi.mock('request-promise-native', async () => {
  const fn = vi.fn(async () => ({ statusCode: 200 }))
  fn.jar = () => ({})
  return { default: fn, jar: fn.jar }
})

test('AW: mock via vitest import, then require index.js via nodeRequire, check rp identity', async () => {
  const rp = (await import('request-promise-native')).default
  const { createRequire } = await import('module')
  const req = createRequire(import.meta.url)
  const rpFromRequire = req('request-promise-native')
  console.log('AW same:', rpFromRequire === rp, 'name:', rpFromRequire.name)
  expect(true).toBe(true)
})
