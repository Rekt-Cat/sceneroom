# Set up on another computer

These steps are for macOS. **Windows has its own section at the end** (the secret scanner and the Git hooks need extra
steps there). On Linux the idea is the same as macOS, but the install commands differ.

On every computer, install **gitleaks** (the secret scanner). The commit and push hooks refuse to run without it, because a
skipped scan is not a pass. On macOS: `brew install gitleaks`.

## 1. Install the tools (once per computer)

1. [Homebrew](https://brew.sh) (macOS package installer).
2. `brew install git fnm`
3. [GitHub Desktop](https://desktop.github.com), signed in with the account that owns the repo.
4. Add fnm to your shell: append this line to `~/.zshrc`, then open a new terminal.
   ```
   eval "$(fnm env --use-on-cd --shell zsh)"
   ```

## 2. Get the code

Clone the repository with GitHub Desktop (File → Clone Repository), or:

```
git clone https://github.com/Rekt-Cat/sceneroom.git
cd sceneroom
```

## 3. Install and run

```
fnm install        # installs the Node version in .node-version (24)
corepack enable    # makes `pnpm` use the version pinned in package.json
pnpm install
pnpm dev           # web app at http://localhost:3000
```

`pnpm install` also switches on the git pre-push hook (`.husky/pre-push`, set up by the `prepare` script). Every `git push`, including from GitHub Desktop, then runs the format check, type-check, lint, tests and build first and is blocked if one fails. If a push says `pnpm: command not found`, tell Claude: the hook looks for Homebrew and fnm in the usual macOS places.

## Browser tests (optional)

The browser tests (`apps/web/e2e/`) open the real editor in a Chromium that Playwright downloads itself (about 600 MB). It is kept outside the repo; choose a folder with enough space and use the same one every time:

```
export PLAYWRIGHT_BROWSERS_PATH=<a folder of your choice>   # put this in your shell profile to keep it
cd apps/web && npx playwright install chromium
cd ../.. && pnpm dev                                        # in another terminal, or let the tests start it
pnpm test:e2e
```

Screenshots of what the tests saw are written to `apps/web/test-results/`, and the models they build (a hand, a person) to `apps/web/e2e-output/` (open them with **Open file** on the home screen). Both folders are ignored by git. The pre-push hook does not run these tests (they take minutes); the `e2e` job in GitHub Actions does. After installing any package, restart `pnpm dev`: a running dev server breaks when its packages are re-linked.

## 4. Environment files

Real `.env` files are never committed. When the project needs them, copy the template:

```
cp .env.example .env
```

and fill in the values on each computer.

## Daily routine

- Start work: pull (`git pull` or GitHub Desktop → Fetch/Pull).
- End work: commit, then push.

## Note on Claude Code

Claude Code's personal memory notes are stored per computer and are **not** synced. Everything important is written
into the repo (`CLAUDE.md`, `docs/overview/PLAN.md`, `docs/overview/DECISIONS.md`, `docs/overview/WHAT-WE-USED.md`), so a new session on the
other computer picks up from those files.

## Windows

The hooks in `.husky/` are shell scripts. On Windows they run through the shell that comes with **Git for Windows**, so the
steps below matter. Items marked _not tested_ were not tried on a Windows computer yet; check them when you set one up.

1. Install **Git for Windows** (it includes Git Bash and the `sh` the hooks use), **GitHub Desktop 3.5.5 or newer**
   (older versions do not run hooks the same way), and **Node 24** (the installer from nodejs.org, or fnm).
2. In GitHub Desktop, make sure Git hooks are switched on (Settings, Git, Hooks). _not tested: whether this is on by default._
3. Install **gitleaks** (the secret scanner). The official project offers Homebrew, Docker, Go or a ready-made program;
   for Windows use the ready-made one:
   1. Download `gitleaks_8.30.1_windows_x64.zip` from the
      [gitleaks releases page](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1).
   2. Check the download in PowerShell. The result must be exactly the checksum in the project's published
      `gitleaks_8.30.1_checksums.txt` (for this file: `d29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e`):
      ```
      (Get-FileHash .\gitleaks_8.30.1_windows_x64.zip -Algorithm SHA256).Hash
      ```
   3. Unzip `gitleaks.exe` into a folder of its own (for example `C:\Tools\gitleaks`) and add that folder to your `PATH`
      (Settings, System, About, Advanced system settings, Environment Variables).
   4. Open a new terminal and run `gitleaks version`. It must print `8.30.1`, the same version CI uses.
4. Clone the repository and run `corepack enable` and `pnpm install` as in the steps above. `.gitattributes` keeps the
   hook files on Unix line endings; if a hook fails with `\r: command not found`, run
   `git add --renormalize .` and check that `.gitattributes` is in the repository.
5. Your private-words list goes in `%USERPROFILE%\.config\catkit\private-words.toml` (the hooks read it from `~/.config/catkit/`
   in Git Bash, which is the same folder).
6. Test it: make a branch, add a file containing a fake key such as `ghp_` followed by 36 random letters and digits,
   and try to commit it. The commit must be refused. Then delete the file.

If a hook cannot find `node` or `gitleaks` when you commit from GitHub Desktop, the commit is blocked with a message that
says which one. Desktop's "Commit anyway" skips the hooks, but the secret scan in CI and GitHub's push protection still
catch a leak after the push. _not tested: whether Desktop finds Node and gitleaks through `PATH` on Windows._

There is no sandbox for Claude Code on native Windows, so the deny rules in `.claude/settings.json` are the protection there.
