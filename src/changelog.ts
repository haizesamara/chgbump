import type { Entry } from './commits.ts';
import { renderSection } from './commits.ts';

const UNRELEASED = '## [Unreleased]';

export function findUnreleasedRange(lines: string[]): { start: number; end: number } | null {
  const start = lines.findIndex((line) => line.trim() === UNRELEASED || line.trim().startsWith('## [Unreleased]'));
  if (start === -1) return null;
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (lines[index].startsWith('## ')) {
      end = index;
      break;
    }
  }
  return { start, end };
}

export function insertEntries(text: string, section: string): string {
  if (!section.trim()) return text;
  const lines = text.split('\n');
  const range = findUnreleasedRange(lines);
  if (!range) {
    const headerIndex = lines.findIndex((line) => line.startsWith('# '));
    const insertAt = headerIndex === -1 ? 0 : headerIndex + 1;
    lines.splice(insertAt, 0, '', UNRELEASED, '', section, '');
    return lines.join('\n').trimEnd() + '\n';
  }
  const existing = lines.slice(range.start + 1, range.end).join('\n').trim();
  const merged = existing ? existing + '\n\n' + section : section;
  lines.splice(range.start, range.end - range.start, UNRELEASED, '', merged, '');
  return lines.join('\n').trimEnd() + '\n';
}

export function bumpChangelog(text: string, entries: Entry[]): string {
  const section = renderSection(entries);
  if (!section) return text;
  return insertEntries(text, section);
}
