
import type {
  Submission,
  DestinationSettings,
  SubmissionDestination,
} from '../types/submission'
import type { Repository } from '../types/repository'

export async function getAllSubmissions(): Promise<Submission[]> {
  const data = await chrome.storage.local.get(null)

  return Object.entries(data)
    .filter(([key]) => key.startsWith('submission:'))
    .map(([, value]) => value as Submission)
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
}

export async function getSubmissionById(
  submissionId: string,
): Promise<Submission | undefined> {
  const key = `submission:${submissionId}`
  const result = await chrome.storage.local.get(key)

  return result[key] as Submission | undefined
}

export async function getDestinationConfiguration(): Promise<{
  repositories?: Repository[]
  settings?: DestinationSettings
}> {
  const result = await chrome.storage.local.get([
    'repositories',
    'destinationSettings',
  ])

  return {
    repositories: result.repositories as Repository[] | undefined,
    settings: result.destinationSettings as DestinationSettings | undefined,
  }
}

export async function saveRepositories(
  repositories: Repository[],
): Promise<void> {
  await chrome.storage.local.set({ repositories })
}

export async function saveDestinationSettings(
  settings: DestinationSettings,
): Promise<void> {
  await chrome.storage.local.set({ destinationSettings: settings })
}

export async function saveSubmissionDestination(
  submissionId: string,
  destination: SubmissionDestination,
): Promise<void> {
  const key = `submission:${submissionId}`
  const submission = await getSubmissionById(submissionId)

  if (!submission) {
    throw new Error('Submission not found')
  }

  if (submission.status !== 'ACCEPTED') {
    throw new Error('Only accepted submissions can be synced')
  }

  const updatedSubmission: Submission = {
    ...submission,
    destination,
    syncStatus: 'PENDING',
  }

  await chrome.storage.local.set({
    [key]: updatedSubmission,
  })
}
