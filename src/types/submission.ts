
export type SubmissionStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED'

export type SyncStatus = 'PENDING' | 'SYNCED' | 'FAILED'

export interface SubmissionDestination {
  repository: string
  folder: string
  fileName: string
  filePath: string
}

export interface Submission {
  submissionId: string
  code: string
  codeHash?: string
  problemId: string
  slug: string
  language: string
  mode: string

  status: SubmissionStatus

  totalTestCases?: number
  passedTestCases?: number

  destination?: SubmissionDestination
  syncStatus?: SyncStatus

  createdAt?: number
}

export interface DestinationSettings {
  defaultRepository: string
  defaultFolder: string
}
