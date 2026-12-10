// Browser smoke test. (Buttons in the bottom tray are clicked via dispatchEvent because
// the Vite devtools dock overlay can sit on top of them in dev.)
// Needs the dev server running (npm run dev) and Chrome.
//   E2E_URL=http://localhost:5173 CHROME=/path/to/chrome npm run e2e
import { chromium } from 'playwright-core'

const URL = process.env.E2E_URL ?? 'http://localhost:5173'
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const results = []
const check = (name, ok, detail = '') => {
  results.push(ok)
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` - ${detail}` : ''}`)
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true })
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

async function openDevControls() {
  const isOpen = await page.locator('.dev-popover').count() > 0
  if (!isOpen) await page.getByRole('button', { name: 'Developer controls' }).click()
  await page.locator('.dev-popover').waitFor()
}

async function closeDevControls() {
  const isOpen = await page.locator('.dev-popover').count() > 0
  if (isOpen) await page.getByRole('button', { name: 'Developer controls' }).click()
}

async function setField(label, value) {
  await openDevControls()
  const input = page.getByLabel(label, { exact: false }).first()
  await input.fill(String(value))
}

try {
  await page.goto(URL)

  // 1. Loads 50k deals, renders only a window of rows.
  await page.getByText(/50,000 deals loaded/).waitFor({ timeout: 60_000 })
  const domRows = await page.locator('[role="row"][data-vl-index]').count()
  check('loads 50,000 deals', true)
  check('virtualised (few rows in DOM)', domRows > 3 && domRows < 60, `${domRows} rows`)

  // 2. Table-first: funnel + work-queue view + reason chips.
  check('funnel strip shows 7 stages + All', (await page.locator('.funnel__chip').count()) === 8)
  check('a priority reason chip is visible', (await page.locator('.chip').count()) > 0)

  // 3. Keyboard: focus first row, Space selects, Shift+Down extends.
  await page.locator('[role="row"][data-vl-index="0"]').focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowDown')
  check('Space + Shift+Arrow select a range',
    (await page.locator('.bulkbar__count').innerText()).startsWith('3 selected'),
    await page.locator('.bulkbar__count').innerText())

  // 4. Ctrl+A selects all matching; a big move asks for confirmation.
  await page.locator('.views__tab', { hasText: 'All deals' }).click()
  await page.waitForTimeout(200)
  await page.locator('[role="row"][data-vl-index="0"]').focus()
  await page.keyboard.press('Control+a')
  const allText = await page.locator('.bulkbar__count').innerText()
  const allCount = Number(allText.replace(/[^0-9]/g, ''))
  check('Ctrl+A selects every matching deal', allCount > 1000, allText)

  // 5. Bulk move with a confirm step, progress and a persistent result.
  await setField('Bulk per-deal failure', 5)
  await setField('Save failure rate', 0)
  await page.locator('[role="row"][data-vl-index="0"]').focus()
  await page.keyboard.press('6') // Won
  await page.getByRole('alertdialog', { name: /Confirm bulk move/ }).waitFor()
  check('large move asks for confirmation', true)
  await page.getByRole('button', { name: /^Move .* deals$/ }).click()
  await page.locator('.op--saving').first().waitFor({ timeout: 5000 })
  check('bulk save shows progress', true)
  await page.locator('.op--done, .op--failed').first().waitFor({ timeout: 90_000 })
  const opText = await page.locator('.op__text').first().innerText()
  check('bulk save settles with a per-deal summary', /saved/.test(opText), opText)
  await page.locator('.op').getByRole('button', { name: 'Dismiss' }).first().dispatchEvent('click')

  // 6. A failed save stays visible and can be retried.
  await setField('Bulk per-deal failure', 0)
  await setField('Save failure rate', 100)
  await closeDevControls()
  await page.locator('[role="row"][data-vl-index="0"]').focus()
  await page.keyboard.press('2') // Contacted, single deal
  await page.locator('.op--failed').first().waitFor({ timeout: 10_000 })
  check('failed save stays in the tray', true)
  check('failed row says "Not saved"', (await page.getByText('Not saved').count()) > 0)
  await setField('Save failure rate', 0)
  await closeDevControls()
  await page.getByRole('button', { name: /^Retry/ }).first().dispatchEvent('click')
  await page.locator('.op--done').first().waitFor({ timeout: 10_000 })
  check('retry succeeds', true)

  // 7. Stable view: teammate burst does not reorder the list.
  const firstBefore = await page.locator('[role="row"][data-vl-index="0"] .cell--name').innerText()
  await openDevControls()
  await page.getByRole('button', { name: /Burst/ }).click()
  await page.locator('.pending-updates__pill').waitFor({ timeout: 10_000 })
  const firstAfter = await page.locator('[role="row"][data-vl-index="0"] .cell--name').innerText()
  check('teammate edits show pending updates pill', true)
  check('list did not move under the user', firstBefore === firstAfter)

  // 8. Shortcut help.
  await page.locator('body').click({ position: { x: 5, y: 5 } })
  await page.keyboard.press('?')
  check('? opens shortcut help', await page.locator('dialog[open]').count() === 1)
  await page.keyboard.press('Escape')

  check('no uncaught page errors', errors.length === 0, errors.join(' | '))
} catch (error) {
  check('smoke run completed', false, String(error).split('\n').slice(0, 14).join(' / '))
  await page.screenshot({ path: 'e2e/failure.png' })
} finally {
  await browser.close()
}

const failed = results.filter((ok) => !ok).length
console.log(`\n${results.length - failed}/${results.length} checks passed`)
process.exit(failed ? 1 : 0)
