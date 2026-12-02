#!/usr/bin/env node
/**
 * Dev-environment bootstrap for dsh-worktree-jump.
 *
 * The plugin is standalone (no pnpm workspace of its own) and carries zero
 * runtime dependencies; this script links the BUILD-TIME tools, the React
 * runtime/types, and the `@deepseek-ai` type packages from a local DeepSeek
 * Harness checkout into the plugin's `node_modules`, so `npm run build` and
 * `npm test` resolve them. Links are refreshed in place, so re-running the
 * script after a harness upgrade always rewrites the previous versions.
 * Nothing here runs at plugin runtime: the host half imports only node
 * builtins, and the client bundle requires module-table words inside the
 * browser.
 * @module scripts/setup-dev-env
 */

import {
  existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, unlinkSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PLUGIN_ROOT = dirname(fileURLToPath(new URL('../package.json', import.meta.url)))
const DSH_ROOT = process.env['DSH_CHECKOUT'] ?? '/home/ondokai/Projects/deepseek-harness'
const NODE_MODULES = join(PLUGIN_ROOT, 'node_modules')

/**
 * Checkout-relative packages linked as `@deepseek-ai/*` build-time types (and
 * the two vendored cordis packages the test harness imports).
 */
const HOST_LINKS = [
  // Vendored cordis runtime and plugins (the harness `applyEntryPatches` path).
  ['vendor/cordis', '@deepseek-ai/cordis'],
  ['vendor/include', '@deepseek-ai/cordis-plugin-include'],
  ['vendor/loader', '@deepseek-ai/cordis-plugin-loader'],
  // Host services the plugin reads through.
  ['packages/host/webserver', '@deepseek-ai/dsh-host-webserver'],
  ['packages/subprocess/subprocess', '@deepseek-ai/dsh-subprocess'],
  ['packages/subprocess/subprocess-local', '@deepseek-ai/dsh-subprocess-local'],
  ['packages/core/session', '@deepseek-ai/dsh-session'],
  ['packages/session-query/session-query', '@deepseek-ai/dsh-session-query'],
  ['packages/core/agent', '@deepseek-ai/dsh-agent'],
  ['packages/core/agent-default-model', '@deepseek-ai/dsh-agent-default-model'],
  ['packages/core/agent-loop', '@deepseek-ai/dsh-agent-loop'],
  ['packages/core/system-prompt', '@deepseek-ai/dsh-system-prompt'],
  ['packages/bundle/base', '@deepseek-ai/dsh-base'],
  ['packages/bundle/web-app', '@deepseek-ai/dsh-web-app'],
  ['packages/workspace/workspace', '@deepseek-ai/dsh-workspace'],
  ['packages/api/workspace-controller', '@deepseek-ai/dsh-api-workspace-controller'],
  ['packages/api/remotes', '@deepseek-ai/dsh-api-remotes'],
  ['packages/preset/agent-preset-registry', '@deepseek-ai/dsh-agent-preset-registry'],
  ['packages/util/brand', '@deepseek-ai/dsh-brand'],
  ['packages/typert/protocol', '@deepseek-ai/dsh-typert-protocol'],
  // Client halves whose contracts the browser entry augments against.
  ['packages/client/modules', '@deepseek-ai/dsh-client-modules'],
  ['packages/client/connection', '@deepseek-ai/dsh-client-connection'],
  ['packages/client/store', '@deepseek-ai/dsh-client-store'],
  ['packages/client/locale', '@deepseek-ai/dsh-client-locale'],
  ['packages/client/web', '@deepseek-ai/dsh-client-runtime'],
  ['packages/client/ui-slots', '@deepseek-ai/dsh-client-ui-slots'],
  ['packages/client/ui-primitives', '@deepseek-ai/dsh-client-ui-primitives'],
  ['packages/client/ui-renderer', '@deepseek-ai/dsh-client-ui-renderer'],
  ['packages/client/ui-session', '@deepseek-ai/dsh-client-ui-session'],
  ['packages/client/ui-conversation', '@deepseek-ai/dsh-client-ui-conversation'],
  ['packages/client/ui-workspace', '@deepseek-ai/dsh-client-ui-workspace'],
  ['packages/client/ui-layout', '@deepseek-ai/dsh-client-ui-layout'],
  // Build toolchain (symlinked, never installed: the plugin has no dependencies).
  ['node_modules/typescript', 'typescript'],
  ['node_modules/tsdown', 'tsdown'],
]

/** Real path of an existing entry, or undefined. */
function realPath(path) {
  try {
    return realpathSync(path)
  } catch {
    return undefined
  }
}

/** Remove one existing entry without ever following a symlink out of place. */
function removeEntry(path) {
  let stat
  try {
    stat = lstatSync(path)
  } catch {
    return
  }
  if (stat.isSymbolicLink()) unlinkSync(path)
  else rmSync(path, { recursive: true, force: true })
}

/**
 * The pnpm store directory of one package, preferring the requested major.
 * @param prefix - store entry prefix (for example `@types+react@`).
 * @param preferredMajor - major version to prefer when several exist.
 * @param packagePath - the package path inside the store entry.
 */
function storePackage(prefix, preferredMajor, packagePath) {
  const store = join(DSH_ROOT, 'node_modules/.pnpm')
  if (!existsSync(store)) return undefined
  const entries = readdirSync(store).filter(entry => entry.startsWith(prefix))
  if (entries.length === 0) return undefined
  const versionOf = entry => entry.slice(prefix.length).split('_')[0]
  const byVersion = [...entries].sort((a, b) => {
    const left = versionOf(a).split('.').map(Number)
    const right = versionOf(b).split('.').map(Number)
    for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
      const delta = (left[index] ?? 0) - (right[index] ?? 0)
      if (delta !== 0) return delta
    }
    return a.localeCompare(b)
  })
  const preferred = preferredMajor === undefined
    ? byVersion.at(-1)
    : byVersion.filter(entry => versionOf(entry).split('.')[0] === preferredMajor).at(-1) ?? byVersion.at(-1)
  if (preferred === undefined) return undefined
  return realPath(join(store, preferred, 'node_modules', packagePath))
}

