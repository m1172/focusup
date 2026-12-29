const { transformIgnorePatterns } = require('jest-expo/jest-preset');

module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/__tests__/**/*.test.ts'],
  clearMocks: true,
  // Other sessions keep full copies of the project here. <rootDir> keeps tests working when run inside a copy.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/.claude/worktrees/'],
  modulePathIgnorePatterns: ['<rootDir>/.claude/worktrees/'],
  setupFiles: ['<rootDir>/jest.setup.js'],
  // jsdom loads parse5 with require(), but patched parse5 (see "overrides" in
  // package.json) and its entities dependency ship only as ES modules.
  transformIgnorePatterns: transformIgnorePatterns.map((pattern) =>
    pattern.replace('/node_modules/(?!(', '/node_modules/(?!(parse5/|entities/|')
  ),
};
