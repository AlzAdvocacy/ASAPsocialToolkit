# ASAP Act Daily Action Toolkit

A daily toolkit for advocates in the ASAP Act year-end push. It combines two
earlier tools:

- From the **ASAP Act Daily Action Checklist** (ASAPfinalpush): the countdown
  header, the daily reminder, and the Your Impact section with its tally,
  streak and badges.
- From the **AIM Social Post Library** (ASAPsocials): the ZIP code lookup, the
  posts that tag an advocate's own representative, and the step-by-step
  directions for X, Facebook, LinkedIn, Instagram and Bluesky.

Posting on social media is the first action on the page. The posts are shown
as a gallery that turns from one post to the next, in place of the library's
grid of cards. Calling, writing and inviting friends follow as "More Ways to
Act Today".

The page is plain HTML, CSS and JavaScript with no build step, so GitHub Pages
can host it as is.

## Before You Share It

Nothing here has been reviewed by anyone but the builder. Check these first.

1. **Decide whether this replaces the two earlier tools or sits beside them.**
   All three would be live at once otherwise, and each keeps its own tally.
   See "How This Differs From the Two Earlier Tools" below.
2. **Confirm the action links** in `js/config.js`. None of them could be
   opened from where this tool was built.
   - `callUrl` is `https://alz-action.quorum.us/CallASAP/`, supplied by staff.
   - `letterUrl` is `https://alz-action.quorum.us/campaign/ASAP/`, supplied by
     staff.
   - `reportUrl` is the action report form in the AIM advocate portal,
     supplied by staff. The hint under the button says the advocate may be
     asked to sign in, which is an assumption worth checking.
   - `findMembersUrl` and `findYourRepUrl` point at congress.gov and house.gov.
   - **The leaders' accounts** tagged in the posts were checked by web search,
     not on their official websites. See "The Ask Changes With Who Is Being
     Asked".
3. **Send the words for review.** The post copy and graphics in
   `data/posts.json` are the same November 2026 drafts the Social Post Library
   uses, and they were still marked as drafts there. Everything else an
   advocate reads is in `js/content.js`. The invitation email was adapted from
   approved call sprint copy, and 1 sentence in it was changed here to mention
   the posts. All 3 invitations also carry a new sentence counting the days
   left.
4. **Turn on GitHub Pages** (next section), then open the page on a phone and a
   computer and click through one full day.

## Put It Online With GitHub Pages

1. In the repository on GitHub, open **Settings**, then **Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Choose the **main** branch and the **/ (root)** folder, then **Save**.
4. After a minute or two the page is live at
   `https://alzadvocacy.github.io/ASAPsocialToolkit/`.

Every change pushed to `main` goes live on its own a minute or two later.

If the page ends up at a different address, update the `og:image` line near the
top of `index.html` so link previews in texts and social posts keep their
picture.

## What an Advocate Sees

| Part of the page | What it does |
| --- | --- |
| Countdown | Days, hours, minutes and seconds until the end of the day December 11, Eastern time. |
| Today's Checklist | The day's actions with a progress ring. |
| Post on Social Media | The first action. A ZIP code lookup and the post gallery, described below. |
| More Ways to Act Today | Call Your Members of Congress, Send a Letter, Ask 3 Friends to Join You, and one Extra Credit action that changes every day. Finishing one folds it up and opens the next. |
| Get a Daily Reminder | A calendar reminder that repeats every day through December 11. It sits above Your Impact, and goes away once the advocate adds the reminder. |
| Your Impact | The running total, a count by type, the streak, a row of the 10 days, and the badges earned so far. |
| Share My Impact | A picture with the advocate's total that they can save or post. |

After the deadline the actions and the reminder go away. The page thanks the
advocate and keeps showing their totals.

### Badges

