// The words advocates read. Edit them here; no other code needs to change.
//
// Rules of thumb for edits:
//   - The posts themselves are not here. They live in data/posts.json.
//   - [LINK] in a share message becomes the address of this page.
//   - [DAYS LEFT] in a share message becomes a sentence that counts down to
//     the deadline and changes by itself every day (see shareMessages.daysLeft).
//   - [First Name] and [Your Name] are left for the advocate to fill in.

export const CONTENT = {
  // ------------------------------------------------------------- top of page
  heading: {
    project: 'ASAP Act Year-End Push',
    title: 'Your Daily Action Toolkit',
    context: 'A post to share, plus a few more actions, every day through Friday, December 11',
  },

  // The line under the heading. The first entry whose daysLeft is at or above
  // the days left after today is used; "after" shows once the deadline passes.
  statusLines: [
    { daysLeft: 2, text: 'Congress has until December 11 to pass a funding bill, and the year-end package that comes with it is our best chance to get the ASAP Act signed into law this year.' },
    { daysLeft: 1, text: 'Tomorrow is the last day. The year-end package is our best chance to get the ASAP Act signed into law this year.' },
    { daysLeft: 0, text: 'Today is the last day. Post and make your calls as early in the day as you can.' },
  ],
  afterDeadline: {
    title: 'Thank You for Every Call, Letter + Post',
    text: 'The December 11 deadline has passed. Your advocacy staff partner will share what comes next for the ASAP Act.',
  },
  countdownLabel: 'Time left to get the ASAP Act into the year-end package',
  countdownNote: 'Friday, December 11 is when Congress needs to pass its funding bill. The clock counts down to the end of that day, Eastern time.',

  // ------------------------------------------------------------- checklist
  checklist: {
    title: 'Today’s Checklist',
    start: 'Start with a post. Each action takes a few minutes.',
    allDone: 'Everything is checked off for today. Come back tomorrow for a fresh list!',
    resets: 'Your checklist starts fresh every day at midnight. Your tally keeps counting.',
    moreTitle: 'More Ways to Act Today',
    moreHint: 'After your post, keep going. Each of these counts toward your tally.',
  },

  // The actions on every day's list, in order. "time" shows beside the title.
  // Posting comes first and happens on this page; its words are just below.
  actions: {
    social: {
      tag: 'Today’s #1 Action',
      title: 'Post on Social Media',
      time: '~3 minutes',
      why: 'Members of Congress and their staff watch what constituents post and tag them in. Enter your ZIP code, pick a post and we walk you through sharing it.',
      done: 'I Already Posted Today',
      doneHint: 'Posted without using the steps here? Check it off.',
      doneOne: 'Posted today',
      doneMany: (n) => `${n} posts today`,
      another: 'Want to do more? Pick another post, or share the same one on another platform.',
      // The button that opens the action report form in the AIM advocate portal.
      report: 'Report Your Post',
      reportHint: 'Opens the AIM advocate portal, where you can log your post. You may be asked to sign in.',
    },
    call: {
      title: 'Call Your Members of Congress',
      time: '~2 minutes per call',
      why: 'A phone call is the most direct way to reach your Member’s office, and staff keep track of how many constituents call about each issue.',
      steps: [
        'Open the call page and enter your home address.',
        'The call page calls your phone and connects you to each office, with a script on screen.',
        'Share your name + town, then make the ask.',
      ],
      button: 'Open the Call Page',
      checkTitle: 'Check Off Each Call',
      done: 'I Made This Call',
      oneCall: 'I live in D.C. or a U.S. territory (1 call)',
      threeCalls: 'I have 2 senators + 1 representative (3 calls)',
    },
    letter: {
      title: 'Send a Letter',
      time: '~1 minute',
      why: 'Even if you have sent one before, sending one today will help us get Congress’s attention.',
      steps: [
        'Open the letter page and fill in your details.',
        'Add a sentence or two about why this matters to you (Optional, and it makes your letter stand out).',
        'Click send.',
      ],
      button: 'Open the Letter Page',
      done: 'I Sent My Letter',
    },
    share: {
      title: 'Ask 3 Friends to Join You',
      time: '~3 minutes',
      why: 'Think friends, family, neighbors and coworkers. Send it one-on-one so it reads as a personal ask.',
      steps: [
        'Choose text, email or social below.',
        'Add a line about why this matters to you.',
        'Send it to 3 or more folks you know.',
      ],
      done: 'I Invited My Friends',
    },
  },

  // ---------------------------------------------------------------- gallery
  // The posts rotate here one at a time. The posts themselves, and the
  // step-by-step directions for each platform, are in data/posts.json and
  // js/lib/platforms.js.
  gallery: {
    title: 'Pick a Post to Share',
    label: 'Posts to share',
    position: (n, total) => `Post ${n} of ${total}`,
    previous: 'Previous post',
    next: 'Next post',
    pause: 'Pause',
    play: 'Play',
    pauseLabel: 'Stop the posts from changing by themselves',
    playLabel: 'Let the posts change by themselves',
    share: 'Share This Post',
    shareAgain: 'Share This Post Again',
    strip: 'All posts',
    loading: 'Loading posts...',
    failed: 'We could not load the posts. Please check your connection and reload the page.',
    empty: 'New posts are on the way. Please check back soon.',
    ownPhoto: 'Add Your Own Photo',
    ownPhotoHint: 'A picture of you or your family makes this post yours.',
    // A quote post: the advocate's words go on top of somebody else's post on X.
    quoteTitle: 'Quote Post on X',
    quoteHint: (who) => `Your words go on top of a post from ${who}.`,
    quoteFrom: (who) => `Quotes a post from ${who}.`,
    quotePreview: 'That post shows under your words on X, so no picture is needed.',
    quoteSee: 'See the post',
    only: (platforms) => `${platforms} only`,
    tags: { house: 'Tags your representative', senate: 'Tags your senators', all: 'Tags all your Members of Congress', standIn: 'Tags your senator' },
    sharedOn: (platforms) => `You shared this on ${platforms}.`,
    notForYou: 'That post is written for a different Member of Congress. Here are the posts for yours.',
  },

  // What the pop-up says once a post is confirmed.
  posted: {
    title: 'Thank You for Speaking Up!',
    text: 'Your post is checked off and added to your tally.',
    dayDone: 'That was the last action on today’s list. You finished today’s checklist!',
    moreTitle: 'Keep the Momentum Going',
    moreText: 'Share this same post in 1 more place:',
    everywhere: 'You shared this one everywhere!',
    another: 'Choose Another Post',
    back: 'Back to Today’s List',
    // Offered after a post is shared, to advocates who have a senator on the
    // Senate committee in data/campaign.json. One senator is offered at a
    // time. "name" is that senator, as in "Sen. Jane Doe".
    senateTitle: 'Now Your Senator',
    senateTitleNext: 'Now Your Other Senator',
    senateText: (name) => `${name} sits on the Senate Finance Committee, a key committee for the ASAP Act. Send them this same post.`,
    senateButton: (name) => `Post to ${name}`,
    senateKicker: 'For Your Senator',
    senateNote: (names) => `This version of the post tags ${names}.`,
  },

  // Ready-to-send invitations. Adapted from the approved call sprint copy.
  shareMessages: {
    // The sentence [DAYS LEFT] turns into. n is the number of days left after
    // today, so it is 9 on December 2, 1 on December 10 and 0 on December 11.
    // After the deadline the sentence is left out.
    daysLeft: (n) => (n > 1 ? `There are only ${n} days left until Congress’s December 11 funding deadline.`
      : n === 1 ? 'Tomorrow is Congress’s December 11 funding deadline.'
        : n === 0 ? 'Today is Congress’s December 11 funding deadline.' : ''),
    text: 'Hi [First Name], I’m taking action every day to help get the ASAP Act into Congress’s year-end package, and I’m asking a few people I trust to do the same. [DAYS LEFT] [Add a line about why this matters to you.] This page walks you through it in a few minutes a day: [LINK] Will you join me?',
    emailSubject: 'A few minutes a day for families facing Alzheimer’s',
    email: 'Hi [First Name],\n\nI’ve been asking my Members of Congress to include the ASAP Act in the year-end package, and I’m hoping you’ll join me. [Add a line or two about why this matters to you.]\n\nThe ASAP Act would provide a pathway for Medicare to cover blood-based screening tests for Alzheimer’s. Congress is assembling its year-end legislative package right now, and this is our moment to make sure early detection is part of it. [DAYS LEFT]\n\nThis page has a ready-made post to share and a short daily checklist with everything you need: [LINK]\n\nThank you,\n[Your Name]',
    social: 'I’m taking action every day to help get the ASAP Act into Congress’s year-end package. It would provide a pathway for Medicare to cover blood-based screening tests for Alzheimer’s. [DAYS LEFT] Will you join me? [LINK]',
  },

  // ---------------------------------------------------------- extra credit
  // One optional extra per day. "kind" decides which button it shows:
  //   reminder  jumps to the daily reminder        card   opens the impact card
  //   invite    opens the invitation messages      video  opens CONFIG.videoUrl
  //   find      opens CONFIG.findMembersUrl        (anything else: no button)
  // A "video" entry is skipped while CONFIG.videoUrl is empty, and the
  // fallback entry takes its place.
  bonusTitle: 'Extra Credit',
  bonusDone: 'I Did This',
  bonus: [
    { day: '2026-12-02', kind: 'reminder', title: 'Add a Daily Reminder', time: '~1 minute',
      steps: ['Add a reminder to your calendar so this toolkit finds you every day through December 11.'] },
    { day: '2026-12-03', kind: 'video', title: 'Record a Short Video', time: '~5 minutes',
      steps: ['Start with your name + town.', 'Share why the ASAP Act matters to you.', 'Close by making the ask! (Exact language is in the script on the video page)'],
      fallback: { kind: '', title: 'Comment on Your Member’s Latest Post', time: '~2 minutes',
        steps: ['Find your Member of Congress on social media.', 'Reply to their most recent post and ask them to include the ASAP Act in the year-end package.'] } },
    { day: '2026-12-04', kind: 'card', title: 'Share Your Impact Card', time: '~2 minutes',
      steps: ['Save the card that shows how many actions you’ve taken.', 'Post it or text it to a friend with a link to this page.'] },
    { day: '2026-12-05', kind: 'invite', title: 'Post This Page in a Group Chat', time: '~2 minutes',
      steps: ['Pick a group that knows you: family, your Walk team, a book club or a faith group.', 'Send the invitation with a line about why this matters to you.'] },
    { day: '2026-12-06', kind: '', title: 'Write Down Your Story', time: '~3 minutes',
      steps: ['Write 1 or 2 sentences about why the ASAP Act matters to you.', 'Keep it handy for tomorrow’s calls, your next letter + a Share Your Story post.'] },
    { day: '2026-12-07', kind: 'find', title: 'Call Your Member’s Local Office', time: '~3 minutes',
      steps: ['Find the local office number on your Member’s website.', 'Call and make the same ask you make through the call page.'] },
    { day: '2026-12-08', kind: '', title: 'Comment on Your Member’s Latest Post', time: '~2 minutes',
      steps: ['Find your Member of Congress on social media.', 'Reply to their most recent post and ask them to include the ASAP Act in the year-end package.'] },
    { day: '2026-12-09', kind: 'invite', title: 'Ask Someone in Another State', time: '~2 minutes',
      steps: ['Think of a friend or relative who lives in a different state.', 'Send them the invitation. Their Members of Congress hear from them, not from you.'] },
    { day: '2026-12-10', kind: 'find', title: 'Send a Note Through Your Member’s Website', time: '~4 minutes',
      steps: ['Open the contact form on your Member’s website.', 'Ask them to include the ASAP Act in the year-end package, and add your own story.'] },
    { day: '2026-12-11', kind: 'invite', title: 'Send 1 Last Round of Invitations', time: '~3 minutes',
      steps: ['Text the invitation to 3 more folks before the day ends.'] },
  ],

  // ------------------------------------------------------------ celebrations
  // Shown for a few seconds after an action is checked off.
  cheers: {
    call: ['Call made. Thank you for picking up the phone!', 'That’s another call on the count for the ASAP Act.', 'Call made. That office heard from a constituent today.'],
    letter: ['Letter sent. Thank you!', 'Your letter is on its way to Congress.'],
    social: ['Posted. Thank you for speaking up!', 'Your post is out there for your Member of Congress to see.', 'Another post on the count for the ASAP Act.'],
    share: ['Invitations sent. Thank you for bringing folks along!', 'More voices are on the way because of you.'],
    bonus: ['Extra credit earned. Thank you!', 'Above and beyond. Thank you!'],
  },
  nextUp: 'Next: ',
  callsLeft: (n) => (n === 1 ? '1 more call to go.' : `${n} more calls to go.`),
  undone: 'Check removed.',
  dayComplete: {
    title: 'You Finished Today’s Checklist!',
    text: 'That is every action on today’s list. Come back tomorrow for a fresh one.',
    primary: 'Add a Daily Reminder',
    secondary: 'Share My Impact',
  },
  badgeUnlocked: (n) => (n === 1 ? 'Badge Unlocked!' : 'Badges Unlocked!'),
  newDay: 'It’s a new day. Your checklist is fresh and ready.',

  // ---------------------------------------------------------------- impact
  impact: {
    title: 'Your Impact',
    totalLabel: (n) => (n === 1 ? 'action taken' : 'actions taken'),
    empty: 'Your tally starts with your first action.',
    types: { social: 'Posts', call: 'Calls', letter: 'Letters', share: 'Invitations', bonus: 'Extra credit' },
    daysTitle: 'Your Days',
    streakNone: 'Take 1 action today to start a streak.',
    streakKeep: (n) => `You’re on a ${n}-day streak. Take 1 action today to keep it going.`,
    streakBest: (n) => (n === 1 ? 'You took action on 1 day.' : `Your longest streak: ${n} days in a row.`),
    streakOn: (n) => (n === 1 ? 'Day 1 of your streak. Come back tomorrow to make it 2.' : `${n} days in a row.`),
    yesterday: (n) => `Yesterday you took ${n} ${n === 1 ? 'action' : 'actions'}.`,
    badgesTitle: 'Badges',
    cardButton: 'Share My Impact',
    note: 'Your tally is your own record of what you checked off. It is saved on this device only.',
  },

  // Badges stay out of sight until they are earned. When one is, it pops up
  // and joins the list in Your Impact. "did" is the line under its name.
  badges: {
    'first-step': { name: 'First Step', did: 'You took your first action.' },
    'triple-play': { name: 'Triple Play', did: 'You posted, called + wrote in 1 day.' },
    'perfect-day': { name: 'Perfect Day', did: 'You checked off every action in 1 day.' },
    'streak-3': { name: '3 Days Running', did: 'You took action 3 days in a row.' },
    'streak-5': { name: '5 Days Running', did: 'You took action 5 days in a row.' },
    'streak-7': { name: '7 Days Running', did: 'You took action 7 days in a row.' },
    'posts-5': { name: '5 Posts', did: 'You shared 5 posts.' },
    'calls-10': { name: '10 Calls', did: 'You made 10 calls.' },
    recruiter: { name: 'Recruiter', did: 'You sent invitations on 3 different days.' },
    'total-10': { name: '10 Actions', did: 'You took 10 actions.' },
    'total-25': { name: '25 Actions', did: 'You took 25 actions.' },
    'total-50': { name: '50 Actions', did: 'You took 50 actions.' },
  },

  // The picture an advocate can save and post.
  card: {
    title: 'Share My Impact',
    intro: 'Save this card and post it, or text it to a friend with a link to this page.',
    lineBefore: 'I’ve taken',
    lineAfter: (n) => (n === 1 ? 'action' : 'actions'),
    lineEnd: 'to get the ASAP Act into Congress’s year-end package.',
    lineZero: 'I’m taking action every day to get the ASAP Act into Congress’s year-end package.',
    callToAction: 'Join me.',
    save: 'Save the Card',
    share: 'Share the Card',
    copy: 'Copy a Message to Go With It',
    // daysLeft is the countdown sentence from shareMessages.daysLeft, or '' after the deadline.
    message: (n, link, daysLeft = '') => (n > 0
      ? `I’ve taken ${n} ${n === 1 ? 'action' : 'actions'} to help get the ASAP Act into Congress’s year-end package. ${daysLeft ? `${daysLeft} ` : ''}Join me: ${link}`
      : `I’m taking action every day to help get the ASAP Act into Congress’s year-end package. ${daysLeft ? `${daysLeft} ` : ''}Join me: ${link}`),
    alt: (n) => (n > 0
      ? `Purple card that reads: I’ve taken ${n} ${n === 1 ? 'action' : 'actions'} to get the ASAP Act into Congress’s year-end package. Join me.`
      : 'Purple card that reads: I’m taking action every day to get the ASAP Act into Congress’s year-end package. Join me.'),
  },

  // ---------------------------------------------------------------- reminder
  reminder: {
    title: 'Get a Daily Reminder',
    intro: 'Add a reminder to your calendar and this toolkit will find you every day through December 11.',
    timeLabel: 'Remind me at',
    apple: 'Add to Apple Calendar or Outlook',
    google: 'Add to Google Calendar',
    eventTitle: 'Take action for the ASAP Act',
    eventDescription: 'Open your daily toolkit, share today’s post and take today’s actions to help get the ASAP Act into the year-end package.',
    over: 'The push ends December 11, so there are no more days to remind you about.',
    ready: 'Reminder ready. Save it in your calendar and we’ll see you tomorrow!',
    // Shown under the list once the reminder panel has been put away.
    again: 'Set Up the Daily Reminder Again',
  },

  // ------------------------------------------------------------ ZIP lookup
  zip: {
    start: 'Start Here: Enter Your ZIP Code',
    startInPost: (who) => `First, Find ${who}`,
    introInPost: (who) => `Enter your ZIP code and we will tag ${who} in this post.`,
    label: 'Your ZIP code',
    hint: (who) => `We find ${who} as soon as you type the fifth digit.`,
    find: 'Find',
    tagged: 'Tagged in every post',
    change: 'Change ZIP Code',
    chooseTitle: 'Who Is Your Representative?',
    chooseState: 'Choose Your State',
    manual: 'Choose My State Instead',
    who: { house: 'your representative', senate: 'your senators', all: 'your Members of Congress' },
    whoTitle: { house: 'Your Representative', senate: 'Your Senators', all: 'Your Members of Congress', standIn: 'Your Senator' },
  },

  footer: {
    privacy: 'Your ZIP code is matched to your Members of Congress on your own device. Your ZIP code, checklist and tally are saved only on this device, and nothing is sent to us.',
    accounts: (date) => `Social media accounts shown are the official accounts on public record${date ? ` as of ${date}` : ''} and can change.`,
    help: 'For help with what to say, reach out to your advocacy staff partner.',
  },
};
