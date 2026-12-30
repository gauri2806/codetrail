
module.exports = {
    preset: 'ts-jest',

    testEnvironment: 'jsdom',

    roots: ['<rootDir>/src'],

    testMatch: [
        '**/?(*.)+(spec|test).(ts|tsx)',
    ],

    transform: {
        '^.+\\.tsx?$': [
            'ts-jest',
            {
                tsconfig: {
                    target: 'ES2020',
                    module: 'CommonJS',
                    jsx: 'react-jsx',
                    lib: ['ES2020', 'DOM'],
                    esModuleInterop: true,
                },
            },
        ],
    },
    setupFilesAfterEnv: [
        '<rootDir>/src/setupTests.ts',
    ],
}
