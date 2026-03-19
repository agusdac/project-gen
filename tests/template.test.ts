import { describe, expect, it } from 'bun:test'
import { renderTemplate } from '../src/utils/template.js'

describe('renderTemplate', () => {
  it('replaces a single known variable', () => {
    expect(renderTemplate('Hello {{name}}!', { name: 'world' })).toBe('Hello world!')
  })

  it('replaces multiple different variables', () => {
    const result = renderTemplate('Project: {{projectName}}, year: {{year}}', {
      projectName: 'my-app',
      year: '2024',
    })
    expect(result).toBe('Project: my-app, year: 2024')
  })

  it('replaces the same variable multiple times', () => {
    const result = renderTemplate('{{x}} and {{x}}', { x: 'foo' })
    expect(result).toBe('foo and foo')
  })

  it('leaves unknown variables untouched', () => {
    const result = renderTemplate('Hello {{unknown}}!', { name: 'world' })
    expect(result).toBe('Hello {{unknown}}!')
  })

  it('does not strip Vue-style double braces that are not in the variable map', () => {
    const vue = '<p>{{ message }}</p>'
    expect(renderTemplate(vue, {})).toBe(vue)
  })

  it('returns input unchanged when there are no placeholders', () => {
    const plain = 'no placeholders here'
    expect(renderTemplate(plain, { foo: 'bar' })).toBe(plain)
  })

  it('handles empty string input', () => {
    expect(renderTemplate('', { name: 'test' })).toBe('')
  })

  it('handles empty variables map', () => {
    expect(renderTemplate('{{hello}}', {})).toBe('{{hello}}')
  })

  it('replaces variables that contain special regex characters in their values', () => {
    const result = renderTemplate('{{val}}', { val: 'foo$bar' })
    expect(result).toBe('foo$bar')
  })
})
