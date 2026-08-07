import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, run } from '../src/chgbump.ts';
import { groupEntries, parseGitLog, renderSection, splitSubject, toEntry } from '../src/commits.ts';
import { bumpChangelog, insertEntries } from '../src/changelog.ts';

const SAMPLE = `# Changelog

## [Unreleased]

## [v1.2.0] - 2024-05-01

- Old item
`;

test('parseArgs reads file and since', () => {
  const options = parseArgs(['CHANGELOG.md', '--since', 'v1.2.0']);
  assert.equal(options.file, 'CHANGELOG.md');
  assert.equal(options.since, 'v1.2.0');
  assert.equal(options.dryRun, false);
});

test('parseArgs rejects missing since', () => {
  assert.throws(() => parseArgs(['CHANGELOG.md']), /Missing --since/);
});

test('splitSubject reads scope and breaking marker', () => {
  const parsed = splitSubject('feat(api)!: drop v1 endpoint');
  assert.equal(parsed.type, 'feat');
  assert.equal(parsed.scope, 'api');
  assert.equal(parsed.description, 'drop v1 endpoint');
  assert.equal(parsed.breaking, true);
});

test('toEntry maps conventional types to changelog groups', () => {
  const entry = toEntry({ hash: 'abc', subject: 'fix(logs): avoid duplicate lines', date: '2024-05-02' });
  assert.equal(entry.group, 'Fixed');
  assert.match(entry.text, /avoid duplicate lines/);
});

test('parseGitLog skips malformed lines', () => {
  const commits = parseGitLog('abc\tfeat: add parser\t2024-05-01\nbad line\n');
  assert.equal(commits.length, 1);
  assert.equal(commits[0]?.subject, 'feat: add parser');
});

test('renderSection groups entries in stable order', () => {
  const entries = groupEntries([
    { hash: '1', subject: 'docs: add examples', date: '2024-05-01' },
    { hash: '2', subject: 'feat: add dry run', date: '2024-05-02' },
  ]);
  const section = renderSection(entries);
  assert.match(section, /### Added/);
  assert.match(section, /### Documentation/);
  assert.ok(section.indexOf('### Added') < section.indexOf('### Documentation'));
});

test('bumpChangelog inserts entries under unreleased', () => {
  const updated = bumpChangelog(SAMPLE, groupEntries([{ hash: '1', subject: 'feat: add bump', date: '2024-05-03' }]));
  assert.ok(updated.includes('## [Unreleased]'));
  assert.ok(updated.includes('### Added'));
  assert.ok(updated.includes('- add bump'));
  assert.ok(updated.includes('## [v1.2.0]'));
});

test('bumpChangelog creates unreleased when missing', () => {
  const updated = insertEntries('# Changelog\n\n## [v1.0.0]\n', '### Fixed\n\n- one bug');
  assert.ok(updated.includes('## [Unreleased]'));
});

test('run updates file through injected dependencies', async () => {
  const messages: string[] = [];
  let written = '';
  const code = await run(['CHANGELOG.md', '--since', 'v1.2.0'], {
    readText: async () => SAMPLE,
    writeText: async (_path, text) => { written = text; },
    gitLog: async () => 'abc\tfeat: add bump\t2024-05-03\n',
    log: (message) => messages.push(message),
  });
  assert.equal(code, 0);
  assert.match(written, /add bump/);
  assert.match(messages[0] ?? '', /Updated CHANGELOG.md/);
});

test('run returns two for bad arguments', async () => {
  const messages: string[] = [];
  const code = await run(['CHANGELOG.md'], { log: (message) => messages.push(message) });
  assert.equal(code, 2);
  assert.match(messages[0] ?? '', /Missing --since/);
});
