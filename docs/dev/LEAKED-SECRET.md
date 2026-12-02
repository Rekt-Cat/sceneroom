# A secret was leaked or may have been

Use this when a key, token, password or private key reached a place it should not be: a commit, a pull request, a log,
a screenshot, a chat. **Rotating the secret comes first. Cleaning up the history comes second, and often is not needed.**
Deleting a commit does not help: clones, forks and caches may already have it.

Never write the secret value in a chat, an issue, a commit message or this repository while following these steps.

## 1. Stop the damage (do this first)

1. **Rotate or revoke it at the provider.** Make a new value and cancel the old one:

   | Secret                                    | Where                                                                              |
   | ----------------------------------------- | ---------------------------------------------------------------------------------- |
   | Database password (Neon)                  | Neon dashboard, the project's roles: reset the password                            |
   | Vercel token or environment value         | Vercel dashboard, Settings: delete the token, change the value                     |
   | Render value                              | Render dashboard, Environment: change the value                                    |
   | Backblaze B2 application key              | B2 dashboard, App Keys: delete the key, make a new one                             |
   | GitHub token or OAuth client secret       | GitHub, Settings, Developer settings: revoke or regenerate                         |
   | `COLLAB_SECRET` (signs the collab tokens) | Choose a new value in Render and Vercel together; every signed token stops working |

2. **Put the new value where it belongs:** the host's secret store and your local `.env` file (git-ignored). Redeploy the
   web app and the collab server so they use it.
3. **Check for use of the old value:** the provider's logs, usage and billing from the time of the leak until now.
4. **If GitHub raised a secret scanning alert,** close it as "revoked" after step 1.

## 2. Clean up (only after step 1)

- **Not pushed yet:** change the commit (`git commit --amend`, or `git reset --soft HEAD~1` and commit again without it).
- **Already pushed:** the value is now useless (rotated), so a history rewrite is optional. If you still want it gone,
  `git filter-repo` rewrites history and needs a force push: ask Claude first, allow a force push in the `main` rule for that
  moment only, and expect GitHub Support to be needed to drop cached views and pull request references.
- **Found in a screenshot or log:** delete the file or comment, and treat the value as leaked (step 1).

## 3. Make sure it cannot happen again

- Add a rule to `.gitleaks.toml` if the scanner missed it, with a test case built at run time (never a real value).
- Write the cause in `docs/dev/OPEN-RISKS.local.md` while it is unfixed; once fixed, a short note in `docs/overview/DECISIONS.md`
  without the value or the exploit details.
