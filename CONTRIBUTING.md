# Contributing

Thank you for helping. Bug reports, ideas and code are all welcome.

## Reporting a bug or asking for a feature

Open an issue and choose the form that fits. For a bug, say what you did, what you expected and what happened, with
the version of Jurnataru and of the operating system. Leave your clients' names, rates and other real data out of
issues: describe the situation with invented values instead.

A security problem is never reported in an issue: see `SECURITY.md`.

## Before writing code

For anything larger than a small fix, open an issue first and describe what you want to change. It saves you work
on something that may not fit, and lets the change be shaped before it is written.

## Building and testing

See "Building from source" in `README.md`. Before opening a pull request, `npm run typecheck`, `npm run lint` and
`npm test` pass. GitHub Actions runs the same checks on every pull request, and also packages the app for
Windows and checks it with `scripts/smoke-check.mjs`.

## How the code is written

- Everything that touches the database or the file system runs in the Electron main process (`electron/`) and is
  reached from the interface through IPC (`src/utils/api.ts`); the interface never makes network requests of its own.
- Data stays on the user's computer: no accounts, no telemetry, no cloud service.
- The interface is in English only, in plain words: messages say what happened and what to do, not error codes.
- Destructive actions, such as deleting a session, are confirmed first.
- New behaviour comes with tests where it can be tested without Electron: unit tests sit next to the code.
- Follow the style of the surrounding code; comments explain why, not what.
- Commit messages start with a short sentence in the imperative ("Show the total per project"), with more detail
  below when the reason isn't obvious.

## Contributor licence agreement

Before a first pull request can be merged, its author signs the contributor licence agreement in `CLA.md`. A bot
asks for it in the pull request; signing takes one comment and covers all later contributions.

You keep the copyright of what you contribute. The agreement gives the project the right to distribute your
contribution under the GPL and under other licences, so that the project can also offer it under other terms in
future, which helps pay for its development.

## Conduct

Everyone taking part is expected to follow `CODE_OF_CONDUCT.md`.

