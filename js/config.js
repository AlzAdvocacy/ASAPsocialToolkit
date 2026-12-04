// Settings for the tool. Edit these values; no other code needs to change.
// The words advocates read live in js/content.js. The posts live in data/posts.json.

export const CONFIG = {
  // ---------------------------------------------------------------- dates
  // The moment the countdown reaches zero: the end of the day on Friday,
  // December 11, in Washington (Eastern time). If Congress moves its deadline,
  // change this line and lastDay below, and the whole page follows.
  deadline: '2026-12-12T00:00:00-05:00',

  // The first and last days of the push, as YYYY-MM-DD. They set the row of
  // days in "Your Impact" and the "Day 3 of 10" label.
  firstDay: '2026-12-02',
  lastDay: '2026-12-11',

  // ---------------------------------------------------------------- links
  // Where the call and letter actions send the advocate. Leave either one as
  // '' to take that action off the list. Posting happens on this page, so it
  // has no link.

  // The Association's call page in Quorum: it looks up the advocate's Members
  // of Congress, connects them to each office and shows the script.
  callUrl: 'https://alz-action.quorum.us/CallASAP/',

  // The Association's letter page for the ASAP Act in Quorum.
  letterUrl: 'https://alz-action.quorum.us/campaign/ASAP/',

  // Where advocates report a post they have shared: the action report form
  // in the AIM advocate portal. The Report Your Post button opens it. Leave
  // as '' to take the button away.
  reportUrl: 'https://portal.alzimpact.org/advocate/action-reports/federal/create?portal=advocate',

  // The page where advocates record a short video for their Member of
  // Congress. While this is '', the video action is not offered.
  videoUrl: '',

  // The address advocates share with friends. Leave as '' to use the address
  // the page is being viewed at.
  shareUrl: '',

  // A page where advocates can look up their Members of Congress and their
  // websites. Used by two of the Extra Credit actions. Leave as '' for no button.
  findMembersUrl: 'https://www.congress.gov/members/find-your-member',

  // Where advocates can double-check their representative when a ZIP code
  // covers more than one district.
  findYourRepUrl: 'https://www.house.gov/representatives/find-your-representative',

  // -------------------------------------------------------------- gallery
  // How many seconds each post stays up before the gallery moves to the next
  // one by itself. Set to 0 and the gallery only moves when the advocate
  // clicks. It also stays still for advocates whose device asks for reduced
  // motion, and stops for good once the advocate picks a post themselves.
  galleryAutoplaySeconds: 8,

  // One post from this category is always among the first posts in the
  // gallery: within the first featuredSlots posts, or right behind the
  // committee posts for advocates who see those. Set featuredCategory to ''
  // to switch this off.
  featuredCategory: 'Share your story',
  featuredSlots: 3,

  // ------------------------------------------------------------- reminder
  // The time of day suggested for the daily calendar reminder (24-hour clock).
  reminderHour: 9,
  reminderMinute: 0,

  // ------------------------------------------------- posts for senators
  // The offer, after an advocate posts, to send the same post to their
  // senator on the Senate Finance Committee.
  //   'on'       every advocate with a senator on the committee is offered it
  //   'preview'  it shows only when the page address carries ?senate=preview,
  //              so staff can try it on the live page while advocates see no change
  //   'off'      nobody is offered it
  senateOffer: 'preview',
};
