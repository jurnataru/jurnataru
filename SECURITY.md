# Security

Jurnataru holds freelancers' working hours, rates and client details, so security problems are taken seriously.

## Reporting a vulnerability

Report it privately, never in a public issue: on the repository's **Security** tab, choose **Report a
vulnerability**. Only the maintainers see the report.

Please include what an attacker could do, the steps to reproduce it, and the version of Jurnataru and of the
operating system. Leave real client data out.

You will get an answer within seven days. Once a fix is released, the report is published as a security advisory,
crediting you unless you prefer otherwise.

## Supported versions

Only the latest release receives security fixes. Installed copies look for updates at startup.

## What is in scope

- how the local database and exported invoices are stored and handled;
- the updater and what it downloads;
- anything that would let a file, an imported value or a page of the help window run code or reach the user's
  files.

Problems in Electron or in the libraries Jurnataru uses belong to those projects; if you are unsure, report it here
and it will be passed on.
