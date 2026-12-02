// The calls on today's list, and filling in a ready-to-send invitation.
// Pure functions only (no page access), so they can be unit tested.

/**
 * The calls to check off.
 *
 * Once the advocate has entered a ZIP code, the list names their own Members
 * of Congress: their representative (unless the seat is vacant) and their
 * senators (none for D.C. and the U.S. territories).
 *
 * Before that, most advocates have 3 offices to call: 2 senators and 1
 * representative. Advocates in D.C. or a U.S. territory have 1, and can say
 * so with oneCall.
 *
 * delegation: { rep, senators } from js/lib/members.js, or null.
 * nameOf: turns a member into the label shown beside the check-off.
 */
export function callSlots(oneCall = false, delegation = null, nameOf = (member) => member.name) {
  if (delegation) {
    const slots = [];
    if (delegation.rep) slots.push({ id: 'call-rep', label: nameOf(delegation.rep) });
    (delegation.senators || []).slice(0, 2).forEach((senator, i) => {
      slots.push({ id: `call-sen${i + 1}`, label: nameOf(senator) });
    });
    if (slots.length) return slots;
  }
  if (oneCall) return [{ id: 'call-rep', label: 'Your Member of Congress' }];
  return [
    { id: 'call-rep', label: 'Your representative' },
    { id: 'call-sen1', label: 'Your first senator' },
    { id: 'call-sen2', label: 'Your second senator' },
  ];
}

/**
 * Fill in a ready-to-send message.
 *   [LINK]       becomes the address of this page
 *   [DAYS LEFT]  becomes the sentence that counts down to the deadline. When
 *                there is no sentence (after the deadline) the marker is taken
 *                out along with the space after it, so no gap is left behind.
 */
export function fillTemplate(template, { link = '', daysLeft = '' } = {}) {
  const counted = daysLeft
    ? template.replaceAll('[DAYS LEFT]', daysLeft)
    : template.replace(/ ?\[DAYS LEFT\] ?/g, (match) => (match.startsWith(' ') && match.endsWith(' ') ? ' ' : ''));
  return counted.replaceAll('[LINK]', link);
}
