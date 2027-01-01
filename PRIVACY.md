# Privacy policy

Effective 1 January 2027. This policy covers the Jurnataru desktop application.

**In short:** Jurnataru has no accounts, advertising, analytics or telemetry. Your projects, hours and invoices stay
on your computer, and the project receives none of them.

## What is kept on your computer

In the application's data folder, in an SQLite database that Jurnataru does not encrypt:

- **Projects**: their name, client, the client's details as you wrote them, hourly rate and currency.
- **Sessions**: when each one started and ended, its length and its notes.
- **Settings**: your name, company, tax number and address, the default currency, the tax you apply, and the prefix
  and counter of your invoice numbers.

The same folder holds the files of the web engine the application is built on, the version last opened, and a random
identifier used by the update check (see below). Anyone who can read your user account's files can read all of this.

Invoices and timesheets are exported only when you ask, as files on your computer. Jurnataru sends them to nobody.

## What is sent, and to whom

- **GitHub, for updates.** A few seconds after it starts, Jurnataru looks for a newer version on GitHub and, on
  Windows and Linux, downloads it. GitHub receives your IP address, ordinary request details and a random identifier,
  made on your computer by the update library, that is the same at every check. It contains nothing about you, and
  Jurnataru does not use it. GitHub's own
  [privacy statement](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement) applies.
  The project sees only how many times each file was downloaded, not by whom.
- **Google, for the spelling dictionary, on Linux.** Text fields are checked for spelling on your computer. On Linux,
  Electron, which Jurnataru is built with, can download the dictionary for your language from Google's servers, which
  receive your IP address and the language. What you type is not sent.

Nothing about your projects, clients, hours or invoices is sent.

## Deleting your data

- **Sessions** can be deleted one at a time in the Timesheet. **Projects** can be archived, which keeps them and their
  history.
- **To delete everything**, close Jurnataru and delete its folder:
  - Windows: `%APPDATA%\jurnataru`
  - macOS: `~/Library/Application Support/jurnataru`
  - Linux: `~/.config/jurnataru`

Uninstalling the application does not delete this folder, so that your records are not lost by mistake. Files you
exported stay where you saved them.

## If you write to us

If you open an issue on GitHub or send an email, we receive what you choose to include, and use it only to answer you
and to fix the problem. Issues are public: leave your clients' names, rates and other real data out of them. If you
ask, we delete from our mailbox the emails you sent and our replies to them.

## Changes and contact

Changes to this policy are published in this file, and its history shows every earlier version. If a future version of
Jurnataru handles data differently, this policy will be updated before that version is released.

Questions: jurnataru@protonmail.com.
