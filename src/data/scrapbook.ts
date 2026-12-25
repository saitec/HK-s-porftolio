/**
 * The notebook on the homepage: who Shreyas is and what he thinks, in chapters, with stickers
 * and paper bits stuck in. Scrapbook.jsx shows it as a book whose pages turn.
 *
 * A chapter is one spread or more. A spread's title and a line under it head its left page (the
 * right page can have its own); its things fill both pages. A thing's place is in percent of the
 * page's width, for x, y and its width alike (a page is 143 of those tall). Things later in a
 * list lie on top of earlier ones.
 *
 * Everything said here is from something Shreyas has published or said in public (the sources
 * are in data/writing.ts and on the colophon). Keep it that way.
 *
 * The stickers are drawn by scripts/render-stickers.mjs. After adding one or changing one, run:
 *
 *   node scripts/render-scrapbook.mjs
 *
 * This file is read by that script with Node's own TypeScript support, so it imports nothing.
 */

/** Where a thing sits on its page, and where it leads when it's clicked */
interface Placed {
  page: 'left' | 'right';
  x: number;
  y: number;
  /** Width, in percent of the page's width; for a label or a stamp, the size of its words */
  w: number;
  /** Degrees, a few either way */
  tilt: number;
  /** A page on this site, or another site: clicking it goes there instead of turning */
  href?: string;
}

/**
 * How a picture is stuck in. print: a photo with a white border, taped on. polaroid: a white
 * frame with a wide foot, its label written on it. stamp: a postage stamp, perforated.
 * torn: torn out of a magazine. cutout: an object with its background removed. plain: a
 * cover or poster, no border, taped at a corner. sticker: a sticker, flat on the paper. button:
 * a pin badge. ink: a rubber stamp's print, in ink on the page.
 */
export type ScrapbookKind = 'print' | 'polaroid' | 'stamp' | 'torn' | 'cutout' | 'plain' | 'sticker' | 'button' | 'ink';

export interface ScrapbookPicture extends Placed {
  type: 'picture';
  /** Unique in the book; also the name of its small copy (public/images/scrapbook/<id>.webp) */
  id: string;
  src: string;
  /** Its name, read by screen readers */
  title: string;
  /** More about it, read with its name by screen readers */
  note?: string;
  kind: ScrapbookKind;
  /** A few words written next to it on the page (on a polaroid, on its foot) */
  label?: string;
  /**
   * Where the label goes: under the picture, ending at its right edge (when not set), from
   * its left edge or in its middle; or over it, the same three ways (`top-left`, `top`,
   * `top-right`). To keep clear of a picture that overlaps it.
   */
  labelAt?: 'left' | 'center' | 'top-left' | 'top' | 'top-right';
  /** The label moved from there, across and down, in the page's units (as x and y) */
  labelX?: number;
  labelY?: number;
  /**
   * How a print or a cover is held down, when not by its own strip of tape: `corners`, a strip
   * across each top corner; `none`, by nothing of its own (a strip of tape in the list
   * after it does it)
   */
  fix?: 'corners' | 'none';
}

/**
 * How a thing's words are set, when not as its kind usually is. In them, words may be marked:
 * **highlighted**, __underlined__, !!gone over in heavier ink!!, ~~crossed out~~, ((ringed))
 * or [a link](https://example.com)
 */
interface Worded {
  /** hand: the handwriting. marker: the titles' felt-tip. typed: a typewriter. print: the site's own font */
  font?: 'hand' | 'marker' | 'typed' | 'print';
  align?: 'left' | 'center' | 'right';
  /** The highlighter's colour (yellow when not set) */
  highlight?: string;
}

/** plain: masking tape. grid: see-through tape printed with squares. hazard: black and yellow
 * stripes. ruler: a tape measure's marks */
export type ScrapbookPattern = 'plain' | 'grid' | 'hazard' | 'ruler';

/** A strip of paper tape */
export interface ScrapbookTape extends Placed {
  type: 'tape';
  pattern: ScrapbookPattern;
  color: string;
}

/** A ticket: its title, a line or two, and a stub with a barcode */
export interface ScrapbookTicket extends Placed {
  type: 'ticket';
  title: string;
  lines: string[];
  color: string;
}

/** A till receipt, a list of lines and a total */
export interface ScrapbookReceipt extends Placed, Worded {
  type: 'receipt';
  title: string;
  lines: string[];
  total?: string;
  /** The words' size, in percent of the page's width: when not set, they grow with its width */
  size?: number;
}

