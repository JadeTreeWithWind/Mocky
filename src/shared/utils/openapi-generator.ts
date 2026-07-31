import { OpenAPIV3 } from 'openapi-types'
import { v4 as uuidv4 } from 'uuid'
import { Project, Route, RouteParameter } from '../types'
import { makeRoute, type NewRoute } from '../route-factory'

type ResponseContentType = Route['response']['contentType']

/** 內部回應格式 → OpenAPI media type */
const MIME_BY_CONTENT_TYPE: Record<ResponseContentType, string> = {
  json: 'application/json',
  html: 'text/html',
  text: 'text/plain',
  xml: 'application/xml',
  pdf: 'application/pdf'
}

/** OpenAPI media type → 內部回應格式 */
const CONTENT_TYPE_BY_MIME = Object.fromEntries(
  Object.entries(MIME_BY_CONTENT_TYPE).map(([contentType, mime]) => [mime, contentType])
) as Record<string, ResponseContentType>

/**
 * fromOpenApi 在專案建立之前執行，當下還沒有真正的 projectId，
 * 但 schema 要求它是 uuid。匯入端拿到新專案 ID 後必須覆寫這個值。
 */
export const PLACEHOLDER_PROJECT_ID = '00000000-0000-4000-8000-000000000000'

export interface ProjectInfo {
  name: string
  description?: string
  version?: string
  serverUrl?: string
}

/**
 * 轉換 Mocky 專案資料為 OpenAPI 3.0 文件
 * (Merged from Main and Renderer implementations)
 */
export const toOpenApi = (project: ProjectInfo | Project, routes: Route[]): OpenAPIV3.Document => {
  const paths: OpenAPIV3.PathsObject = {}

  // Match the sidebar display order: tag groups sorted alphabetically,
  // untagged routes last, stable within each group (drag-drop order preserved).
  const sortedTags = Array.from(
    new Set(routes.filter((r) => r.isActive).flatMap((r) => r.tags))
  ).sort()
  const tagOrderIndex = new Map(sortedTags.map((t, i) => [t, i]))
  const routeGroupOrder = (r: Route): number => {
    if (!r.tags || r.tags.length === 0) return Number.POSITIVE_INFINITY
    return Math.min(...r.tags.map((t) => tagOrderIndex.get(t) ?? Number.POSITIVE_INFINITY))
  }
  const orderedRoutes = routes
    .map((r, idx) => ({ r, idx }))
    .sort((a, b) => {
      const diff = routeGroupOrder(a.r) - routeGroupOrder(b.r)
      return diff !== 0 ? diff : a.idx - b.idx
    })
    .map(({ r }) => r)

  orderedRoutes.forEach((route) => {
    if (!route.isActive) return

    // 1. Convert path parameters: /users/:id -> /users/{id}
    const pathParams: string[] = []
    const openApiPath = route.path.replace(/:([a-zA-Z0-9_]+)/g, (_, paramName) => {
      pathParams.push(paramName)
      return `{${paramName}}`
    })

    if (!paths[openApiPath]) {
      paths[openApiPath] = {}
    }

    // 2. Build Operation Object
    const routeContentType = route.response.contentType ?? 'json'
    const responseMimeType = MIME_BY_CONTENT_TYPE[routeContentType] ?? 'application/json'

    let responseMediaType: OpenAPIV3.MediaTypeObject
    if (routeContentType === 'pdf') {
      responseMediaType = { schema: { type: 'string', format: 'binary' } as OpenAPIV3.SchemaObject }
    } else if (routeContentType === 'json') {
      const parsed = parseBody(route.response.body)
      responseMediaType = {
        schema: inferSchema(parsed) as OpenAPIV3.SchemaObject,
        example: parsed
      }
    } else {
      responseMediaType = { example: route.response.body }
    }

    const operation: OpenAPIV3.OperationObject = {
      summary: route.description || route.path,
      tags: route.tags,
      responses: {
        [route.response.statusCode.toString()]: {
          description: 'Mock response',
          content: {
            [responseMimeType]: responseMediaType
          }
        }
      }
    }

    // 3. Add parameters
    // User-defined params (query / path / header / cookie) take priority
    const userParams: OpenAPIV3.ParameterObject[] = (route.parameters ?? []).map((p) => ({
      name: p.name,
      in: p.in,
      required: p.required,
      ...(p.description ? { description: p.description } : {}),
      schema: {
        type: p.type,
        ...(p.default !== undefined && p.default !== '' ? { default: p.default } : {})
      } as OpenAPIV3.SchemaObject
    }))

    // Auto-generate path params from the URL only for names not already defined by the user
    const userPathParamNames = new Set(userParams.filter((p) => p.in === 'path').map((p) => p.name))
    const autoPathParams: OpenAPIV3.ParameterObject[] = pathParams
      .filter((name) => !userPathParamNames.has(name))
      .map((name) => ({
        name,
        in: 'path',
        required: true,
        schema: { type: 'string' } as OpenAPIV3.SchemaObject
      }))

    const allParams = [...autoPathParams, ...userParams]
    if (allParams.length > 0) {
      operation.parameters = allParams
    }

    // 4. Add requestBody (only for methods that carry a body)
    const BODY_METHODS = ['post', 'put', 'patch', 'delete']
    const method = route.method.toLowerCase() as OpenAPIV3.HttpMethods
    if (route.requestBody && BODY_METHODS.includes(method)) {
      const parsedReq = parseBody(route.requestBody.schema)
      const reqMediaType: OpenAPIV3.MediaTypeObject = looksLikeSchema(parsedReq)
        ? { schema: parsedReq as OpenAPIV3.SchemaObject }
        : { schema: inferSchema(parsedReq) as OpenAPIV3.SchemaObject, example: parsedReq }
      operation.requestBody = {
        ...(route.requestBody.description ? { description: route.requestBody.description } : {}),
        required: route.requestBody.required,
        content: {
          'application/json': reqMediaType
        }
      }
    }

    // 5. Assign to paths
    paths[openApiPath]![method] = operation
  })

  const doc: OpenAPIV3.Document = {
    openapi: '3.0.0',
    info: {
      title: project.name,
      description: project.description,
      version: 'version' in project && project.version ? project.version : '1.0.0'
    },
    tags: sortedTags.map((name) => ({ name })),
    paths
  }

  if ('serverUrl' in project && project.serverUrl) {
    doc.servers = [{ url: project.serverUrl }]
  }

  return doc
}

