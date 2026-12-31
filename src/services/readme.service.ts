
import type { ProblemDetails } from '../types/submission'

export function generateProblemReadme(
    problem: ProblemDetails,
    problemUrl?: string,
): string {
    const examples = problem.examples
        .map(example => `### ${example.split('\n')[0]}\n\n${example.split('\n').slice(1).join('\n')}`)
        .join('\n\n')

    const constraints = problem.constraints
        .map(constraint => `- ${constraint}`)
        .join('\n')

    return `# ${problem.problemNumber}. ${problem.title}

${problemUrl ? `[View Problem on TakeUForward](${problemUrl})\n` : ''}
## Problem Statement

${problem.statement}

## Examples

${examples || 'No examples available.'}

## Constraints

${constraints || 'No constraints available.'}
`
}
