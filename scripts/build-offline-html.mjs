// Packs the desktop bundle (`npm run build:desktop`) into one HTML file that
// opens straight from disk in any browser, with no install, server or network
// (issue #74), and zips it for download.
// Usage: node scripts/build-offline-html.mjs [<desktop public dir>] [<out dir>]
// Defaults: .output-desktop/public and .output-offline. Writes
// `Pixel Stitch.html` and `Pixel Stitch_<version>_offline.zip` there.
//
// A page opened from disk can't load module scripts, stylesheets or fonts as
// separate files, so everything goes inline: the JavaScript chunks are bundled
// into one module, and the CSS, fonts, images and the two small build JSON
// files Nuxt asks for become text or data URLs inside the page.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, extname, join, relative, resolve, sep } from 'node:path'
import { crc32, deflateRawSync } from 'node:zlib'
// Nuxt's own bundler (a dependency of `nuxt`); nothing extra to install.
import { rolldown } from 'rolldown'

const HTML_NAME = 'Pixel Stitch.html'

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.json': 'application/json'
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)])
}

function dataUrl(file) {
  const type = MIME[extname(file).toLowerCase()]
  if (!type) throw new Error(`No MIME type known for ${file}`)
  return `data:${type};base64,${readFileSync(file).toString('base64')}`
}

// Replaces exactly `count` matches, so a change in how Nuxt or Vite write the
// bundle fails the build here instead of shipping a page that breaks on disk.
function replaceExpected(text, pattern, replacement, count, what) {
  let found = 0
  const result = text.replace(pattern, (...args) => {
    found++
    return typeof replacement === 'function' ? replacement(...args) : replacement
  })
  if (found !== count) throw new Error(`Expected ${count} ${what}, found ${found}`)
  return result
}

const sha256 = text => `'sha256-${createHash('sha256').update(text).digest('base64')}'`

// The network stays blocked as in the desktop shell's policy
// (src-tauri/tauri.conf.json), with no 'self' to fall back on: on disk that
// would be the whole file system. Each inline script is allowed by its hash.
function contentSecurityPolicy(scripts) {
  return [
    `default-src 'none'`,
    `script-src ${scripts.map(sha256).join(' ')}`,
    `style-src 'unsafe-inline'`,
    `img-src data: blob:`,
    `font-src data:`,
    `connect-src data:`,
    `object-src 'none'`,
    `base-uri 'none'`,
    `form-action 'none'`
  ].join('; ')
}

