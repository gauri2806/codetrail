
export type SubmissionStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED'

export type SyncStatus = 'PENDING' | 'SYNCED' | 'FAILED'

export interface SubmissionDestination {
    repository: string
    folder: string
    problemFolderPath?: string
    fileName: string
    filePath: string
    readmePath?: string
}

export interface ProblemDetails {
    problemNumber: string
    title: string
    statement: string
    examples: string[]
    constraints: string[]
}

export interface Submission {
  submissionId: string
  code: string
  codeHash?: string
  problemId: string
  slug: string
  language: string
  mode: string

  problemDetails?: ProblemDetails
  problemUrl?: string

  status: SubmissionStatus

  totalTestCases?: number
  passedTestCases?: number

  destination?: SubmissionDestination
  syncStatus?: SyncStatus
  githubFileUrl?: string
  githubReadmeUrl?: string

  createdAt?: number
}

export interface DestinationSettings {
  defaultRepository: string
  defaultFolder: string
}
