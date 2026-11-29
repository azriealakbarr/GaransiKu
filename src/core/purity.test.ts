import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const dir = fileURLToPath(new URL('.', import.meta.url))
const sources = readdirSync(dir)
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
  .map((f) => ({ file: f, text: readFileSync(join(dir, f), 'utf8') }))

describe('pure core boundary (Requirement 1)', () => {
  it('finds the core modules', () => {
    expect(sources.map((s) => s.file).sort()).toEqual([
      'initial.ts',
      'reducer.ts',
      'selectors.ts',
      'types.ts',
      'verification.ts',
    ])
  })

  it('imports only relative core modules', () => {
    for (const { file, text } of sources) {
      const specs = [...text.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1])
      for (const spec of specs) expect(spec, file).toMatch(/^\.\//)
    }
  })

  it.each([
    ['react', /\breact\b/i],
    ['window', /\bwindow\b/],
    ['document', /\bdocument\b/],
    ['localStorage', /localStorage/],
    ['sessionStorage', /sessionStorage/],
    ['indexedDB', /indexedDB/i],
    ['Date.now', /Date\.now\s*\(/],
    ['new Date()', /new\s+Date\s*\(\s*\)/],
    ['em dash', /\u2014/],
  ])('has no %s', (_name, pattern) => {
    for (const { file, text } of sources) expect(pattern.test(text), file).toBe(false)
  })
})
