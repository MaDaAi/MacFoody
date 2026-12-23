<p align="center">
  <img src="public/icon.svg" width="96" alt="MacFoody logo" />
</p>

<h1 align="center">MacFoody</h1>

<p align="center">
  Campus menus, search and meal-plan tracking for McMaster students.<br />
  <a href="https://macfoody.vercel.app"><strong>Open the live site</strong></a>
</p>

## New computer? Do this once

Open a terminal. Copy one box, paste it with **Ctrl+Shift+V**, press **Enter**, and wait for it to finish before the next one.

**1. Install the tools** (this is for CachyOS). Type your computer password if it asks; you won't see it as you type. If it asks a yes/no question, answer yes.

```bash
sudo pacman -Syu --needed git github-cli nodejs-lts-krypton npm
```

**2. Sign in to GitHub.** It shows a code, then opens your browser. Type the code there.

```bash
gh auth login --hostname github.com --git-protocol https --web
```

**3. Download the app**

```bash
gh repo clone MaDaAi/MacFoody
```

**4. Go into its folder**

```bash
cd MacFoody
```

**5. Set everything up**

```bash
bash setup.sh
```

When it says **All set**, you're done. You never have to do this part again on that computer.

## Every day

Open a terminal and go to the folder first:

```bash
cd ~/MacFoody
```

| I want to... | Type this |
| --- | --- |
| **Open the app** | `bash start.sh` |
| **Stop the app** | Press **Ctrl+C** in the terminal |
| **Save my changes and update the live site** | `bash save.sh "what I changed"` |

`start.sh` gets the newest version for you. `save.sh` checks for mistakes first and asks before anything goes live.

**Switching computers?** Run `save.sh` on the one you're leaving and `start.sh` on the other one.

## Something went wrong?

| Problem | Do this |
| --- | --- |
| "No such file or directory" | You're in the wrong folder. Run `cd ~/MacFoody` and try again. |
| "Port 3000 is in use" | The app is already open in another terminal. Use that one, or press **Ctrl+C** there. |
| The sign-in page says accounts aren't connected | Normal on your own computer. Sign-in works on the live site. |
| Menus are old | Normal while McMaster's menu site only works on campus. |
| Anything else | Run `bash setup.sh` again. It's safe to repeat. |

**Don't use GitHub's "Download ZIP" button.** A ZIP can't get updates or save your changes.

**On Windows:** use the **Git Bash** app as your terminal. For step 1, install [Git](https://git-scm.com/downloads), [GitHub CLI](https://cli.github.com) and [Node.js LTS](https://nodejs.org) instead.

## More

How it works, features and data sources: [docs/OVERVIEW.md](docs/OVERVIEW.md)

MacFoody is an independent student project. It is **not affiliated with, endorsed by or operated by McMaster University**. The code is under the [MIT License](LICENSE); the menu data is not, and remains the property of McMaster University.
