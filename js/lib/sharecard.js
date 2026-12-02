// Draws the "Share My Impact" picture: a square purple card with the
// advocate's running total, ready to save or post.

const SIZE = 1080;
const PURPLE = '#4a0d66';
const PURPLE_DEEP = '#2a0739';
const GOLD = '#ffa400';
const TEAL = '#34d9c3';
const FONT = '"Houschka Alt Pro", Arial, sans-serif';

function loadImage(src) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/** Break text into lines that fit a width, using the context's current font. */
export function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const attempt = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(attempt).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = attempt;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Draw the card and return the canvas.
 * total: the advocate's running total. words: CONTENT.card. link: the address
 * printed at the bottom. logoSrc: the white AIM logo.
 */
export async function drawImpactCard({ total, words, link, logoSrc }) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const margin = 90;
  const width = SIZE - margin * 2;

  const background = ctx.createLinearGradient(0, 0, SIZE, SIZE);
  background.addColorStop(0, PURPLE);
  background.addColorStop(1, PURPLE_DEEP);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // A gold and teal band across the top.
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 0, SIZE * 0.68, 22);
  ctx.fillStyle = TEAL;
  ctx.fillRect(SIZE * 0.68, 0, SIZE * 0.32, 22);

  ctx.textBaseline = 'alphabetic';
  let y = 190;

  if (total > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 64px ${FONT}`;
    ctx.fillText(words.lineBefore, margin, y);

    y += 250;
    ctx.fillStyle = GOLD;
    ctx.font = `800 280px ${FONT}`;
    const number = total.toLocaleString('en-US');
    ctx.fillText(number, margin - 8, y);
    const numberWidth = ctx.measureText(number).width;
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 88px ${FONT}`;
    ctx.fillText(words.lineAfter(total), margin + numberWidth + 24, y);

    y += 110;
    ctx.font = `600 58px ${FONT}`;
    for (const line of wrapLines(ctx, words.lineEnd, width)) {
      ctx.fillText(line, margin, y);
      y += 76;
    }
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 78px ${FONT}`;
    for (const line of wrapLines(ctx, words.lineZero, width)) {
      ctx.fillText(line, margin, y);
      y += 100;
    }
  }

  y += 40;
  ctx.fillStyle = GOLD;
  ctx.font = `800 92px ${FONT}`;
  ctx.fillText(words.callToAction, margin, y);

  // Logo on the left, the page address on the right, both along the bottom.
  const logo = await loadImage(logoSrc);
  const logoHeight = 150;
  if (logo) {
    const logoWidth = (logo.width / logo.height) * logoHeight;
    ctx.drawImage(logo, margin - 14, SIZE - margin - logoHeight + 26, logoWidth, logoHeight);
  }
  const address = link.replace(/^https?:\/\//, '').replace(/\/$/, '');
  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  ctx.textAlign = 'right';
  let size = 36;
  ctx.font = `600 ${size}px ${FONT}`;
  while (ctx.measureText(address).width > width - 330 && size > 20) {
    size -= 2;
    ctx.font = `600 ${size}px ${FONT}`;
  }
  ctx.fillText(address, SIZE - margin, SIZE - margin - 20);
  ctx.textAlign = 'left';

  return canvas;
}

export function canvasToBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
