
import type { Submission } from '../types/submission'

export function isDuplicateSubmission(
    currentSubmission: Submission,
    existingSubmissions: Submission[],
): boolean {
    if (
        currentSubmission.status !== 'ACCEPTED' ||
        !currentSubmission.codeHash ||
        !currentSubmission.destination
    ) {
        return false
    }

    return existingSubmissions.some((existing) => {
        if (
            existing.submissionId === currentSubmission.submissionId ||
            existing.status !== 'ACCEPTED'
        ) {
            return false
        }

        return (
            existing.codeHash === currentSubmission.codeHash &&
            existing.destination?.repository ===
                currentSubmission.destination?.repository &&
            existing.destination?.filePath ===
                currentSubmission.destination?.filePath
        )
    })
}
