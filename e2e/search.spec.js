import { expect, test } from './test.js'
import { navigateInApp, signInAsDemo } from './helpers.js'
import { supabaseConfigured as configured } from './ports.js'

// Search: typo-tolerant matches, suggestions while typing and recent searches (in-memory build: the same trigram
// comparison as the database's search_titles())

const searchBox = (page) => page.getByRole('combobox', { name: 'Search titles, people, genres' })

test.beforeEach(async ({ page }) => {
  await signInAsDemo(page)
  await navigateInApp(page, '/search')
})

test('a misspelled title still finds it', async ({ page }) => {
  await searchBox(page).fill('nite shift')
  await expect(page.getByRole('heading', { name: 'No exact matches for “nite shift”. Did you mean…' })).toBeVisible()
  const similar = page.locator('section', { has: page.getByRole('heading', { name: /Did you mean/ }) })
  await expect(similar.getByRole('link', { name: 'Night Shift' })).toBeVisible()

  await searchBox(page).fill('zzzz')
  await expect(page.getByText('No matches for “zzzz”', { exact: false })).toBeVisible()
})

test('suggestions offer titles, people and genres, by keyboard or click', async ({ page }) => {
  await searchBox(page).fill('mara')
  const suggestions = page.getByRole('listbox', { name: 'Suggestions' })
  await expect(suggestions.getByRole('option', { name: /Mara Quinn/ })).toBeVisible()
  await expect(searchBox(page)).toHaveAttribute('aria-expanded', 'true')
  await searchBox(page).press('ArrowDown')
  await expect(searchBox(page)).toHaveAttribute('aria-activedescendant', 'search-option-0')
  await searchBox(page).press('Enter')
  await expect(page).toHaveURL(/\/people\/Mara%20Quinn$/)

  await navigateInApp(page, '/search')
  await searchBox(page).fill('thril')
  await page.getByRole('option', { name: /Thriller\s*Genre/ }).click()
  await expect(page).toHaveURL(/\/search\?genre=Thriller$/)
  await expect(page.getByRole('button', { name: 'Thriller', exact: true })).toHaveAttribute('aria-pressed', 'true')

  // Escape closes the list
  await searchBox(page).fill('signal')
  await expect(page.getByRole('listbox', { name: 'Suggestions' })).toBeVisible()
  await searchBox(page).press('Escape')
  await expect(page.getByRole('listbox')).toHaveCount(0)
})

test('recent searches come back in an empty search box until cleared', async ({ page }) => {
  await searchBox(page).fill('signal')
  await searchBox(page).press('Enter')
  await navigateInApp(page, '/')
  await expect(page.getByRole('heading', { name: 'Top 10 in the U.S. Today' })).toBeVisible()
  await navigateInApp(page, '/search')
  await searchBox(page).click()
  const recent = page.getByRole('listbox', { name: 'Recent searches' })
  await expect(recent.getByRole('option', { name: /signal/ })).toBeVisible()
  await recent.getByRole('option', { name: /signal/ }).click()
  await expect(page).toHaveURL(/\/search\?q=signal$/)

  await searchBox(page).fill('')
  await page.getByRole('button', { name: 'Clear recent searches' }).click()
  await searchBox(page).click()
  await expect(page.getByRole('listbox')).toHaveCount(0)
})

test.describe('with Supabase, where the database compares the spellings (search_titles)', () => {
  test.skip(!configured, 'Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.development.local to run these')

  test('a misspelled title is looked up once, however long the answer stays on screen', async ({ page }) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
    let lookups = 0
    await page.route('**/rest/v1/rpc/search_titles', (route) => {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
      lookups += 1
      return route.fulfill({ headers: cors, json: [{ id: 'night-shift' }] })
    })
    await searchBox(page).fill('nite shift')
    const similar = page.locator('section', { has: page.getByRole('heading', { name: /Did you mean/ }) })
    await expect(similar.getByRole('link', { name: 'Night Shift' })).toBeVisible()
    // Long enough for several more lookups, if showing the answer asked again
    await page.waitForTimeout(1_500)
    expect(lookups).toBe(1)

    // The watch party menu's search asks the same way
    await navigateInApp(page, '/')
    await page.getByRole('button', { name: 'Start a watch party' }).click()
    const picker = page.getByRole('dialog', { name: 'Pick something to watch together' })
    await picker.getByRole('searchbox').fill('nite shift')
    await expect(picker.getByRole('button', { name: 'Night Shift' })).toBeVisible()
    await page.waitForTimeout(1_500)
    expect(lookups).toBe(2)
  })

  test('when the database can’t be reached, the app compares the spellings itself', async ({ page }) => {
    await page.route('**/rest/v1/rpc/search_titles', (route) => route.abort('internetdisconnected'))
    await searchBox(page).fill('nite shift')
    const similar = page.locator('section', { has: page.getByRole('heading', { name: /Did you mean/ }) })
    await expect(similar.getByRole('link', { name: 'Night Shift' })).toBeVisible()
  })
})
