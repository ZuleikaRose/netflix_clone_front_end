import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './test.js'
import { signInAsDemo } from './helpers.js'
import { mockTmdb } from './tmdbMock.js'

// Watch parties on the in-memory build: two tabs of one browser, joined over a BroadcastChannel (with Supabase it's a
// private Realtime channel; supabase-auth.spec.js covers that)

const video = (page) => page.locator('.player video')
const playerButton = (page, name) => page.locator('.player').getByRole('button', { name, exact: true })

test('a watch party keeps members in step: play, seek, pause, chat, and who’s watching', async ({ page, context }) => {
  await signInAsDemo(page, '/title/after-dark')
  await page.getByRole('button', { name: 'Start a watch party' }).click()
  await expect(page).toHaveURL(/\/party\/[0-9a-f]{10}\?t=after-dark$/)
  const invite = new URL(await page.getByLabel('Invite link').inputValue())

  const guest = await context.newPage()
  await mockTmdb(guest)
  await signInAsDemo(guest, invite.pathname + invite.search)
  for (const p of [page, guest]) await expect(p.getByRole('heading', { name: 'Watching now (2)' })).toBeVisible()
  // It starts paused for everyone
  expect(await video(guest).evaluate((v) => v.paused)).toBe(true)

  // The host plays: the guest plays too
  await expect(page.getByLabel('Seek')).not.toHaveAttribute('max', '0')
  await playerButton(page, 'Play').click()
  await expect(guest.locator('.party-activity')).toHaveText(/^Alex played at 0:0\d$/)
  await expect.poll(() => video(guest).evaluate((v) => !v.paused)).toBe(true)

  // The guest skips ahead and pauses: the host follows
  await expect(guest.getByLabel('Seek')).not.toHaveAttribute('max', '0')
  await guest.getByLabel('Seek').fill('20')
  await expect.poll(() => video(page).evaluate((v) => v.currentTime)).toBeGreaterThan(19)
  await playerButton(guest, 'Pause').click()
  await expect(page.locator('.party-activity')).toHaveText(/^Alex paused at 0:2\d$/)
  await expect.poll(() => video(page).evaluate((v) => v.paused)).toBe(true)

  // Chat
  await guest.getByLabel('Message').fill('Popcorn ready?')
  await guest.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('list', { name: 'Party chat' })).toContainText('Popcorn ready?')

  // Leaving
  await guest.close()
  await expect(page.getByRole('heading', { name: 'Watching now (1)' })).toBeVisible()
})

// The menu offers TMDB's titles when it has them (tmdb.spec.js). These two are about the menu without TMDB, as on the
// in-memory build: it lists the catalog's own titles
test('Home starts a watch party: pick a title and it opens', async ({ page }) => {
  await mockTmdb(page, { fail: true })
  await signInAsDemo(page)
  await page.getByRole('button', { name: 'Start a watch party' }).click()
  const picker = page.getByRole('dialog', { name: 'Pick something to watch together' })
  await expect(picker).toBeVisible()
  // By name: the catalog's placeholder photos aren't shown here
  await expect(picker.getByText('After Dark')).toBeVisible()
  await expect(picker.locator('img')).toHaveCount(0)

  // Closing it leaves you on Home, back on the button
  await picker.getByRole('button', { name: 'Close' }).click()
  await expect(picker).toBeHidden()
  await expect(page.getByRole('button', { name: 'Start a watch party' })).toBeFocused()

  await page.getByRole('button', { name: 'Start a watch party' }).click()
  const { violations } = await new AxeBuilder({ page }).include('.party-picker').analyze()
  expect(violations).toEqual([])
  await picker.getByRole('button', { name: 'After Dark' }).click()
  await expect(page).toHaveURL(/\/party\/[0-9a-f]{10}\?t=after-dark$/)
  await expect(page.getByLabel('Invite link')).toBeVisible()
})

test('the watch party picker searches titles, people and genres', async ({ page }) => {
  await mockTmdb(page, { fail: true })
  await signInAsDemo(page)
  await page.getByRole('button', { name: 'Start a watch party' }).click()
  const picker = page.getByRole('dialog', { name: 'Pick something to watch together' })
  const choices = picker.getByRole('listitem')
  await expect(picker.getByRole('button', { name: 'After Dark' })).toBeVisible()
  const search = picker.getByRole('searchbox', { name: 'Search titles, people, genres' })

  await search.fill('night shift')
  await expect(choices).toHaveCount(1)
  await search.fill('nite shift') // a typo
  await expect(picker.getByText('No exact matches for “nite shift”. Did you mean…')).toBeVisible()
  await expect(picker.getByRole('button', { name: 'Night Shift' })).toBeVisible()
  await search.fill('zzzzzz')
  await expect(picker.getByText('No matches for “zzzzzz”.')).toBeVisible()
  await expect(choices).toHaveCount(0)

  // Closing it clears the search
  await picker.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Start a watch party' }).click()
  await expect(search).toHaveValue('')
  await search.fill('mara quinn')
  await choices.first().getByRole('button').click()
  await expect(page).toHaveURL(/\/party\/[0-9a-f]{10}\?t=/)
})

test('a party link without its party says so', async ({ page }) => {
  await signInAsDemo(page, '/party/0000000000')
  await expect(page.getByText('This watch party has ended or doesn’t exist.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Go Home' })).toBeVisible()
})
