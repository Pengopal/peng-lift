import { readFileSync, writeFileSync } from 'node:fs'
const read = (path) => readFileSync('dist/' + path, 'utf8')
const url = (path, mime) => 'data:' + mime + ';base64,' + readFileSync('dist/' + path).toString('base64')
const html = read('index.html')
  .replaceAll('/lift.svg', url('lift.svg', 'image/svg+xml'))
  .replace(/<link rel="stylesheet"[^>]+href="\/([^"]+)"[^>]*>/, (_, path) => {
    const css = read(path).replace(
      /url\(["']?\/([^"')]+\.woff2)["']?\)/g,
      (_, file) => 'url(' + url(file, 'font/woff2') + ')',
    )
    return '<style>' + css + '</style>'
  })
  .replace(
    /<script type="module"[^>]+src="\/([^"]+)"[^>]*><\/script>/,
    (_, path) => '<script type="module">' + read(path).replaceAll('</script', '<\\/script') + '</script>',
  )
if (html.includes('/assets/')) throw new Error('Unbundled asset in offline build')
writeFileSync('dist/PengLift.html', html)
