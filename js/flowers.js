// Outlined flowers down both sides of the page. They grow and bloom as the guest scrolls.

const SVG_NS = 'http://www.w3.org/2000/svg';
const DRAWING_WIDTH = 200;
const DRAWING_HEIGHT = 900;
const STEM = 'M60 900 C130 790 20 710 80 590 S130 430 75 340 S45 170 105 48';
const STEM_GROWN_AT = 0.85; // the stem reaches full height here, then its top flower opens
const BLOOM_SPAN = 0.14; // how much of the page's scroll one flower takes to open

// Every petal and leaf is drawn pointing up from its base at 0,0.
const PETALS = {
  broad: {
    outline: 'M0 0 C-7 -8 -16 -24 -12 -36 Q-8 -42 -4 -38 Q0 -43 4 -38 Q8 -42 12 -36 C16 -24 7 -8 0 0',
    veins: 'M0 -8 L0 -31 M-2 -9 Q-7 -20 -7 -31 M2 -9 Q7 -20 7 -31',
  },
  pointed: {
    outline: 'M0 0 C-10 -12 -9 -27 0 -42 C9 -27 10 -12 0 0',
    veins: 'M0 -7 L0 -32 M-1 -7 Q-5 -15 -3 -24 M1 -7 Q5 -15 3 -24',
  },
  ruffled: {
    outline: 'M0 0 C-14 -6 -25 -21 -18 -33 C-13 -41 -6 -36 0 -40 C6 -36 14 -41 18 -32 C25 -20 14 -6 0 0',
    veins: 'M-11 -32 Q-7 -25 -9 -18 M10 -32 Q6 -26 8 -19 M1 -36 Q-1 -31 1 -27',
  },
  cupped: {
    outline: 'M0 0 C-13 -8 -14 -28 -3 -42 Q0 -45 3 -42 C14 -28 13 -8 0 0',
    veins: 'M0 -14 L0 -34 M-4 -14 Q-6 -24 -3 -33',
  },
};

const FLOWER_KINDS = {
  cosmos: { layers: [{ petal: 'broad', angles: ring(8) }], centre: 'dot' },
  star: { layers: [{ petal: 'pointed', angles: ring(6) }], centre: 'stamens' },
  rose: {
    layers: [
      { petal: 'ruffled', angles: ring(6) },
      { petal: 'ruffled', angles: ring(5, 20), scale: 0.74 },
      { petal: 'ruffled', angles: ring(4, 50), scale: 0.48 },
    ],
    centre: 'swirl',
  },
  bud: { layers: [{ petal: 'cupped', angles: [-38, 38, -20, 20, 0] }], centre: 'none' },
};

const CENTRES = {
  dot: [['circle', { class: 'flowers__dot', r: 6 }], ['circle', { class: 'flowers__speckle', r: 9.5 }]],
  stamens: [['path', { d: 'M0 0 L0 -11 M0 0 L9 -6 M0 0 L9 6 M0 0 L0 11 M0 0 L-9 6 M0 0 L-9 -6' }], ['circle', { class: 'flowers__dot', r: 3.5 }]],
  swirl: [['path', { d: 'M1 1 C4 -3 -3 -6 -5 -1 C-6 6 6 8 8 0 C9 -9 -7 -11 -10 -2' }]],
  none: [],
};

