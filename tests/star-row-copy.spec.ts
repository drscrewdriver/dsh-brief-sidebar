/**
 * The panel star-row footer (S variant, v4).
 *
 * This is a generated copy (真源 _tools/star-row/sync.mjs), so the test pins the
 * BEHAVIOUR the generator bakes in, not the wording:
 * - the row is a real GitHub link with the repo slug and the namespace marker;
 * - only 「我已支持」 collapses the footer, and it writes the v4 key —
 *   clicking ⭐ or 💬 must NOT converge (that was the v2 mis-click bug);
 * - the three obsolete keys are cleared on load WITHOUT migrating a value
 *   (an old dismissal must not silently suppress the new prompt);
 * - the version tag tracks package.json (star-version.mjs's single source).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import pkg from '../package.json'
import { mountStarRow } from '../src/client/star-row-copy'

const REPO_URL = 'https://github.com/drscrewdriver/dsh-brief-sidebar'
const NS = 'brief-sidebar'
const V4_KEY = `dsh.star.${NS}.v4.supported`
const LEGACY_KEYS = [
  `dsh.star.${NS}.v3.supported`,
  `dsh.star.${NS}.v2.dismissed`,
  `dsh.star.${NS}.dismissed`,
]

/** Mount a row into the live document so replaceChild/foot style behave. */
function mount(): HTMLElement {
  const el = mountStarRow(document)
  document.body.appendChild(el)
  return el
}

const press = (el: Element | null | undefined): void => {
  expect(el, 'button missing').toBeTruthy()
  ;(el as Element).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
}

beforeEach(() => {
  document.documentElement.lang = 'zh'
  document.body.innerHTML = ''
  for (const style of Array.from(document.head.querySelectorAll('style'))) style.remove()
  window.localStorage.clear()
})

afterEach(() => {
  document.body.innerHTML = ''
  document.documentElement.lang = ''
  window.localStorage.clear()
})

describe('mountStarRow (converged link)', () => {
  it('is a new-tab GitHub link carrying the repo slug and this plugin namespace', () => {
    window.localStorage.setItem(V4_KEY, '1')
    const anchor = mount().querySelector<HTMLAnchorElement>('a.dsh-star-row')
    expect(anchor, 'star row anchor missing').toBeTruthy()
    expect(anchor?.getAttribute('href')).toBe(REPO_URL)
    expect(anchor?.getAttribute('target')).toBe('_blank')
    expect(anchor?.dataset.starNs).toBe(NS)
    expect(anchor?.textContent).toBe('drscrewdriver/dsh-brief-sidebar')
    // Monochrome octicon, coloured by currentColor so both skins work.
    expect(anchor?.querySelector('svg path')?.getAttribute('fill')).toBe('currentColor')
  })

  it('injects its hover style once, however many rows are mounted', () => {
    // Any variant: the row style is variant-independent.
    mount()
    mount()
    expect(document.querySelectorAll('#dsh-star-row-style').length).toBe(1)
  })
})

describe('mountStarRow (S footer)', () => {
  it('renders two lines: version + question + star + confirm, then the issue chip', () => {
    const el = mount()
    expect(el.className).toBe('dsh-star-foot')
    const lines = Array.from(el.querySelectorAll('.dsh-star-foot-line'))
    expect(lines.length).toBe(2)
    expect(el.querySelector('.dsh-star-ver')?.textContent).toBe(`v${pkg.version}`)
    expect(el.querySelector('a.dsh-star-btn')?.getAttribute('href')).toBe(REPO_URL)
    expect(el.querySelectorAll('button.dsh-star-btn.dsh-star-support').length).toBe(1)
    const issue = lines[1]?.querySelector('a.dsh-star-btn')
    expect(issue?.getAttribute('href')).toBe(`${REPO_URL}/issues/new`)
    expect(document.querySelectorAll('#dsh-star-foot-style').length).toBe(1)
  })

  it('follows documentElement.lang, falling back to en', () => {
    const el = mount()
    expect(el.textContent).toContain('觉得好用？')

    document.body.innerHTML = ''
    document.documentElement.lang = 'ja'
    expect(mount().textContent).toContain('お役に立っていますか？')

    document.body.innerHTML = ''
    document.documentElement.lang = 'xx-unknown'
    expect(mount().textContent).toContain('Finding it useful?')
  })

  it('collapses ONLY on the explicit confirm, and writes the v4 key', () => {
    const el = mount()
    // Clicking the star link must not converge the footer (the v2 mis-click bug).
    press(el.querySelector('a.dsh-star-btn'))
    expect(document.querySelector('.dsh-star-foot-collapsed')).toBeNull()
    expect(window.localStorage.getItem(V4_KEY)).toBeNull()

    press(el.querySelector('button.dsh-star-support'))
    expect(window.localStorage.getItem(V4_KEY)).toBe('1')
    expect(document.querySelector('.dsh-star-foot')).toBeNull()
    const collapsed = document.querySelector('.dsh-star-foot-collapsed')
    expect(collapsed).toBeTruthy()
    expect(collapsed?.querySelector('a.dsh-star-row')?.getAttribute('href')).toBe(REPO_URL)
    expect(collapsed?.querySelector('button.dsh-star-support')).toBeNull()
    expect(collapsed?.textContent).toContain('反馈建议 / 提 issue')
  })

  it('renders the converged footer straight away when the key is already set', () => {
    window.localStorage.setItem(V4_KEY, '1')
    const el = mount()
    expect(el.className).toBe('dsh-star-foot-collapsed')
    expect(el.querySelector('.dsh-star-support')).toBeNull()
    expect(el.querySelectorAll('a.dsh-star-btn').length).toBe(1)
  })

  it('clears the three obsolete keys without migrating a value', () => {
    for (const key of LEGACY_KEYS) window.localStorage.setItem(key, '1')
    const el = mount()
    for (const key of LEGACY_KEYS) expect(window.localStorage.getItem(key)).toBeNull()
    // A legacy dismissal must not converge the new prompt.
    expect(window.localStorage.getItem(V4_KEY)).toBeNull()
    expect(el.className).toBe('dsh-star-foot')
  })
})
