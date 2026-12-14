/**
 * The tab glyph. It is drawn by this plugin, so two promises are pinned here:
 * it scales to the host's icon size (never a fixed 16), and every colour comes
 * from a `--dsw-alias-*` token (the skin contract that keeps it legible in both
 * themes). A literal hex colour or a dropped aria-hidden is a real regression.
 */
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { BriefIcon } from '../src/client/BriefIcon'

const markup = (size: number): string => renderToStaticMarkup(BriefIcon(size))

describe('BriefIcon', () => {
  it('paints a 16-viewBox glyph at the exact size the host asked for', () => {
    const html = markup(20)
    expect(html).toContain('width="20"')
    expect(html).toContain('height="20"')
    expect(html).toContain('viewBox="0 0 16 16"')
    expect(html).not.toContain('width="16"')
  })

  it('is decorative: hidden from assistive tech and not focusable', () => {
    const html = markup(16)
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('focusable="false"')
  })

  it('takes every stroke from the alias tokens, never a colour literal', () => {
    const html = markup(16)
    expect(html).toContain('stroke="var(--dsw-alias-label-tertiary)"')
    expect(html).toContain('stroke="var(--dsw-alias-state-success-primary)"')
    expect(html).not.toMatch(/#[0-9a-f]{3,8}/i)
    expect(html).not.toMatch(/rgba?\(/)
  })
})