Badges stay out of sight until they are earned. An advocate does not see a
list of locked badges or how close they are to the next one. When a badge is
unlocked, a card pops up at the top of the screen with its name and what
earned it, and the badge joins the list in Your Impact. The card closes by
itself after 8 seconds. When the badge is earned inside a pop-up (the I Posted
It! thank-you, or the You Finished Today's Checklist! pop-up), it is shown
there instead.

### Posting, Step by Step

1. **The advocate enters a ZIP code.** Their representative appears as soon as
   the fifth digit is typed and is tagged in every post. The ZIP code is
   remembered for next time.
2. **They pick a post from the gallery.** One post shows at a time, with its
   graphic, its wording and the tag already filled in. A strip of small
   pictures under it shows every post, so they can jump straight to one.
3. **They click Share This Post.** A pop-up opens with the post on one side and
   numbered directions on the other, for whichever platform they choose.
4. **They click I Posted It!** The post is checked off on today's list and
   added to their tally, with confetti.
5. **They click Report Your Post.** The button opens the action report form
   in the AIM advocate portal in a new tab. It is on the thank-you screen, and
   it stays in the post section from the advocate's first post onward.

### How the Gallery Behaves

- **It turns by itself** every 8 seconds, set by `galleryAutoplaySeconds` in
  `js/config.js` (0 switches this off).
- **It stops for the advocate.** It holds still while the pointer or the
  keyboard focus is on it and while any pop-up is open. Once the advocate uses
  an arrow, a small picture or a swipe, it stops for the rest of the visit. A
  Pause button is always there, and Play starts it again.
- **It never moves for advocates whose device asks for reduced motion.**
- **Arrow keys and swipes work.** Left and right arrow keys turn the gallery
  from any of its buttons, and so does a sideways swipe on a touch screen.
- **Every post takes the same room on a phone,** so the page does not jump as
  the posts change.

### The Order of the Posts

The order of the posts in `posts.json` does not decide the order in the
gallery.

- **Committee posts come first** for advocates whose representative sits on
  House Energy & Commerce or House Ways & Means, because they carry the ask
  written for that representative.
- **Everything else is shuffled once per visit,** so the same few posts are not
  the ones everybody picks.
- **One "Share your story" post is always among the first 3** (or right behind
  the committee posts). The category and the number are `featuredCategory` and
  `featuredSlots` in `js/config.js`.
- **Posts the advocate has already shared go to the back,** so each visit opens
  on a post they have not used. Shared posts carry a check mark in the strip.
- **When a ZIP code is entered,** any posts written for that representative
  (committee asks, the thank-you for cosponsors) join the gallery, and the
  gallery turns to the first of them.

## How This Differs From the Two Earlier Tools

Choices made while combining them. Each is easy to change.

| Choice | What was done | Why, and the trade-off |
| --- | --- | --- |
| The rest of the checklist | Call, letter, invite friends and Extra Credit are kept, after the post. | "The #1 action" implies others follow, and several badges need calls, letters and invitations. To drop one, set `callUrl` or `letterUrl` to `''`. |
| Today's Talking Point and What the ASAP Act Does | Left out. | They were not on the list of parts to bring over. The words are still in ASAPfinalpush if they are wanted back. |
| The shared share counter | Left out. The post chips ("Shared 12 times") are gone. | It needs a server or a Google Sheet, neither of which is set up, and on GitHub Pages it only ever showed each advocate their own shares. The advocate's own tally takes its place. This means there is still no total across advocates. |
| Every post counts | A second or third post in a day (another post, or the same post on another platform) each add 1 to the tally. The checklist still counts posting once a day. | Rewards advocates who post more than once. It also means totals grow faster here than in the Daily Action Checklist, so the two tools' numbers are not comparable. |
| A new badge | "5 Posts" joins the 11 badges from the checklist. | Matches "10 Calls". |
| Hidden badges | Badges are not shown until they are earned, then pop up and are listed. The checklist showed all of them, locked, with progress. | A surprise when one lands, and a shorter Your Impact. The trade-off is that advocates can no longer see what to aim for. |
| The reminder | It sits above Your Impact, and its panel goes away once the advocate adds the reminder. | The reminder is seen first, and stops asking once it is done. |
| The calls are named | Once a ZIP code is entered, the call check-offs show the advocate's own members' names, and D.C. and the territories get 1 call without having to say so. | Uses the lookup the page already has. The names are shown only; the Quorum call page still places the calls. |
| Emoji | None. Confetti is colored paper and the icons are line drawings, as in the checklist. | The Social Post Library used emoji as an exception to the design system. One style was needed. |
| Filters | The category filter buttons are gone. | With 1 post on show at a time, the strip of small pictures does that job. |
| Saved records | This tool saves its own tally, ZIP code and list of shared posts. It does not read what the other two tools saved. | Keeps the tools from changing each other's numbers. An advocate who started on the checklist starts at 0 here. |

## What Each Platform Allows

No social platform gives websites full control, so the tool does as much as each
one permits and writes the directions around the rest.

| | Post text | Tags | Image |
| --- | --- | --- | --- |
| **X** | Click to post: opens X with the post written | Real @handles, tagged automatically | Copied to the clipboard to paste in (computer), or saved to the phone |
| **LinkedIn** | Click to post: opens LinkedIn with the post written | Member names are filled in; the advocate turns each into a tag | Copied to the clipboard to paste in (computer), or saved to the phone |
| **Facebook** | Copied to the clipboard to paste | Member names are filled in; the advocate turns each into a tag, guided to the official Page | Download button |
| **Instagram** | Caption copied to the clipboard to paste | Real @handles, tagged automatically | Download button |
| **Bluesky** | Click to post: opens Bluesky with the post written | Member names are filled in; the advocate turns each into a tag | Copied to the clipboard to paste in (computer), or saved to the phone |

- **Facebook, LinkedIn and Bluesky tags cannot be pre-made.** These platforms
  only create a tag when the person picks the account from the platform's own
  list while typing.
- **Bluesky and LinkedIn accounts are not on file.** The post carries the
  member's name and the directions tell the advocate what to do if no account
  comes up. Bluesky posts are limited to 300 characters, so a post with a
  shorter X version uses that version on Bluesky too.
- **LinkedIn's click-to-post link is not documented by LinkedIn.** It works
  today, but LinkedIn could change it without notice. A Copy Post Text backup
  is always one click away under Need a Hand?.
- **No platform lets a website attach an image.** On a computer the tool copies
  the image so it can be pasted straight into X, LinkedIn or Bluesky. A
  download button is always offered.

## Limits Worth Knowing

- **The tally is self-reported.** A check mark means the advocate clicked a
  button. The page cannot tell whether a post, a call or a letter happened.
  The I Posted It! button switches on only after the advocate starts the
  steps, and each post counts once per platform per day, but someone
  determined can still run up their own number. Use Quorum for real counts
  of calls and letters, and the portal's action reports for posts.
- **The tally lives in one browser.** It is saved on the advocate's own device.
  It does not follow them from a phone to a computer, it is lost if they clear
  their browser data, and private browsing does not keep it. Nobody at the
  Association can see it, and there is no total across advocates.
- **Reporting a post is a separate step the advocate has to take.** Report
  Your Post only opens the portal's form. This page does not send the post, the
  platform or anything else to the portal, and it cannot tell whether a report
  was filed. Expect fewer reports than check-offs.
- **The posts tag House members only right now.** The page shows the advocate's
  representative and says "your representative" throughout. If a post is later
  set to tag senators, the page lists them and adjusts its wording on its own.
- **About 1 in 5 ZIP codes (7,299 of 33,774) cover more than one district.**
  Those advocates choose their representative from a short list, with a link
  to house.gov if they are unsure. An exact match would need a street address
  lookup, which this tool does not do.
- **ZIP codes that are only used for PO boxes may not be found.** Those
  advocates can choose their state and representative instead.
- **Not every member has every account on file.** At the last data build, 526
  of 539 members had an X handle, 513 had Facebook and 432 had Instagram. When
  a handle is missing, the member's name is used as plain text and the
  directions say so. The handles were cross-checked against Quorum on November
  30, 2026, not against the platforms themselves, and nobody has opened each
  account to confirm it is live.
- **The cosponsor list is dated November 30, 2026.** Update `data/campaign.json`
  when a member signs on. Until then that member's constituents do not see the
  thank-you post.
- **The reminder is a calendar event, not a notification from the page.** The
  advocate has to save it to their calendar. The page cannot send texts, emails
  or push notifications.
- **The reminder panel goes away on the click, not on the save.** It
  disappears as soon as the advocate clicks either calendar button. The page
  cannot tell whether they went on to save the event. A small Set Up the Daily
  Reminder Again link under the list of actions brings the panel back, and so
  does the Set My Reminder button in the first day's Extra Credit.
- **A new Congress starts in January 2027.** The member and ZIP code data will
  need a rebuild after members are sworn in.
- **The brand typeface is not in the repository.** The page uses Arial until
  the Houschka Alt Pro files are added. See `assets/fonts/README.md`.

## Add or Change Posts

Edit `data/posts.json`. Each post looks like this:

```json
{
  "id": "spring-ask",
  "category": "Take action",
  "title": "Ask your members to act",
  "text": "Families in my community are counting on Congress. {{members}}, please support this bill. #ENDALZ",
  "textByPlatform": { "x": "Optional shorter wording for X. {{members}} #ENDALZ" },
  "targets": "house",
  "image": "assets/posts/spring-ask.png",
  "thumb": "assets/posts/thumbs/spring-ask.jpg",
  "imageAlt": "Short description of the graphic"
}
```

- `{{members}}` is where tags go. It becomes @handles on X and Instagram, and
  names on Facebook, LinkedIn and Bluesky.
- `targets` is `"all"`, `"senate"` or `"house"`.
- `id` must be unique and should never change after launch, because each
  advocate's record of the posts they have shared is stored under it.
- `image` is optional. A square 1080 x 1080 PNG works on every platform. A
  post with no image asks the advocate to add a photo of their own.
- `thumb` is optional. It is a small copy of the graphic (about 200 x 200) for
  the strip under the gallery. Without it the full graphic is used there, which
  works but loads more slowly on a phone.
- **On X, do not start a post with `{{members}}`.** A post that begins with a
  tag is treated like a reply and reaches fewer people.
- Keep X posts short. The pop-up shows a running count and warns when a post
  is too long, and `npm test` fails if any post goes over on X or Bluesky.

### Posts That Only Some Advocates See

| In `posts.json` | Who sees the post |
| --- | --- |
| `"audience": { "cosponsor": true }` | Advocates whose representative sponsors or cosponsors the ASAP Act |
| `"audience": { "committee": true }` | Advocates whose representative sits on House Energy & Commerce or House Ways & Means (not the Chairs or Ranking Members) |
| Both together | Advocates whose representative is on one of those committees and cosponsors |

In a committee post, `{{committee}}` becomes the name of the representative's
committee, and `{{leader}}` becomes that committee's Chair (for a Republican
representative) or Ranking Member (for a Democratic one), tagged like any
other member.