// `at` is how far up the stem a plant grows (0 to 1); x and y are its offset from the stem.
// Later flowers are drawn in front, so the full cluster at the base comes last.
const FLOWERS = [
  { kind: 'cosmos', at: STEM_GROWN_AT, x: 0, y: 0, size: 1.05, shade: 'mid', isStemTip: true },
  { kind: 'bud', at: 0.76, x: -20, y: -52, size: 0.75, tilt: -28, shade: 'soft' },
  { kind: 'star', at: 0.67, x: 58, y: -42, size: 0.85, shade: 'deep' },
  { kind: 'rose', at: 0.54, x: -34, y: -34, size: 0.95, shade: 'mid' },
  { kind: 'bud', at: 0.44, x: 54, y: -50, size: 0.85, tilt: 24, shade: 'deep' },
  { kind: 'cosmos', at: 0.3, x: 50, y: -34, size: 1.05, shade: 'mid' },
  { kind: 'star', at: 0.24, x: -32, y: -46, size: 0.75, shade: 'soft' },
  { kind: 'cosmos', at: 0.12, x: -52, y: -40, size: 1.05, shade: 'mid' },
  { kind: 'star', at: 0.09, x: 72, y: -28, size: 0.8, shade: 'deep' },
  { kind: 'rose', at: 0.03, x: 4, y: -36, size: 1.3, shade: 'deep' },
];
const LEAVES = [
  { at: 0.02, angle: 78, size: 1.3 }, { at: 0.05, angle: -72, size: 1.2 }, { at: 0.1, angle: 38, size: 1.2 },
  { at: 0.17, angle: 68, size: 1 }, { at: 0.2, angle: -60, size: 1 }, { at: 0.34, angle: -62, size: 1 },
  { at: 0.38, angle: 58, size: 0.8 }, { at: 0.5, angle: 66, size: 0.95 }, { at: 0.61, angle: 40, size: 0.75 },
  { at: 0.64, angle: -58, size: 0.85 }, { at: 0.8, angle: 62, size: 0.8 }, { at: 0.9, angle: -55, size: 0.65 },
];
const BERRY_TWIGS = [
  { at: 0.15, angle: 48, size: 1.1 }, { at: 0.4, angle: -42, size: 1 },
  { at: 0.58, angle: 72, size: 0.8 }, { at: 0.83, angle: 34, size: 0.9 },
];
const LEAF_SHAPE = 'M0 0 C-15 -12 -14 -36 2 -58 C13 -38 14 -13 0 0 M0 0 Q-1 -28 2 -50 M0 -14 L-7 -22 M0 -14 L7 -22 M0 -25 L-7 -33 M0 -25 L7 -33 M1 -36 L-4 -42 M1 -36 L6 -42';
const TWIG_SHAPE = 'M0 0 Q4 -24 -2 -50 M2 -16 Q9 -20 12 -26 M2 -27 Q-6 -30 -9 -37 M0 -38 Q6 -41 8 -47';
const TWIG_BERRIES = [[12, -29], [-9, -40], [8, -50], [-2, -53]];

/** Evenly spaced angles from -180 to 180, so petals open both ways from the top. */
function ring(count, turn = 0) {
  return Array.from({ length: count }, (_, i) => (i * 360) / count - 180 + turn);
}

document.addEventListener('DOMContentLoaded', () => {
  const main = document.querySelector('main');
  const sides = [createSide('left'), createSide('right')];
  const bed = document.createElement('div');
  bed.className = 'flower-bed';
  bed.append(...sides);
  main.append(bed);

  const footer = document.querySelector('.footer');
  new ResizeObserver(() => bed.style.setProperty('--footer-height', `${footer.offsetHeight}px`)).observe(footer);

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    sides.forEach((side) => grow(side, 1));
    return;
  }

  let isUpdateQueued = false;
  const queueUpdate = () => {
    if (isUpdateQueued) return;
    isUpdateQueued = true;
    requestAnimationFrame(() => {
      isUpdateQueued = false;
      const progress = scrollProgress(main);
      sides.forEach((side) => grow(side, progress));
    });
  };
  addEventListener('scroll', queueUpdate, { passive: true });
  addEventListener('resize', queueUpdate);
  new ResizeObserver(queueUpdate).observe(main); // the RSVP form changes the page's length
  queueUpdate();
});

/** 0 when the content is just coming into view below the photo, 1 when its end is reached. */
function scrollProgress(main) {
  const { top, height } = main.getBoundingClientRect();
  return clamp((innerHeight - top) / height);
}