/**
 * 解析 OpenAPI 3.0 文件為 Mocky 格式
 * (From Renderer implementation)
 */
export const fromOpenApi = (
  document: OpenAPIV3.Document
): { project: Partial<Project>; routes: NewRoute[] } => {
  const project: Partial<Project> = {
    name: document.info.title || 'Imported Project',
    description: document.info.description,
    version: document.info.version || '1.0.0'
  }

  const routes: NewRoute[] = []

  if (document.paths) {
    Object.entries(document.paths).forEach(([path, pathItem]) => {
      if (!pathItem) return

      const methods = ['get', 'post', 'put', 'delete', 'patch', 'options', 'head']

      methods.forEach((method) => {
        const operation = pathItem[method as keyof OpenAPIV3.PathItemObject] as
          OpenAPIV3.OperationObject | undefined

        if (operation) {
          let statusCode = 200
          let body = '{}'
          let contentType: ResponseContentType = 'json'

          if (operation.responses) {
            const successKey =
              Object.keys(operation.responses).find((k) => k.startsWith('2')) ||
              Object.keys(operation.responses)[0]

            if (successKey) {
              const code = parseInt(successKey)
              if (!isNaN(code)) statusCode = code

              const responseObj = operation.responses[successKey] as OpenAPIV3.ResponseObject
              // 挑第一個認得的 media type，來源若標明非 JSON 就不降級成 JSON
              const mimeEntry = Object.entries(responseObj?.content ?? {}).find(
                ([mime]) => CONTENT_TYPE_BY_MIME[mime]
              )

              if (mimeEntry) {
                const [mime, mediaType] = mimeEntry
                contentType = CONTENT_TYPE_BY_MIME[mime]

                let example = mediaType.example
                if (example === undefined && mediaType.examples) {
                  const firstExample = Object.values(mediaType.examples)[0]
                  if (firstExample && 'value' in firstExample) example = firstExample.value
                }

                if (example !== undefined) {
                  // 非 JSON 的 example 通常已是字串；若來源給了物件，序列化總比 "[object Object]" 好
                  body =
                    contentType === 'json' || typeof example !== 'string'
                      ? JSON.stringify(example, null, 2)
                      : example
                }
              }
            }
          }

          // Convert path parameters back: /{id} -> /:id
          const internalPath = path.replace(/\{([a-zA-Z0-9_]+)\}/g, ':$1')

          // Parse parameters
          const parameters: RouteParameter[] = []
          if (operation.parameters) {
            for (const paramOrRef of operation.parameters) {
              if ('$ref' in paramOrRef) continue
              const param = paramOrRef as OpenAPIV3.ParameterObject
              const schema =
                param.schema && !('$ref' in param.schema)
                  ? (param.schema as OpenAPIV3.SchemaObject)
                  : undefined
              const paramType = schema?.type
              parameters.push({
                id: uuidv4(),
                name: param.name,
                in: param.in as RouteParameter['in'],
                type: (paramType as RouteParameter['type']) || 'string',
                required: param.required || false,
                ...(param.description ? { description: param.description } : {}),
                ...(schema?.default !== undefined ? { default: String(schema.default) } : {})
              })
            }
          }

          // Parse requestBody (only for methods that carry a body)
          const BODY_METHODS = ['post', 'put', 'patch', 'delete']
          let requestBody: Route['requestBody'] | undefined
          if (operation.requestBody && BODY_METHODS.includes(method)) {
            const reqBodyOrRef = operation.requestBody
            if (!('$ref' in reqBodyOrRef)) {
              const reqBody = reqBodyOrRef as OpenAPIV3.RequestBodyObject
              const jsonContent = reqBody.content?.['application/json']
              let schema = '{}'
              if (jsonContent?.example !== undefined) {
                schema = JSON.stringify(jsonContent.example, null, 2)
              } else if (jsonContent?.schema && !('$ref' in jsonContent.schema)) {
                schema = JSON.stringify(jsonContent.schema, null, 2)
              }
              requestBody = {
                required: reqBody.required || false,
                ...(reqBody.description ? { description: reqBody.description } : {}),
                schema
              }
            }
          }

          routes.push(
            makeRoute({
              projectId: PLACEHOLDER_PROJECT_ID,
              path: internalPath,
              method: method.toUpperCase() as Route['method'],
              description: operation.summary || operation.description || '',
              tags: operation.tags || [],
              response: { statusCode, body, contentType },
              parameters,
              ...(requestBody ? { requestBody } : {})
            })
          )
        }
      })
    })
  }

  return { project, routes }
}

