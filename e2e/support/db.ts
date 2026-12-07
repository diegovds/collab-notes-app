import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { apiEnv, backendDir, tsx } from '../scripts/api-env.mjs'

/*
 * Acesso direto ao banco dos E2E, só para o que a API não oferece (como
 * gravar versões antigas). Usa o código do back-end (scripts/snapshots.mts).
 */

const helper = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../scripts/snapshots.mts',
)

function snapshots(...args: string[]): string[] {
  const [command, commandArgs] = tsx(helper, ...args)
  const output = execFileSync(command, commandArgs, {
    cwd: backendDir,
    env: apiEnv,
    encoding: 'utf8',
  })
  return JSON.parse(output.trim().split('\n').at(-1) ?? '[]')
}

/** Grava `count` versões da página (a primeira do retorno é a mais recente). */
export const addVersions = (pageId: string, count: number) =>
  snapshots('add', pageId, String(count))

export const deleteVersion = (snapshotId: string) =>
  snapshots('del', snapshotId)