### The Ask Changes With Who Is Being Asked

The posts for everyone carry two wordings of the ask, written `{{ask:A|B}}`.
Wording B names the House leader that representative is asked to urge:

| The advocate's representative is | The post asks them to |
| --- | --- |
| The Speaker, the House Democratic Leader, or a Chair or Ranking Member of Energy & Commerce or Ways & Means | Wording A: include the ASAP Act in the year-end package |
| A Republican on Energy & Commerce or Ways & Means | Wording B: urge that committee's Chair, as in "please urge Chair @RepGuthrie to include" |
| A Democrat on Energy & Commerce or Ways & Means | Wording B: urge that committee's Ranking Member, as in "please urge Ranking Member @FrankPallone to include" |
| A Republican who is not on either committee | Wording B: urge the Speaker, as in "please urge @SpeakerJohnson to include" |
| A Democrat who is not on either committee | Wording B: urge the Minority Leader, as in "please urge Minority Leader @RepJeffries to include" |
| Not known yet (no ZIP code) | Wording B, with [House leadership] where the leader will go |

In `posts.json`, wording B holds `{{houseleader}}` where the leader goes. The
Speaker and the Minority Leader are set under `urge` in
`data/campaign.json`, each committee's Chair and Ranking Member are listed
with the committee, and the 6 leaders who are asked directly are listed under
`leaders`.

