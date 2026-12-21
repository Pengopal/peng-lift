import { test, expect } from '@playwright/test'

function watch(page) {
  const problems = []
  page.on('pageerror', (e) => problems.push(e.message))
  // A blocked script or style shows up here as a policy violation.
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  return problems
}
for (const width of [1366, 390])
  test('lessons at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    const problems = watch(page)
    await page.goto('/')
    await page.getByRole('link', { name: 'Algorithms' }).click()
    await expect(page).toHaveURL('/algorithms')
    const cards = page.locator('.library > a')
    const links = await cards.evaluateAll((all) => all.map((a) => a.getAttribute('href')))
    expect(links).toHaveLength(9)
    for (const link of links) {
      expect((await page.goto(link)).status()).toBe(200)
      for (const heading of [
        'How it decides',
        'Advantages',
        'Disadvantages',
        'Constraints',
        'How it performs',
      ])
        await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
      const overflow = await page.locator('#algorithms').evaluate((m) => m.scrollWidth - m.clientWidth)
      expect(overflow, link + ' scrolls sideways').toBeLessThanOrEqual(0)
    }
    expect(problems).toEqual([])
  })
test('the player steps, pauses and replays', async ({ page }) => {
  await page.goto('/algorithms/nearest-car')
  const count = page.locator('.step-count')
  const play = page.locator('[data-player=play]')
  await expect(page.getByTitle('Previous step')).toBeDisabled()
  await page.getByTitle('Next step').click()
  await expect(count).toHaveText('Step 2 of 4')
  await expect(page.locator('.stage-score')).toHaveText(['0.1', '3.0', '4.0'])
  await play.click()
  await expect(play).toHaveText('Play')
  const still = await page.locator('.player .stage').innerHTML()
  await page.waitForTimeout(300)
  expect(await page.locator('.player .stage').innerHTML()).toBe(still)
  await page.locator('.steps button').last().click()
  await expect(play).toHaveText('Replay', { timeout: 15000 })
  await play.click()
  await expect(count).toHaveText('Step 1 of 4')
})
test('reduced motion shows each step without playing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/algorithms/static-zoning')
  await expect(page.locator('[data-player=play]')).toHaveText('Play')
  await page.getByTitle('Next step').click()
  await expect(page.locator('.stage-score')).toHaveText(['0.0', '1.0', '2.0'])
  await expect(page.locator('[data-player=play]')).toHaveText('Play')
})
test('Back returns to the same place, and old links still work', async ({ page }) => {
  await page.goto('/algorithms')
  const main = page.locator('#algorithms')
  await page.locator('.library > a').last().click()
  await expect(page).toHaveURL('/algorithms/energy-aware')
  expect(await main.evaluate((m) => m.scrollTop)).toBe(0)
  await page.goBack()
  await expect(page.locator('.library')).toBeVisible()
  expect(await main.evaluate((m) => m.scrollTop)).toBeGreaterThan(100)
  await page.goto('about:blank')
  await page.goto('/#compare')
  await expect(page).toHaveURL('/compare')
  await expect(page.locator('#ranking .row')).toHaveCount(9)
})
test('search engines get a sitemap of every page, and each page names its own address', async ({
  request,
}) => {
  const site = 'https://lift.pengopal.com'
  expect(await (await request.get('/robots.txt')).text()).toContain(`Sitemap: ${site}/sitemap.xml`)
  const sitemap = await (await request.get('/sitemap.xml')).text()
  const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  expect(pages).toHaveLength(12)
  for (const page of pages) {
    const response = await request.get(page.replace(site, ''), { maxRedirects: 0 })
    expect(response.status(), page).toBe(200)
    expect(await response.text()).toContain(`<link rel="canonical" href="${page}" />`)
  }
  expect((await request.get('/PengLift')).headers()['x-robots-tag']).toBe('noindex')
})
test('unknown addresses are a real 404 with a way home', async ({ page, request }) => {
  for (const path of [
    '/nope',
    '/algorithms/nope',
    '/.env',
    '/.git/config',
    '/wrangler.jsonc',
    '/package.json',
    '/src/main.ts',
  ])
    expect((await request.get(path)).status(), path).toBe(404)
  await page.goto('/algorithms/%3Cimg%20src=x%20onerror=alert(1)%3E')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page does not exist')
  await expect(page.locator('main:visible')).not.toContainText('onerror')
  await page.getByRole('link', { name: 'Back to home' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.locator('#simulator')).toBeVisible()
})
test('the not-found page works without scripts', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: 'http://localhost:8798' })
  const page = await context.newPage()
  await page.goto('/nope')
  await expect(page.getByRole('heading', { name: 'This page does not exist' })).toBeVisible()
  await expect(page.locator('#simulator')).toBeHidden()
  await page.getByRole('link', { name: 'Back to home' }).click()
  await expect(page).toHaveURL('/')
  await context.close()
})
test('security headers are sent and injected code is refused', async ({ page, request }) => {
  for (const path of ['/', '/algorithms/nearest-car', '/nope']) {
    const headers = (await request.get(path)).headers()
    const policy = headers['content-security-policy']
    expect(policy).toContain("default-src 'none'")
    expect(policy).toContain("frame-ancestors 'none'")
    expect(policy).not.toContain('unsafe')
    expect(headers['strict-transport-security']).toContain('max-age=31536000')
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['x-frame-options']).toBe('DENY')
  }
  await page.goto('/')
  const ran = await page.evaluate(() => {
    const script = document.createElement('script')
    script.textContent = 'window.injected = true'
    document.head.append(script)
    return 'injected' in window
  })
  expect(ran).toBe(false)
})
test('the offline copy runs under its own policy', async ({ page }) => {
  const problems = watch(page)
  await page.goto('/PengLift')
  await expect(page.locator('#a .selector')).toContainText('Nearest Car')
  await page.getByRole('link', { name: 'Algorithms' }).click()
  await page.locator('.library > a').first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nearest Car')
  expect(page.url()).toContain('#/algorithms/nearest-car')
  expect(problems).toEqual([])
})
