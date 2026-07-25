import { readFile, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bumpChangelog } from './changelog.ts';
import { groupEntries, parseGitLog } from './commits.ts';
import type { Commit } from './commits.ts';

const execFileAsync = promisify(execFile);

export type CliOptions = { file: string; since: string; cwd: string; dryRun: boolean };
export type CliDeps = {
  readText: (path: string) => Promise<string>;
  writeText: (path: string, text: string) => Promise<void>;
  gitLog: (since: string, cwd: string) => Promise<string>;
  log: (message: string) => void;
};

export function parseArgs(argv: string[]): CliOptions {
  const args = [...argv];
  let file = '';
  let since = '';
  let cwd = process.cwd();
  let dryRun = false;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--since') {
      since = args[index + 1] ?? '';
      index += 1;
      continue;
    }
    if (arg === '--cwd') {
      cwd = args[index + 1] ?? cwd;
      index += 1;
      continue;
    }
    if (arg === '--dry-run') {
      dryRun = true;
      continue;
    }
    if (arg.startsWith('-')) throw new Error('Unknown option: ' + arg);
    if (file) throw new Error('Unexpected argument: ' + arg);
    file = arg;
  }
  if (!file) throw new Error('Missing changelog file. Usage: chgbump CHANGELOG.md --since v1.2.0');
  if (!since) throw new Error('Missing --since tag.');
  return { file, since, cwd, dryRun };
}

export async function gitLogSince(since: string, cwd: string): Promise<string> {
  const result = await execFileAsync('git', ['log', '--format=%H%x09%s%x09%cs', since + '..HEAD'], {
    cwd,
    maxBuffer: 1024 * 1024,
  });
  return result.stdout;
}

export async function run(argv: string[], deps: Partial<CliDeps> = {}): Promise<number> {
  const io: CliDeps = {
    readText: (path) => readFile(path, 'utf8'),
    writeText: (path, text) => writeFile(path, text, 'utf8'),
    gitLog: gitLogSince,
    log: (message) => console.log(message),
    ...deps,
  };
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    io.log((error as Error).message);
    return 2;
  }
  const path = resolve(options.cwd, options.file);
  try {
    const before = await io.readText(path);
    const raw = await io.gitLog(options.since, options.cwd);
    const commits: Commit[] = parseGitLog(raw);
    const entries = groupEntries(commits);
    if (entries.length === 0) {
      io.log('No conventional commits found since ' + options.since + '.');
      return 0;
    }
    const after = bumpChangelog(before, entries);
    if (options.dryRun) {
      io.log(after);
      return 0;
    }
    await io.writeText(path, after);
    io.log('Updated ' + options.file + ' with ' + entries.length + ' entries since ' + options.since + '.');
    return 0;
  } catch (error) {
    io.log('chgbump: ' + (error as Error).message);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
