import test from 'node:test'
import assert from 'node:assert/strict'

import { makeRoute } from '../shared/route-factory'
import { planResponse } from './response-plan'

const PROJECT_ID = '11111111-1111-4111-8111-111111111111'

/** 用 route factory 建測試資料，schema 之後加欄位時這裡自動跟上 */
const routeWith = (response: {
  statusCode?: number
  body: string
  delay?: number
  contentType?: 'json' | 'html' | 'text' | 'xml' | 'pdf'
}): ReturnType<typeof makeRoute> =>
  makeRoute({
    projectId: PROJECT_ID,
    method: 'GET',
    path: '/things',
    response: { statusCode: 200, ...response }
  })

test('json + 合法 body → application/json，body 原字串送出', () => {
  const body = '{\n  "message": "Hello World"\n}'
  const plan = planResponse(routeWith({ body, contentType: 'json' }))

  assert.equal(plan.mimeType, 'application/json')
  // 原字串直送，不重新序列化 —— 使用者排版好的縮排與換行必須原樣保留
  assert.equal(plan.body, body)
})

test('json + 不合法 body → 降級 text/plain，body 仍是原字串', () => {
  const body = '{ "message": '
  const plan = planResponse(routeWith({ body, contentType: 'json' }))

  assert.equal(plan.mimeType, 'text/plain')
  assert.equal(plan.body, body)
})

test('html / text / xml → 各自的 mime，body 原字串', () => {
  const cases = [
    { contentType: 'html' as const, body: '<p>hi</p>', mimeType: 'text/html' },
    { contentType: 'text' as const, body: 'plain words', mimeType: 'text/plain' },
    { contentType: 'xml' as const, body: '<root/>', mimeType: 'application/xml' }
  ]

  for (const { contentType, body, mimeType } of cases) {
    const plan = planResponse(routeWith({ body, contentType }))
    assert.equal(plan.mimeType, mimeType)
    assert.equal(plan.body, body)
  }
})

test('pdf → application/pdf，body 是解碼後的 Buffer 並標明 inline', () => {
  const original = Buffer.from('%PDF-1.4 not a real pdf')
  const plan = planResponse(routeWith({ body: original.toString('base64'), contentType: 'pdf' }))

  assert.equal(plan.mimeType, 'application/pdf')
  assert.ok(Buffer.isBuffer(plan.body))
  assert.deepEqual(plan.body, original)
  assert.match(plan.headers?.['Content-Disposition'] ?? '', /^inline/)
})

test('非 pdf 格式不帶額外 header', () => {
  for (const contentType of ['json', 'html', 'text', 'xml'] as const) {
    assert.equal(planResponse(routeWith({ body: '{}', contentType })).headers, undefined)
  }
})

test('狀態碼與延遲原封不動帶出', () => {
  const withDelay = planResponse(routeWith({ statusCode: 503, body: '{}', delay: 1500 }))
  assert.equal(withDelay.statusCode, 503)
  assert.equal(withDelay.delay, 1500)

  const noDelay = planResponse(routeWith({ statusCode: 404, body: '{}' }))
  assert.equal(noDelay.statusCode, 404)
  assert.equal(noDelay.delay, 0)
})

test('對照表沒有的格式退回 application/json —— 舊資料的防線', () => {
  const route = routeWith({ body: 'whatever' })
  const plan = planResponse({
    response: { ...route.response, contentType: 'yaml' as never }
  })

  assert.equal(plan.mimeType, 'application/json')
  assert.equal(plan.body, 'whatever')
})