/** A luggage tag on a string */
export interface ScrapbookTag extends Placed {
  type: 'tag';
  text: string;
  color: string;
}

/** A strip of label, a few words on it */
export interface ScrapbookLabel extends Placed, Worded {
  type: 'label';
  text: string;
  color: string;
  /** The words' size, in percent of the page's width: when not set, they grow with its width */
  size?: number;
}

/** A sticky note; its words, or a list of boxes to tick */
export interface ScrapbookNote extends Placed, Worded {
  type: 'note';
  /** A heading over the words: the writing gets smaller, and a list loses its boxes */
  title?: string;
  text?: string;
  list?: string[];
  color: string;
  /** The writing's size, for more words than the note's own size fits */
  size?: number;
  /** The room between lines, in lines (1.05 when not set) */
  spacing?: number;
}

/**
 * Doodles a developer draws in the margin of a maths notebook: sums, pi, an integral, a
 * square root, infinity, axes with a curve, a compass circle, a right triangle, a cube,
 * braces, a code tag, an arrow, a star, a bolt, a tick
 */
export type ScrapbookShape =
  | 'sigma'
  | 'pi'
  | 'integral'
  | 'sqrt'
  | 'infinity'
  | 'axes'
  | 'circle'
  | 'triangle'
  | 'cube'
  | 'braces'
  | 'code'
  | 'arrow'
  | 'star'
  | 'bolt'
  | 'check'
  | 'cross'
  // Wide lines, to divide a page: drawn on a box wider than tall
  | 'squiggle'
  | 'coil'
  | 'soundwave';

/** A doodle drawn on the page in pen or pencil: its colour is the ink's */
export interface ScrapbookDoodle extends Placed {
  type: 'doodle';
  shape: ScrapbookShape;
  color: string;
}

/**
 * A patch filled in with a marker, as in a sketchbook: strokes side by side, uneven at their
 * ends and darker where they overlap. Put before a picture in the list, it's a ground of
 * colour behind it.
 */
export interface ScrapbookMarker extends Placed {
  type: 'marker';
  color: string;
  /** How tall it is for its width (1 when not set) */
  ratio?: number;
  /** How many strokes (9 when not set), and which way they run (down when not set) */
  strokes?: number;
  across?: boolean;
  /** Picks the strokes' unevenness: the same number draws the same patch */
  seed?: number;
}

/**
 * A small drawing in marker and pencil, as in a sketchbook: pencil lines to set it out, a
 * marker fill, then its outline in ink.
 */
export interface ScrapbookDrawing extends Placed {
  type: 'drawing';
  shape: 'skateboard';
  /** The marker's colour, and a second for its details */
  color: string;
  accent: string;
}

/**
 * A disc, after the circles on a poster (Japanese Wine Day, by E. Richter): rings of flat
 * colour round a dot, outside in, now and then on a square of colour
 */
export interface ScrapbookDisc extends Placed {
  type: 'disc';
  rings: string[];
  square?: string;
}

/**
 * A brand's logo as a die-cut sticker, in the brand's colour: `brand` is a key in
 * data/brands.ts or a Simple Icons slug, `name` what screen readers say
 */
export interface ScrapbookLogo extends Placed {
  type: 'logo';
  brand: string;
  name: string;
  /**
   * What kind of sticker: a disc (when not set), a rounded square, the mark alone cut
   * round its edge, or a rubber stamp in the brand's ink
   */
  look?: 'round' | 'square' | 'cut' | 'stamp';
}

/** A rubber stamp, in ink */
export interface ScrapbookMark extends Placed {
  type: 'mark';
  text: string;
  color: string;
}

/**
 * Words written on the page: a heading in marker over them, if it has one. Without a y they flow
 * under the spread's title, one under another, on its left page (x, w and tilt unused)
 */
export interface ScrapbookText extends Omit<Placed, 'y'>, Worded {
  type: 'text';
  y?: number;
  heading?: string;
  /** (none for a heading on its own) */
  text?: string;
  /** The words' size, in percent of the page's width (6 when not set) */
  size?: number;
  /** The room between lines, in lines (1.08 when not set) */
  spacing?: number;
  /** Written lighter, for a note in the margin */
  quiet?: boolean;
  /** Its ink, when not the usual pen's */
  color?: string;
  /** Under a title: the room above it, in percent of the page's width, to leave space for stickers */
  gap?: number;
}

