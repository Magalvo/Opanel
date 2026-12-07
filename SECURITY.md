# Security policy

## Reporting a vulnerability

Report it privately, through GitHub's private vulnerability reporting: on this repository's
**Security** tab, choose **Report a vulnerability**. Never open a public issue, pull request
or discussion about it.

Please include:

- the version of Symdeck (the account menu shows it) or the commit;
- what an attacker can do, and what they need first (an account, a role, an API token);
- the steps, request or proof of concept that shows it;
- anything you know about a fix.

You will get an answer in the report. Please keep it private until a fixed release is out.

## Supported versions

Only the latest minor release gets fixes. A fix lands on `main` and ships in the next
release; when `main` has changes that are not ready, a security fix ships as a patch of the
latest minor release, from its `release/X.Y` branch.

Before `1.0.0` there are no releases to support: fixes land on `main`.

The rules for versions and releases are canonical doc
[0007](docs/canonical/0007-releases-and-versioning.md).
