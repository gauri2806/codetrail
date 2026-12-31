
console.log('CodeTrail content script loaded!')

// Inject the page interceptor.
const script = document.createElement('script')
script.src = chrome.runtime.getURL('page-interceptor.js')

script.onload = () => {
    script.remove()
}

(document.head || document.documentElement).appendChild(script)

// Problem details extracted from the TakeUForward page.
interface ProblemDetails {
    problemNumber: string
    title: string
    statement: string
    examples: string[]
    constraints: string[]
}

// Extract problem details from the current page.
function extractProblemDetails(): ProblemDetails | null {
    const problemPanel = document.querySelector(
        '[data-tufy-selectable]'
    )

    if (!problemPanel) return null

    // Extract problem number and title.
    const titleElement = problemPanel.querySelector('h1')
    const titleText = titleElement?.innerText.trim() ?? ''

    const titleMatch = titleText.match(/^(\d+)\.\s*(.+)$/)

    if (!titleMatch) return null

    // Extract the main problem statement.
    const statementElement = problemPanel.querySelector(
        ':scope > div > [class*="__richText"]'
    )

    const statement = statementElement?.textContent.trim() ?? ''

    // Extract examples.
    const examples = Array.from(
        problemPanel.querySelectorAll('section')
    )
        .filter(section => {
            const heading = section.querySelector('h3')
                ?.innerText.trim() ?? ''

            return /^Example\s+\d+/i.test(heading)
        })
        .map(section => {
            const heading = section.querySelector('h3')
                ?.innerText.trim() ?? ''

            const content = section.querySelector(
                '[class*="__richText"]'
            )?.textContent.trim() ?? ''

            return `${heading}\n${content}`
        })

    // Extract constraints.
    const constraintsSection = Array.from(
        problemPanel.querySelectorAll('section')
    ).find(section => {
        const heading = section.querySelector('h3')
            ?.innerText.trim() ?? ''

        return /^Constraints:?$/i.test(heading)
    })

    const constraints = constraintsSection
        ? Array.from(
            constraintsSection.querySelectorAll(
                '[class*="__constraintsBox"] li'
            )
        ).map(item => item.textContent?.trim() ?? '')
        : []

    return {
        problemNumber: titleMatch[1],
        title: titleMatch[2],
        statement,
        examples,
        constraints,
    }
}

// Create the floating CodeTrail panel.
function openCodeTrailPanel(submissionId: string) {
    // Remove an existing panel before opening another.
    document.getElementById('codetrail-host')?.remove()

    const host = document.createElement('div')
    host.id = 'codetrail-host'

    const shadow = host.attachShadow({ mode: 'open' })

    const style = document.createElement('style')
    style.textContent = `
        .panel {
            position: fixed;
            right: 24px;
            bottom: 24px;
            width: 400px;
            height: 600px;
            z-index: 2147483647;
            background: #07111d;
            border: 1px solid #26394b;
            border-radius: 14px;
            overflow: hidden;
            box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4);
        }

        .close-button {
            position: absolute;
            top: 8px;
            right: 8px;
            z-index: 2;
            width: 28px;
            height: 28px;
            border: none;
            border-radius: 6px;
            background: #26394b;
            color: white;
            cursor: pointer;
            font-size: 18px;
        }

        iframe {
            width: 100%;
            height: 100%;
            border: none;
            background: #07111d;
        }
    `

    const panel = document.createElement('div')
    panel.className = 'panel'

    const closeButton = document.createElement('button')
    closeButton.className = 'close-button'
    closeButton.textContent = '×'
    closeButton.title = 'Close CodeTrail'

    closeButton.addEventListener('click', () => {
        host.remove()
    })

    const iframe = document.createElement('iframe')
    iframe.src = chrome.runtime.getURL(
        `index.html?mode=panel&submissionId=${encodeURIComponent(submissionId)}`
    )

    panel.appendChild(iframe)
    panel.appendChild(closeButton)

    shadow.appendChild(style)
    shadow.appendChild(panel)

    document.documentElement.appendChild(host)
}

// Listen for messages from the page interceptor.
window.addEventListener('message', (event) => {
    if (event.source !== window) return
    if (event.origin !== window.location.origin) return

    const message = event.data

    if (message?.source !== 'CODETRAIL') return

    if (
        message.type === 'SUBMISSION_CREATED' ||
        message.type === 'SUBMISSION_RESULT'
    ) {
        console.log('CodeTrail detected:', message)

        // Temporary test: inspect extracted problem details.
        if (message.type === 'SUBMISSION_CREATED') {
            console.log(
                'CodeTrail: Extracted problem details:',
                extractProblemDetails()
            )
        }

        const problemDetails =
            message.type === 'SUBMISSION_CREATED'
                ? extractProblemDetails()
                : undefined

        chrome.runtime.sendMessage({
            type: message.type,
            payload: {
                ...message.payload,
                problemDetails,
                problemUrl: window.location.href,
            },
        })
    }
})

// Listen for accepted-submission notifications from background.
chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === 'OPEN_CODETRAIL_PANEL') {
        const submissionId = message.payload?.submissionId

        if (typeof submissionId !== 'string' || !submissionId) return

        openCodeTrailPanel(submissionId)
    }
})