export type ScrapbookItem =
  | ScrapbookPicture
  | ScrapbookTape
  | ScrapbookTicket
  | ScrapbookReceipt
  | ScrapbookTag
  | ScrapbookLabel
  | ScrapbookNote
  | ScrapbookDoodle
  | ScrapbookMarker
  | ScrapbookDrawing
  | ScrapbookDisc
  | ScrapbookMark
  | ScrapbookLogo
  | ScrapbookText;

/** One spread: its slug, the heading of its left page, its things */
export interface ScrapbookSpread {
  slug: string;
  title: string;
  /** Written by hand under the title; also the page's description */
  subtitle: string;
  /** Whether the left page carries on the part before it rather than starting one: it says
      so in a line, not a title */
  continued?: boolean;
  /** How far the left page's heading is moved from its place, in page units (the scrapbook
      editor sets it when the heading is dragged); the right page's is in `right` */
  titleAt?: { x: number; y: number };
  /** The right page's own title, when it's about something else than the left; `continued`
      when it carries on the left's part */
  /** slug: the right page's own name in the address (#scrapbook/<slug>), for a link to it
      alone: on a phone it opens on that page rather than on the left one */
  right?: { title: string; subtitle?: string; continued?: boolean; slug?: string; titleAt?: { x: number; y: number } };
  items: ScrapbookItem[];
}

export interface ScrapbookChapter {
  slug: string;
  /** Its name in the index */
  title: string;
  /** Its index tab, sticking out of the book's edge: a word or two and a colour (none: no tab) */
  tab?: { label: string; color: string };
  spreads: ScrapbookSpread[];
}

export interface ScrapbookVolume {
  /** In the heading of the first page */
  name: string;
  /** The label on the cover: a name in marker, a note in felt-tip under it ("scrapbook",
      "the long version" when not set) */
  label?: { name: string; note: string } | false;
  /** The colour of the cover */
  cover: string;
  /** When it was last added to, for the tag on the first page */
  updated: string;
  chapters: ScrapbookChapter[];
  /** More things stuck on the cover, the contents, the first page and the last */
  extras: { cover: ScrapbookItem[]; contents: ScrapbookItem[]; intro: ScrapbookItem[];  };
}

// The colours the paper bits come in: a poster's set (Japanese Wine Day, by E. Richter),
// full and flat, with kraft and cream for plain paper
// (They are also the editor's swatches, read from this file by scripts/scrapbook-editor/save.mjs,
// so a colour can be listed here before anything in the book uses it)
// The index tabs, and each chapter's cardstock with them, take the website's own hues (the
// --hue-* and --ink-* tokens in global.css); the last three are those hues mixed, for ten
const TAB = {
  yellow: '#f5c42c',
  orange: '#f26a1b',
  aluminium: '#b8bcbe',
  red: '#e2332a',
  cobalt: '#2453d6',
  green: '#86d63e',
  cream: '#eee8da',
  sand: '#f1d88c',
  oxblood: '#862621',
  pink: '#f2a7b9',
};
const SKY = '#4597c9';
// Masking tape, and the inks the doodles are drawn in: a red pen, a pencil
const RED_PEN = '#c8382c';
const PENCIL = '#55565a';

/** A sticker (src/assets/scrapbook/stickers/<id>.png), or a rubber stamp's print, in ink */
const INKED = new Set(['your-problem']);
const sticker = (id: string, title: string, at: Placed): ScrapbookPicture => ({
  type: 'picture',
  id: `sticker-${id}`,
  src: `src/assets/scrapbook/stickers/${id}.png`,
  title,
  kind: INKED.has(id) ? 'ink' : 'cutout',
  ...at,
});

// The essays the pages come from
const MEDIUM = 'https://medium.com/@shreyaskaranth';
const PROSE = 'https://medium.com/product-in-prose';
const INTERVIEW = 'https://nirantk.com/writing/shreyas/';
const NOTES_ESSAY = `${MEDIUM}/how-i-wrote-1000-notes-over-3-years-64aafa74f96f`;
const ENTERPRISE = `${PROSE}/uss-enterprise-101-33535190ec29`;
const USER = `${PROSE}/know-your-user-part-1-ac0aea1ca115`;
const NEIGHBOUR = `${PROSE}/know-thy-neighbour-a-primer-on-competitor-analysis-bae4d471bd0b`;
const GILBERT = `${MEDIUM}/a-sunday-morning-with-a-nobel-laureate-18082819c0bc`;
const INTENSITY = `${MEDIUM}/intensity-or-consistency-75a3fee65b95`;
const OUTCOME = `${MEDIUM}/am-i-process-oriented-or-outcome-oriented-176e1317bafe`;

