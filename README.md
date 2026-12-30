# Dana & Joel — wedding site

One page: landing photo → the day → RSVP → travel & stay.
Plain HTML, CSS and JavaScript, hosted free on GitHub Pages. RSVPs go to a Google Sheet through a small Google Apps Script, which also emails a confirmation to whoever sent the reply.

```
index.html          the whole site
css/styles.css      colours, type and layout (from the Wedding Site design system)
js/rsvp.js          the RSVP form: adding people, checks, review, sending, thank-you
js/flowers.js       the side flowers that grow and bloom on scroll
images/hero.jpg     the landing photo
apps-script/Code.gs the RSVP receiver. Copy it into Google Apps Script; GitHub never runs it
```

## 1. Make a wedding Gmail

Create a Google account just for the wedding (e.g. `danaandjoel.wedding@gmail.com`). The sheet, the script and the confirmation emails all live there, so your personal address stays out of it and you can both sign in to check replies.

## 2. Set up the RSVP sheet

1. Signed in as the wedding account, create a Google Sheet called **RSVPs**.
2. **Extensions → Apps Script**. Delete what's there and paste in everything from `apps-script/Code.gs`.
3. Edit the lines under `---- Edit these ----` at the top (date, venue, and later `SITE_URL`). Save.
4. In the function dropdown pick **setup**, then **Run**. Approve the permissions (Google warns that the app is unverified, because it's your own script: **Advanced → Go to … (unsafe)**). A sheet tab called *RSVPs* appears with headings.

## 3. Publish the script and connect the form

1. In Apps Script: **Deploy → New deployment → ⚙ → Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
2. **Deploy** and copy the **Web app URL** (ends in `/exec`).
3. In `js/rsvp.js`, replace `PASTE_YOUR_APPS_SCRIPT_URL_HERE` with that URL.

> Changed the script later? Use **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. That keeps the same URL. "New deployment" makes a new URL, and you'd have to update `rsvp.js` again.

## 4. The landing photo

The landing photo is `images/hero.jpg`: a landscape photo with both faces in the upper part. The text sits along the bottom, so a replacement should be framed the same way. Aim for about 2000px wide and under 500 KB, and remove location data first, because the repo is public. If the faces sit differently, adjust the `69%` (phones) and `50% 10%` (wide screens) positions under `.hero__photo` in `css/styles.css`.

## 5. Publish on GitHub Pages

Keep your personal email out of the public commit history first:

1. On GitHub: **Settings → Emails** → tick **Keep my email addresses private** and **Block command line pushes that expose my email**. Copy the `…@users.noreply.github.com` address shown.
2. In this folder:

```bash
git init
```

```bash
git config user.email "YOUR-ID+YOUR-USERNAME@users.noreply.github.com"
```

```bash
git add . && git commit -m "Wedding site"
```

3. Connect this folder to the GitHub repo [MLR2036/Dana_Joel_Wedding](https://github.com/MLR2036/Dana_Joel_Wedding) and push:

```bash
git branch -M main
```

```bash
git remote add origin https://github.com/MLR2036/Dana_Joel_Wedding.git
```

```bash
git push -u origin main
```

4. Repo **Settings → Pages** → Source: **Deploy from a branch** → `main` / `(root)` → Save. The site appears at **https://mlr2036.github.io/Dana_Joel_Wedding/** within a minute or two.
5. `SITE_URL` in `apps-script/Code.gs` is already set to that address. Copy the updated file into Apps Script and publish a new version (see the note in step 3) so the confirmation emails link to the live site.

Optional: a custom domain such as `danaandjoel.co.uk`. Buy it, then add it under **Settings → Pages → Custom domain** and follow GitHub's DNS steps.

## Test it

Open the live site and send a reply to yourself, once accepting with a child added and once declining. Check that:
- the review step lists everyone correctly,
- one row per person appears in the sheet,
- the confirmation email arrives (check spam the first time),
- after accepting, the page scrolls down to Travel.

Then delete your test rows.

## Using the sheet

- Each person gets their own row. **Reply sent by** shows who replied for them, and **Child's meal** says "Yes" for children who need one.
- **Possible duplicate** is filled in when the same name *and* email reply again. Families sharing one email address are not flagged. Keep the latest reply and delete the earlier one.
- **Email sent** shows whether the confirmation went out. Gmail lets a script send about 100 emails a day, which is plenty here.
- Use **Data → Create a filter** to filter by Attending, Child's meal or Allergies / dietary for the caterers.

## Updating the script

Whenever `apps-script/Code.gs` changes, the copy in Google has to be updated by hand:

1. In Apps Script, replace everything with the new `Code.gs` and save.
2. Run **setup** once. If Google asks for permissions again, approve them: the script now asks for less access, only this one spreadsheet.
3. **Deploy → Manage deployments → ✏️ → Version: New version → Deploy.** The web app URL stays the same.

## Security

The script's web address has to be public, so it treats every reply as untrusted:

- **Formula injection:** answers starting with `=`, `+`, `-` or `@` are stored as plain text, never run as formulas.
- **Email misuse:** confirmations never repeat text the guest typed, only the sender's cleaned first name. Other people are counted, not named. Nobody can use the form to send their own message from your Gmail.
- **Rate limits:** at most 10 people per reply, 4 replies per email address and 40 replies site-wide per hour. Above that, guests are asked to try again later. Confirmations also stop when Gmail's daily quota runs low, and the sheet shows "Not sent".
- **Strict checks:** email addresses and attendance values are checked again in the script. Invisible characters are stripped, and anything oversized is rejected.
- **Least access:** `@OnlyCurrentDoc` limits the script to the RSVP spreadsheet.
- **Honeypot:** a hidden field catches simple bots.

To change the limits, edit the numbers at the top of `Code.gs`. The 10-person limit is also `MAX_PEOPLE` in `js/rsvp.js`; change both.

## Privacy

- The site is set to `noindex`, so search engines won't list it. Share the link with guests directly.
- Allergy details are health information: share the sheet only with whoever needs it, and delete the sheet after the wedding, as the form promises.
- Never commit an export of the sheet to this repo. The `.gitignore` blocks common export files as a safety net.

## Still placeholders

Venue, date, times, order of the day, dress code, parking, taxi companies and numbers, hotels, prices, the `DANAJOEL` booking code, the "Book a room" links and the additional information are all examples. Swap in the real details in `index.html` and at the top of `Code.gs`.
