import type { KitData } from '@/domain/types'

export type GitHubFileResult = {
  content: KitData
  sha: string
}

export class GitHubApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
    this.name = 'GitHubApiError'
  }
}

function apiBase(owner: string, repo: string, path: string, branch?: string) {
  const encoded = path
    .split('/')
    .filter(Boolean)
    .map((p) => encodeURIComponent(p))
    .join('/')
  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${encoded}`
  if (!branch) return url
  return `${url}?ref=${encodeURIComponent(branch)}`
}

function authHeaders(token: string): HeadersInit {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  }
}

function decodeBase64Utf8(b64: string): string {
  const clean = b64.replace(/\n/g, '')
  const binary = atob(clean)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  bytes.forEach((b) => {
    binary += String.fromCharCode(b)
  })
  return btoa(binary)
}

export async function testConnection(
  token: string,
  owner: string,
  repo: string,
): Promise<{ ok: true; fullName: string } | { ok: false; message: string }> {
  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: authHeaders(token),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      return {
        ok: false,
        message: (body as { message?: string }).message || `HTTP ${res.status}`,
      }
    }
    const data = (await res.json()) as { full_name: string }
    return { ok: true, fullName: data.full_name }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : '网络错误' }
  }
}

export async function pullKitFile(
  token: string,
  owner: string,
  repo: string,
  path: string,
  branch: string,
): Promise<GitHubFileResult | null> {
  const res = await fetch(apiBase(owner, repo, path, branch), {
    headers: authHeaders(token),
  })

  if (res.status === 404) return null

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new GitHubApiError(
      (body as { message?: string }).message || `拉取失败 HTTP ${res.status}`,
      res.status,
    )
  }

  const data = (await res.json()) as { content: string; encoding: string; sha: string }
  if (data.encoding !== 'base64') {
    throw new GitHubApiError('不支持的文件编码', 500)
  }

  const json = decodeBase64Utf8(data.content)
  const content = JSON.parse(json) as KitData
  return { content, sha: data.sha }
}

export async function pushKitFile(params: {
  token: string
  owner: string
  repo: string
  path: string
  branch: string
  kit: KitData
  sha: string | null
  message?: string
}): Promise<string> {
  const body: Record<string, string> = {
    message: params.message || `sync kit ${params.kit.updatedAt}`,
    content: encodeBase64Utf8(JSON.stringify(params.kit, null, 2)),
    branch: params.branch || 'main',
  }
  if (params.sha) body.sha = params.sha

  const res = await fetch(apiBase(params.owner, params.repo, params.path), {
    method: 'PUT',
    headers: {
      ...authHeaders(params.token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}))
    throw new GitHubApiError(
      (errBody as { message?: string }).message || `推送失败 HTTP ${res.status}`,
      res.status,
    )
  }

  const data = (await res.json()) as { content: { sha: string } }
  return data.content.sha
}
