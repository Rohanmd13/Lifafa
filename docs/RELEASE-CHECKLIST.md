# Release checklist: merging a branch into `main`

Written for `ui-polish` (merged as `7e125b4`, phone checks passed 2026-12-26). `final-fixes` followed (merged as
`ef62eac`). Then came two small pushes straight to `main`: the X link on the home page (`310fb0f`), and the same link in
the footer (the newest release). Its rollback target is `310fb0f`.

Testnet only. The contract is not touched by this release. Commands are for Windows PowerShell.
Every push to `main` goes live at https://lifafa-orcin.vercel.app.

## Before the merge

- [ ] The last commit on `ui-polish` has a green Vercel check on GitHub.
- [ ] On the preview, with real wallets: create a small lifafa, claim it from a second wallet, and (after it closes) Take back.
- [ ] In Vercel: project → **Analytics** → **Enable** (visit counts; without it only one harmless console line shows).
- [ ] Merge with a **merge commit**, so one command can undo it (not "Squash", not "Rebase"):

```powershell
cd C:\dev\lifafa
git switch main
git pull
git merge --no-ff ui-polish -m "Merge ui-polish: polish and safety"
git push
git rev-parse --short=7 HEAD   # write this down: the MERGE COMMIT
```

- [ ] **Push nothing else to `main` until the checks below pass.** On Vercel's free (Hobby) plan, Instant Rollback
  only reaches the deployment just before the live one. One more push and the old site is out of reach.

## (a) Right after the merge

### 1. The new build is live (wait 1–2 minutes)

```powershell
$site = "https://lifafa-orcin.vercel.app"
$js = [regex]::Match((curl.exe -s "$site/"), 'assets/index-[^"]+\.js').Value
$hash = git -C C:\dev\lifafa rev-parse --short=7 main
if ((curl.exe -s "$site/$js" | Out-String).Contains($hash)) { "LIVE: $hash" } else { "NOT live yet: $hash" }
```

- [ ] Says `LIVE:` with the merge commit. (On a phone: open `/l/11?debug=1` and read `Build:`.)

### 2. Headers

```powershell
curl.exe -I "$site/"
curl.exe -I "$site/l/11/diwali"
curl.exe -I "$site/og/diwali-2.png"
```

- [ ] All three say `200`.
- [ ] All three show `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin` and `Permissions-Policy`.
- [ ] `Permissions-Policy` contains `publickey-credentials-get=(self)` and `publickey-credentials-create=(self)`.
- [ ] The picture says `Content-Type: image/png` and `Content-Length` is under 300000.

### 3. Preview tags (`-I` shows only headers, so read the page too)

```powershell
foreach ($p in "/l/11/diwali", "/l/11?cover=diwali", "/l/11") { $p; curl.exe -s "$site$p" | Select-String 'og:(title|image)"' }
```

- [ ] The first two show `Happy Diwali!` and `https://lifafa-orcin.vercel.app/og/diwali-2.png`. The last shows `classic-2.png`.
- [ ] The picture address is exactly `lifafa-orcin.vercel.app`, not another vercel.app address.

### 4. On phones, with a NEW lifafa (create page → cover + greeting → check the summary → share)

- [ ] **Home page** on a laptop and a phone: "Send a lifafa" leads to the form, and the preview follows what you type.
- [ ] **WhatsApp:** paste the new link in a chat. The cover picture shows. Use a link never sent before: WhatsApp
  remembers old previews. The greeting is not in the preview (expected).
- [ ] **Telegram:** the same.
- [ ] **Passkey claim, Android:** open the link from WhatsApp, claim with fingerprint, see "received".
- [ ] **Passkey claim, iPhone:** open from Telegram, get the "open in Safari" note, claim in Safari with Face ID.
- [ ] **An older fingerprint wallet** still opens with "I already have a Lifafa wallet".
- [ ] **Open in Chrome (Android, if the button shows):** the greeting is still on the page in Chrome.
- [ ] **Wallet app claim:** connect, sign, "You got … USDC".
- [ ] **An old link** (`/l/11?cover=diwali`) still opens.
- [ ] Add the new lifafa and transaction hashes to `EVIDENCE.md` (this is a push to `main`: do it last).

**Roll back if** the site does not open, a claim or create fails for a reason that is not the wallet, a passkey
prompt no longer appears in Safari or Chrome, or the console shows "Content Security Policy" errors.

## (b) Rollback

Lifafas and money are in the contract, so a rollback cannot lose them.

### Step 1: Vercel Instant Rollback (seconds)

1. Open https://vercel.com/rohan-507f/lifafa and find the **Production Deployment** tile.
2. Click **Instant Rollback**.
3. Choose the last good deployment, **Continue**, then **Confirm Rollback**:
   - `310fb0f` is the one live just before the footer's X link: https://vercel.com/rohan-507f/lifafa/DjidGjZucALcSZj2PeVPQg2hYLmN
   - `ef62eac` is the one live just before the home page's X link: https://vercel.com/rohan-507f/lifafa/E14qFvJKYUwecF2JHRPW2UgWKC8z
   - `7e125b4` is the one live just before `final-fixes`: https://vercel.com/rohan-507f/lifafa/5bp8UzKuyi5SvwCJXHHvBQg2FoPr
   - `a83c999` is the older design, before `ui-polish`: https://vercel.com/rohan-507f/lifafa/Gb29boXTiKLPVWsXsAiK6D5NDP28
   - `dd28cb2` is the same app (only `EVIDENCE.md` differs): https://vercel.com/rohan-507f/lifafa/BLadtGUzTfTEya9dayjqLtjfdMXj
   - The Hobby plan offers only the previous deployment, so expect `310fb0f`. Choosing an older one needs Pro.
4. Check it with `/l/11?debug=1` → `Build: 310fb0f`.

After this, Vercel **stops putting new pushes live** until step 3 below.

### Step 2: undo the merge in git

The X link pushes were not merges. To undo only one of them, find it with `git log --oneline -5` and use
`git revert --no-edit COMMIT_HASH` (no `-m 1`), then test and push as below.

```powershell
cd C:\dev\lifafa
git switch main
git pull
git log --merges --oneline -3                 # find the MERGE COMMIT
git revert -m 1 --no-edit MERGE_COMMIT_HASH   # -m 1 = keep main as it was before the merge
cd web; npm ci; npm run bindings:build; npm test; cd ..
git push
```

### Step 3: turn normal deploys back on

On the Vercel project page: **Manage** (on the production tile) → choose the deployment of the revert commit →
**Confirm**. New pushes to `main` go live again. Then run check (a) 1 once more.

### Step 4: links made while the new version was live

Only if you go back to `a83c999` or older. (`310fb0f`, `ef62eac` and `7e125b4` know all of today's links, so skip this step.)
That old version does **not** know links like `/l/12/diwali` (they show 404). Send the group the old form instead:

| New link | Works on the old version |
|---|---|
| `/l/12/diwali#g=Happy%20Diwali` | `/l/12?cover=diwali` |
| `/l/12` | `/l/12` (no change) |

The greeting does not show on the old version. The sender takes money back from the same `/l/12` page.

### Trying again later

Git thinks `ui-polish` is already merged. So first undo the revert, then add the fix:

```powershell
git switch ui-polish
git merge main
git revert --no-edit REVERT_COMMIT_HASH
```
