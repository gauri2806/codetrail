
import { isDuplicateSubmission } from './duplicate.service'
import { describe, it, expect } from '@jest/globals'
import type { Submission } from '../types/submission'

describe('isDuplicateSubmission', () => {
    const existingSubmission: Submission = {
        submissionId: 'submission-1',
        code: 'class Solution { return a + b; }',
        codeHash: 'abc123',
        problemId: '37',
        slug: 'two-sum',
        language: 'cpp',
        mode: 'dsa_practice',
        status: 'ACCEPTED',
        destination: {
            repository: 'demo/Commit45-2027',
            folder: 'Day-01',
            fileName: 'two-sum.cpp',
            filePath: 'Day-01/two-sum.cpp',
        },
    }

    it('should return true when accepted code has the same hash and destination', () => {
        const currentSubmission: Submission = {
            ...existingSubmission,
            submissionId: 'submission-2',
        }

        const result = isDuplicateSubmission(
            currentSubmission,
            [existingSubmission],
        )

        expect(result).toBe(true)
    })

    it('should return false when code hashes are different', () => {
        const currentSubmission: Submission = {
            ...existingSubmission,
            submissionId: 'submission-2',
            codeHash: 'xyz789',
        }

        const result = isDuplicateSubmission(
            currentSubmission,
            [existingSubmission],
        )

        expect(result).toBe(false)
    })

    it('should return false when repositories are different', () => {
        const currentSubmission: Submission = {
            ...existingSubmission,
            submissionId: 'submission-2',
            destination: {
                ...existingSubmission.destination!,
                repository: 'demo/DSA-Sheet',
            },
        }

        const result = isDuplicateSubmission(
            currentSubmission,
            [existingSubmission],
        )

        expect(result).toBe(false)
    })

    it('should return false when file paths are different', () => {
        const currentSubmission: Submission = {
            ...existingSubmission,
            submissionId: 'submission-2',
            destination: {
                ...existingSubmission.destination!,
                filePath: 'Day-02/two-sum.cpp',
            },
        }

        const result = isDuplicateSubmission(
            currentSubmission,
            [existingSubmission],
        )

        expect(result).toBe(false)
    })

    it('should return false for rejected submissions', () => {
        const currentSubmission: Submission = {
            ...existingSubmission,
            submissionId: 'submission-2',
            status: 'REJECTED',
        }

        const result = isDuplicateSubmission(
            currentSubmission,
            [existingSubmission],
        )

        expect(result).toBe(false)
    })

    it('should return false when the current submission has no code hash', () => {
        const currentSubmission: Submission = {
            ...existingSubmission,
            submissionId: 'submission-2',
            codeHash: undefined,
        }

        const result = isDuplicateSubmission(
            currentSubmission,
            [existingSubmission],
        )

        expect(result).toBe(false)
    })

    it('should return false when comparing a submission with itself', () => {
        const result = isDuplicateSubmission(
            existingSubmission,
            [existingSubmission],
        )

        expect(result).toBe(false)
    })

    it('should return false when no existing submissions are available', () => {
        const result = isDuplicateSubmission(
            existingSubmission,
            [],
        )

        expect(result).toBe(false)
    })
})
