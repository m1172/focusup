const { transformIgnorePatterns } = require('jest-expo/jest-preset');

module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/__tests__/**/*.test.ts'],
  clearMocks: true,
  setupFiles: ['<rootDir>/jest.setup.js'],
  // jsdom loads parse5 with require(), but patched parse5 (see "overrides" in
  // package.json) and its entities dependency ship only as ES modules.
  transformIgnorePatterns: transformIgnorePatterns.map((pattern) =>
    pattern.replace('/node_modules/(?!(', '/node_modules/(?!(parse5/|entities/|')
  ),
};
