// --- 1. 外部引用 (Imports) ---
import { z } from 'zod'
import { MAX_PORT, MIN_PORT } from './port'

// --- 2. 類型定義 (Type Definitions) ---
// ※ Zod Schema 在這裡定義，作為型別與驗證的 Single Source of Truth

// --- 3. 常量宣告 (Constants) ---
export const PROJECT_STATUS = {
  STOPPED: 'stopped',
  RUNNING: 'running'
} as const

export const HTTP_METHODS = z.enum(['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD'])

// --- 4. Schema Definitions ---
export const ProjectSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string().optional(),
  port: z.number().int().min(MIN_PORT).max(MAX_PORT),
  createdAt: z.string(),
  updatedAt: z.string(),
  version: z.string().default('1.0.0'),
  status: z.enum([PROJECT_STATUS.STOPPED, PROJECT_STATUS.RUNNING]).default(PROJECT_STATUS.STOPPED)
})

export const RouteParameterSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  in: z.enum(['query', 'path', 'header', 'cookie']),
  type: z.enum(['string', 'number', 'integer', 'boolean', 'array', 'object']),
  required: z.boolean().default(false),
  description: z.string().optional(),
  default: z.string().optional()
})

export const RouteSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  method: HTTP_METHODS,
  path: z.string().startsWith('/'),
  description: z.string().optional(),
  isActive: z.boolean().default(true),
  response: z.object({
    statusCode: z.number().int(),
    body: z.string(),
    delay: z.number().int().default(0),
    contentType: z.enum(['json', 'html', 'text', 'xml', 'pdf']).default('json')
  }),
  tags: z.array(z.string()).default([]),
  parameters: z.array(RouteParameterSchema).default([]),
  requestBody: z
    .object({
      required: z.boolean().default(false),
      description: z.string().optional(),
      schema: z.string().default('{}')
    })
    .optional()
})

export const DBSchema = z.object({
  projects: z.array(ProjectSchema),
  routes: z.array(RouteSchema)
})

// --- 10. 對外暴露 (Exports) ---
export type Project = z.infer<typeof ProjectSchema>
export type Route = z.infer<typeof RouteSchema>
export type RouteParameter = z.infer<typeof RouteParameterSchema>
export type DBSchemaType = z.infer<typeof DBSchema>
export type ResponseContentType = Route['response']['contentType']

/**
 * 內部回應格式 → media type。
 * 這是全 repo 唯一一份：mock server 實際送出的 Content-Type 與 OpenAPI 文件共用它，
 * 兩者才不可能分岔。新增回應格式時只改上面 RouteSchema 的 enum 與這張表。
 */
export const MIME_BY_CONTENT_TYPE: Record<ResponseContentType, string> = {
  json: 'application/json',
  html: 'text/html',
  text: 'text/plain',
  xml: 'application/xml',
  pdf: 'application/pdf'
}
