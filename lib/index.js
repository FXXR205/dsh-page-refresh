/**
 * dsh-page-refresh 的宿主半侧。
 *
 * 这里没有任何服务端逻辑：这一层存在的唯一理由是让 DSH 的 client-modules
 * 能按 loader 行定位到本包的 package.json，读到 dsh.client 声明，从而把浏览器
 * 半侧 lib/client.js 作为 client row 挂进 Web 前端（见 dsh-client-modules
 * src/index.ts 的 resolveMeta：行名 → package.json → exports['./client']）。
 */
export default {
  name: 'dsh-page-refresh',
  apply() {},
}