How the leader is written:

- **X and Instagram** tag the leader. The role is written before the tag
  unless the account name already says it, so it is "@SpeakerJohnson" and
  "Chair @RepGuthrie".
- **Facebook, LinkedIn and Bluesky** write the name with the role, "Speaker
  Mike Johnson", and the directions walk the advocate through tagging him,
  the same way they do for the advocate's own representative.
- **Room is made for the tag.** Naming a leader adds up to 20 characters.
  When that would push a post over the X or Bluesky limit, the role is dropped
  and the tag kept ("please urge @RepJeffries to"). If it still does not fit,
  a representative who is written out by name because no account is on file is
  shortened too ("Rep. Smith"). Only if that fails does the post fall back to
  "urge leadership". Today the role is dropped on X for 2 of the longer posts,
  names are shortened for 6 members with no X handle on file, and every post
  tags the leader on X and Instagram for every member. The fallback is used
  once, on Bluesky, for Puerto Rico's Resident Commissioner.

### Quote posts on X

Two posts quote another post on X. The advocate's words go on top, and the
quoted post shows underneath.

| Post | On X it quotes | Other platforms |
| --- | --- | --- |
| Science is moving forward | The AIM video with Joanne Pike, from @ALZIMPACT | Its own wording and graphic, no quote |
| Join a fellow advocate | A post from the advocate @dalma_riquelme | Not offered: it is written for X alone |