// Helper
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseBody(body: string): any {
  try {
    return JSON.parse(body)
  } catch {
    return body
  }
}

function looksLikeSchema(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const obj = value as Record<string, unknown>
  if ('$ref' in obj || 'oneOf' in obj || 'anyOf' in obj || 'allOf' in obj) return true
  const schemaTypes = ['object', 'array', 'string', 'number', 'integer', 'boolean', 'null']
  return typeof obj.type === 'string' && schemaTypes.includes(obj.type)
}

function inferSchema(value: unknown): OpenAPIV3.SchemaObject {
  if (value === null || value === undefined) return { nullable: true }
  if (typeof value === 'boolean') return { type: 'boolean' }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { type: 'integer' } : { type: 'number' }
  }
  if (typeof value === 'string') return { type: 'string' }
  if (Array.isArray(value)) {
    let items: OpenAPIV3.SchemaObject = {}
    for (const item of value) {
      const itemSchema = inferSchema(item)
      items = Object.keys(items).length === 0 ? itemSchema : mergeSchemas(items, itemSchema)
    }
    return {
      type: 'array',
      items
    } as OpenAPIV3.ArraySchemaObject
  }
  if (typeof value === 'object') {
    const properties: Record<string, OpenAPIV3.SchemaObject> = {}
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      properties[key] = inferSchema(val)
    }
    return { type: 'object', properties }
  }
  return {}
}

function mergeSchemas(
  a: OpenAPIV3.SchemaObject,
  b: OpenAPIV3.SchemaObject
): OpenAPIV3.SchemaObject {
  // nullable propagation: a "null" sample contributes only nullability
  if (a.nullable && !a.type) return b.type ? { ...b, nullable: true } : a
  if (b.nullable && !b.type) return a.type ? { ...a, nullable: true } : b

  // widen integer to number if any sample is non-integer
  if (
    (a.type === 'integer' || a.type === 'number') &&
    (b.type === 'integer' || b.type === 'number')
  ) {
    return { type: a.type === 'integer' && b.type === 'integer' ? 'integer' : 'number' }
  }

  if (a.type !== b.type) return a

  if (a.type === 'object' && b.type === 'object') {
    const aProps = (a.properties || {}) as Record<string, OpenAPIV3.SchemaObject>
    const bProps = (b.properties || {}) as Record<string, OpenAPIV3.SchemaObject>
    const properties: Record<string, OpenAPIV3.SchemaObject> = { ...aProps }
    for (const [key, schema] of Object.entries(bProps)) {
      properties[key] = properties[key] ? mergeSchemas(properties[key], schema) : schema
    }
    return { type: 'object', properties }
  }

  if (a.type === 'array' && b.type === 'array') {
    const aItems = ((a as OpenAPIV3.ArraySchemaObject).items || {}) as OpenAPIV3.SchemaObject
    const bItems = ((b as OpenAPIV3.ArraySchemaObject).items || {}) as OpenAPIV3.SchemaObject
    return {
      type: 'array',
      items: mergeSchemas(aItems, bItems)
    } as OpenAPIV3.ArraySchemaObject
  }

  return a
}