/** Resolve one package the harness itself resolves (host-facing source of truth first). */
function harnessPackage(name) {
  for (const base of ['apps/web', 'apps/cli', '.']) {
    const found = realPath(join(DSH_ROOT, base, 'node_modules', ...name.split('/')))
    if (found !== undefined) return found
  }
  return undefined
}

let created = 0
let present = 0
let skipped = 0

/**
 * Link (or re-link) one path at `linkPath` to `target`, replacing a previous
 * link or directory pointing elsewhere. Missing targets are reported, never
 * created.
 */
function link(target, linkPath) {
  const absolute = join(NODE_MODULES, linkPath)
  const wanted = realPath(target) ?? target
  const current = realPath(absolute)
  if (current !== undefined && current === wanted) {
    present += 1
    return
  }
  if (!existsSync(target)) {
    console.warn(`setup-dev-env: skip ${linkPath}: target missing (${target})`)
    skipped += 1
    return
  }
  removeEntry(absolute)
  mkdirSync(dirname(absolute), { recursive: true })
  try {
    symlinkSync(target, absolute, process.platform === 'win32' ? 'junction' : 'dir')
  } catch (error) {
    console.warn(`setup-dev-env: could not link ${linkPath}: ${String(error)}`)
    skipped += 1
    return
  }
  created += 1
}

/** Read a JSON manifest without throwing. */
function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return undefined
  }
}

function main() {
  if (!existsSync(DSH_ROOT)) {
    console.error(`setup-dev-env: DSH checkout not found at ${DSH_ROOT}`)
    process.exit(1)
  }
  mkdirSync(join(NODE_MODULES, '@deepseek-ai'), { recursive: true })
  mkdirSync(join(NODE_MODULES, '@types'), { recursive: true })

  for (const [relativeTarget, linkPath] of HOST_LINKS) {
    link(join(DSH_ROOT, relativeTarget), linkPath)
  }

  // React runtime and its types: the harness's own resolved versions, so the
  // client JSX contract and the host's `@types/react` cannot drift apart.
  const webManifest = readJson(join(DSH_ROOT, 'apps/web/package.json'))
  const reactRange = webManifest?.dependencies?.react ?? webManifest?.devDependencies?.react
  const major = typeof reactRange === 'string' ? /(\d+)/.exec(reactRange)?.[1] : undefined

  const react = harnessPackage('react') ?? storePackage('react@', major, 'react')
  const reactDom = harnessPackage('react-dom') ?? storePackage('react-dom@', major, 'react-dom')
  const reactTypes = harnessPackage('@types/react') ?? storePackage('@types+react@', major, '@types/react')
  const reactDomTypes = harnessPackage('@types/react-dom')
    ?? storePackage('@types+react-dom@', major, '@types/react-dom')
  const nodeTypes = harnessPackage('@types/node') ?? storePackage('@types+node@', undefined, '@types/node')

  for (const [target, linkPath] of [
    [react, 'react'],
    [reactDom, 'react-dom'],
    [reactTypes, '@types/react'],
    [reactDomTypes, '@types/react-dom'],
    [nodeTypes, '@types/node'],
  ]) {
    if (typeof target === 'string') link(target, linkPath)
  }

  console.log(
    `setup-dev-env: ${String(created)} links created/refreshed, ${String(present)} already current, ${String(skipped)} skipped`,
  )
}

main()