- **In `posts.json`** a quote post has `quote`, the address of the post on X.
  `"platforms": ["x"]` limits a post to X.
- **How it works.** The "Open X" link carries the address of the quoted post.
  X adds it to the end of the advocate's post and shows that post underneath.
  The advocate still clicks Post. Copying the post text on X copies the
  address too, so a pasted post is also a quote post.
- **No graphic on X.** The quoted post takes the place of the picture, so the
  directions leave out the picture steps.
- **The words are shorter.** The quoted post counts as 24 characters toward
  the 280, so the words can run to 256. Both posts were trimmed from the
  December 3 batch to fit: the first leaves off its last sentence, "People
  should have access to that progress," and the second says "calling on
  @member" where the batch had "calling on my member of Congress, @member,".
- **Not tried on a live account.** The link format is the one X documents for
  its post button, and the tests check the link. Nobody has posted with it
  from this tool yet, so post one from a real account to see the quote appear.

### Posts that tag the member alone

Eight posts added on December 5 name no leader: seven for every platform and
the quote post written for X alone. They tag the advocate's own
representative and say "leadership": "@RepExample, please ask leadership to
include the #ASAPAct in the year-end package." They come from the December 3
batch of posts from Public Policy Marketing & Communications, which asked for
options that tag one member only.

- **In `posts.json`** their wording B has no `{{houseleader}}`:
  `{{ask:please include|please ask leadership to include}}`.
- **The 6 leaders are still asked directly** (wording A), so nobody is asked
  to go to themselves.
- **For a Senate Finance senator** the same post tags the senator alone and
  says "ask leadership". The Chair and the Ranking Member are asked directly.
- **The wording differs by platform**, as the batch was written: Facebook and
  Instagram use `text`, and X, LinkedIn and Bluesky use `textByPlatform` where
  the batch gave one. Two of the seven were written for LinkedIn only; their X
  and Bluesky wording is the same sentences with "#ASAPAct" in place of the
  bill's full name, so they fit.
- **Their graphics are taller than square** (1080 x 1319), so each entry
  carries `imageWidth` and `imageHeight`.
- **A long name is shortened here too.** Where a representative is written out
  by name because no account is on file and the post would run over the X or
  Bluesky limit, the name is shortened ("Rep. Jackson").

Things to confirm:

