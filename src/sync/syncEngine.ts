import type { AppSettings, KitData } from '@/domain/types'
import { GitHubApiError, pullKitFile, pushKitFile } from './github'

export type SyncStatus =
  | { state: 'idle' }
  | { state: 'syncing'; direction: 'pull' | 'push' }
  | { state: 'ok'; message: string }
  | { state: 'error'; message: string }

function isConfigured(settings: AppSettings): boolean {
  return Boolean(settings.githubToken && settings.githubOwner && settings.githubRepo)
}

export async function pullRemote(
  settings: AppSettings,
  local: KitData,
): Promise<{ kit: KitData; sha: string | null; changed: boolean; message: string }> {
  if (!isConfigured(settings)) {
    return { kit: local, sha: settings.lastSyncedSha, changed: false, message: '未配置同步' }
  }

  const remote = await pullKitFile(
    settings.githubToken,
    settings.githubOwner,
    settings.githubRepo,
    settings.dataPath,
    settings.githubBranch || 'main',
  )

  if (!remote) {
    return { kit: local, sha: null, changed: false, message: '远程尚无数据文件' }
  }

  if (remote.content.updatedAt > local.updatedAt) {
    return {
      kit: remote.content,
      sha: remote.sha,
      changed: true,
      message: '已从远程拉取较新数据',
    }
  }

  return {
    kit: local,
    sha: remote.sha,
    changed: false,
    message: remote.content.updatedAt === local.updatedAt ? '已与远程一致' : '本地较新，保留本地',
  }
}

export async function pushLocal(
  settings: AppSettings,
  local: KitData,
): Promise<{ sha: string; message: string; kit: KitData }> {
  if (!isConfigured(settings)) {
    throw new Error('未配置 GitHub 同步')
  }

  const branch = settings.githubBranch || 'main'

  try {
    const sha = await pushKitFile({
      token: settings.githubToken,
      owner: settings.githubOwner,
      repo: settings.githubRepo,
      path: settings.dataPath,
      branch,
      kit: local,
      sha: settings.lastSyncedSha,
    })
    return { sha, message: '已推送到 GitHub', kit: local }
  } catch (e) {
    if (e instanceof GitHubApiError && e.status === 409) {
      const remote = await pullKitFile(
        settings.githubToken,
        settings.githubOwner,
        settings.githubRepo,
        settings.dataPath,
        branch,
      )
      if (!remote) throw e

      // LWW by updatedAt
      const winner = remote.content.updatedAt >= local.updatedAt ? remote.content : local
      const sha = await pushKitFile({
        token: settings.githubToken,
        owner: settings.githubOwner,
        repo: settings.githubRepo,
        path: settings.dataPath,
        branch,
        kit: winner,
        sha: remote.sha,
        message: `sync kit LWW ${winner.updatedAt}`,
      })
      return {
        sha,
        kit: winner,
        message:
          winner.updatedAt === local.updatedAt && winner === local
            ? '冲突已解决：保留本地较新版本'
            : winner.updatedAt > local.updatedAt
              ? '冲突已解决：已与其他设备同步，保留较新版本'
              : '冲突已解决：保留本地较新版本',
      }
    }
    throw e
  }
}

export { isConfigured }
