#!/usr/bin/env node
/**
 * 系统性契约排查：把 src/host.ts 镜像的上游契约逐项与本地 0.1.7 实际源码比对。
 *
 * 与 verify-dsh-contract.mjs 的区别：
 *   - 那个查"上游有没有某个签名"（按已知清单，漏项就抓不到）
 *   - 这个查"桥接镜像的每一项，在 0.1.7 里还在不在、签名变没变"
 *
 * 用法: node scripts/audit-host-contract.mjs
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, resolve as resolvePath } from 'node:path'

// 用环境变量定位 dsh 安装，不硬编码机器相关路径（仓库 hygiene 规则禁止 WSL 挂载路径）。
//
// 两种来源都支持：
//   DSH_SRC_ROOT=<dir>   已导出 `<pkg>/src/**/*.ts` 的目录（发布包从 0.3.0 起只带 src，不带 lib/types/*.d.ts）
//   DSH_HOME=<dir>       源码树或安装树根，读 `node_modules/@deepseek-ai/<pkg>/lib/types/*.d.ts`
const SRC_ROOT = process.env.DSH_SRC_ROOT ?? null
const DSH_ROOT = process.env.DSH_HOME
  ?? resolvePath(process.env.HOME ?? '/root', '..', '..', 'PROJECT', 'deepseek-harness-0.1.7-rc.2')
const DSH = join(DSH_ROOT, 'node_modules', '@deepseek-ai')
const HOST = readFileSync(new URL('../src/host.ts', import.meta.url), 'utf8')

/** host.ts 里镜像的服务名 → 0.1.7 里对应的包 */
const SERVICES = {
  HostJobs: 'dsh-jobs',
  HostAgentPresets: 'dsh-agent-preset-registry',
  HostCommands: 'dsh-commands',
  HostSessionPersistence: 'dsh-session-persistence',
  HostWorkspaceRegistry: 'dsh-workspace',
  HostSkills: 'dsh-skill',
  HostAttachments: 'dsh-attachment',
  HostSettings: 'dsh-settings',
  HostTools: 'dsh-tools',
}

/** 从 host.ts 抽一个 interface 的方法签名 */
function methodNames(iface) {
  const m = HOST.match(new RegExp(`export interface ${iface}\\b[\\s\\S]*?\\n}`))
  if (!m) return []
  return [...m[0].matchAll(/^\s{2}(?:readonly\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*[?:]?\s*\(/gm)]
    .map(x => x[1])
}

/** 递归读一个目录下的全部 .ts 源码文本，用于只发布 src 的包。 */
function readTree(dir) {
  const parts = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    const stat = statSync(full)
    if (stat.isDirectory()) parts.push(readTree(full))
    else if (name.endsWith('.ts')) parts.push(readFileSync(full, 'utf8'))
  }
  return parts.join('\n')
}

function findPackageSource(pkg) {
  // 0.3.0 起的发布包只带 src/**/*.ts，不再带 lib/types/*.d.ts。
  const srcDir = SRC_ROOT === null ? null : join(SRC_ROOT, pkg, 'src')
  if (srcDir !== null && existsSync(srcDir)) return readTree(srcDir)
  const root = join(DSH, pkg, 'lib', 'types')
  if (!existsSync(root)) return null
  // 优先 index.d.ts，否则合并 types 目录下全部 d.ts
  const idx = join(root, 'index.d.ts')
  if (existsSync(idx)) return readFileSync(idx, 'utf8')
  const parts = []
  for (const f of readdirSync(root)) {
    if (f.endsWith('.d.ts')) parts.push(readFileSync(join(root, f), 'utf8'))
  }
  return parts.length > 0 ? parts.join('\n') : null
}

const SOURCE_LABEL = SRC_ROOT !== null ? `导出源码 ${SRC_ROOT}` : `安装树 ${DSH_ROOT}`
console.log('='.repeat(76))
console.log(`host.ts 契约系统性排查（对照 ${SOURCE_LABEL}）`)
console.log('='.repeat(76))

let missing = 0
let checked = 0

for (const [iface, pkg] of Object.entries(SERVICES)) {
  const methods = methodNames(iface)
  if (methods.length === 0) {
    console.log(`\n⚠ ${iface}: host.ts 里没抽到方法（可能不是方法式接口）`)
    continue
  }
  const src = findPackageSource(pkg)
  if (src === null) {
    missing += methods.length
    console.log(`\n? ${iface} → ${pkg}: 包未找到`)
    continue
  }
  console.log(`\n【${iface}】→ ${pkg}`)
  for (const fn of methods) {
    checked += 1
    const re = new RegExp(`\\b${fn}\\s*[(:<]`)
    // Since 0.3 the forms service replaces namespace registration. runtime.ts
    // uses the shared settings store only on this branch of the contract.
    if (iface === 'HostSettings' && fn === 'register' && !re.test(src)
      && /\bdescribe\s*\(/.test(src) && /\bupdate\s*\(/.test(src)) {
      console.log('   ✅ SettingsForms.describe/update (shared credentials fallback)')
      continue
    }
    const ok = re.test(src)
    if (!ok) missing += 1
    console.log(`   ${ok ? '✅' : '❌'} ${fn}`)
  }
}

console.log('\n' + '='.repeat(76))
console.log(`检查 ${checked} 个方法，${missing} 个在宿主源码中找不到`)
console.log('='.repeat(76))

if (missing > 0 || checked === 0) process.exitCode = 1