- **The accounts.** The posts tag these, and they are written into `urge` in
  `data/campaign.json` so a rebuild of the member data cannot change them:

  | Leader | X | Instagram | Facebook Page |
  | --- | --- | --- | --- |
  | Speaker Johnson | `@SpeakerJohnson` | `@speakermjohnson` | `SpeakerJohnson` |
  | Minority Leader Jeffries | `@RepJeffries` | `@repjeffries` | `RepJeffries` |

  The Speaker's and the Minority Leader's were checked on December 2, 2026 by
  web search against their profile pages. Their official websites could not be
  opened from where this was built, so a click on each is still worth doing.
  Two things that check turned up: the Speaker's Instagram is
  `@speakermjohnson`, and `@speakerjohnson` there belongs to somebody else; and
  the Minority Leader's Facebook Page is `RepJeffries`, not the
  `RepHakeemJeffries` the member data had. The Chairs and Ranking Members are tagged with the
  accounts in the member data: `@RepGuthrie` and `@FrankPallone` for Energy &
  Commerce, `@RepJasonSmith` and `@RepRichardNeal` for Ways & Means. No
  Instagram account is on file for the Ways & Means Chair or Ranking Member,
  so on Instagram those two are written out by name and not tagged.
- **Committee members hear one name.** A committee member's constituents are
  asked to urge the same Chair or Ranking Member in the posts for everyone as
  in the committee posts. Nobody is asked to urge the Majority Leader, and his
  own constituents are asked to urge the Speaker like any other Republican's.
- **The Speaker's own constituents** in Louisiana's 4th District are a
  separate case. He is their representative, so their posts ask him directly
  and tag his office accounts as a member (`@RepMikeJohnson`), not his Speaker
  accounts.
- **Each member's party** comes from the public member list (the `caucus`
  field in `data/members.json`, added December 2, 2026). It agrees with the
  party given for all 93 committee members in `campaign.json`.
- **An independent follows the party they caucus with.** The one House
  independent on file, Rep. Kevin Kiley of California, caucuses with
  Republicans, so his constituents are asked to urge the Speaker.
- **A vacant House seat** has nobody to go by, so those posts tag the
  advocate's senators and say "urge leadership".

Who qualifies for all of this is listed in `data/campaign.json`.

## A District That Posts to Its Senator

Advocates in California's 34th District post to Sen. Adam B. Schiff in place
of their representative, Rep. Jimmy Gomez.

- **The representative is not on the page.** His name and accounts are not
  shown or tagged anywhere: not in the ZIP code result, not in the list of
  districts for a split ZIP code, not in any post or its directions.
- **Every post tags the senator alone** and asks him to urge leadership:
  "@SenAdamSchiff, please urge leadership to include the #ASAPAct in the
  year-end package." No leader is named or tagged.
- **Only the 20 posts for everyone are shown.** The posts written for House
  committee members and for cosponsors do not apply.
- **It is set in `redirects` in `data/campaign.json`.** Take the entry out and
  the district works like any other again. It also stops by itself if the seat
  changes hands.
- **What it does not change:** the member data file still lists him, because
  the page needs the district to exist and a data rebuild would put him back.
  The Quorum call and letter pages are separate systems. They look advocates
  up by address and will still route this district to its representative.
- **ZIP codes.** 3 ZIP codes lie wholly in the district. 31 more are split
  with a neighboring district, and those advocates choose their district from
  a short list, where the 34th is listed under the senator's name.
- **The call check-offs** in this tool list the two senators for that
  district and leave the representative out.

## Posts for Priority Senators

After an advocate shares a post that tags their representative, the thank-you
screen offers the same post for their senator, if that senator is on the
Senate Finance Committee. Nothing changes before the first post: the offer is
one optional button at the end.

| The advocate's senator is | The post asks them to |
| --- | --- |
| A Republican on Senate Finance | urge the Chair, who is tagged too: "@SteveDaines, please urge Chair @MikeCrapo to include" |
| A Democrat on Senate Finance | urge the Ranking Member, who is tagged too: "@SenWarren, please urge Ranking Member @RonWyden to include" |
| The Chair or the Ranking Member | include it, asked directly: "@MikeCrapo, please include" |
| Not on Senate Finance | nothing. That senator is never offered |

- **It is on for everyone.** `senateOffer` in `js/config.js` is set to
  `'on'`. Set it to `'preview'` to show the offer only when the page address
  carries `?senate=preview`, which is how staff reviewed it before launch, or
  to `'off'` to remove it.
