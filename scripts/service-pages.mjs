// Writes the four service pages (attic storage, ladders, roof vents, insulation) from index.html's own parts,
// so they look and behave exactly as the homepage does: the same head, header, hero, quote form, trust strip,
// reviews band, sections, FAQ, call to action and footer, with each page's own copy (PAGES, below).
//
// Run from the repo root after changing index.html or this file:  node scripts/service-pages.mjs
// --check exits 1 if a page is out of date (nothing is written).
//
// Every part copied from index.html is found by its section comment (<!-- Room --> ... <!-- /Room -->), so
// edit the homepage as usual and run this again. Copy that is only on a service page lives here.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const SITE = 'https://atticworx.com.au';
// The homepage's own answer. Naming suburbs or regions here waits for Nathan (the owner) to confirm the list.
const AREAS = "We're based in Marion and install across Adelaide.";
const home = readFileSync('index.html', 'utf8');

/* ---------- Parts of the homepage ---------- */
const cut = (from, to, src = home) => {
  const a = src.indexOf(from);
  const b = src.indexOf(to, a + from.length);
  if (a < 0 || b < 0) throw new Error(`index.html: can't find ${from} … ${to}`);
  return src.slice(a, b + to.length);
};
// The stylesheet and script as index.html loads them (the names scripts/build-assets.mjs gave them)
const cssHref = home.match(/<link rel="stylesheet" href="([^"]+)">/)[1];
const jsSrc = home.match(/<script src="([^"]+)" defer><\/script>/)[1];
const part = (name) => cut(`<!-- ${name} -->`, `<!-- /${name} -->`);

const noscriptStyles = cut('<head>', '</head>').match(/<noscript><style>[\s\S]*?<\/style><\/noscript>/g).join('\n');
const bodyStart = cut('<body>', 'Skip to content</a>');
const headerAndMenu = home.slice(home.indexOf('<header class="site-header"'), home.indexOf('<main id="main">')).trimEnd();
const quoteForm = part('Quote form');
const trust = part('Trust strip');
const proofband = cut('<!-- Reviews band', '<!-- /Reviews band -->');
const room = part('Room');
const how = part('How it works');
const results = cut('<!-- Before & after -->', '<!-- /Before & after -->');
const work = part('Recent work');
const cta = part('Final call to action');
const footer = cut('<footer class="site-footer">', '</footer>\n\n<div class="action-bar"').replace(/\n\n<div class="action-bar"$/, '');
const actionBar = cut('<div class="action-bar"', '</div>');
const specLine = cut('<p class="spec-line"', '</p>');
const promo = cut('<!-- SolarKing promo', '<p class="spec-line"').replace(/\s*<p class="spec-line"$/, '');
const card = (kind) => {
  const m = home.match(new RegExp(`<article class="svc svc-${kind}">[\\s\\S]*?</article>`));
  if (!m) throw new Error(`index.html: no svc-${kind} card`);
  return m[0];
};
const reviewsSection = part('Reviews');
const review = (name, feature = false) => {
  const all = reviewsSection.match(/<figure class="review[^"]*" data-reveal>[\s\S]*?<\/figure>/g);
  const found = all.find((f) => f.includes(`<strong>${name}</strong>`));
  if (!found) throw new Error(`index.html: no review by ${name}`);
  return found.replace(/class="review[^"]*"/, feature ? 'class="review review-feature"' : 'class="review"');
};
const reviewQuote = (name) => review(name).match(/<blockquote>([\s\S]*?)<\/blockquote>/)[1];
const stars = cut('<span class="stars" role="img" aria-label="5 out of 5 stars">', '</span><strong>', part('Garage story')).replace(/<strong>$/, ''); // the pull quote's five stars

/* ---------- Helpers ---------- */
const ARROW = '<svg class="icon" aria-hidden="true"><use href="#i-arrow"></use></svg>';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const text = (html) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const indent = (html, n) => html.split('\n').map((l) => (l ? ' '.repeat(n) + l : l)).join('\n');

