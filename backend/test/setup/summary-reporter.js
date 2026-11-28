/* Ghi tóm tắt PASS/FAIL theo từng file test ra JSON để đưa vào báo cáo. */
const fs = require('fs');
const path = require('path');

class SummaryReporter {
  constructor(_globalConfig, options) {
    this.output = path.resolve(process.cwd(), options.output);
  }

  onRunComplete(_contexts, results) {
    const suites = results.testResults.map((s) => ({
      file: path.relative(process.cwd(), s.testFilePath).replace(/\\/g, '/'),
      passed: s.numPassingTests,
      failed: s.numFailingTests,
      todo: s.numTodoTests,
      failures: s.testResults.filter((t) => t.status === 'failed').map((t) => t.fullName),
    }));
    const summary = {
      date: new Date().toISOString(),
      total: results.numTotalTests,
      passed: results.numPassedTests,
      failed: results.numFailedTests,
      todo: results.numTodoTests,
      suites,
    };
    fs.mkdirSync(path.dirname(this.output), { recursive: true });
    fs.writeFileSync(this.output, JSON.stringify(summary, null, 2));
  }
}

module.exports = SummaryReporter;
