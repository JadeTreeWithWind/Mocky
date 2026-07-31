import test from 'node:test'
import assert from 'node:assert/strict'

import { makeRoute, newRouteInput } from './route-factory'

const PROJECT_ID = '11111111-1111-4111-8111-111111111111'

const minimal = {
  projectId: PROJECT_ID,
  method: 'GET' as const,
  path: '/things',
  response: { statusCode: 200, body: '{}' }
}

test('補齊 schema 宣告的所有預設值', () => {
  const route = makeRoute(minimal)

  assert.equal(route.isActive, true)
  assert.deepEqual(route.tags, [])
  assert.deepEqual(route.parameters, [])
  assert.equal(route.response.delay, 0)
  assert.equal(route.response.contentType, 'json')
})

test('明確傳入的值不會被預設值覆蓋', () => {
  const route = makeRoute({
    ...minimal,
    // isActive 的 default 是 true — 這條擋住 `input.isActive || true` 這類寫法
    isActive: false,
    tags: ['Demo'],
    response: { statusCode: 404, body: '<p/>', delay: 0, contentType: 'html' }
  })

  assert.equal(route.isActive, false)
  assert.deepEqual(route.tags, ['Demo'])
  assert.equal(route.response.statusCode, 404)
  assert.equal(route.response.delay, 0)
  assert.equal(route.response.contentType, 'html')
})

test('回傳值不含 id — id 由資料庫層產生', () => {
  assert.equal('id' in makeRoute(minimal), false)
})

test('缺少必填欄位時拋錯', () => {
  assert.throws(() => makeRoute({ ...minimal, path: undefined as never }))
  assert.throws(() => makeRoute({ ...minimal, projectId: undefined as never }))
})

test('欄位不合 schema 時拋錯', () => {
  assert.throws(() => makeRoute({ ...minimal, path: 'no-leading-slash' }))
  assert.throws(() => makeRoute({ ...minimal, method: 'TRACE' as never }))
  assert.throws(() =>
    makeRoute({ ...minimal, response: { statusCode: '200' as never, body: '{}' } })
  )
  assert.throws(() =>
    makeRoute({
      ...minimal,
      response: { statusCode: 200, body: '{}', contentType: 'yaml' as never }
    })
  )
})

test('newRouteInput 產生的預設路由是合法的 Route', () => {
  const route = makeRoute(newRouteInput(PROJECT_ID))

  assert.equal(route.projectId, PROJECT_ID)
  assert.equal(route.method, 'GET')
  assert.ok(route.path.startsWith('/'))
  assert.equal(route.response.statusCode, 200)
  assert.equal(route.response.contentType, 'json')
  assert.doesNotThrow(() => JSON.parse(route.response.body))
})
