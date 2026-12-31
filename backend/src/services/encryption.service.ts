import {
    createCipheriv,
    createDecipheriv,
    randomBytes,
} from 'node:crypto'

const ALGORITHM = 'aes-256-gcm'

function getEncryptionKey(): Buffer {
    const key = process.env.TOKEN_ENCRYPTION_KEY

    if (!key || !/^[0-9a-f]{64}$/i.test(key)) {
        throw new Error(
            'TOKEN_ENCRYPTION_KEY must be a 64-character hexadecimal key.',
        )
    }

    return Buffer.from(key, 'hex')
}

export function encryptToken(token: string): string {
    const iv = randomBytes(12)

    const cipher = createCipheriv(
        ALGORITHM,
        getEncryptionKey(),
        iv,
    )

    const encrypted = Buffer.concat([
        cipher.update(token, 'utf8'),
        cipher.final(),
    ])

    const authTag = cipher.getAuthTag()

    return [
        iv.toString('hex'),
        authTag.toString('hex'),
        encrypted.toString('hex'),
    ].join(':')
}

export function decryptToken(encryptedToken: string): string {
    const [ivHex, authTagHex, encryptedHex] =
        encryptedToken.split(':')

    if (!ivHex || !authTagHex || !encryptedHex) {
        throw new Error('Invalid encrypted token format.')
    }

    const decipher = createDecipheriv(
        ALGORITHM,
        getEncryptionKey(),
        Buffer.from(ivHex, 'hex'),
    )

    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'))

    const decrypted = Buffer.concat([
        decipher.update(Buffer.from(encryptedHex, 'hex')),
        decipher.final(),
    ])

    return decrypted.toString('utf8')
}