- **The roster** is `senateCommittee` in `data/campaign.json`: the Chair, the
  Ranking Member and 25 members, each with their party. It covers 26 states.
  It was read on December 4, 2026 from the public
  unitedstates/congress-legislators committee list, not from
  finance.senate.gov, which could not be opened from where this was built.
  **Update it if the committee's membership changes.**
- **One post per senator.** Vermont is the only state with two senators on
  the committee. Those advocates are offered one, then the other. A single post
  tagging both ran over X's limit on the longest post.
- **The wording** is each post's own. A committee member gets the "urge"
  wording with the Senate leader in place of the House one, and the Chair and
  Ranking Member get the direct wording. No post copy was written for this.
- **The graphic** is the same one.
- **House committee posts** hand over to the post for everyone on the same
  subject, set by `senate` on the post in `data/posts.json`. The two thank-you
  posts for House cosponsors have no Senate version.
- **Who never sees it:** advocates in the 24 states with no senator on the
  committee, advocates in D.C. and the territories, and anyone who has not
  entered a ZIP code.
- **Tags work as they do for the House.** X tags every one of the 27
  senators and the leader. Instagram tags them too, except Sens. Sanders,
  Cornyn and Warnock, who have no Instagram account on file and are written
  out by name. On Facebook, LinkedIn and Bluesky the names are written in and
  the advocate tags by hand.
- **It fits.** Every Senate post fits X and Bluesky for all 27 senators.
  On X the leader's title is dropped to make room on the 2 longest posts for
  some senators, and the tag stays. `npm test` checks all of this.
- **An independent follows the party they caucus with.** Sen. Sanders is
  listed with the Democrats.
- **The Majority Leader is a member.** Sen. Thune sits on the committee, so
  South Dakota advocates ask him to urge Chair Crapo like any other Republican
  member.
- **Accounts.** The senators' and the two leaders' accounts are the ones in
  the member data. They were not checked one by one.
- **Counting.** A post to a senator adds 1 to the advocate's tally like any
  other post, and is recorded apart from the post to the House.
- **The words** on the offer are under `posted` in `js/content.js`.

## Change the Words

Open `js/content.js`. Every heading, button label, thank-you line, badge name
and invitation is there, grouped by the part of the page it appears in.

- `badges` has each badge's name and `did`, the line under the name that says
  what earned it.
- `bonus` has one Extra Credit entry per day. `kind` decides which button it
  gets. The list of kinds is in the comment above it.
- In the invitations, `[DAYS LEFT]` becomes a sentence that counts down to
  the deadline, for example "There are only 9 days left until Congress's
  December 11 funding deadline." It changes by itself every day, reads
  "Tomorrow is..." on December 10 and "Today is..." on December 11, and is left
  out after the deadline. The wording is `shareMessages.daysLeft`. The same
  sentence goes into the message that travels with the Share My Impact card.
  A message says how many days were left on the day it was written, so one
  that is read a few days late will overstate the time left. The sentence
  names the date for that reason.
- In the invitations, `[LINK]` becomes the address of this page.
  `[First Name]`, `[Your Name]` and the "[Add a line...]" prompt are left for
  the advocate.
- The numbered directions for each platform are in `js/lib/platforms.js`.

## Change the Dates, Links and Gallery Settings

Open `js/config.js`.

| Setting | What it controls |
| --- | --- |
| `deadline` | The moment the countdown reaches zero. Now the end of December 11, Eastern time. |
| `firstDay`, `lastDay` | The first and last days of the push. They set "Day 3 of 10", the row of days, and the last day of the reminder. |
| `callUrl`, `letterUrl` | Where the call and letter actions send the advocate. Set either to `''` to remove that action. |
| `reportUrl` | Where Report Your Post sends the advocate. Set it to `''` to remove the button. |
| `videoUrl` | The video recording page. While it is `''`, the "Record a Short Video" extra credit is replaced by a different one. |
| `shareUrl` | The address advocates share. Leave it `''` to use the address the page is viewed at. |
| `findMembersUrl` | The lookup page linked from the 2 Extra Credit actions that send advocates to their Member's website. |
| `findYourRepUrl` | Where advocates can double-check their representative when a ZIP code covers more than one district. |
| `galleryAutoplaySeconds` | How long each post stays up before the gallery turns by itself. 0 switches that off. |
| `featuredCategory`, `featuredSlots` | The category that always has a post among the first few, and how many count as the first few. |
| `reminderHour`, `reminderMinute` | The time first suggested for the daily reminder. |

