
console.log('CodeTrail content script loaded!')

// Inject the page interceptor.
const script = document.createElement('script')
script.src = chrome.runtime.getURL('page-interceptor.js')

script.onload = () => {
    script.remove()
}

(document.head || document.documentElement).appendChild(script)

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

        chrome.runtime.sendMessage({
            type: message.type,
            payload: message.payload,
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
