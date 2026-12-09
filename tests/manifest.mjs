import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, dirname, resolve } from 'node:path'

const pkgPath = new URL('../package.json', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const pkgText = readFileSync(pkgPath, 'utf8')
const pkg = JSON.parse(pkgText)

// 复刻 dsh-client-modules 的 resolveMeta 判定
const decl = pkg.dsh && pkg.dsh.client
if (decl === undefined) throw new Error('declares no dsh.client')
if (decl.platform !== 'web') throw new Error('platform is not web: ' + decl.platform)
const exportsField = pkg.exports
const clientEntry = exportsField && exportsField['./client']
const rel = typeof clientEntry === 'string' ? clientEntry : clientEntry && clientEntry.default
if (typeof rel !== 'string') throw new Error('exports["./client"] missing')

const abs = resolve(dirname(pkgPath), rel)
if (!existsSync(abs)) throw new Error('client bundle missing at ' + abs)

// exports 子路径必须能被 Node 解析（loader 与 graph 行归一化都依赖它）
const require = createRequire(pkgPath)
const resolved = require.resolve(pkg.name + '/client')
console.log('client bundle = ' + rel + ' (' + readFileSync(abs, 'utf8').length + ' bytes)')
console.log('require.resolve("' + pkg.name + '/client") -> ' + (resolved === abs))
console.log('package name == patch entry id = ' + (pkg.name === 'dsh-page-refresh'))

// 主机半侧必须能被 import
const host = await import(new URL('../lib/index.js', import.meta.url))
console.log('host half default.name = ' + (host.default && host.default.name))