**If Congress moves its deadline**, change `deadline` and `lastDay`, then update
the dates written into `js/content.js` (search it for "December 11") and the
posts that mention the deadline.

## Links You Can Use in Emails

- `?zip=60614` fills in the ZIP code, so a mail-merge field can skip that step.
- `#post=asap-poll` opens one post directly.
- Both together: `https://alzadvocacy.github.io/ASAPsocialToolkit/?zip=60614#post=asap-poll`
- `?preview=2026-12-08` shows that day's checklist and Extra Credit without
  saving anything, for checking a day ahead of time.

## Member and ZIP Code Data

| File | What it holds | Source |
| --- | --- | --- |
| `data/members.json` | Current members and their X, Facebook and Instagram accounts | [unitedstates/congress-legislators](https://github.com/unitedstates/congress-legislators), a volunteer-maintained public domain dataset of official accounts |
| `data/zips/0.json` to `9.json` | ZIP code to congressional district | [us-zipcodes-congress](https://github.com/OpenSourceActivismTech/us-zipcodes-congress) `zccd.csv`, built from U.S. Census files for the 119th Congress |
| `data/handle-overrides.json` | Staff corrections and additions, including the results of a cross-check against Quorum | Staff |
| `data/campaign.json` | House cosponsors of the ASAP Act, the members of the two House committees, the 6 House leaders, and who each kind of representative is asked to urge | Congress.gov and the November 2026 post draft, kept up to date by staff |

All four were copied from ASAPsocials on December 2, 2026. A fix made in one
repository does not reach the other, so keep them in step or pick one to
maintain.

Refresh the member and ZIP code data:

```bash
npm run build:data
```

## Privacy

The ZIP code is matched to a district in the advocate's own browser using the
files in `data/zips/`. The ZIP code, the checklist, the tally and the list of
shared posts are saved in that browser only. Nothing is sent to the
Association or anywhere else.

## Look at It on Your Own Computer

You need [Node.js](https://nodejs.org) 20 or newer. Nothing to install.

```bash
npm start
```

Then open http://localhost:8080.

## Tests

```bash
npm test
```

Checks the dates and countdown, the tally, streaks and badges, the calendar
reminder, the tagging rules, the directions for every platform and device, who
sees which post, the gallery order, that every post fits X and Bluesky, and
that every ZIP code in the data points at a real seat.

```bash
npm run test:e2e
```

Walks through the page in a real browser with the clock set to chosen days: a
first visit, the gallery turning and stopping, a ZIP code lookup, a full share
on 3 platforms, a full day of check-offs, the reset at midnight, a return
visit, a phone, the last day, and the minutes after the deadline. Needs
[Playwright](https://playwright.dev), which this project does not install.

## Where Things Are

```
index.html                 the page
css/app.css                layout and tool styles
css/aim-*.css, fonts.css   AIM design system (copied in, do not edit by hand)
js/config.js               dates, links and gallery settings
js/content.js              the words an advocate reads
js/app.js                  the page itself
js/lib/dates.js            days and the countdown
js/lib/progress.js         tally, streaks and badges
js/lib/checklist.js        the calls on the list and the invitations
js/lib/daily.js            which Extra Credit shows today
js/lib/ics.js              the calendar reminder
js/lib/sharecard.js        the Share My Impact picture
js/lib/gallery.js          the order of the gallery and the record of shared posts
js/lib/members.js          ZIP code to members
js/lib/posttext.js         fills tags into posts
js/lib/audience.js         decides who sees the posts limited to some advocates
js/lib/platforms.js        share links and step-by-step directions
data/                      posts, members, ZIP codes, overrides, campaign lists
assets/posts/              post graphics, with small copies in thumbs/
scripts/serve.mjs          preview server for your own computer
scripts/build-data.mjs     rebuilds member and ZIP code data
tests/                     the checks described above
```