function grow(side, progress) {
  side.style.setProperty('--growth', clamp(progress / STEM_GROWN_AT));
  side.querySelectorAll('[data-at]').forEach((plant) => {
    plant.style.setProperty('--bloom', clamp((progress - Number(plant.dataset.at)) / BLOOM_SPAN));
  });
}

function createSide(name) {
  const svg = svgElement('svg', {
    class: `flowers flowers--${name}`,
    viewBox: `0 0 ${DRAWING_WIDTH} ${DRAWING_HEIGHT}`,
    'aria-hidden': 'true',
  });
  const stem = svgElement('path', { class: 'flowers__stem', d: STEM, pathLength: 1 });
  const stemLength = stem.getTotalLength();
  const pointOnStem = (at) => stem.getPointAtLength(at * stemLength);

  // Mirrored inside the drawing: flipping the whole element with CSS blurs its lines.
  const drawing = svgElement('g', name === 'right' ? { transform: `translate(${DRAWING_WIDTH} 0) scale(-1 1)` } : {});
  drawing.append(
    stem,
    ...LEAVES.map((leaf) => createSprig(leaf, pointOnStem(leaf.at), leafParts())),
    ...BERRY_TWIGS.map((twig) => createSprig(twig, pointOnStem(twig.at), twigParts())),
    ...FLOWERS.map((flower) => createFlower(flower, pointOnStem(flower.isStemTip ? 1 : flower.at))),
  );
  svg.append(drawing);
  return svg;
}

/** A leaf or twig: it unfolds from the stem in one piece. */
function createSprig({ at, angle, size }, { x, y }, parts) {
  const position = svgElement('g', { transform: `translate(${x} ${y}) rotate(${angle}) scale(${size})`, 'data-at': at });
  const sprig = svgElement('g', { class: 'flowers__sprig' });
  sprig.append(...parts);
  position.append(sprig);
  return position;
}

function leafParts() {
  return [svgElement('path', { d: LEAF_SHAPE })];
}

function twigParts() {
  const berries = TWIG_BERRIES.map(([cx, cy]) => svgElement('circle', { class: 'flowers__berry', cx, cy, r: 3.2 }));
  return [svgElement('path', { class: 'flowers__twig', d: TWIG_SHAPE }), ...berries];
}

function createFlower({ kind, at, x, y, size, shade, tilt = 0, isStemTip }, stemPoint) {
  const plant = svgElement('g', {
    class: `flowers__plant flowers__plant--${shade}`,
    transform: `translate(${stemPoint.x} ${stemPoint.y})`,
    'data-at': at,
  });
  const position = svgElement('g', { transform: `translate(${x} ${y}) rotate(${tilt}) scale(${size})` });
  position.append(createHead(FLOWER_KINDS[kind]));
  if (!isStemTip) plant.append(createBranch(x, y));
  plant.append(position);
  return plant;
}

function createBranch(x, y) {
  return svgElement('path', { class: 'flowers__branch', d: `M0 0 Q${x * 0.2} ${y * 0.8} ${x} ${y}`, pathLength: 1 });
}

function createHead({ layers, centre }) {
  const head = svgElement('g', { class: 'flowers__head' });
  head.append(...layers.map(createLayer), ...CENTRES[centre].map(([tag, attributes]) => svgElement(tag, attributes)));
  return head;
}

/** Closed, every petal points up like a bud. CSS fans them out to their own angle as --bloom grows. */
function createLayer({ petal, angles, scale = 1 }) {
  const layer = svgElement('g', { transform: `scale(${scale})` });
  layer.append(...angles.map((angle) => {
    const element = svgElement('g', { class: 'flowers__petal' });
    element.style.setProperty('--angle', `${angle}deg`);
    element.append(
      svgElement('path', { d: PETALS[petal].outline }),
      svgElement('path', { class: 'flowers__veins', d: PETALS[petal].veins }),
    );
    return element;
  }));
  return layer;
}

function svgElement(tag, attributes) {
  const element = document.createElementNS(SVG_NS, tag);
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
  return element;
}

function clamp(value) {
  return Math.min(1, Math.max(0, value));
}
