import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { OpenAPIV3 } from 'openapi-types'
import { fromOpenApi, toOpenApi, PLACEHOLDER_PROJECT_ID } from './openapi-generator'

const PROJECT_ID = '11111111-1111-4111-8111-111111111111'

/** repo 內現成的 demo 文件，兼作測試 fixture */
const demoDoc: OpenAPIV3.Document = JSON.parse(
  readFileSync(join(__dirname, '../../../Mocky_Demo_openapi.json'), 'utf-8')
)

const roundTrip = (doc: OpenAPIV3.Document): OpenAPIV3.Document => {
  const { project, routes } = fromOpenApi(doc)
  return toOpenApi(
    { name: project.name ?? 'x', description: project.description, version: project.version },
    routes.map((r) => ({ ...r, id: PROJECT_ID, projectId: PROJECT_ID }))
  )
}

const operationsOf = (
  doc: OpenAPIV3.Document
): { path: string; method: string; op: OpenAPIV3.OperationObject }[] =>
  Object.entries(doc.paths ?? []).flatMap(([path, item]) =>
    Object.entries(item ?? {})
      .filter(([m]) => ['get', 'post', 'put', 'delete', 'patch', 'options', 'head'].includes(m))
      .map(([method, op]) => ({ path, method, op: op as OpenAPIV3.OperationObject }))
  )

test('round-trip 保留每個路徑與 HTTP 方法', () => {
  const before = operationsOf(demoDoc)
    .map((o) => `${o.method} ${o.path}`)
    .sort()
  const after = operationsOf(roundTrip(demoDoc))
    .map((o) => `${o.method} ${o.path}`)
    .sort()

  assert.deepEqual(after, before)
})

test('round-trip 保留路徑參數', () => {
  const paramNames = (doc: OpenAPIV3.Document): string[] =>
    operationsOf(doc)
      .flatMap((o) => (o.op.parameters ?? []) as OpenAPIV3.ParameterObject[])
      .filter((p) => p.in === 'path')
      .map((p) => `${p.name}:${p.required}`)
      .sort()

  assert.deepEqual(paramNames(roundTrip(demoDoc)), paramNames(demoDoc))
})

test('round-trip 保留範例回應與狀態碼', () => {
  const examples = (doc: OpenAPIV3.Document): string[] =>
    operationsOf(doc)
      .map((o) => {
        const [code, res] = Object.entries(o.op.responses ?? {})[0]
        const media = (res as OpenAPIV3.ResponseObject).content?.['application/json']
        return `${o.method} ${o.path} ${code} ${JSON.stringify(media?.example)}`
      })
      .sort()

  assert.deepEqual(examples(roundTrip(demoDoc)), examples(demoDoc))
})

test('非 JSON 的回應格式不會被降級成 JSON', () => {
  const doc = {
    openapi: '3.0.0',
    info: { title: 'Formats', version: '1.0.0' },
    paths: {
      '/page': {
        get: {
          responses: {
            '200': { description: 'ok', content: { 'text/html': { example: '<h1>hi</h1>' } } }
          }
        }
      },
      '/feed': {
        get: {
          responses: {
            '200': { description: 'ok', content: { 'application/xml': { example: '<rss/>' } } }
          }
        }
      },
      '/note': {
        get: {
          responses: {
            '200': { description: 'ok', content: { 'text/plain': { example: 'plain' } } }
          }
        }
      }
    }
  } as unknown as OpenAPIV3.Document

  const byPath = Object.fromEntries(fromOpenApi(doc).routes.map((r) => [r.path, r]))

  assert.equal(byPath['/page'].response.contentType, 'html')
  assert.equal(byPath['/page'].response.body, '<h1>hi</h1>')
  assert.equal(byPath['/feed'].response.contentType, 'xml')
  assert.equal(byPath['/note'].response.contentType, 'text')

  // 格式也要撐過另一個方向 — toOpenApi 若寫死 application/json，下次匯入就降級了
  const afterRt = Object.fromEntries(fromOpenApi(roundTrip(doc)).routes.map((r) => [r.path, r]))

  assert.equal(afterRt['/page'].response.contentType, 'html')
  assert.equal(afterRt['/page'].response.body, '<h1>hi</h1>')
  assert.equal(afterRt['/feed'].response.contentType, 'xml')
  assert.equal(afterRt['/note'].response.contentType, 'text')
})

test('非字串的 example 會被序列化，不會變成 [object Object]', () => {
  const doc = {
    openapi: '3.0.0',
    info: { title: 'Odd', version: '1.0.0' },
    paths: {
      '/odd': {
        get: {
          responses: {
            '200': { description: 'ok', content: { 'text/html': { example: { a: 1 } } } }
          }
        }
      }
    }
  } as unknown as OpenAPIV3.Document

  const [route] = fromOpenApi(doc).routes

  assert.equal(route.response.body.includes('[object Object]'), false)
  assert.deepEqual(JSON.parse(route.response.body), { a: 1 })
})

test('fromOpenApi 標記 placeholder 專案 ID，契約是由匯入端覆寫', () => {
  const { routes } = fromOpenApi(demoDoc)

  assert.ok(routes.length > 0)
  for (const route of routes) {
    assert.equal(route.projectId, PLACEHOLDER_PROJECT_ID)
  }
})

test('缺少 response 區塊的來源路由仍產生可用的路由', () => {
  const doc = {
    openapi: '3.0.0',
    info: { title: 'Sparse', version: '1.0.0' },
    paths: { '/bare': { get: { summary: 'no responses' } } }
  } as unknown as OpenAPIV3.Document

  const { routes } = fromOpenApi(doc)

  assert.equal(routes.length, 1)
  assert.equal(routes[0].path, '/bare')
  assert.equal(routes[0].response.statusCode, 200)
  assert.equal(routes[0].response.contentType, 'json')
  assert.equal(routes[0].isActive, true)
})

test('fromOpenApi 產出的路由不含 id — 由資料庫層產生', () => {
  const { routes } = fromOpenApi(demoDoc)

  assert.ok(routes.length > 0)
  for (const route of routes) {
    assert.equal('id' in route, false)
  }
})
