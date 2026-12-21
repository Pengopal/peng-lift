// Writes one HTML file per page, so every real address answers 200 and every other one a true 404.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { missing, routes } from '../src/routes.ts'

const template = readFileSync('dist/index.html', 'utf8')
const escape = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
function replace(html, pattern, value) {
  if (!pattern.test(html)) throw new Error('index.html no longer contains ' + pattern)
  return html.replace(pattern, () => value)
}
for (const route of [...routes, missing]) {
  let html = replace(template, /<title>[^<]*<\/title>/, `<title>${escape(route.title)}</title>`)
  html = replace(
    html,
    /<meta\s+name="description"[^>]*>/,
    route === missing
      ? '<meta name="robots" content="noindex" />'
      : `<meta name="description" content="${escape(route.description)}" />`,
  )
  // Open on the right page before any script runs. The not-found page needs no script at all.
  html = html.replace(
    /<main id="(\w+)" tabindex="-1"(?: hidden)?>/g,
    (_, id) => `<main id="${id}" tabindex="-1"${id === route.page ? '' : ' hidden'}>`,
  )
  html = replace(html, /<body>/, `<body data-page="${route.page}">`)
  const file = 'dist' + (route.path === '/' ? '/index' : route.path) + '.html'
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, html)
}
