
/** @jest-environment node */
import { describe, it, expect } from '@jest/globals'
import { generateCodeHash } from './hash.service'

describe('generateCodeHash', () => {
    it('should generate a hash for the given code', async () => {
        const hash = await generateCodeHash('console.log("Hello")')

        expect(hash).toBeDefined()
        expect(typeof hash).toBe('string')
        expect(hash).toHaveLength(64)
    })

    it('should generate the same hash for identical code', async () => {
        const code = 'const sum = (a, b) => a + b'

        const hash1 = await generateCodeHash(code)
        const hash2 = await generateCodeHash(code)

        expect(hash1).toBe(hash2)
    })

    it('should generate different hashes for different code', async () => {
        const hash1 = await generateCodeHash('const a = 10')
        const hash2 = await generateCodeHash('const a = 20')

        expect(hash1).not.toBe(hash2)
    })

    it('should generate a valid hash for empty code', async () => {
        const hash = await generateCodeHash('')

        expect(hash).toHaveLength(64)
    })
})
