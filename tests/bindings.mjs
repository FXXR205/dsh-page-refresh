import { readFileSync } from 'node:fs'

/**
 * 用宿主真实的 shortcuts/lib/protocol.js 校验本插件的默认键：
 * bindingIssue（保留键）与 isWebBindingAllowed（Web 白名单）跑的是原实现。
 * fixtures/protocol.js 原样抽自 app.asar，只去掉了两个 @deepseek-ai import 和末尾
 * 的 export 列表（函数体一行未改），两个依赖以小桩注入。
 */
const raw = readFileSync(new URL('./fixtures/protocol.js', import.meta.url), 'utf8')

const lines = raw.split('\n')
const start = lines[0].trim() === '};' ? 1 : 0
const end = lines.findIndex((line, index) => index > start && /^\s*export \{/.test(line))
const body = lines
  .slice(start, end === -1 ? undefined : end)
  .filter((line) => !/^\s*import\b/.test(line))
  .join('\n')

const exported = ['bindingIssue', 'bindingKey', 'normalizeBinding', 'overlappingBindings', 'isWebBindingAllowed', 'resolveShortcutDefault']
const factory = new Function('assertNever', 'randomUUID', body + '\nreturn { ' + exported.join(', ') + ' }')
const protocol = factory(
  (value) => { throw new Error('assertNever: ' + String(value)) },
  () => '00000000-0000-4000-8000-000000000000',
)

const DEFAULTS = {
  'desktop:windows': { code: 'KeyR', modifiers: ['primary', 'alt'] },
  'desktop:macos': { code: 'KeyR', modifiers: ['primary', 'alt'] },
  'desktop:linux': { code: 'KeyR', modifiers: ['primary', 'alt'] },
  'web:windows': { code: 'KeyR', modifiers: ['primary', 'alt', 'shift'] },
  'web:macos': { code: 'KeyR', modifiers: ['primary', 'alt', 'shift'] },
}

// 宿主既有默认值（dsh-client-ui-sidebar-right/src/client/shortcuts.ts:67-74 以及同修饰键的另一键）。
const OCCUPIED = {
  'desktop:windows': { code: 'KeyR', modifiers: ['primary'] },
  'desktop:macos': { code: 'KeyR', modifiers: ['primary'] },
  'desktop:linux': { code: 'KeyR', modifiers: ['primary'] },
  'web:windows': { code: 'KeyR', modifiers: ['primary', 'alt'] },
  'web:macos': { code: 'KeyR', modifiers: ['primary', 'alt'] },
  'desktop:windows#KeyB': { code: 'KeyB', modifiers: ['primary', 'alt'] },
  'web:windows#KeyB': { code: 'KeyB', modifiers: ['primary', 'shift'] },
}

const failures = []
for (const [profile, binding] of Object.entries(DEFAULTS)) {
  const [runtime, platform] = profile.split(':')
  const normalized = protocol.normalizeBinding(binding, platform)
  const issue = protocol.bindingIssue(normalized, runtime, platform)
  if (issue !== null) failures.push(profile + ' -> bindingIssue ' + issue)
  if (runtime === 'web' && !protocol.isWebBindingAllowed(normalized, platform)) {
    failures.push(profile + ' -> rejected by isWebBindingAllowed')
  }
  for (const [otherKey, other] of Object.entries(OCCUPIED)) {
    const [otherProfile] = otherKey.split('#')
    const [otherRuntime, otherPlatform] = otherProfile.split(':')
    if (otherRuntime !== runtime || otherPlatform !== platform) continue
    if (protocol.overlappingBindings(normalized, protocol.normalizeBinding(other, otherPlatform))) {
      failures.push(profile + ' -> conflicts with ' + otherKey)
    }
  }
}

const webBare = protocol.normalizeBinding({ code: 'KeyR', modifiers: ['primary', 'alt'] }, 'windows')
if (!protocol.overlappingBindings(webBare, protocol.normalizeBinding(OCCUPIED['web:windows'], 'windows'))) {
  failures.push('guard failed: web primary+alt+KeyR should overlap page.refresh')
}
// 反证二：Web 白名单只放行「含 primary 的二修饰键」与「≥3 修饰键」；
// control+shift 这种不含 primary 的二修饰键必须被拒，说明白名单确实在起作用。
// Windows 上 primary 就是 control，所以反例必须用不含 control 的二修饰键。
const webNoPrimary = protocol.normalizeBinding({ code: 'KeyR', modifiers: ['alt', 'shift'] }, 'windows')
if (protocol.isWebBindingAllowed(webNoPrimary, 'windows')) {
  failures.push('guard failed: web control+shift should be rejected by the whitelist')
}
// 而 primary+alt 在 Web 上是被放行的——冲突才是加 shift 的真正理由（不是白名单）。
if (!protocol.isWebBindingAllowed(webBare, 'windows')) {
  failures.push('assumption changed: web primary+alt is no longer whitelisted')
}
const desktopMine = protocol.normalizeBinding(DEFAULTS['desktop:windows'], 'windows')
if (protocol.overlappingBindings(desktopMine, protocol.normalizeBinding(OCCUPIED['desktop:windows'], 'windows'))) {
  failures.push('guard failed: desktop primary+alt should not overlap primary only')
}

if (failures.length > 0) {
  console.log('FAIL')
  for (const line of failures) console.log('  ' + line)
  process.exit(1)
}
console.log('defaults valid on ' + Object.keys(DEFAULTS).length + ' profiles; 3 counter-checks passed')
