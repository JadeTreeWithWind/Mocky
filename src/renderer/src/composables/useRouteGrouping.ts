import { computed, Ref, ComputedRef } from 'vue'
import type { Route } from '../../../shared/types'
import { UNGROUPED_NAME } from '../constants'

/**
 * 一條路由是否屬於某個群組。
 * 「路由怎麼分組」與「分組內怎麼排」共用這一個判斷，兩邊才不會各自漂移。
 */
export const belongsToGroup = (route: Pick<Route, 'tags'>, groupName: string): boolean => {
  const tags = route.tags ?? []
  return groupName === UNGROUPED_NAME ? tags.length === 0 : tags.includes(groupName)
}

/**
 * 把某一組拖拉後的新順序套回完整列表。
 *
 * 做法是「保留 slot」：先掃出該群組成員在全域列表中的索引位置，再把新順序依序
 * 填回這些位置——這正是「拖拉某一組不會影響其他組」的實作方式，不要改成整段搬移。
 *
 * @param routes - 目前的完整路由列表
 * @param groupName - 正在拖拉的群組
 * @param newGroupOrder - 該群組拖拉後的新順序
 * @returns 新的完整列表；數量對不上時回傳 null 表示這次重排不成立
 *
 * 數量對不上與搜尋無關——搜尋模式下側邊欄渲染的是扁平列表，根本沒有拖拉。
 * 真正的觸發是拖拉途中路由被新增或刪除的 race。
 */
export const reorderWithinGroup = (
  routes: Route[],
  groupName: string,
  newGroupOrder: Route[]
): Route[] | null => {
  const slots: number[] = []
  routes.forEach((r, index) => {
    if (belongsToGroup(r, groupName)) slots.push(index)
  })

  if (slots.length !== newGroupOrder.length) return null

  const next = [...routes]
  slots.forEach((slot, i) => {
    next[slot] = newGroupOrder[i]!
  })
  return next
}

export function useRouteGrouping(
  routes: Ref<Route[]>,
  searchQuery: Ref<string>
): {
  filteredRoutes: ComputedRef<Route[]>
  groupedRoutes: ComputedRef<{ name: string; routes: Route[] }[]>
} {
  /**
   * Filter routes based on search query
   */
  const filteredRoutes = computed(() => {
    const query = searchQuery.value.trim().toLowerCase()
    if (!query) return routes.value

    return routes.value.filter(
      (r) =>
        r.path.toLowerCase().includes(query) ||
        (r.description && r.description.toLowerCase().includes(query))
    )
  })

  /**
   * 依 tag 分組：具名群組照名稱排序，未分組排最後。
   * 群組歸屬走 belongsToGroup，與拖拉重排是同一個判斷。
   *
   * 每條路由不是有 tag（落進某個具名群組）就是沒有（落進未分組），
   * 所以 list 非空時必然至少形成一組——不需要「沒形成任何群組」的退路。
   */
  const groupedRoutes = computed(() => {
    const list = filteredRoutes.value

    const names = Array.from(new Set(list.flatMap((r) => r.tags ?? []))).sort()
    if (list.some((r) => belongsToGroup(r, UNGROUPED_NAME))) {
      names.push(UNGROUPED_NAME)
    }

    return names.map((name) => ({
      name,
      routes: list.filter((r) => belongsToGroup(r, name))
    }))
  })

  return {
    filteredRoutes,
    groupedRoutes
  }
}
