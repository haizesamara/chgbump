export type Commit = { hash: string; subject: string; date: string };
export type GroupName = 'Added' | 'Fixed' | 'Changed' | 'Documentation' | 'Tests' | 'Other';
export type Entry = { group: GroupName; text: string; breaking: boolean };

const GROUP_BY_TYPE: Record<string, GroupName> = {
  feat: 'Added',
  fix: 'Fixed',
  perf: 'Changed',
  refactor: 'Changed',
  docs: 'Documentation',
  test: 'Tests',
  chore: 'Other',
  build: 'Other',
  ci: 'Other',
};

export function parseCommitLine(line: string): Commit | null {
  const parts = line.split('\t');
  if (parts.length < 2) return null;
  const hash = parts[0].trim();
  const subject = parts[1].trim();
  const date = (parts[2] ?? '').trim();
  if (!hash || !subject) return null;
  return { hash, subject, date };
}

export function splitSubject(subject: string): { type: string; scope: string; description: string; breaking: boolean } {
  const match = subject.match(/^(\w+)(?:\(([^)]+)\))?(!)?:\s+(.+)$/);
  if (!match) {
    return { type: 'other', scope: '', description: subject.trim(), breaking: false };
  }
  return {
    type: match[1].toLowerCase(),
    scope: match[2] ?? '',
    description: match[4].trim(),
    breaking: Boolean(match[3]),
  };
}

export function toEntry(commit: Commit): Entry {
  const parsed = splitSubject(commit.subject);
  const group = GROUP_BY_TYPE[parsed.type] ?? 'Other';
  const scope = parsed.scope ? '**' + parsed.scope + ':** ' : '';
  const breaking = parsed.breaking || /BREAKING CHANGE/.test(commit.subject) ? ' (breaking)' : '';
  return { group, text: scope + parsed.description + breaking, breaking: breaking.length > 0 };
}

export function groupEntries(commits: Commit[]): Entry[] {
  return commits.map(toEntry).filter((entry) => entry.text.length > 0);
}

export function renderSection(entries: Entry[]): string {
  const order: GroupName[] = ['Added', 'Fixed', 'Changed', 'Documentation', 'Tests', 'Other'];
  const lines: string[] = [];
  for (const group of order) {
    const groupEntries = entries.filter((entry) => entry.group === group);
    if (groupEntries.length === 0) continue;
    lines.push('### ' + group, '');
    for (const entry of groupEntries) {
      lines.push('- ' + entry.text);
    }
    lines.push('');
  }
  return lines.join('\n').trimEnd();
}

export function parseGitLog(output: string): Commit[] {
  const lines = output.split('\n').map((line) => (line.endsWith('\r') ? line.slice(0, -1) : line));
  return lines.map(parseCommitLine).filter((commit): commit is Commit => commit !== null);
}
