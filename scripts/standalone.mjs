import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
const read = (path) => readFileSync('dist/' + path, 'utf8').replaceAll('\r\n', '\n')
const url = (path, mime) => 'data:' + mime + ';base64,' + readFileSync('dist/' + path).toString('base64')
const hashes = {}
function inline(tag, open, text) {
  hashes[tag] = "'sha256-" + createHash('sha256').update(text).digest('base64') + "'"
  return open + text + '</' + tag + '>'
}
let html = read('index.html')
  .replaceAll('/lift.svg', url('lift.svg', 'image/svg+xml'))
  // Everything is one file, so pages are reached through the # instead of their own address.
  .replace('<html', '<html data-offline')
  .replaceAll(/href="(\/[a-z-]*)"/g, 'href="#$1"')
  .replace(/<link rel="stylesheet"[^>]+href="\/([^"]+)"[^>]*>/, (_, path) => {
    const css = read(path).replace(
      /url\(["']?\/([^"')]+\.woff2)["']?\)/g,
      (_, file) => 'url(' + url(file, 'font/woff2') + ')',
    )
    return inline('style', '<style>', css)
  })
  .replace(/<script type="module"[^>]+src="\/([^"]+)"[^>]*><\/script>/, (_, path) =>
    inline('script', '<script type="module">', read(path).replaceAll('</script', '<\\/script')),
  )
if (html.includes('/assets/')) throw new Error('Unbundled asset in offline build')
if (!hashes.script || !hashes.style) throw new Error('Nothing was inlined in the offline build')
// Only the exact script and styles written above may run in this copy.
const policy = `default-src 'none'; script-src ${hashes.script}; style-src ${hashes.style}; img-src data:; font-src data:; base-uri 'none'; form-action 'none'`
html = html.replace(
  '<meta charset="UTF-8" />',
  `$&\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
)
if (!html.includes(policy)) throw new Error('The offline build has no security policy')
writeFileSync('dist/PengLift.html', html)
