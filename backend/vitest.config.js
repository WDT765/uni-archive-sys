// Vitest 配置（后端 Node 环境 + v8 覆盖率）
module.exports = {
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['lcov', 'text'],
      reportsDirectory: 'coverage',
      exclude: ['node_modules/**', 'coverage/**', 'test.js'],
    },
  },
};
