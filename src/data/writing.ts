/** What Shreyas has published, newest first. Dates and titles as on Medium; the notes are new */
export interface Piece {
  title: string;
  href: string;
  date: string;
  note: string;
}

export const writing: Piece[] = [
  { title: 'Know thy user, part 1', href: 'https://medium.com/product-in-prose/know-your-user-part-1-ac0aea1ca115', date: 'Jan 2021', note: 'There are two of them, and they want different things.' },
  { title: 'Know thy neighbour', href: 'https://medium.com/product-in-prose/know-thy-neighbour-a-primer-on-competitor-analysis-bae4d471bd0b', date: 'Aug 2020', note: 'Watching competitors without copying them. Once a quarter is plenty.' },
  { title: 'USS Enterprise 101', href: 'https://medium.com/product-in-prose/uss-enterprise-101-33535190ec29', date: 'Jun 2020', note: 'What changes when your customer is a company. Very little Star Trek.' },
  { title: 'How I wrote 1000+ notes over ~3 years', href: 'https://medium.com/@shreyaskaranth/how-i-wrote-1000-notes-over-3-years-64aafa74f96f', date: 'Jan 2020', note: 'A forgetful person finds a system.' },
  { title: 'A Sunday morning with a Nobel laureate', href: 'https://medium.com/@shreyaskaranth/a-sunday-morning-with-a-nobel-laureate-18082819c0bc', date: 'Jan 2019', note: 'Walter Gilbert came to the office. I took notes, obviously.' },
  { title: 'Intensity or consistency?', href: 'https://medium.com/@shreyaskaranth/intensity-or-consistency-75a3fee65b95', date: 'Jan 2019', note: 'Two ways to get ten days of work done.' },
  { title: 'Am I process-oriented or outcome-oriented?', href: 'https://medium.com/@shreyaskaranth/am-i-process-oriented-or-outcome-oriented-176e1317bafe', date: 'Oct 2018', note: 'Trick question.' },
];