/** Words under a page's title, one paragraph under another */
const say = (page: 'left' | 'right', text: string, more: Partial<ScrapbookText> = {}): ScrapbookText => ({ type: 'text', text, page, x: 0, w: 0, tilt: 0, size: 5.9, ...more });
/** Words put somewhere on the page */
const put = (page: 'left' | 'right', x: number, y: number, w: number, text: string, more: Partial<ScrapbookText> = {}): ScrapbookText => ({ type: 'text', text, page, x, y, w, tilt: 0, size: 5.9, ...more });

export const scrapbook: ScrapbookVolume = {
  name: "things I wrote down",
  label: { name: 'notes', note: "(there's a lot)" },
  cover: '#14443c',
  updated: 'Dec 2026',
  chapters: [
    {
      slug: 'hello',
      title: 'hello',
      tab: { label: 'hello', color: TAB.yellow },
      spreads: [
        {
          slug: 'hello',
          title: 'Hello',
          subtitle: "I'm Shreyas. I'll keep it short",
          right: { title: 'One company', subtitle: 'six job titles' },
          items: [
            say('left', "I'm a !!product manager!! in Bengaluru. I used to be an !!engineer!!, so I've been on both ends of the question **how hard can it be?**"),
            say('left', 'I studied computer science at R. V. College of Engineering, joined !!Soroco!! as an intern in 2016 and kept getting new job titles.'),
            say('left', "(I don't really talk much. The notebook was a better idea.)", { quiet: true }),
            sticker('auto', 'A Bengaluru auto rickshaw', { page: 'left', x: 53, y: 107, w: 36, tilt: -4 }),
            sticker('tabebuia', 'Tabebuia in bloom', { page: 'left', x: 11, y: 107, w: 29, tilt: 5 }),
            {
              type: 'receipt', title: 'Soroco, 2016 on',
              lines: ['1 x Intern', '1 x Software Engineer', '1 x Senior Engineer', '1 x Technical Lead', '1 x Product Manager', '1 x Senior PM'],
              total: '1 company', page: 'right', x: 9, y: 33, w: 62, tilt: -2, size: 5.9,
            },
            sticker('intern', 'An intern badge, 2016', { page: 'right', x: 69, y: 30, w: 25, tilt: 9 }),
            sticker('ex-engineer', 'Ex-engineer', { page: 'right', x: 70, y: 80, w: 24, tilt: -7 }),
            put('right', 11, 112, 78, 'Titles 4 and 5 are the interesting bit. More on that __two chapters down__.', { tilt: -1 }),
          ],
        },
      ],
    },
    {
      slug: 'notes',
      title: '1,150 notes',
      tab: { label: 'notes', color: TAB.pink },
      spreads: [
        {
          slug: 'notes',
          title: '1,150 notes',
          subtitle: 'in under four years',
          right: { title: 'The system', subtitle: "it's barely a system" },
          items: [
            say('left', 'I forget things. In college that was fine, there were only !!two things!! to remember.'),
            say('left', "Five months into my first job, it wasn't. So in May 2016 I started writing everything down. By January 2020 I had ~~a few~~ **1,150 notes**."),
            say('left', "Ask me about a meeting from six months ago and I can [look it up](" + NOTES_ESSAY + ")."),
            sticker('notebooks', 'A pile of notebooks: 1,150', { page: 'left', x: 57, y: 108, w: 32, tilt: 4 }),
            sticker('noted', 'Noted.', { page: 'left', x: 14, y: 111, w: 26, tilt: -9 }),
            {
              type: 'note', color: '#ffe27a', title: 'every single morning',
              list: ['Open one new note', 'To-do list goes on top', 'Everything else, under it', 'Keep it open all day', 'Miss when the list was short'],
              page: 'right', x: 9, y: 33, w: 62, tilt: -2, size: 6.2, spacing: 1.02,
            },
            sticker('pencil', 'A pencil', { page: 'right', x: 72, y: 38, w: 22, tilt: 6 }),
            put('right', 10, 97, 82, 'They lived in Evernote, until I read it had changed CEO !!twice in three years!!. I packed up all 1,150 and moved to Notion.', { tilt: -0.6 }),
            { type: 'logo', brand: 'evernote', name: 'Evernote', look: 'round', page: 'right', x: 30, y: 127, w: 9, tilt: -7 },
            { type: 'doodle', shape: 'arrow', color: RED_PEN, page: 'right', x: 42, y: 126.5, w: 11, tilt: 8 },
            { type: 'logo', brand: 'notion', name: 'Notion', look: 'square', page: 'right', x: 56, y: 127, w: 9, tilt: 5 },
          ],
        },
      ],
    },
    {
      slug: 'switch',
      title: 'the switch',
      tab: { label: 'switch', color: TAB.orange },
      spreads: [
        {
          slug: 'switch',
          title: 'The switch',
          subtitle: 'engineer to product manager',
          right: { title: 'What got harder', subtitle: 'I was going to say six things' },
          items: [
            say('left', 'I was still in tech when I noticed **90% of the articles I read** were about product. A clue.'),
            say('left', 'So I moved. My first big thing was one screen to run all our automation. We made it for ourselves. Then customers wanted it too, so we sold it.'),
            say('left', "I also like giving demos. I did not see that coming."),
            { type: 'note', color: '#9fdc6c', text: 'Code gave me instant gratification.', page: 'left', x: 12, y: 108, w: 31, tilt: -5, size: 6.1 },
            put('left', 48, 110, 42, "Product doesn't do that. You find out if you were right in a few months.", { tilt: 1.5, size: 5.6 }),
            put('right', 9, 34.5, 84, "1. Not opening the code", { size: 6.1 }),
            put('right', 9, 44.5, 84, "2. Writing for people who don't code", { size: 6.1 }),
            put('right', 9, 54.5, 84, "3. Being organised. Pretty crazy", { size: 6.1 }),
            put('right', 9, 64.5, 84, "4. Saying 'not now' to nice people", { size: 6.1 }),
            put('right', 9, 74.5, 84, "5. Being accountable for things I ((don't control))", { size: 6.1 }),
            put('right', 9, 90.5, 84, "6. Nobody's job? **My job**", { size: 6.1, highlight: '#ffb3d1' }),
            put('right', 9, 100.5, 84, "7. Waiting ages for any feedback", { size: 6.1 }),
            sticker('your-problem', 'Still your problem', { page: 'right', x: 49, y: 114, w: 40, tilt: -8 }),
            put('right', 9, 117, 38, "[the long answer](" + INTERVIEW + ")", { tilt: -2 }),
          ],
        },
      ],
    },
    {
      slug: 'enterprise',
      title: 'enterprise',
      tab: { label: 'users', color: TAB.cobalt },
      spreads: [
        {
          slug: 'enterprise',
          title: 'Two users',
          subtitle: 'one of them has the money',
          right: { title: 'Enterprise', subtitle: 'compared to a normal app' },
          items: [
            say('left', "The !!buyer!! signs the cheque and may never open the thing. The !!end user!! opens it every day and nobody asked them."),
            say('left', "Build for the buyer and **you sell more**. Build for the end user and **they stay**. You need both. Sorry."),
            say('left', "[How to get to know them](" + USER + ")", { gap: 1 }),
            sticker('user-buyer', 'User is not equal to buyer', { page: 'left', x: 44, y: 98, w: 48, tilt: 5 }),
            { type: 'note', color: '#8ecbff', title: 'AAA', list: ['Access', 'Ask', 'Apply'], page: 'left', x: 10, y: 99, w: 30, tilt: -4, size: 6.4 },
            put('right', 9, 34, 84, "You can just ring your customers", { heading: 'easier', size: 5.9 }),
            put('right', 9, 50, 84, "Success is a number with a currency sign", { size: 5.9 }),
            put('right', 9, 69, 84, "A few hundred new users is a good week", { heading: 'harder', size: 5.9 }),
            put('right', 9, 91, 84, "One customer is 20% of revenue. Their odd request is now __a feature__", { size: 5.9 }),
            put('right', 9, 109, 46, "Competitors won't show you a thing", { size: 5.9 }),
            sticker('saucer', 'A flying saucer taking a briefcase', { page: 'right', x: 60, y: 107, w: 31, tilt: 6, href: ENTERPRISE }),
            put('right', 9, 126, 48, "[more, plus a spaceship](" + ENTERPRISE + ")", { size: 5.9, tilt: -1 }),
          ],
        },
      ],
    },
    {
      slug: 'eight-years',
      title: 'eight years',
      tab: { label: '8 yrs', color: TAB.green },
      spreads: [
        {
          slug: 'eight-years',
          title: 'Walter Gilbert',
          subtitle: 'came to our office one Sunday',
          right: { title: 'Eight years', subtitle: "or don't start" },
          items: [
            say('left', 'He was a physicist. Then he was a biologist, and got a !!Nobel prize!! for it. Then he co-founded Biogen. Then he became **an artist**.'),
            say('left', "One of his experiments used to take days and a room full of postdocs. A first-year student can now do it in half an hour."),
            sticker('dna', 'A strand of DNA', { page: 'left', x: 66, y: 103, w: 27, tilt: 4 }),
            { type: 'note', color: '#ffc2d9', text: 'Find a field you like to gossip about.', page: 'left', x: 11, y: 104, w: 33, tilt: -4, size: 6.6 },
            put('left', 47, 107, 20, '[the notes I took](' + GILBERT + ')', { size: 5.6, tilt: 1 }),
            put('left', 47, 126, 19, 'Francis Crick, via Walter', { size: 4.6, tilt: -2, quiet: true }),
            put('right', 9, 34, 84, "He said only pick a thing if you'd give it **at least eight years**. My sums say the same:"),
            { type: 'receipt', title: 'one new career', lines: ['2 yrs: learn the basics', '2 yrs: do what was expected', '2 to 5 yrs: something new'], total: 'about 8 years', page: 'right', x: 8, y: 60, w: 62, tilt: -2, size: 5.5 },
            sticker('eight-years', 'A medal for eight years', { page: 'right', x: 69, y: 56, w: 26, tilt: 8 }),
            put('right', 9, 104, 55, "How does he handle the highs and lows? Champagne for the highs. He !!forgets!! the lows.", { tilt: -1 }),
            sticker('champagne', 'A bottle of champagne, for the highs', { page: 'right', x: 67, y: 99, w: 27, tilt: 3 }),
          ],
        },
      ],
    },
    {
      slug: 'questions',
      title: 'two questions',
      tab: { label: 'doubts', color: TAB.red },
      spreads: [
        {
          slug: 'questions',
          title: 'Process or outcome?',
          subtitle: "it's a trick question",
          right: { title: 'Steady or intense?', subtitle: "this one isn't" },
          items: [
            say('left', "Everyone cares about the outcome. The only thing that changes is **when they check**."),
            { type: 'doodle', shape: 'soundwave', color: PENCIL, page: 'left', x: 10, y: 74, w: 78, tilt: 0 },
            put('left', 9, 83, 26, 'in a few days', { size: 5.4, tilt: -2 }),
            put('left', 64, 83, 26, 'in a few years', { size: 5.4, tilt: 2, align: 'right' }),
            put('left', 60, 64, 34, 'me, roughly', { size: 5.8, color: RED_PEN, tilt: -3 }),
            { type: 'doodle', shape: 'cross', color: RED_PEN, page: 'left', x: 69, y: 71.5, w: 8, tilt: 6 },
            put('left', 9, 106, 84, "Someone on your team checks on Friday. Someone else checks in 2030. It helps to [know which is which](" + OUTCOME + ")."),
            say('right', "Ten days of work. You can do 10% a day, or 5% today, 15% tomorrow and see how it goes. Both get done."),
            say('right', "Big companies like steady. A startup's plan looks like a speck of dust ((being bumped around)), so it needs the other kind."),
            say('right', "I'm the other kind. I'm trying to be [a little more consistent](" + INTENSITY + ") day by day. Some days."),
            sticker('coffee', 'A tumbler of filter coffee', { page: 'right', x: 60, y: 106, w: 30, tilt: 4 }),
            put('right', 12, 119, 44, 'consistency: one of these, daily', { tilt: -4, size: 5.6, color: RED_PEN }),
          ],
        },
      ],
    },
    {
      slug: 'writing',
      title: 'the long versions',
      tab: { label: 'essays', color: TAB.sand },
      spreads: [
        {
          slug: 'writing',
          title: 'The essays',
          subtitle: 'seven of them, 2018 to 2021',
          right: { title: 'Know thy user', subtitle: 'part 2', slug: 'part-2' },
          items: [
            put('left', 9, 36, 84, "[Know thy user, part 1](" + USER + ")", { size: 6.2 }),
            put('left', 9, 45.5, 84, "[Know thy neighbour](" + NEIGHBOUR + ")", { size: 6.2 }),
            put('left', 9, 55, 84, "[USS Enterprise 101](" + ENTERPRISE + ")", { size: 6.2 }),
            put('left', 9, 64.5, 84, "[How I wrote 1000+ notes](" + NOTES_ESSAY + ")", { size: 6.2 }),
            put('left', 9, 74, 84, "[A Sunday with a Nobel laureate](" + GILBERT + ")", { size: 6.2 }),
            put('left', 9, 83.5, 84, "[Intensity or consistency?](" + INTENSITY + ")", { size: 6.2 }),
            put('left', 9, 93, 84, "[Process or outcome?](" + OUTCOME + ")", { size: 6.2 }),
            put('left', 9, 110, 56, "The first three I wrote for !!Product in Prose!!, with Pallavi Sreerama.", { tilt: -1, size: 5.6 }),
            sticker('quiet', 'A speech bubble with three dots', { page: 'left', x: 67, y: 106, w: 26, tilt: 7 }),
            sticker('watch-this-space', 'Watch this space', { page: 'right', x: 29, y: 52, w: 42, tilt: -6 }),
            put('right', 9, 124, 82, '* since January 2021', { size: 5.2, quiet: true, align: 'right' }),
            put('right', 20, 98, 60, 'coming soon*', { size: 7.4, align: 'center', tilt: -2 }),
          ],
        },
      ],
    },
  ],
  extras: {
    cover: [
      sticker('noted', 'Noted.', { page: 'right', x: 63, y: 12, w: 29, tilt: 12 }),
      sticker('auto', 'A Bengaluru auto rickshaw', { page: 'right', x: 14, y: 108, w: 37, tilt: -6 }),
      sticker('tabebuia', 'Tabebuia in bloom', { page: 'right', x: 13, y: 12, w: 30, tilt: -8 }),
      sticker('user-buyer', 'User is not equal to buyer', { page: 'right', x: 55, y: 91, w: 37, tilt: 7 }),
      sticker('ex-engineer', 'Ex-engineer', { page: 'right', x: 15, y: 73, w: 25, tilt: -9 }),
      sticker('saucer', 'A flying saucer', { page: 'right', x: 66, y: 65, w: 25, tilt: 9 }),
      sticker('coffee', 'A tumbler of filter coffee', { page: 'right', x: 69, y: 117, w: 22, tilt: -5 }),
      sticker('quiet', 'A speech bubble with three dots', { page: 'right', x: 43, y: 72, w: 19, tilt: -4 }),
    ],
    contents: [{ type: 'tape', pattern: 'plain', color: TAB.pink, page: 'left', x: 62, y: 6, w: 28, tilt: 8 }],
    intro: [
      { type: 'marker', color: '#9fdc6c', page: 'right', x: 8, y: 13, w: 44, tilt: -4, seed: 4 },
      sticker('notey', 'Notey, a small notebook with a face', { page: 'right', x: 10, y: 12, w: 40, tilt: -5 }),
      put('right', 58, 18, 36, 'this is !!Notey!!. It stands in for a photo of me.', { tilt: 3 }),
      put('right', 9, 68, 84, "I write things down at work. This is **the short version**: how I went from code to product, who really uses enterprise software, and what a Nobel laureate said about __eight years__.", { tilt: -0.6 }),
      put('right', 9, 112, 60, "If you'd rather press buttons, [there are some](/thinking/).", { tilt: -1 }),
      sticker('pencil', 'A pencil', { page: 'right', x: 70, y: 105, w: 24, tilt: 10 }),
      { type: 'tape', pattern: 'plain', color: SKY, page: 'right', x: 18, y: 7, w: 22, tilt: -8 },
    ],
  },
};

/** Every picture in the book, once each: on the cover, the first pages and the chapters */
const all = [
  ...scrapbook.extras.cover,
  ...scrapbook.extras.contents,
  ...scrapbook.extras.intro,
  ...scrapbook.chapters.flatMap((chapter) => chapter.spreads.flatMap((spread) => spread.items)),
].filter((item): item is ScrapbookPicture => item.type === 'picture');
export const scrapbookPictures = [...new Map(all.map((picture) => [picture.id, picture])).values()];