const pic = (name, widths, ext, w, h, alt, sizes) => {
  const set = (fmt) => widths.map((x) => `assets/img/${name}-${x}.${fmt} ${x}w`).join(', ');
  return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="assets/img/${name}-${ext}.jpg" width="${w}" height="${h}" alt="${esc(alt)}" loading="lazy" decoding="async"></picture>`;
};
const STORY_SIZES = '(min-width: 1320px) 293px, (min-width: 861px) 22.5vw, 46vw';

// The headline, word by word, as the homepage's is (the hero's CSS raises each word in turn)
const h1 = (plain, lit) => {
  let i = 0;
  const words = (s) => s.split(' ').map((w) => `<span class="w"><span style="--w:${i++}">${w}</span></span>`).join(' ');
  return `${words(plain)} <span class="hl">${words(lit)}</span>`;
};

const faqHtml = (faqs) => faqs.map((f, i) => `        <details class="faq-item" data-rule name="faq"${i === 0 ? ' open' : ''}>
          <summary>${f.q}<span class="faq-toggle" aria-hidden="true"></span></summary>
          <div class="faq-answer">${f.a.map((p) => `<p>${p}</p>`).join('')}</div>
        </details>`).join('\n');

const feature = (f) => `        <article class="feature" data-reveal>
          <span class="feature-icon"><svg class="icon" aria-hidden="true"><use href="#i-${f.icon}"></use></svg></span>
          <h3>${f.title}</h3>
          <p>${f.body}</p>${f.link ? `\n          <a class="text-link" href="${f.link[0]}">${f.link[1]} ${ARROW}</a>` : ''}
        </article>`;

/* ---------- The pages ---------- */
const PAGES = [
  {
    slug: 'attic-storage-adelaide',
    kind: 'storage',
    service: 'Attic storage floors',
    title: 'Attic Storage Adelaide | Roof Storage Floors | Attic Worx',
    description: "A walk-on storage floor across your roof space plus a pull-down ladder, usually installed in 4–5 hours. Adelaide homes priced online, no home visit needed.",
    hero: {
      img: 'hero-storage',
      alt: 'A finished storage floor running the length of a roof space, with the open manhole in the middle',
      stamp: 'Attic storage, Adelaide',
      h1: ['Attic storage floors', 'for Adelaide homes.'],
      lede: 'We floor your roof space, fit a pull-down ladder and hand you a clean, usable storage area. A standard install takes <span class="nw">4–5 hours</span>, and same-day installs are available.',
    },
    story: {
      eyebrow: 'Roof space storage',
      h2: 'A real floor, not a few loose boards.',
      copy: [
        'Most roof spaces are open joists and loose insulation, with nowhere to stand and nowhere to put a box down. We build a level, walk-on floor across the space you choose, on a frame of framing timber, decked with 19mm termite-treated particleboard.',
        "Nothing structural changes, so there's no council approval to wait for. Add a pull-down ladder and getting things up and down is as easy as pulling it down.",
      ],
      quote: 'Lisa I',
      side: () => `<div class="compare-wrap" data-reveal>
        <div class="compare-pair">
          <figure>
            ${pic('work-floor', [400, 700, 1000], 800, 800, 1067, 'A wide, level storage floor under the roof trusses', STORY_SIZES)}
            <figcaption class="photo-tag">The floor</figcaption>
          </figure>
          <figure>
            ${pic('work-boxes', [400, 700], 700, 700, 933, 'Storage tubs, archive boxes and suitcases on a new attic floor', STORY_SIZES)}
            <figcaption class="photo-tag photo-tag-after">Put to use</figcaption>
          </figure>
        </div>
      </div>`,
      after: specLine,
    },
    features: {
      eyebrow: "What's included",
      h2: 'Everything you need to use the space.',
      lede: "One visit, usually 4–5 hours. Here's what goes in.",
      items: [
        { icon: 'layers', title: 'A level floor', body: 'Framing timber battens and frame, decked with 19mm termite-treated particleboard, sized to the space you need.' },
        { icon: 'ladder', title: 'Easy access', body: "A quality pull-down ladder fitted to your manhole, so you're not balancing on a step ladder to get up there.", link: ['/attic-ladders-adelaide', 'More on attic ladders'] },
        { icon: 'check', title: 'No structural changes', body: "We don't alter any structural elements, we only add framing timber, so you don't need council approval." },
        { icon: 'box', title: 'Room for the bulky things', body: 'Clothing, boxes, sports equipment, camping gear and more. If it fits through the hatch, it can go up there.' },
      ],
    },
    sections: [room, results, how],
    others: ['ladder', 'vent', 'insulation'],
    reviews: { feature: 'Carly Neale', rest: ['Kyle M', 'Heather', 'Geoffrey Newnham', 'Matthew Teague', 'Fina Close', 'Ryan', 'Emma and Jamie Clayton', 'Myles Wallace'] },
    faqs: [
      { q: 'Do you need to see my property first?', a: ["No. We can give you a valid price and options from a few questions, and we've worked on every type of house in Adelaide.", "If you accept the price, we can often quote and install on the same day. If we can't find a suitable space, there's no charge."] },
      { q: 'Do I need council approval?', a: ["No. Using your roof space for storage doesn't need council approval. We don't alter any structural elements. We only add framing timber."] },
      { q: 'How long does an install take?', a: ['A standard ladder and storage floor takes around 4–5 hours, and we leave the area clean. Same-day installs are available.'] },
      { q: 'How much storage space do I need?', a: ['As a rough guide, about 5 archive boxes fit per square metre of floor, allowing for a walkway and the low edges: 8 m² holds about 40, 12 m² about 60 and 20 m² about 100. Use the slider above to size yours, then price that floor.'] },
      { q: 'What can I store up there?', a: ['Clothing, boxes, sports equipment, camping gear and more. If it fits through the hatch, it can go in your new storage space.'] },
      { q: 'What materials do you use?', a: ['Framing timber for the battens and frame, and 19mm termite-treated particleboard for the floor. We also offer a range of carefully selected, quality attic ladders.'] },
      { q: 'Which areas do you cover?', a: [AREAS] },
    ],
  },
  {
    slug: 'attic-ladders-adelaide',
    kind: 'ladder',
    service: 'Pull-down attic ladders',
    title: 'Attic Ladders Adelaide | Pull-Down Ladders | Attic Worx',
    description: 'Pull-down attic ladders fitted to your manhole across Adelaide, in the garage, hallway or laundry. Get a free price online, no home visit needed.',
    hero: {
      img: 'hero-ladder',
      alt: 'A timber pull-down attic ladder fitted to a ceiling hatch',
      stamp: 'Attic ladders, Adelaide',
      h1: ['Pull-down attic ladders', 'fitted across Adelaide.'],
      lede: 'A quality folding ladder fitted to your manhole, so getting into the roof is as easy as pulling it down. No more balancing on a step ladder.',
    },
    story: {
      eyebrow: 'Attic ladders',
      h2: 'Getting up there should be the easy part.',
      copy: [
        "A manhole and a wobbly step ladder make the roof space somewhere you avoid. We fit a quality folding ladder to your manhole: pull it down, climb up, and fold it back into the ceiling when you're done.",
        "We fit ladders in garages, hallways and laundries. Add a storage floor and there's a safe place to step off at the top, and somewhere to put things.",
      ],
      quote: 'Roger Bean',
      side: () => `<div class="compare-wrap" data-reveal>
        <div class="compare-pair">
          <figure>
            ${pic('work-folded', [400, 700, 1000], 800, 800, 1067, 'A timber attic ladder folded away in a ceiling hatch', STORY_SIZES)}
            <figcaption class="photo-tag">Folded away</figcaption>
          </figure>
          <figure>
            ${pic('work-garage', [400, 700, 1000], 800, 800, 1067, 'A timber attic ladder pulled down in a garage, up to a storage floor', STORY_SIZES)}
            <figcaption class="photo-tag photo-tag-after">Pulled down</figcaption>
          </figure>
        </div>
      </div>`,
    },
    features: {
      eyebrow: 'How it works for you',
      h2: 'A ladder that suits your home.',
      lede: 'Tell us where your manhole is and we price it from there. No home visit needed.',
      items: [
        { icon: 'ladder', title: 'Fitted to your manhole', body: 'In the garage, the hallway, the laundry or wherever your ceiling hatch is.' },
        { icon: 'check', title: 'Quality ladders', body: 'We offer a range of carefully selected, quality attic ladders, and fit the one that suits your home.' },
        { icon: 'layers', title: 'Pairs with a floor', body: "Add a storage floor and there's a safe place to step off at the top. A ladder and floor together take around 4–5 hours.", link: ['/attic-storage-adelaide', 'More on attic storage'] },
      ],
    },
    sections: [work, how],
    others: ['storage', 'vent', 'insulation'],
    reviews: { feature: 'Greg Walters', rest: ['Carly Neale', 'jack tagni', 'Craig Smith', 'Nick Michalak', 'Sheree', 'Gavin Woolford', 'Kyle M'] },
    faqs: [
      { q: 'Do you need to see my property first?', a: ["No. We can give you a valid price and options from a few questions, and we've worked on every type of house in Adelaide.", 'If you accept the price, we can often quote and install on the same day.'] },
      { q: 'Where can you fit an attic ladder?', a: ['Where your manhole is: we fit ladders in garages, hallways and laundries. Tell us where yours is in the quote form and we price it from there.'] },
      { q: 'How long does it take?', a: ['A standard ladder and storage floor together take around 4–5 hours, and same-day installs are available.'] },
      { q: 'What ladders do you use?', a: ['We offer a range of carefully selected, quality attic ladders. For storage floors we use framing timber and 19mm termite-treated particleboard.'] },
      { q: 'Do I need council approval?', a: ["No. Using your roof space for storage doesn't need council approval. We don't alter any structural elements."] },
      { q: 'Which areas do you cover?', a: [AREAS] },
    ],
  },
  {
    slug: 'whirlybirds-solar-roof-vents-adelaide',
    kind: 'vent',
    service: 'Whirlybirds and SolarKing solar roof vents',
    title: 'Whirlybirds & Solar Roof Vents Adelaide | Attic Worx',
    description: 'Whirlybirds and SolarKing solar roof vents, installed across Adelaide. Push trapped heat out of the roof so your air-con works less. Free online quote.',
    hero: {
      img: 'hero-vent',
      alt: 'Timber roof trusses under a metal roof, where the heat builds up in summer',
      stamp: 'Roof ventilation, Adelaide',
      h1: ['Whirlybirds &amp; SolarKing vents', 'for Adelaide roofs.'],
      lede: 'Push trapped heat out of the roof so your air-con works less. Whirlybirds are quiet and need no power or maintenance, and a SolarKing solar vent moves 30× more air.',
    },
    story: {
      eyebrow: 'Roof ventilation',
      h2: 'Get the heat out of the roof.',
      copy: [
        'On a summer day the air trapped under your roof gets far hotter than the air outside, and that heat works its way down through the ceiling into your rooms.',
        'A roof vent gives it somewhere to go. As the hot air leaves, the roof space stays cooler and your air-con has less to fight.',
      ],
      quote: 'Scuba Dee',
      side: () => `<div class="compare-wrap" data-reveal>
        ${card('vent')}
      </div>`,
    },
    features: {
      eyebrow: 'Whirlybird or SolarKing?',
      h2: 'Two ways to move the heat.',
      lede: "We supply and install both. Not sure which suits your home? Tick roof vents in the form and we'll price your options.",
      items: [
        { icon: 'wind', title: 'Whirlybirds', body: 'Turned by the breeze and the hot air rising out of the roof. Quiet, with no power to run and no maintenance.' },
        { icon: 'wind', title: 'SolarKing solar vents', body: "A brushless fan on its own solar panel, rated by the manufacturer at up to 2,000 cubic metres of air an hour: 30× the airflow of a whirlybird." },
        { icon: 'layers', title: 'Pair it with insulation', body: 'A vent gets hot air out of the roof; ceiling insulation slows the heat that still reaches the ceiling. Together they keep the house cooler.', link: ['/ceiling-insulation-adelaide', 'More on ceiling insulation'] },
      ],
    },
    sections: [`<!-- SolarKing promo -->
  <section class="band" aria-label="SolarKing solar vents video">
    <div class="wrap">
      ${promo}
    </div>
  </section>
  <!-- /SolarKing promo -->`],
    others: ['storage', 'ladder', 'insulation'],
    reviews: { feature: 'Scuba Dee', rest: ['jack tagni', 'Suzanne T', 'Peter Pazios', 'AARON HURST', 'Luke Warburton', 'Gavin Woolford', 'Sheree'], noQuote: true },
    faqs: [
      { q: "What's the difference between a whirlybird and a SolarKing?", a: ['A whirlybird is turned by the breeze and the hot air rising out of your roof. It needs no power and no maintenance.', 'A SolarKing solar vent has a brushless fan driven by its own solar panel. SolarKing rates it at up to 2,000 cubic metres of air an hour (the manufacturer\'s rated airflow), 30× the airflow of a whirlybird.'] },
      { q: 'Do whirlybirds need power?', a: ["No. There's nothing to wire up and nothing to maintain, and they're quiet."] },
      { q: 'Do you need to see my property first?', a: ["No. We can give you a valid price and options from a few questions, and we've worked on every type of house in Adelaide."] },
      { q: 'Can I add a vent to other work?', a: ["Yes. Pick as many services as you like in the quote form, a storage floor, a ladder, a vent or insulation, and we'll price them together."] },
      { q: 'Which areas do you cover?', a: [AREAS] },
    ],
  },
  {
    slug: 'ceiling-insulation-adelaide',
    kind: 'insulation',
    service: 'Ceiling insulation',
    title: 'Ceiling Insulation Adelaide | R4.0 & R5.0 Batts | Attic Worx',
    description: 'Ceiling insulation for Adelaide homes: R4.0 and R5.0 batts, usually installed in a day. Cut the heat gained and lost through your ceiling. Free online quote.',
    hero: {
      img: 'hero-insulation',
      alt: 'Old, uneven insulation batts between the ceiling joists of a roof space',
      stamp: 'Ceiling insulation, Adelaide',
      h1: ['Ceiling insulation', 'for Adelaide homes.'],
      lede: 'R4.0 and R5.0 batts, usually installed in a day, to cut the heat your home gains in summer and loses in winter through the ceiling.',
    },
    story: {
      eyebrow: 'Ceiling insulation',
      h2: 'Keep the heat where you want it.',
      copy: [
        'Heat moves through your ceiling both ways: down from a hot roof in summer, and up and out of your rooms in winter. Gaps and old, flattened batts let more of it through.',
        'We lay new R4.0 or R5.0 batts between the ceiling joists, usually in a day, so your home holds its temperature and your heating and cooling do less work.',
      ],
      quote: 'Gavin Woolford',
      side: () => `<div class="compare-wrap" data-reveal>
        ${card('insulation')}
      </div>`,
    },
    features: {
      eyebrow: 'R4.0 or R5.0?',
      h2: 'Choose the batts that suit your home.',
      lede: "The R-value measures how well a batt resists heat flow: the higher the number, the better it insulates. Want to compare the two? Say so in the form's notes.",
      items: [
        { icon: 'layers', title: 'R4.0 batts', body: 'A solid upgrade for most ceilings, laid between the joists to slow the heat coming through.' },
        { icon: 'layers', title: 'R5.0 batts', body: 'Thicker batts with more resistance to heat flow, for the most comfort from your ceiling.' },
        { icon: 'wind', title: 'Pair it with a vent', body: 'Insulation slows heat through the ceiling; a whirlybird or SolarKing vent gets the hot air out of the roof above it.', link: ['/whirlybirds-solar-roof-vents-adelaide', 'More on roof vents'] },
      ],
    },
    sections: [],
    others: ['storage', 'ladder', 'vent'],
    reviews: { feature: 'jack tagni', rest: ['Ruth', 'Sheree', 'Steve and carol Martin', 'Mikayla Tatarelli', 'Simi Dhaliwal', 'Peter Pazios', 'Riley'] },
    faqs: [
      { q: 'Which R-value should I choose?', a: ["We install R4.0 and R5.0 batts. The higher the R-value, the more the batt resists heat flow. Tell us about your home in the quote form, and say so in the notes if you'd like to compare the two."] },
      { q: 'How long does it take?', a: ['Ceiling insulation is usually installed in a day.'] },
      { q: 'Do you need to see my property first?', a: ["No. We can give you a valid price and options from a few questions, and we've worked on every type of house in Adelaide."] },
      { q: 'Can I get a price for more than one service?', a: ["Yes. Pick as many services as you like in the quote form, insulation, a roof vent, a storage floor or a ladder, and we'll price them together."] },
      { q: 'Which areas do you cover?', a: [AREAS] },
    ],
  },
];

/* ---------- Building a page ---------- */
// A card from the homepage, minus its link to the page it's on
const cardOn = (kind, page) => card(kind).replace(new RegExp(`<a class="text-link" href="/${page.slug}">[\\s\\S]*?</a>`), '');

function build(page) {
  const url = `${SITE}/${page.slug}`;
  const wide = `${page.hero.img}-wide`;
  const tall = `${page.hero.img}-tall`;
  const reviewNames = [page.reviews.feature, ...page.reviews.rest];

  const jsonld = [
    {
      '@context': 'https://schema.org',
      '@type': 'Service',
      '@id': `${url}#service`,
      name: page.service,
      serviceType: page.service,
      description: page.description,
      url,
      provider: { '@type': 'HomeAndConstructionBusiness', '@id': `${SITE}/#business`, name: 'Attic Worx', url: `${SITE}/`, telephone: '+61 485 065 143' },
      areaServed: { '@type': 'City', name: 'Adelaide' },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Attic Worx', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: page.service, item: url },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: page.faqs.map((f) => ({ '@type': 'Question', name: text(f.q), acceptedAnswer: { '@type': 'Answer', text: text(f.a.join(' ')) } })),
    },
  ].map((o) => `<script type="application/ld+json">\n${JSON.stringify(o, null, 2)}\n</script>`).join('\n');

  // The form, with this page's service already ticked
  const form = quoteForm.replace(`id="svc-${page.kind}">`, `id="svc-${page.kind}" checked>`);
  if (form === quoteForm) throw new Error(`quote form: no svc-${page.kind} tile`);

  const side = page.story.side().replace(card(page.kind), cardOn(page.kind, page));
  const story = `<!-- Intro -->
  <section class="band band-paper story" aria-labelledby="story-title">
    <div class="wrap story-grid">
      <div class="story-head">
        <p class="eyebrow">${page.story.eyebrow}</p>
        <h2 class="display h2" id="story-title" data-split>${page.story.h2}</h2>
      </div>
      <div class="story-copy">
${page.story.copy.map((p) => `        <p>${p}</p>`).join('\n')}
        <blockquote class="pull-quote">
          <p>${reviewQuote(page.story.quote)}</p>
          <footer>${stars}<strong>${page.story.quote}</strong></footer>
        </blockquote>
      </div>
      ${side}${page.story.after ? `\n      ${page.story.after}` : ''}
    </div>
  </section>
  <!-- /Intro -->`;

  const features = `<!-- What's included -->
  <section class="band" aria-labelledby="features-title">
    <div class="wrap">
      <div class="section-head section-head-split">
        <p class="eyebrow">${page.features.eyebrow}</p>
        <h2 class="display h2" id="features-title" data-split>${page.features.h2}</h2>
        <p class="lede">${page.features.lede}</p>
      </div>
      <div class="feature-grid">
${page.features.items.map(feature).join('\n')}
      </div>
    </div>
  </section>
  <!-- /What's included -->`;

  const others = `<!-- More services -->
  <section class="band band-paper" id="services" aria-labelledby="services-title">
    <div class="wrap">
      <div class="section-head section-head-split">
        <p class="eyebrow">More for your roof</p>
        <h2 class="display h2" id="services-title" data-split>Make the whole roof work harder.</h2>
        <p class="lede">Storage, access, airflow and comfort. Tick as many as you like in the form and we'll price them together.</p>
      </div>
      <div class="svc-row">
${page.others.map((k) => indent(card(k).trim(), 8)).join('\n\n')}
      </div>
    </div>
  </section>
  <!-- /More services -->`;

  const reviews = `<!-- Reviews -->
  <section class="band" id="reviews" aria-labelledby="reviews-title">
    <div class="wrap">
      <div class="reviews-head">
        <div>
          <p class="eyebrow">Reviews</p>
          <h2 class="display h2" id="reviews-title" data-split>90+ five-star reviews from Adelaide homes.</h2>
        </div>
${cut('<div class="rating-badges">', '</span></span></span>\n        </div>', reviewsSection).replace(/^/, '        ')}
      </div>
      <div class="reviews-grid">
        ${review(page.reviews.feature, true)}
${page.reviews.rest.map((n) => `        ${review(n)}`).join('\n')}
      </div>
      <p class="reviews-more"><a class="text-link" href="/#reviews">Read all our reviews ${ARROW}</a></p>
    </div>
  </section>
  <!-- /Reviews -->`;

  const faq = `<!-- FAQ -->
  <section class="band band-paper" id="faq" aria-labelledby="faq-title">
    <div class="wrap faq-grid">
      <div class="faq-aside">
        <p class="eyebrow">FAQ</p>
        <h2 class="display h2" id="faq-title" data-split>Good questions, straight answers.</h2>
        <p>Still wondering about something? Give us a call and we'll talk it through.</p>
        <a class="faq-call" href="tel:+61485065143"><svg class="icon" aria-hidden="true"><use href="#i-phone"></use></svg><span><small>Call Attic Worx</small><b>0485 065 143</b></span></a>
      </div>
      <div class="faq-list">
${faqHtml(page.faqs)}
      </div>
    </div>
  </section>
  <!-- /FAQ -->`;

  const hero = `<!-- Hero -->
  <section class="hero on-dark" aria-labelledby="hero-title">
    <picture class="hero-media">
      <source media="(min-width: 961px)" type="image/avif" srcset="assets/img/${wide}-800.avif 800w, assets/img/${wide}-1280.avif 1280w" sizes="100vw">
      <source media="(min-width: 961px)" type="image/webp" srcset="assets/img/${wide}-800.webp 800w, assets/img/${wide}-1280.webp 1280w" sizes="100vw">
      <source type="image/avif" srcset="assets/img/${tall}-480.avif 480w, assets/img/${tall}-720.avif 720w" sizes="100vw">
      <source type="image/webp" srcset="assets/img/${tall}-480.webp 480w, assets/img/${tall}-720.webp 720w" sizes="100vw">
      <img src="assets/img/${wide}-800.jpg" width="800" height="450" alt="${esc(page.hero.alt)}" fetchpriority="high" decoding="async">
    </picture>

    <div class="wrap hero-grid">
      <div class="hero-copy">
        <p class="stamp"><svg class="icon" aria-hidden="true"><use href="#i-pin"></use></svg>${page.hero.stamp}</p>
        <h1 class="display" id="hero-title">${h1(...page.hero.h1)}</h1>
        <p class="lede">${page.hero.lede}</p>
        <div class="hero-actions">
          <a class="btn btn-mint btn-lg" href="#quote" data-quote-link>Get my free quote <svg class="icon icon-go" aria-hidden="true"><use href="#i-arrow"></use></svg></a>
          <a class="btn btn-outline-light btn-lg" href="tel:+61485065143"><svg class="icon" aria-hidden="true"><use href="#i-phone"></use></svg>0485 065 143</a>
        </div>
${cut('<a class="proof" href="#reviews">', '</a>').replace(/^/, '        ')}
      </div>

      ${form}
    </div>
  </section>
  <!-- /Hero -->`;

  const main = [hero, trust, proofband, story, features, ...page.sections, others, reviews, faq, cta].join('\n\n  ');

  let html = `<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#0c2122">
<meta name="color-scheme" content="light">
<!-- Written by scripts/service-pages.mjs from index.html: edit that script (or the homepage), not this file. -->

<link rel="preload" href="assets/fonts/archivo-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" as="image" type="image/avif" media="(min-width: 961px)" fetchpriority="high"
      imagesrcset="assets/img/${wide}-800.avif 800w, assets/img/${wide}-1280.avif 1280w" imagesizes="100vw">
<link rel="preload" as="image" type="image/avif" media="(max-width: 960px)" fetchpriority="high"
      imagesrcset="assets/img/${tall}-480.avif 480w, assets/img/${tall}-720.avif 720w" imagesizes="100vw">
<link rel="stylesheet" href="${cssHref}">
<script>window.AW_TRACKING = { metaPixel: '1235239581493374', gtm: 'GTM-WDL55GG4' }; window.dataLayer = window.dataLayer || [];</script>
${noscriptStyles}

<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="icon" href="favicon.ico" sizes="32x32">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="manifest" href="site.webmanifest">

<meta property="og:type" content="website">
<meta property="og:site_name" content="Attic Worx">
<meta property="og:title" content="${esc(page.title.replace(/ \| Attic Worx$/, ''))} | Attic Worx">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/assets/img/og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="en_AU">
<meta name="twitter:card" content="summary_large_image">

${jsonld}
</head>
${bodyStart}

${headerAndMenu}

<main id="main">
  <span id="top"></span>

  ${main}
</main>

${footer}

${actionBar}

<script src="${jsSrc}" defer></script>
</body>
</html>
`;

  // The logo goes home; a link to a part of the homepage that isn't on this page goes there
  html = html.replace('<a class="brand" href="#top" aria-label="Attic Worx, back to top">', '<a class="brand" href="/" aria-label="Attic Worx home">');
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  html = html.replace(/(<a\b[^>]*?\shref=")#([^"]+)"/g, (m, pre, id) => (ids.has(id) ? m : `${pre}/#${id}"`));
  // ...and the footer's link to this page's own service marks where you are
  html = html.replace(`<li><a href="/${page.slug}">`, `<li><a href="/${page.slug}" aria-current="page">`);

  const dupes = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]).filter((id, i, a) => a.indexOf(id) !== i);
  if (dupes.length) throw new Error(`${page.slug}: duplicate ids ${[...new Set(dupes)].join(', ')}`);
  for (const n of reviewNames) review(n);
  return html;
}

const check = process.argv.includes('--check');
let stale = 0;
for (const page of PAGES) {
  const file = `${page.slug}.html`;
  const html = build(page);
  if (check) {
    if (!existsSync(file) || readFileSync(file, 'utf8') !== html) { console.log(`${file} is out of date`); stale++; }
  } else {
    writeFileSync(file, html);
    console.log(`wrote ${file} (${Math.round(html.length / 1024)} KB)`);
  }
}
if (check && stale) process.exit(1);
