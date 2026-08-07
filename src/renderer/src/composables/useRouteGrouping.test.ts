import test from 'node:test'
import assert from 'node:assert/strict'
import { ref } from 'vue'

import type { Route } from '../../../shared/types'
import { makeRoute } from '../../../shared/route-factory'
import { UNGROUPED_NAME } from '../constants'
import { belongsToGroup, reorderWithinGroup, useRouteGrouping } from './useRouteGrouping'

const PROJECT_ID = '11111111-1111-4111-8111-111111111111'

/** 用 route factory 造測試資料，schema 之後加欄位時這裡自動跟上 */
const route = (name: string, tags: string[] = []): Route => ({
  id: `id-${name}`,
  ...makeRoute({
    projectId: PROJECT_ID,
    method: 'GET',
    path: `/${name}`,
    tags,
    response: { statusCode: 200, body: '{}' }
  })
})

const paths = (routes: Route[]): string[] => routes.map((r) => r.path)

test('belongsToGroup：具名群組看 tag，未分組看有沒有 tag', () => {
  const tagged = route('a', ['Users'])
  const bare = route('b')

  assert.equal(belongsToGroup(tagged, 'Users'), true)
  assert.equal(belongsToGroup(tagged, 'Orders'), false)
  assert.equal(belongsToGroup(tagged, UNGROUPED_NAME), false)
  assert.equal(belongsToGroup(bare, UNGROUPED_NAME), true)
  assert.equal(belongsToGroup(bare, 'Users'), false)
})

test('群組內重排：長度與內容集合不變', () => {
  const [a, b, c] = [route('a', ['U']), route('b', ['U']), route('c', ['U'])]
  const result = reorderWithinGroup([a, b, c], 'U', [c, a, b])

  assert.deepEqual(paths(result!), ['/c', '/a', '/b'])
})

test('非該群組的項目留在原本的索引位置', () => {
  // 全域順序刻意讓兩組交錯，才測得出「保留 slot」而不是整段搬移
  const [u1, o1, u2, o2] = [
    route('u1', ['U']),
    route('o1', ['O']),
    route('u2', ['U']),
    route('o2', ['O'])
  ]
  const result = reorderWithinGroup([u1, o1, u2, o2], 'U', [u2, u1])

  assert.deepEqual(paths(result!), ['/u2', '/o1', '/u1', '/o2'])
})

test('未分組群組的重排與具名群組一致', () => {
  const [bare1, tagged, bare2] = [route('bare1'), route('tagged', ['U']), route('bare2')]
  const result = reorderWithinGroup([bare1, tagged, bare2], UNGROUPED_NAME, [bare2, bare1])

  assert.deepEqual(paths(result!), ['/bare2', '/tagged', '/bare1'])
})

test('一條路由帶多個 tag：重排一組後它仍只出現一次', () => {
  const [both, onlyA, onlyB] = [route('both', ['A', 'B']), route('onlyA', ['A']), route('onlyB', ['B'])]
  const result = reorderWithinGroup([both, onlyA, onlyB], 'A', [onlyA, both])!

  assert.deepEqual(paths(result), ['/onlyA', '/both', '/onlyB'])
  assert.equal(result.filter((r) => r.id === both.id).length, 1)
  // B 組的畫面由全域順序推導，both 仍排在 onlyB 前面
  assert.deepEqual(paths(result.filter((r) => belongsToGroup(r, 'B'))), ['/both', '/onlyB'])
})

test('數量對不上時回傳 null，且不改動傳入的列表', () => {
  const [a, b] = [route('a', ['U']), route('b', ['U'])]
  const input = [a, b]

  assert.equal(reorderWithinGroup(input, 'U', [a]), null)
  assert.deepEqual(paths(input), ['/a', '/b'])
})

test('群組名不存在於任何路由：只有空的新順序成立', () => {
  const input = [route('a', ['U'])]

  assert.deepEqual(paths(reorderWithinGroup(input, 'Nope', [])!), ['/a'])
  assert.equal(reorderWithinGroup(input, 'Nope', [route('x', ['Nope'])]), null)
})

// computed 在 component 外一樣能求值，所以分組的輸出不需要 Vue 測試工具就能釘住
const grouping = (routes: Route[], query = ''): ReturnType<typeof useRouteGrouping> =>
  useRouteGrouping(ref(routes), ref(query))

test('分組：具名群組照名稱排序，未分組排最後', () => {
  const input = [route('bare'), route('u', ['Users']), route('o', ['Orders'])]
  const { groupedRoutes } = grouping(input)

  assert.deepEqual(
    groupedRoutes.value.map((g) => g.name),
    ['Orders', 'Users', UNGROUPED_NAME]
  )
})

test('分組：每組內維持全域順序，多 tag 的路由同時出現在多組', () => {
  const input = [route('a', ['U']), route('both', ['U', 'O']), route('b', ['U'])]
  const { groupedRoutes } = grouping(input)
  const byName = new Map(groupedRoutes.value.map((g) => [g.name, paths(g.routes)]))

  assert.deepEqual(byName.get('U'), ['/a', '/both', '/b'])
  assert.deepEqual(byName.get('O'), ['/both'])
})

test('分組：沒有未分組成員時不產生未分組那一組；空列表回傳空陣列', () => {
  assert.deepEqual(
    grouping([route('u', ['Users'])]).groupedRoutes.value.map((g) => g.name),
    ['Users']
  )
  assert.deepEqual(grouping([]).groupedRoutes.value, [])
})

test('分組：搜尋只留下符合的路由，群組跟著收斂', () => {
  const input = [route('users', ['U']), route('orders', ['O'])]
  const { groupedRoutes, filteredRoutes } = grouping(input, 'user')

  assert.deepEqual(paths(filteredRoutes.value), ['/users'])
  assert.deepEqual(
    groupedRoutes.value.map((g) => g.name),
    ['U']
  )
})

test('傳入的陣列不被就地改動', () => {
  const [a, b] = [route('a', ['U']), route('b', ['U'])]
  const input = [a, b]
  const result = reorderWithinGroup(input, 'U', [b, a])

  assert.deepEqual(paths(input), ['/a', '/b'])
  assert.notEqual(result, input)
})
