# chgbump

A small TypeScript CLI that adds conventional commit titles to the Unreleased section of a changelog. It groups feat, fix, docs, test, and other changes so release notes stay readable.

## Run

```
node --experimental-strip-types src/chgbump.ts CHANGELOG.md --since v1.2.0
```

Use `--dry-run` to print the updated file without writing it. The command reads commits with `git log <tag>..HEAD`, so run it inside the repository you are documenting.

## Test

```
npm test
```
