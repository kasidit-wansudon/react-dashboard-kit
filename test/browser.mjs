// The built site with the demo API in a real Chrome: cookies, tabs, locks, layout.
//   npm run test:browser            CHROME_PATH=/path/to/chrome and PORT=4173 can be set
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

process.env.DEMO_TOKEN_SECONDS = '2' // read by mock/plugin.ts
const { preview } = await import('vite')
// The browser at CHROME_PATH, else an installed Chrome or Chromium
const executablePath = process.env.CHROME_PATH || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((path) => existsSync(path))
if (!executablePath) {
  console.error('No Chrome or Chromium found. Name one: CHROME_PATH=/path/to/chrome npm run test:browser')
  process.exit(1)
}
const server = await preview({ preview: { port: Number(process.env.PORT ?? 4173) }, logLevel: 'error' })
const url = server.resolvedUrls.local[0]
const browser = await puppeteer.launch({ executablePath })
const problems = []
const refreshes = []

async function tab(path = '') {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 860 })
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }])
  page.on('pageerror', (error) => problems.push(String(error)))
  page.on('console', (message) => {
    // Chrome reports every 401 as an error; here they are how an expired token shows
    if (message.type() === 'error' && !message.text().includes('401')) problems.push(message.text())
  })
  page.on('response', (response) => response.url().endsWith('/auth/refresh') && refreshes.push(response.status()))
  await page.goto(url + path)
  return page
}
// Polling by timer: a tab in the background draws no frames
const until = (page, condition, ...args) => page.waitForFunction(condition, { polling: 50, timeout: 10_000 }, ...args)
const heading = (page, text) => until(page, (wanted) => document.querySelector('h1')?.textContent === wanted, text)
const pause = (ms) => new Promise((done) => setTimeout(done, ms))
const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
async function check(name, run) {
  await run()
  console.log(`ok  ${name}`)
}

try {
  const page = await tab('users?page=2')
  await check('the login leads to the page that was asked for', async () => {
    await page.waitForSelector('[name=email]')
    await shot(page, 'login')
    await page.type('[name=email]', 'ana@example.com')
    await page.type('[name=password]', 'demo-admin')
    await page.keyboard.press('Enter')
    await heading(page, 'Users')
    assert.equal(page.url(), `${url}users?page=2`)
  })

  await check('the session cookie is out of reach for scripts, and no token is stored', async () => {
    assert.equal(await page.evaluate(() => document.cookie), '')
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter((key) => !key.endsWith(':ui'))), [])
  })

  const other = await tab()
  await check('a second tab continues the session', () => heading(other, 'Overview'))

  await check('both tabs renew expired tokens at the same moment, again and again', async () => {
    refreshes.length = 0
    for (let round = 0; round < 3; round++) {
      await pause(2100)
      await Promise.all([
        page.evaluate(() => document.querySelector('button[aria-label="Next page"]').click()),
        other.evaluate((weeks) => {
          const select = document.querySelector('select[aria-label=Period]')
          Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, weeks)
          select.dispatchEvent(new Event('change', { bubbles: true }))
        }, round % 2 ? '12' : '26'),
      ])
      await Promise.all([page, other].map((each) => until(each, () => !document.querySelector('main [aria-busy=true]'))))
      if (round === 2) break
      // drop what is cached, so that the next round really asks
      await Promise.all([page.reload(), other.reload()])
      await Promise.all([heading(page, 'Users'), heading(other, 'Overview')])
    }
    assert.ok(refreshes.length >= 4, `only ${refreshes.length} refreshes`)
    assert.deepEqual(new Set(refreshes), new Set([200]))
  })

  await check('the chart draws a bar for every week with sign-ups', async () => {
    await other.goto(`${url}?weeks=26`)
    await other.waitForSelector('.recharts-bar-rectangle path')
    const [bars, weeks] = await other.evaluate(() => [
      document.querySelectorAll('.recharts-bar-rectangle path').length,
      [...document.querySelectorAll('details td:last-child')].filter((cell) => cell.textContent !== '0').length,
    ])
    assert.equal(bars, weeks)
    await other.hover('.recharts-bar-rectangle:last-child path')
    await until(other, () => /\d+ sign-ups/.test(document.querySelector('.recharts-tooltip-wrapper')?.textContent))
    await shot(other, 'overview-light')
  })

  await check('the dark theme is there before the first paint after a reload', async () => {
    for (let i = 0; i < 3 && !(await other.$('button[aria-label^="Theme: dark"]')); i++) {
      await other.click('button[aria-label^="Theme:"]')
      await pause(50)
    }
    assert.deepEqual(problems, [])
    await other.setRequestInterception(true) // the page without its script
    const withoutApp = (request) => (/assets.index-.*\.js$/.test(request.url()) ? request.abort() : request.continue())
    other.on('request', withoutApp)
    await other.reload()
    assert.equal(await other.evaluate(() => document.documentElement.className), 'dark')
    problems.length = 0
    other.off('request', withoutApp)
    await other.setRequestInterception(false)
    await other.reload()
    await other.waitForSelector('.recharts-bar-rectangle path')
    await shot(other, 'overview-dark')
  })

  await check('phone: the menu opens, leads on and closes; nothing sticks out', async () => {
    await other.setViewport({ width: 375, height: 720, isMobile: true, hasTouch: true })
    await other.click('button[aria-label=Menu]')
    await other.waitForSelector('[role=dialog] a[href="/users"]')
    await pause(300)
    await shot(other, 'phone-menu')
    await other.click('[role=dialog] a[href="/users"]')
    await heading(other, 'Users')
    await until(other, () => !document.querySelector('[role=dialog]') && document.querySelector('tbody a'))
    assert.equal(await other.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0)
    await shot(other, 'phone-users')
  })

  await check('signing out in one tab closes the other, and a reload stays signed out', async () => {
    await page.bringToFront()
    await shot(page, 'users')
    await page.goto(`${url}users/3`)
    await page.waitForSelector('[name=name]')
    await shot(page, 'user')
    await page.click('button[aria-label="Sign out"]')
    const loggedOut = () => document.querySelector('[name=password]')
    await until(other, loggedOut)
    await other.reload()
    await until(other, loggedOut)
  })
  assert.deepEqual(problems, [], 'errors in the browser console')
} finally {
  await browser.close()
  await server.close()
}
process.exit(0)