async function bundleScripts(nuxtDir, entry) {
  const assets = new Set(readdirSync(nuxtDir).filter(name => MIME[extname(name).toLowerCase()]))
  const build = await rolldown({
    input: join(nuxtDir, entry),
    logLevel: 'warn',
    plugins: [{
      name: 'offline-html',
      transform(code) {
        let next = code
        // Vite's preload helper adds a <link> per CSS file and chunk a lazy
        // import needs. Here the CSS is already inline and the chunks are
        // one, and a link to a file that isn't there makes Nuxt reload the
        // page. Without dependencies the helper just runs the import.
        if (next.includes('__vite__mapDeps=(')) {
          next = replaceExpected(next, /__vite__mapDeps=\(i,m=__vite__mapDeps,d=\(m\.f\|\|\(m\.f=\[[^\]]*\]\)\)\)=>i\.map\(i=>d\[i\]\)/g, '__vite__mapDeps=()=>[]', 1, 'preload dependency list')
        }
        // Images the code names next to itself, such as the start screen's.
        next = next.replace(/new URL\(([`'"])([^`'"]+)\1,import\.meta\.url\)\.href/g, (match, _quote, name) =>
          assets.has(name) ? JSON.stringify(dataUrl(join(nuxtDir, name))) : match)
        return next === code ? null : { code: next, map: null }
      }
    }]
  })
  const { output } = await build.generate({ format: 'es', codeSplitting: false, minify: true })
  await build.close()
  if (output.length !== 1) throw new Error(`Expected one bundled script, got ${output.length}`)
  const code = output[0].code
  for (const left of code.match(/new URL\([`'"][^`'"]+\.(png|jpe?g|webp|svg|gif)[`'"],import\.meta\.url\)/g) ?? []) {
    throw new Error(`An image wasn't packed into the page: ${left}`)
  }
  return code
}

// @nuxt/fonts writes one @font-face per weight, each naming the same
// variable-font file. Inlined, that file would sit in the page once per
// weight, so faces that differ only in weight become one face with a range.
// The local() lookups go with it: the bundled file is the one to use anyway.
function mergeFontFaces(css) {
  const groups = new Map()
  const faces = [...css.matchAll(/@font-face\{([^}]*)\}/g)]
  for (const [rule, body] of faces) {
    const url = /url\(([^)]+)\)/.exec(body)?.[1]
    const weight = /font-weight:(\d+)/.exec(body)?.[1]
    if (!url || !weight) continue
    const key = body.replace(/src:[^;]*;?/, '').replace(/font-weight:\d+;?/, '') + url
    if (!groups.has(key)) groups.set(key, { rules: [], weights: [], body, url })
    const group = groups.get(key)
    group.rules.push(rule)
    group.weights.push(Number(weight))
  }
  let merged = css
  for (const { rules, weights, body, url } of groups.values()) {
    if (rules.length < 2) continue
    const range = `${Math.min(...weights)} ${Math.max(...weights)}`
    const face = `@font-face{${body
      .replace(/src:[^;]*/, `src:url(${url})`)
      .replace(/font-weight:\d+/, `font-weight:${range}`)}}`
    merged = merged.replace(rules[0], face)
    for (const rule of rules.slice(1)) merged = merged.replace(rule, '')
  }
  return merged
}

// CSS files sit in `_nuxt/`, so their urls are relative to it, or absolute
// from the bundle's root.
function inlineCss(publicDir, css) {
  return mergeFontFaces(css).replace(/url\((["']?)([^"')]+)\1\)/g, (match, _quote, path) => {
    if (/^(data:|blob:|#)/.test(path)) return match
    const file = path.startsWith('/') ? join(publicDir, path) : resolve(publicDir, '_nuxt', path)
    if (!existsSync(file)) throw new Error(`A stylesheet names a file that isn't in the bundle: ${path}`)
    return `url("${dataUrl(file)}")`
  })
}

// Nuxt fetches its build manifest (`builds/meta/<id>.json`) and
// `builds/latest.json` from beside the page. Opened from disk that would be a
// file request, which the policy blocks, so the page answers them itself.
function buildJsonShim(nuxtDir) {
  const files = Object.fromEntries(walk(join(nuxtDir, 'builds')).map(file =>
    [`/_nuxt/${relative(nuxtDir, file).split(sep).join('/')}`, readFileSync(file, 'utf8')]))
  return `(()=>{const files=${JSON.stringify(files).replace(/</g, '\\u003c')};const fetch=window.fetch;`
    + `window.fetch=function(input,init){const url=String(typeof input==='string'||input instanceof URL?input:input.url).split('?')[0];`
    + `const key=Object.keys(files).find(k=>url.endsWith(k));`
    + `return key?Promise.resolve(new Response(files[key],{headers:{'Content-Type':'application/json'}})):fetch.apply(this,arguments)}})()`
}

// A page opened from disk can only change the part of its address after the
// `#`, so routing moves there: a base that ends in `#` is how Nuxt and Vue
// Router spell hash routing, and the only route, `/`, becomes `#/`.
const ROUTER_BASE = "window.__NUXT__.config.app.baseURL=location.pathname+location.search+'#'"

function zipOne(name, data) {
  const nameBytes = Buffer.from(name, 'utf8')
  const compressed = deflateRawSync(data, { level: 9 })
  const crc = crc32(data)
  const now = new Date()
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()
  // Bit 11: the name is UTF-8.
  const flags = 0x0800
  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(20, 4)
  local.writeUInt16LE(flags, 6)
  local.writeUInt16LE(8, 8)
  local.writeUInt16LE(time, 10)
  local.writeUInt16LE(date, 12)
  local.writeUInt32LE(crc, 14)
  local.writeUInt32LE(compressed.length, 18)
  local.writeUInt32LE(data.length, 22)
  local.writeUInt16LE(nameBytes.length, 26)
  const central = Buffer.alloc(46)
  central.writeUInt32LE(0x02014b50, 0)
  central.writeUInt16LE(20, 4)
  central.writeUInt16LE(20, 6)
  central.writeUInt16LE(flags, 8)
  central.writeUInt16LE(8, 10)
  central.writeUInt16LE(time, 12)
  central.writeUInt16LE(date, 14)
  central.writeUInt32LE(crc, 16)
  central.writeUInt32LE(compressed.length, 20)
  central.writeUInt32LE(data.length, 24)
  central.writeUInt16LE(nameBytes.length, 28)
  const centralOffset = local.length + nameBytes.length + compressed.length
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(1, 8)
  end.writeUInt16LE(1, 10)
  end.writeUInt32LE(central.length + nameBytes.length, 12)
  end.writeUInt32LE(centralOffset, 16)
  return Buffer.concat([local, nameBytes, compressed, central, nameBytes, end])
}

const publicDir = resolve(process.argv[2] ?? '.output-desktop/public')
const outDir = resolve(process.argv[3] ?? '.output-offline')
const nuxtDir = join(publicDir, '_nuxt')
if (!existsSync(join(publicDir, 'index.html'))) {
  console.error(`No index.html in ${publicDir}. Build it first: npm run build:desktop`)
  process.exit(1)
}
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

let html = readFileSync(join(publicDir, 'index.html'), 'utf8')

const entry = /<script type="importmap">\{"imports":\{"#entry":"\/_nuxt\/([^"]+)"\}\}<\/script>/.exec(html)?.[1]
if (!entry) throw new Error('No #entry import map in index.html')
const bundle = (await bundleScripts(nuxtDir, entry)).replace(/<\/script/gi, '<\\/script')

// Every stylesheet at once, in the order the bundle lists them, so the lazy
// parts (the tool itself, the error pages) have their styles from the start.
const cssFiles = readdirSync(nuxtDir).filter(name => name.endsWith('.css'))
const entryCss = /<link rel="stylesheet" href="\/_nuxt\/([^"]+)"[^>]*>/.exec(html)?.[1]
const orderedCss = [entryCss, ...cssFiles.filter(name => name !== entryCss)]
const styles = orderedCss.map(name => inlineCss(publicDir, readFileSync(join(nuxtDir, name), 'utf8'))).join('\n')
if (/<\/style/i.test(styles)) throw new Error('A stylesheet contains </style>, which would end the inline <style> early')

html = replaceExpected(html, /<script type="importmap">[\s\S]*?<\/script>/g, '', 1, 'import map')
html = html.replace(/<link rel="(?:modulepreload|prefetch|stylesheet)"[^>]*>/g, '')
html = replaceExpected(html, /<script type="module" src="[^"]*"[^>]*><\/script>/g, '', 1, 'entry script')
html = replaceExpected(html, /(<script>window\.__NUXT__=\{\};window\.__NUXT__\.config=[\s\S]*?)<\/script>/g, (_match, config) => `${config};${ROUTER_BASE}</script>`, 1, 'runtime config')

const shim = buildJsonShim(nuxtDir)
const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1])
const csp = contentSecurityPolicy([shim, ...inlineScripts, bundle])
html = replaceExpected(html, /<meta charset="utf-8">/g, () => [
  '<meta charset="utf-8">',
  `<meta http-equiv="Content-Security-Policy" content="${csp}">`,
  '<title>Pixel Stitch</title>',
  `<script>${shim}</script>`,
  `<style>${styles}</style>`
].join(''), 1, 'charset meta')
html = replaceExpected(html, /<\/body>/g, () => `<script type="module">${bundle}</script></body>`, 1, 'body end')

// The shim names the build files it answers for; anything else is a miss.
for (const left of html.replace(shim, '').match(/["'(]\/(?:_nuxt|_fonts)\/[^"')]+/g) ?? []) {
  throw new Error(`The page still points at a file beside it: ${left}`)
}

mkdirSync(outDir, { recursive: true })
const htmlBytes = Buffer.from(html, 'utf8')
writeFileSync(join(outDir, HTML_NAME), htmlBytes)
const zipName = `Pixel Stitch_${version}_offline.zip`
const zip = zipOne(HTML_NAME, htmlBytes)
writeFileSync(join(outDir, zipName), zip)

const mb = bytes => `${(bytes / 1024 / 1024).toFixed(2)} MB`
console.log(`${HTML_NAME}: ${mb(htmlBytes.length)}`)
console.log(`${basename(zipName)}: ${mb(zip.length)}`)
