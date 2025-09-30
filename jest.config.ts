export default {
    preset: 'ts-jest/presets/default-esm', // This enables ESM with ts-jest
    testEnvironment: 'node',
    extensionsToTreatAsEsm: ['.ts'],
    moduleNameMapper: {
        '^(\\.{1,2}/.*)\\.js$': '$1',
    },
};