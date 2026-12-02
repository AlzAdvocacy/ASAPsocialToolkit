// The post gallery: which post comes first, and moving from one to the next.
// Pure functions only (no page access), so they can be unit tested.

/**
 * The order of the gallery for this visit.
 *
 * posts arrive already arranged (committee posts first, then the shuffle).
 * Posts this advocate has already shared move to the back, in the same order,
 * so every visit opens on a post they have not used yet.
 */
export function galleryOrder(posts, sharedIds = new Set()) {
  const fresh = posts.filter((post) => !sharedIds.has(post.id));
  const used = posts.filter((post) => sharedIds.has(post.id));
  return [...fresh, ...used];
}

/** The slide `delta` steps away, wrapping around at both ends. */
export function stepIndex(index, delta, length) {
  if (length <= 0) return 0;
  return (((index + delta) % length) + length) % length;
}

/**
 * Where to stand after the list of posts changes (for example when a ZIP code
 * is entered and a few posts appear or go away): stay on the same post when
 * it is still in the list, otherwise go back to the first one.
 */
export function keepPlace(posts, currentId) {
  const at = posts.findIndex((post) => post.id === currentId);
  return at === -1 ? 0 : at;
}

/** The small picture for a post in the strip under the gallery, or '' for a post with no graphic. */
export function thumbFor(post) {
  return (post && (post.thumb || post.image)) || '';
}

/**
 * The ids of every post this advocate has shared, from the saved log of
 * shares. The log is { "post-id:platform": "2026-12-02" }.
 */
export function sharedPostIds(log) {
  return new Set(Object.keys(log || {}).map((key) => key.slice(0, key.lastIndexOf(':'))));
}

/** The platforms this advocate has shared one post on. With a day, only shares made that day. */
export function sharedPlatformsFor(log, postId, day = null) {
  return Object.entries(log || {})
    .filter(([key, when]) => key.startsWith(`${postId}:`) && (!day || when === day))
    .map(([key]) => key.slice(postId.length + 1));
}

/** Keep only well-formed entries of a saved share log. */
export function cleanShareLog(saved) {
  const log = {};
  if (!saved || typeof saved !== 'object') return log;
  for (const [key, when] of Object.entries(saved)) {
    if (/^[a-z0-9-]{1,60}:[a-z]{1,12}$/.test(key) && typeof when === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(when)) log[key] = when;
  }
  return log;
}
