import { describe, expect, it } from 'bun:test'
import { resolveConditionalBlocks } from '../src/modules/docker/index.js'

describe('resolveConditionalBlocks', () => {
  it('keeps a block when the flag is true', () => {
    const input = '{{#if hasDrizzle}}\npostgres:\n  image: postgres\n{{/if}}'
    const result = resolveConditionalBlocks(input, { hasDrizzle: true })
    expect(result).toContain('postgres:')
    expect(result).toContain('image: postgres')
  })

  it('removes a block when the flag is false', () => {
    const input = '{{#if hasDrizzle}}\npostgres:\n  image: postgres\n{{/if}}'
    const result = resolveConditionalBlocks(input, { hasDrizzle: false })
    expect(result).not.toContain('postgres:')
    expect(result).not.toContain('image: postgres')
  })

  it('removes the conditional tags themselves even when keeping the content', () => {
    const input = '{{#if hasDrizzle}}\ncontent\n{{/if}}'
    const result = resolveConditionalBlocks(input, { hasDrizzle: true })
    expect(result).not.toContain('{{#if')
    expect(result).not.toContain('{{/if}}')
  })

  it('handles multiple independent blocks — keep one, remove the other', () => {
    const input = [
      '{{#if hasDrizzle}}',
      'postgres: true',
      '{{/if}}',
      '{{#if hasRedis}}',
      'redis: true',
      '{{/if}}',
    ].join('\n')

    const result = resolveConditionalBlocks(input, { hasDrizzle: true, hasRedis: false })
    expect(result).toContain('postgres: true')
    expect(result).not.toContain('redis: true')
  })

  it('handles multiple blocks all enabled', () => {
    const input = [
      '{{#if hasDrizzle}}',
      'postgres: true',
      '{{/if}}',
      '{{#if hasRedis}}',
      'redis: true',
      '{{/if}}',
    ].join('\n')

    const result = resolveConditionalBlocks(input, { hasDrizzle: true, hasRedis: true })
    expect(result).toContain('postgres: true')
    expect(result).toContain('redis: true')
  })

  it('handles multiple blocks all disabled', () => {
    const input = [
      '{{#if hasDrizzle}}',
      'postgres: true',
      '{{/if}}',
      '{{#if hasRedis}}',
      'redis: true',
      '{{/if}}',
    ].join('\n')

    const result = resolveConditionalBlocks(input, { hasDrizzle: false, hasRedis: false })
    expect(result).not.toContain('postgres: true')
    expect(result).not.toContain('redis: true')
  })

  it('collapses three or more consecutive blank lines into two', () => {
    const input = 'a\n\n\n\nb'
    const result = resolveConditionalBlocks(input, {})
    expect(result).not.toMatch(/\n{3,}/)
  })

  it('returns content unchanged when there are no conditional blocks', () => {
    const input = 'version: "3"\nservices:\n  app:\n    image: node'
    const result = resolveConditionalBlocks(input, { hasDrizzle: false })
    expect(result).toBe(input)
  })

  it('handles an empty flags object without errors', () => {
    const input = 'just some content'
    expect(() => resolveConditionalBlocks(input, {})).not.toThrow()
  })

  it('handles multiline content inside the block', () => {
    const input = [
      '{{#if hasDrizzle}}',
      'db:',
      '  image: postgres:16',
      '  environment:',
      '    POSTGRES_PASSWORD: secret',
      '{{/if}}',
    ].join('\n')

    const result = resolveConditionalBlocks(input, { hasDrizzle: true })
    expect(result).toContain('image: postgres:16')
    expect(result).toContain('POSTGRES_PASSWORD: secret')
  })
})
