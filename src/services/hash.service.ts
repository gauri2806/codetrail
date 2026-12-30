
export async function generateCodeHash(code: string): Promise<string> {
    // Convert the code string into bytes
    const encoder = new TextEncoder()
    const data = encoder.encode(code)

    // Generate SHA-256 digest
    const hashBuffer = await crypto.subtle.digest('SHA-256', data)

    // Convert the digest bytes into hexadecimal
    const hashArray = Array.from(new Uint8Array(hashBuffer))

    const hashHex = hashArray
        .map(byte => byte.toString(16).padStart(2, '0'))
        .join('')

    return hashHex
}
