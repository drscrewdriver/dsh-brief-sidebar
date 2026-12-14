/**
 * The shared group chrome: a counted title and the fold switch.
 *
 * Extracted so the deliverables and recall sections fold a history group the
 * same way. The assertions pin what a reader depends on: an empty group renders
 * NOTHING (a "0" heading asks the reader to explain a heading instead of reading
 * a fact), the switch reports its state through aria-expanded, the chevron turns
 * with it, and one click is one toggle.
 */
import { describe, expect, it } from 'vitest'
import { act, createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createRoot, type Root } from 'react-dom/client'
import { FoldToggle, GroupCaption, GroupHeader } from '../src/client/summary/FoldToggle'

describe('GroupHeader', () => {
  it('renders nothing for an empty group', () => {
    expect(renderToStaticMarkup(createElement(GroupHeader, { text: '' }))).toBe('')
  })

  it('carries the default marker and the already-interpolated text verbatim', () => {
    const html = renderToStaticMarkup(createElement(GroupHeader, { text: '活跃召回 · 2' }))
    expect(html).toContain('data-dsh-brief-sidebar="group-header"')
    expect(html).toContain('活跃召回 · 2')
  })

  it('lets a caller override the marker', () => {
    const html = renderToStaticMarkup(createElement(GroupHeader, { text: 'x', marker: 'group-header-x' }))
    expect(html).toContain('data-dsh-brief-sidebar="group-header-x"')
  })
})

describe('GroupCaption', () => {
  it('pins both the copy and its marker', () => {
    const html = renderToStaticMarkup(createElement(GroupCaption, { text: '另有 3 条', marker: 'cap' }))
    expect(html).toContain('data-dsh-brief-sidebar="cap"')
    expect(html).toContain('另有 3 条')
  })
})

describe('FoldToggle', () => {
  it('reports the fold state and turns the chevron with it', () => {
    const open = renderToStaticMarkup(
      createElement(FoldToggle, { label: '更早改动', open: true, marker: 'fold-x', onToggle: () => {} }),
    )
    expect(open).toContain('aria-expanded="true"')
    expect(open).toContain('rotate(180deg)')
    expect(open).toContain('data-dsh-brief-sidebar="fold-x"')
    expect(open).toContain('更早改动')

    const closed = renderToStaticMarkup(
      createElement(FoldToggle, { label: '更早改动', open: false, marker: 'fold-x', onToggle: () => {} }),
    )
    expect(closed).toContain('aria-expanded="false"')
    expect(closed).toContain('transform:none')
  })

  it('calls onToggle exactly once per click', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root: Root = createRoot(host)
    let calls = 0
    try {
      (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
      await act(async () => {
        root.render(createElement(FoldToggle, { label: 'o', open: false, marker: 'm', onToggle: () => { calls += 1 } }))
      })
      const button = host.querySelector('button')
      expect(button, 'fold button missing').toBeTruthy()
      await act(async () => {
        button?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      })
      expect(calls).toBe(1)
    } finally {
      await act(async () => { root.unmount() })
      host.remove()
    }
  })
})
