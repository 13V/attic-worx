// Writes the four service pages (attic storage, ladders, roof vents, insulation) and the two guides (whirlybirds,
// attic ladders; `guide` below) from index.html's own parts,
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
const UPDATED = '2026-12-31'; // the guides' own date: change it (and their bylines) when their advice changes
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
const promoHere = promo.replace(/\s*<p class="promo-more">[\s\S]*?<\/p>/, ''); // on the solar page itself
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

// A photo inside running text, at its own shape
const photo = (name, widths, w, h, alt, caption) => `<figure class="shot">${pic(name, widths, w, w, h, alt, '(min-width: 861px) 560px, 92vw')}<figcaption>${caption}</figcaption></figure>`;

// A comparison: a real table on wide screens, one card per row on phones (the CSS reads data-label)
const table = (cols, rows, note, numbers = false) => `<div class="cmp-wrap${numbers ? ' cmp-num' : ''}"><table class="cmp">
          <thead><tr>${cols.map((c, i) => (i ? `<th scope="col">${c}</th>` : `<td>${c}</td>`)).join('')}</tr></thead>
          <tbody>
${rows.map((r) => `            <tr>${r.map((c, i) => (i ? `<td data-label="${esc(text(cols[i]))}">${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('\n')}
          </tbody>
        </table></div>${note ? `\n        <p class="cmp-note">${note}</p>` : ''}`;

// A section with its heading across the top
const wide = ({ id, paper, eyebrow, h2, lede, body }) => `<!-- ${text(h2)} -->
  <section class="band${paper ? ' band-paper' : ''}" id="${id}" aria-labelledby="${id}-title">
    <div class="wrap">
      <div class="section-head section-head-split">
        <p class="eyebrow">${eyebrow}</p>
        <h2 class="display h2" id="${id}-title" data-split>${h2}</h2>
        ${lede ? `<p class="lede">${lede}</p>` : ''}
      </div>
      ${body}
    </div>
  </section>`;

// A section with its heading beside the text
const split = ({ id, paper, eyebrow, h2, aside = '', body }) => `<!-- ${text(h2)} -->
  <section class="band${paper ? ' band-paper' : ''}" id="${id}" aria-labelledby="${id}-title">
    <div class="wrap deep">
      <div class="deep-head">
        <p class="eyebrow">${eyebrow}</p>
        <h2 class="display h2" id="${id}-title" data-split>${h2}</h2>
        ${aside}
      </div>
      <div class="prose">
${body}
      </div>
    </div>
  </section>`;

// The ladder coming down, in three frames of the client's own clip
const ladderSteps = `<ol class="frames">
${[
    ['ladder-step-1', 'An Attic Worx installer lowering a folded timber ladder from the ceiling hatch with a pole', 'Lower the hatch', 'Hook the pole into the hatch and pull. The ladder comes down with it, still folded.'],
    ['ladder-step-2', 'The three sections of a timber attic ladder being unfolded', 'Unfold the sections', 'Swing the lower sections out and down until they line up.'],
    ['ladder-step-3', 'An installer standing a pull-down attic ladder on the floor', 'Stand it on the floor', 'Both feet flat and every section straight. Then climb facing the ladder.'],
  ].map(([n, alt, t, d]) => `        <li>${pic(n, [360, 528], 528, 528, 704, alt, '(min-width: 861px) 390px, 78vw')}<h3>${t}</h3><p>${d}</p></li>`).join('\n')}
      </ol>`;

// The whirlybird guide's calculator: the same sums as the table under it, which is all there is without JavaScript
const VENT_CALC = `
<script>
(function () {
  var box = document.querySelector('[data-vent-calc]');
  if (!box) return;
  var input = box.querySelector('input');
  var put = function (name, value) { box.querySelector('[data-' + name + ']').textContent = value; };
  var update = function () {
    var area = Number(input.value);
    put('area', area);
    put('min', Math.ceil(area / 100));
    put('close', Math.ceil(area / 60));
    put('inlet', (area * 0.002).toFixed(2));
    input.setAttribute('aria-valuetext', area + ' square metres');
  };
  input.addEventListener('input', update);
  update();
  box.hidden = false;
})();
</script>`;

const go = (href, label) => `<a class="text-link" href="${href}">${label} ${ARROW}</a>`;
const VENT_NOTE = "Whirlybird airflow rises and falls with the wind. SolarKing figures are the maker's own for its 320mm V4 fan, read in December 2026.";
const ventTable = table(['', 'Whirlybird', 'SolarKing solar vent'], [
  ['What drives it', 'The breeze, and hot air rising out of the roof', 'A brushless fan on its own solar panel'],
  ['Works hardest', 'On windy days', 'When the sun is strongest'],
  ['Air it moves', 'About 100 m³ an hour, by SolarKing\'s estimate', 'Up to about 2,000 m³ an hour, the maker\'s rating'],
  ['After dark', 'Turns whenever there\'s wind', 'Stops with the sun, unless you add the maker\'s power pack'],
  ['In winter', 'Keeps turning all year', 'Switches itself off once the roof space drops to about 25°C'],
  ['Power', 'None', 'Its own solar panel'],
  ['Price to buy', 'The cheaper of the two', 'Dearer for each unit'],
], VENT_NOTE);

/* ---------- The pages ---------- */
const PAGES = [
  {
    slug: 'attic-storage-adelaide',
    kind: 'storage',
    service: 'Attic storage floors',
    title: 'Attic Storage Adelaide | Roof Storage Floors | Attic Worx',
    description: "Attic storage for Adelaide homes: a walk-on floor in your roof space plus a pull-down ladder, usually in 4–5 hours. See what changes the price and get yours online.",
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
        "Nothing structural changes: we only add framing timber. Add a pull-down ladder and getting things up and down is as easy as pulling it down.",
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
        { icon: 'check', title: 'No structural changes', body: "We don't alter any structural elements. We only add framing timber." },
        { icon: 'box', title: 'Room for the bulky things', body: 'Clothing, boxes, sports equipment, camping gear and more: the light, bulky things that fill up a garage.', link: ['#what-to-store', 'What to store up there'] },
      ],
    },
    sections: [
      room,
      results,
      split({
        id: 'cost', eyebrow: 'Attic storage prices', h2: 'What changes the price.',
        aside: `<p>Two homes on the same street can need quite different jobs. These are the things that move the figure.</p>${go('#quote', 'Price my storage floor')}`,
        body: `        <h3>The size of the floor</h3>
        <p>More floor means more framing, more sheets and more time. Start with what you need to put away, not with the whole roof. ${'<a href="#room">Size a floor with the slider</a>'} to see roughly how many boxes it holds.</p>
        <h3>The way up</h3>
        <p>A pull-down ladder is priced with the floor. Your ceiling height, and the size and place of your manhole, decide which ladder fits. Our <a href="/attic-ladder-guide">attic ladder guide</a> shows what to measure.</p>
        <h3>What's already in the roof</h3>
        <p>Air-con ducts, cables, pipes and old insulation all take up room. A clear roof space is quicker to floor than a crowded one.</p>
        <h3>Height and access</h3>
        <p>A steep roof gives you more room to move than a low one. High ceilings take a longer ladder and more care: Greg Walters's review mentions his.</p>
        <h3>What to have ready</h3>
        <p>Your suburb, where the manhole is, and a rough idea of the size. Photos of the manhole and the roof space help too. The form takes about a minute.</p>`,
      }),
      split({
        id: 'what-to-store', paper: true, eyebrow: 'What goes up there', h2: 'What to store in the roof, and what to keep out.',
        aside: '<p>An Adelaide roof space gets very hot in summer and cold in winter. Choose what goes up with that in mind.</p>',
        body: `        <h3>Good things to put away</h3>
        <ul class="ticks">
          <li>Christmas decorations and party gear</li>
          <li>Suitcases, tents, sleeping bags and eskies</li>
          <li>Clothes and bedding in sealed tubs</li>
          <li>Sports gear, prams, cots and toys between children</li>
          <li>Empty boxes you're keeping for a warranty or a move</li>
        </ul>
        <h3>Better kept downstairs</h3>
        <ul class="crosses">
          <li>Photos, film, records, candles and artwork: heat ruins them</li>
          <li>Medicines, wine and food</li>
          <li>Paint, fuel, gas bottles and aerosols</li>
          <li>Batteries and electronics</li>
          <li>Heavy things such as books, tiles, tools and gym weights</li>
        </ul>
        <p>Not sure about something heavy? Ask us before it goes up. What a floor can carry depends on the roof it's built in.</p>
        <h3>Make it easy to find things again</h3>
        <p>Use lidded tubs rather than open boxes, label two sides, and keep a walkway down the middle. Put what you use most nearest the hatch.</p>`,
      }),
      how,
      split({
        id: 'conversion', eyebrow: 'Floor or conversion?', h2: 'Attic storage or an attic conversion?',
        aside: '',
        body: `        <p>People searching for an attic conversion in Adelaide often want one of two quite different things.</p>
        <p><strong>Somewhere to put things.</strong> That's a storage floor with a pull-down ladder, and it's what we build. A standard ladder and floor takes around 4–5 hours.</p>
        <p><strong>A room to live in.</strong> A bedroom, office or playroom in the roof needs proper stairs, headroom, light, a floor designed for people, and building approval. That's a job for a builder and a designer, and we'll tell you so.</p>
        <p>If your garage is full or the spare room has become a store room, the first one may be all you need. ${'<a href="#quote">Get a price for a storage floor</a>'}.</p>`,
      }),
    ],
    others: ['ladder', 'vent', 'insulation'],
    reviews: { feature: 'Carly Neale', rest: ['Kyle M', 'Heather', 'Geoffrey Newnham', 'Matthew Teague', 'Fina Close', 'Ryan', 'Emma and Jamie Clayton', 'Myles Wallace'] },
    faqs: [
      { q: 'Do you need to see my property first?', a: ["No. We can give you a valid price and options from a few questions, and we've worked on all sorts of Adelaide homes.", "If you accept the price, we can often quote and install on the same day. If we can't find a suitable space, there's no charge."] },
      { q: 'Do I need council approval?', a: ["That depends on your roof. We don't alter any structural elements. We only add framing timber. If your roof has factory-made trusses, South Australia's roof truss guide says not to add load without written approval from the truss maker or an engineer, and your council. Not sure what you have? Send us a photo of the roof space before you book."] },
      { q: 'How long does an install take?', a: ['A standard ladder and storage floor takes around 4–5 hours, and we leave the area clean. Same-day installs are available.'] },
      { q: 'How much storage space do I need?', a: ['As a rough guide, about 5 archive boxes fit per square metre of floor, allowing for a walkway and the low edges: 8 m² holds about 40, 12 m² about 60 and 20 m² about 100. Use the slider above to size yours, then price that floor.'] },
      { q: 'How much does attic storage cost in Adelaide?', a: ["It depends on the size of the floor, the ladder, your ceiling height and manhole, and what's already in the roof. Answer a few questions in the form and we'll send you a price for your home, with no visit needed."] },
      { q: 'What can I store up there?', a: ["Clothing, boxes, sports equipment, camping gear and more. Keep out anything heat can spoil, such as photos, candles and electronics, and ask us first about anything heavy."] },
      { q: 'Can you turn my attic into a bedroom?', a: ['No, we build storage. A room to live in needs stairs, headroom and building approval, so talk to a builder about that one.'] },
      { q: 'What materials do you use?', a: ['Framing timber for the battens and frame, and 19mm termite-treated particleboard for the floor. We also offer a range of carefully selected, quality attic ladders.'] },
      { q: 'Which areas do you cover?', a: [AREAS] },
    ],
  },
  {
    slug: 'attic-ladders-adelaide',
    kind: 'ladder',
    service: 'Pull-down attic ladders',
    title: 'Attic Ladders Adelaide | Supplied & Installed | Attic Worx',
    description: 'Pull-down attic ladders supplied and installed across Adelaide, in the garage, hallway or laundry. See which ladder fits your ceiling and get a free price online.',
    hero: {
      img: 'hero-ladder',
      alt: 'A timber pull-down attic ladder fitted to a ceiling hatch',
      stamp: 'Attic ladders, Adelaide',
      h1: ['Attic ladders, supplied', '&amp; installed in Adelaide.'],
      lede: 'A quality pull-down ladder fitted to your manhole, so getting into the roof is as easy as pulling it down. No more balancing on a step ladder.',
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
    sections: [
      wide({
        id: 'in-use', paper: true, eyebrow: 'See one in use', h2: 'Down in three moves.',
        lede: "One of our own jobs: a three-section timber ladder with a handrail, in a room with a high ceiling.",
        body: ladderSteps,
      }),
      split({
        id: 'fit', eyebrow: 'Before we price it', h2: 'Which ladder fits your ceiling?',
        aside: `<p>Four measurements settle most of it. Rough ones are fine for a price.</p>${go('/attic-ladder-guide', 'Read the attic ladder guide')}`,
        body: `        <h3>Floor to ceiling</h3>
        <p>Every ladder is made for a range of heights. Many newer homes sit around 2.4 to 2.7 metres. Older Adelaide homes are often 3 metres or more, and need a longer ladder.</p>
        <h3>The manhole</h3>
        <p>Measure the opening both ways. Most pull-down ladders need a long, narrow opening. One common timber model needs about 550 by 1,150 mm, so a small square manhole usually has to be made bigger.</p>
        <h3>The floor below</h3>
        <p>The ladder needs clear floor to unfold and land on, with room to step off. Check for doors, shelves and car bonnets.</p>
        <h3>What you'll carry</h3>
        <p>A look at the insulation twice a year is one thing. Tubs and suitcases every month is another. If you're storing things, tell us, and look at <a href="/attic-storage-adelaide">a storage floor</a> at the same time.</p>`,
      }),
      work,
      split({
        id: 'cost', paper: true, eyebrow: 'Attic ladder prices', h2: 'What changes the price.',
        aside: `<p>The ladder is only part of it. The ceiling it goes into matters just as much.</p>${go('#quote', 'Price a ladder')}`,
        body: `        <ul class="ticks">
          <li><strong>The ladder itself:</strong> material, load rating, height and handrails.</li>
          <li><strong>Ceiling height:</strong> taller ceilings need longer, sturdier ladders.</li>
          <li><strong>The opening:</strong> using your manhole as it is costs less than making it bigger or moving it.</li>
          <li><strong>The ceiling:</strong> plasterboard is simpler to work with than old lath and plaster.</li>
          <li><strong>What's above it:</strong> ducts, pipes and cables can decide where a ladder can go.</li>
          <li><strong>Doing it with a floor:</strong> a ladder and storage floor go in on the same visit.</li>
        </ul>
        <p>Tell us your ceiling height and manhole size in the form's notes if you know them, and we'll price the right ladder first time.</p>`,
      }),
      how,
    ],
    others: ['storage', 'vent', 'insulation'],
    reviews: { feature: 'Greg Walters', rest: ['Carly Neale', 'jack tagni', 'Craig Smith', 'Nick Michalak', 'Sheree', 'Gavin Woolford', 'Kyle M'] },
    faqs: [
      { q: 'Do you need to see my property first?', a: ["No. We can give you a valid price and options from a few questions, and we've worked on all sorts of Adelaide homes.", 'If you accept the price, we can often quote and install on the same day.'] },
      { q: 'Where can you fit an attic ladder?', a: ['Where your manhole is: we fit ladders in garages, hallways and laundries. Tell us where yours is in the quote form and we price it from there.'] },
      { q: 'How long does it take?', a: ['A standard ladder and storage floor together take around 4–5 hours, and same-day installs are available.'] },
      { q: 'Can you use my existing manhole?', a: ["Often, yes. If it's too small for a pull-down ladder, the opening has to be made bigger. Tell us its size and where it is, and we'll include that in your price."] },
      { q: 'How much does an attic ladder cost to install?', a: ["It depends on the ladder, your ceiling height, the size of the manhole and what's above it. Answer a few questions in the form and we'll send you a price for your home."] },
      { q: 'What is the best attic ladder?', a: ["The one made for your ceiling height, that fits your opening and is rated for you plus what you carry. Timber ladders feel solid and are quiet underfoot. Aluminium is lighter and handles damp garages well."] },
      { q: 'What ladders do you use?', a: ['We offer a range of carefully selected, quality attic ladders. For storage floors we use framing timber and 19mm termite-treated particleboard.'] },
      { q: 'Do I need council approval?', a: ["That depends on your roof. We don't alter any structural elements to fit a ladder. A storage floor in a roof with factory-made trusses can need written approval first, so send us a photo before you book."] },
      { q: 'Which areas do you cover?', a: [AREAS] },
    ],
  },
  {
    slug: 'whirlybirds-solar-roof-vents-adelaide',
    kind: 'vent',
    service: 'Whirlybirds and SolarKing solar roof vents',
    title: 'Whirlybirds & Roof Ventilation Adelaide | Attic Worx',
    description: 'Whirlybirds and SolarKing solar roof vents, supplied and installed across Adelaide. Compare the two, see how many you need and get a free price online.',
    hero: {
      img: 'hero-vent',
      alt: 'Timber roof trusses under a metal roof, where the heat builds up in summer',
      stamp: 'Roof ventilation, Adelaide',
      h1: ['Whirlybirds &amp; solar roof vents', 'installed in Adelaide.'],
      lede: 'Push trapped heat out of the roof so your air-con works less. Whirlybirds are quiet and need no power or maintenance. A SolarKing solar vent moves 20× more air, by its maker\'s figures.',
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
      eyebrow: 'Roof vents, start to finish',
      h2: 'Supplied, installed and priced online.',
      lede: "We supply and install both kinds. Not sure which suits your home? Tick roof vents in the form and we'll price your options.",
      items: [
        { icon: 'wind', title: 'Whirlybirds', body: 'Turned by the breeze and the hot air rising out of the roof. Quiet, with no power to run and no maintenance.', link: ['/whirlybird-guide', 'Do whirlybirds work?'] },
        { icon: 'check', title: 'SolarKing solar vents', body: "A brushless fan on its own solar panel. Attic Worx is on SolarKing's list of approved installers for Adelaide.", link: ['/solarking-solar-roof-vents-adelaide', 'More on solar roof vents'] },
        { icon: 'layers', title: 'Pair it with insulation', body: 'A vent gets hot air out of the roof. Ceiling insulation slows the heat that still reaches the ceiling. Together they do more than either alone.', link: ['/ceiling-insulation-adelaide', 'More on ceiling insulation'] },
      ],
    },
    sections: [wide({
        id: 'types', eyebrow: 'Know your vents', h2: 'The kinds of roof ventilation.',
        lede: 'A roof breathes when fresh air can get in low down and hot air can get out up high. Different vents do different halves of that job.',
        body: table(['', 'What it does', 'What drives it'], [
          ['Eave vents', 'Let fresh air in, under the edge of the roof', 'Nothing: they feed every other vent here'],
          ['Gable vents', 'Let air through the end walls of a gable roof', 'The breeze'],
          ['Ridge vents', 'Let hot air out along the top of the roof', 'Hot air rising'],
          ['Whirlybirds', 'Draw hot air out through a spinning head', 'The breeze, and hot air rising'],
          ['Solar roof vents', 'Pull hot air out with a fan', 'A solar panel on the vent'],
          ['Mains-powered roof fans', 'Push hot air out with a bigger fan', "Your home's power, on a switch or thermostat"],
        ], 'We supply and install whirlybirds and SolarKing solar vents.'),
      }),
      wide({
        id: 'compare', paper: true, eyebrow: 'Side by side', h2: 'Whirlybird or solar roof vent?',
        lede: 'Both push hot, stale air out of the roof space. They differ in how much, and when.',
        body: `${ventTable}
      <p class="after">${go('/solarking-solar-roof-vents-adelaide', 'More on SolarKing solar vents')}</p>`,
      }),
      split({
        id: 'how-many', eyebrow: 'Getting it right', h2: 'How many vents, and where?',
        aside: `<p>Too few won't shift much air. Too many cost more and gain little.</p>${go('/whirlybird-guide#calculator', 'Work out how many you need')}`,
        body: `        <h3>Start with your ceiling area</h3>
        <p>New South Wales's rules for new homes count <a href="https://www.planningportal.nsw.gov.au/basix/thermal-performance/design-principles/roof-space-ventilation" target="_blank" rel="noopener">one wind-driven vent for every 100 m² of ceiling</a>. Some installers go closer, at one for every 50 to 60 m². One solar vent moves far more air, so you usually need fewer of them.</p>
        <h3>Let air in as well as out</h3>
        <p>A vent can only push out what the roof can draw in. That air comes through eave vents, gable vents and the gaps in the roof itself. If the eaves are sealed, adding eave vents can matter as much as the vent on top.</p>
        <h3>Put them high</h3>
        <p>Hot air collects at the top of the roof, so vents go near the ridge. SolarKing says its panel should face somewhere from north to west, to catch the summer sun.</p>
        <div class="shots">
          ${photo('vent-roof', [468], 468, 263, 'A black SolarKing solar roof vent on a corrugated steel roof', 'A SolarKing on a corrugated steel roof')}
          ${photo('vent-panel', [468], 468, 263, 'The solar panel on top of a SolarKing roof vent, near the ridge of a steel roof', 'Its own solar panel runs the fan')}
        </div>`,
      }),
      split({
        id: 'cost', paper: true, eyebrow: 'Roof ventilation prices', h2: 'What changes the price.',
        aside: `<p>We price whirlybirds and solar vents from a few questions, with no home visit.</p>${go('#quote', 'Price my roof vents')}`,
        body: `        <ul class="ticks">
          <li><strong>Which vent:</strong> a whirlybird costs less to buy than a solar vent.</li>
          <li><strong>How many:</strong> your ceiling area sets the number.</li>
          <li><strong>Your roof:</strong> tile and metal are cut and sealed differently.</li>
          <li><strong>Height and pitch:</strong> two storeys or a steep roof take more setting up.</li>
          <li><strong>Air coming in:</strong> some roofs need eave vents too.</li>
        </ul>
        <p>Put your roof type (tile or metal), one storey or two, and a rough house size in the form's notes. That's what we need to give you a real figure.</p>`,
      }),
    ],
    others: ['storage', 'ladder', 'insulation'],
    reviews: { feature: 'Scuba Dee', rest: ['jack tagni', 'Suzanne T', 'Peter Pazios', 'AARON HURST', 'Luke Warburton', 'Gavin Woolford', 'Sheree'], noQuote: true },
    faqs: [
      { q: "What's the difference between a whirlybird and a SolarKing?", a: ['A whirlybird is turned by the breeze and the hot air rising out of your roof. It needs no power and no maintenance.', "A SolarKing solar vent has a brushless fan driven by its own solar panel. SolarKing rates it at up to about 2,000 cubic metres of air an hour, and says that's 20× more than a whirlybird."] },
      { q: 'What is the most effective roof ventilation?', a: ['The kind that gives air a way in as well as a way out. Eave vents low down and a vent near the ridge do more together than either does alone. For the most air on a hot, still day, a fan-driven vent such as a SolarKing beats a whirlybird.'] },
      { q: 'Are whirlybirds worth it?', a: ["They make the roof space cooler and help it stay dry, for no running cost. They won't cool a room the way air-con does, and they work best above good ceiling insulation. Our <a href=\"/whirlybird-guide\">whirlybird guide</a> goes through what to expect."] },
      { q: 'How many whirlybirds do I need?', a: ['As a guide, one for every 50 to 100 m² of ceiling, with enough eave or gable vents to let fresh air in. A 150 m² home usually comes out at two or three.'] },
      { q: 'How much does it cost to install a whirlybird?', a: ["It depends on how many you need, whether your roof is tile or metal, and how high and steep it is. Send us those in the form and we'll price it for your home."] },
      { q: 'Do whirlybirds let rain in?', a: ["They're made to keep rain out while air gets out, and the base is flashed and sealed to the roof. If an old one squeaks, wobbles or has stopped turning, have it looked at."] },
      { q: 'Do whirlybirds need power?', a: ["No. There's nothing to wire up and nothing to maintain, and they're quiet."] },
      { q: 'Do you need to see my property first?', a: ["No. We can give you a valid price and options from a few questions, and we've worked on all sorts of Adelaide homes."] },
      { q: 'Can I add a vent to other work?', a: ["Yes. Pick as many services as you like in the quote form, a storage floor, a ladder, a vent or insulation, and we'll price them together."] },
      { q: 'Which areas do you cover?', a: [AREAS] },
    ],
  },
  {
    slug: 'solarking-solar-roof-vents-adelaide',
    kind: 'vent',
    service: 'SolarKing solar roof vents',
    title: 'Solar Roof Vents Adelaide | SolarKing Installers | Attic Worx',
    description: "SolarKing solar roof vents, supplied and installed in Adelaide by an approved installer. How they work, how many you need, and what they can and can't do.",
    hero: {
      img: 'hero-solar',
      alt: 'The underside of a steel roof and its timber frame, where the summer heat builds up',
      stamp: 'Solar roof vents, Adelaide',
      h1: ['SolarKing solar roof vents,', 'installed in Adelaide.'],
      lede: 'A fan on your roof, run by its own solar panel. It pulls hot air out of the roof space while the sun is beating down on it, and adds nothing to your power bill.',
    },
    story: {
      eyebrow: 'Solar roof vents',
      h2: 'It works hardest when the roof is hottest.',
      copy: [
        "Some people call it a solar whirlybird. It sits up near the ridge like one, but it doesn't wait for the wind: a small solar panel on top drives a fan underneath.",
        "Strong sun heats your roof and runs the fan at the same time. Once the roof space cools to about 25°C a thermostat switches the fan off, so it isn't pulling warm air out on a winter's day.",
      ],
      quote: 'Luke Warburton',
      side: () => `<div class="compare-wrap shots" data-reveal>
        ${photo('vent-roof', [468], 468, 263, 'A black SolarKing solar roof vent on a corrugated steel roof', 'A SolarKing on a corrugated steel roof')}
        ${photo('vent-panel', [468], 468, 263, 'The solar panel on top of a SolarKing roof vent, near the ridge of a steel roof', 'Its own solar panel runs the fan')}
      </div>`,
    },
    features: {
      eyebrow: 'From order to roof',
      h2: 'Fitted by an approved installer.',
      lede: "Tick roof vents in the form and say you'd like solar. We'll price it from there.",
      items: [
        { icon: 'check', title: "On SolarKing's list", body: 'Attic Worx is one of the approved installers SolarKing lists for Adelaide.' },
        { icon: 'wind', title: 'We supply it and fit it', body: 'We order the unit, cut the opening, seal the flashing to your roof and turn the panel to the sun.' },
        { icon: 'layers', title: 'Pair it with insulation', body: 'The vent gets hot air out of the roof. Insulation slows the heat that still reaches your ceiling.', link: ['/ceiling-insulation-adelaide', 'More on ceiling insulation'] },
      ],
    },
    sections: [`<!-- SolarKing promo -->
  <section class="band" aria-label="SolarKing solar vents video">
    <div class="wrap">
      ${promoHere}
    </div>
  </section>
  <!-- /SolarKing promo -->`,
      wide({
        id: 'numbers', paper: true, eyebrow: "The maker's figures", h2: 'The SolarKing in numbers.',
        lede: 'What SolarKing publishes for the fan, in one place.',
        body: `${table(['', 'What SolarKing says'], [
          ['Air it moves', 'Up to about 2,000 m³ an hour'],
          ['Next to a whirlybird', 'About 20 times more air'],
          ['The panel', '42 W, on top of the vent'],
          ['The opening', '320 mm across'],
          ['Noise', 'Under 45 dB'],
          ['Switches off', 'When the roof space drops to about 25°C'],
          ['Roofs', 'Tile and metal: the flashing suits both'],
          ['After dark', "It stops, unless you add SolarKing's plug-in power pack"],
        ], "SolarKing's own figures for its 320mm V4 fan, read in December 2026. They're ratings, not a test of your roof.", true)}`,
      }),
      split({
        id: 'how-many', eyebrow: 'Getting it right', h2: 'How many, and where?',
        aside: `<p>Medium and large homes usually need two, by SolarKing's guide.</p>${go('/whirlybird-guide#calculator', 'Compare with whirlybirds')}`,
        body: `        ${table(['Roof area', 'Solar vents'], [['Up to 90 m²', '1'], ['Up to 180 m²', '2'], ['Up to 270 m²', '3']], "From SolarKing's installation guide.", true)}
        <h3>In the sun, facing north to west</h3>
        <p>The panel wants the middle and the end of a summer's day, so SolarKing says to face it somewhere between north and west. Keep it clear of afternoon shade from trees, chimneys and the house next door.</p>
        <h3>High up the roof</h3>
        <p>Hot air gathers at the top, so that's where the vent goes, close to the ridge and between the rafters.</p>
        <h3>Fresh air at the eaves</h3>
        <p>A fan can only push out what the roof can draw in. SolarKing recommends eave vents on the cooler, shaded side of the house, above all if there's foil under your tiles.</p>`,
      }),
      split({
        id: 'expect', paper: true, eyebrow: 'Fair warning', h2: "What it will and won't do.",
        aside: `<p>Search for solar roof vents and you'll find people who love theirs and people who noticed nothing. Both can be right.</p>`,
        body: `        <h3>What it will do</h3>
        <ul class="ticks">
          <li>Move hot air out of the roof on still, sunny days, when a whirlybird barely turns.</li>
          <li>Take some of the heat off air-con ducts that run through the roof.</li>
          <li>Keep air moving, which helps a roof space stay dry.</li>
        </ul>
        <h3>What it won't do</h3>
        <ul class="crosses">
          <li>Cool a room the way air-conditioning does.</li>
          <li>Make up for thin or patchy ceiling insulation.</li>
          <li>Stop the sun coming through a west-facing window.</li>
        </ul>
        <h3>About the big temperature drops</h3>
        <p>SolarKing says the roof space can be 20 degrees cooler or more. Read that as the best case. Your result depends on the size and colour of the roof, the shade, and how much fresh air can get in. It's also the roof space that cools most, not the rooms below.</p>
        <h3>If someone tells you theirs did nothing</h3>
        <p>Ask how big the roof is, how many they fitted and whether the eaves are open. One fan on a large, sealed roof has little to work with.</p>`,
      }),
      split({
        id: 'cost', eyebrow: 'Solar roof vent prices', h2: 'What changes the price.',
        aside: `<p>You can see what the fan alone sells for online. Having it on your roof depends on these.</p>${go('#quote', 'Price a solar vent')}`,
        body: `        <ul class="ticks">
          <li><strong>How many:</strong> one, two or three, set by your roof area.</li>
          <li><strong>Your roof:</strong> tile and metal are cut and sealed differently.</li>
          <li><strong>Height and pitch:</strong> two storeys or a steep roof take more setting up.</li>
          <li><strong>What's there now:</strong> an old whirlybird has to come off first.</li>
          <li><strong>Extras:</strong> the power pack, and eave vents if your roof can't draw air in.</li>
        </ul>
        <p>Put your roof type, one storey or two, and a rough house size in the form's notes, and we'll price it for your home.</p>`,
      }),
    ],
    video: {
      name: 'SolarKing solar roof fans, supplied and installed in Adelaide',
      description: "A 14-second look at the SolarKing solar roof vents Attic Worx installs: a brushless fan on its own solar panel that draws hot air out of the roof space.",
      thumbnailUrl: `${SITE}/assets/img/promo-solarking-720.jpg`,
      contentUrl: `${SITE}/assets/video/solarking.mp4`,
      uploadDate: '2026-11-09T00:00:00+10:30',
      duration: 'PT14S',
    },
    others: ['vent', 'insulation', 'storage'],
    reviews: { feature: 'jack tagni', rest: ['Suzanne T', 'Peter Pazios', 'AARON HURST', 'Gavin Woolford', 'Sheree', 'Riley'], noQuote: true },
    faqs: [
      { q: 'Is a solar roof vent the same as a solar whirlybird?', a: ["Yes, people use both names, and solar roof fan as well. It isn't a whirlybird in the usual sense, though. A whirlybird is turned by wind and rising heat. A solar vent has a motor and a fan."] },
      { q: 'Do solar roof vents really work?', a: ["They move a lot of air out of a hot roof, and the maker rates this one at up to about 2,000 cubic metres an hour. The roof space feels it most. How much you notice in the rooms below depends on your insulation, your windows and whether air can get in at the eaves."] },
      { q: 'How many solar roof vents do I need?', a: ["SolarKing's guide is one for each 90 m² of roof, so two for most medium and large homes. Tell us the house size in the form and we'll work it out with you."] },
      { q: 'Do they work at night or on cloudy days?', a: ["The fan runs on daylight, so it does less on a dull day and stops after dark. SolarKing sells a plug-in power pack if you want it to keep going into the evening."] },
      { q: 'Will it make the house colder in winter?', a: ["It shouldn't. A thermostat switches the fan off once the roof space drops to about 25°C, and your ceiling insulation is what holds the warmth in your rooms."] },
      { q: 'Can a solar vent replace my old whirlybird?', a: ['SolarKing says yes. The old vent and its flashing come off, and the solar vent and its own flashing go on.'] },
      { q: 'Does it need wiring in?', a: ["Not the fan itself. The panel and the motor are one unit on the roof, with nothing joined to your home's wiring."] },
      { q: 'Is it noisy?', a: ['SolarKing rates it at under 45 decibels, and it sits outside, above your ceiling and insulation.'] },
      { q: 'How much does a solar roof vent cost installed?', a: ["It depends on how many you need, tile or metal, and how high and steep the roof is. Send us those in the form and we'll price it for your home."] },
      { q: 'Which areas do you cover?', a: [AREAS] },
    ],
  },
  {
    slug: 'ceiling-insulation-adelaide',
    kind: 'insulation',
    service: 'Ceiling insulation',
    title: 'Ceiling Insulation Adelaide | R4.0 & R5.0 Batts | Attic Worx',
    description: 'Ceiling insulation for Adelaide homes: R4.0 and R5.0 batts, usually installed in a day. See which R-value suits the plains or the Hills, and get a free quote.',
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
    sections: [
      split({
        id: 'r-value', paper: true, eyebrow: 'R-values for Adelaide', h2: 'Which R-value suits where you live?',
        aside: '<p>The plains and the Hills are in different climate zones, and the colder one calls for thicker batts.</p>',
        body: `        ${table(['', 'Adelaide plains', 'Adelaide Hills'], [
          ['Climate zone', 'Zone 5, warm temperate', 'Zone 6, mild temperate'],
          ['What it faces', 'Hot summers, cool winters', 'Cold winters, warm summers'],
          ["Yardstick for a bare ceiling", 'R3.5 or more', 'R5.0 or more'],
          ['Of the two we fit', 'R4.0 clears it, R5.0 goes further', 'R5.0 meets it'],
        ], 'The yardstick is the least the South Australian Government\'s energy scheme for homes accepts for insulating a bare ceiling (<a href="https://energymining.sa.gov.au/__data/assets/pdf_file/0011/1235567/Install-Insulation-in-an-Uninsulated-Ceiling-Space-BS1A.pdf" target="_blank" rel="noopener">activity BS1A, 2026</a>). Zones are from <a href="https://www.sa.gov.au/topics/planning-and-property/land-and-property-development/building-rules-regulations-and-information/maps-to-assist-with-technical-building-issues" target="_blank" rel="noopener">SA.GOV.AU</a>. We use it here as a guide only.')}
        <h3>A higher number isn't everything</h3>
        <p>An R5.0 batt that's squashed or has gaps around it won't do an R5.0 job. YourHome, the Australian Government's guide, warns that <a href="https://www.yourhome.gov.au/passive-design/insulation" target="_blank" rel="noopener">even a small gap can greatly reduce the insulating value</a>. Neat, full cover matters as much as the figure on the pack.</p>`,
      }),
      split({
        id: 'before', eyebrow: 'Before you get a price', h2: "What's in your ceiling now?",
        aside: `<p>Have a quick look through the manhole with a torch. You don't need to climb in.</p>${go('#quote', 'Price insulation')}`,
        body: `        <h3>Nothing, or next to nothing</h3>
        <p>A bare ceiling has the most to gain. Go straight to the R-value that suits your area.</p>
        <h3>Old batts, thin or patchy</h3>
        <p>If they're dry and clean, new batts can often go over the top. Wet, mouldy or vermin-damaged insulation should come out first.</p>
        <h3>Tell us about these too</h3>
        <p>South Australia's advice is to <a href="https://www.sa.gov.au/topics/energy-and-environment/safe-energy-use/home-insulation-safety" target="_blank" rel="noopener">tell your installer before work starts</a> about anything that gets hot or needs clear space around it:</p>
        <ul class="ticks">
          <li>Halogen or other older downlights</li>
          <li>Heater flues that pass through the roof</li>
          <li>Heat lamps and exhaust fans</li>
          <li>Wiring from before 1986</li>
        </ul>
        <h3>What changes the price</h3>
        <p>The area of your ceiling, R4.0 or R5.0, whether anything has to come out first, and how easy the roof space is to move around in. A rough floor plan or the house size gets you a closer figure.</p>`,
      }),
    ],
    others: ['storage', 'ladder', 'vent'],
    reviews: { feature: 'jack tagni', rest: ['Ruth', 'Sheree', 'Steve and carol Martin', 'Mikayla Tatarelli', 'Simi Dhaliwal', 'Peter Pazios', 'Riley'] },
    faqs: [
      { q: 'Which R-value should I choose?', a: ["We install R4.0 and R5.0 batts. On the Adelaide plains R4.0 is a solid choice and R5.0 goes further. In the colder Hills, go for R5.0. Say so in the form's notes if you'd like to compare the two."] },
      { q: 'How much does ceiling insulation cost in Adelaide?', a: ["It depends on the area of your ceiling, the R-value, whether old insulation has to come out and how easy the roof is to get around. Send us your rough house size in the form and we'll price it."] },
      { q: 'Can you lay new batts over old ones?', a: ["Often, if the old ones are dry and clean. Tell us what's up there now, or add a photo when we get in touch, and we'll say which way makes sense."] },
      { q: 'How long does it take?', a: ['Ceiling insulation is usually installed in a day.'] },
      { q: 'Do you need to see my property first?', a: ["No. We can give you a valid price and options from a few questions, and we've worked on all sorts of Adelaide homes."] },
      { q: 'Can I get a price for more than one service?', a: ["Yes. Pick as many services as you like in the quote form, insulation, a roof vent, a storage floor or a ladder, and we'll price them together."] },
      { q: 'Which areas do you cover?', a: [AREAS] },
    ],
  },
  {
    slug: 'whirlybird-guide',
    guide: true,
    kind: 'vent',
    service: 'Whirlybird guide',
    title: 'Do Whirlybirds Work? How Many You Need | Attic Worx',
    description: 'What a whirlybird can and can\'t do for an Adelaide home, how many you need for your ceiling area, what changes the cost, and when a solar roof vent is worth it.',
    hero: {
      img: 'hero-guide-vent',
      alt: 'The inside of a pitched roof, looking along the ridge where hot air collects',
      stamp: 'Roof ventilation guide',
      h1: ['Do whirlybirds work?', 'What to expect in Adelaide.'],
      lede: 'Yes, for what they\'re made to do: let hot, stale air out of the roof space. They aren\'t air-conditioning. Here\'s what they change, how many you need and when a solar vent does better.',
    },
    article: [
      split({
        id: 'answer', paper: true, eyebrow: 'The short answer', h2: 'A cooler roof space, not a cold house.',
        aside: `<nav class="toc" aria-label="In this guide"><a href="#calculator">How many you need</a><a href="#no-difference">Why some people notice nothing</a><a href="#compare">Whirlybird or solar vent</a><a href="#winter">Winter, rain and noise</a><a href="#cost">What changes the cost</a></nav>
        <p class="byline">By Attic Worx, Marion. Updated 31 December 2026.</p>`,
        body: `        <p>A whirlybird is a vent with a spinning head. Wind turns it, and so does hot air rising out of the roof. As it turns, it draws air out of the roof space and fresher air comes in low down to replace it.</p>
        <p><strong>What that does.</strong> The roof space sheds heat sooner, so there's less of it pressing down on your ceiling and around your air-con ducts. In winter, moving air helps carry damp away.</p>
        <p><strong>What it doesn't do.</strong> It won't cool a room the way air-conditioning does, and it can't make up for missing insulation. Heat also comes in through windows and walls, and a roof vent does nothing about that.</p>
        <p>YourHome, the Australian Government's guide to better homes, says <a href="https://www.yourhome.gov.au/passive-design/passive-cooling" target="_blank" rel="noopener">well-ventilated roof spaces play an important part in keeping a home cool</a>. The key word is part.</p>
        <blockquote class="pull-quote">
          <p>${reviewQuote('Scuba Dee')}</p>
          <footer>${stars}<strong>Scuba Dee</strong></footer>
        </blockquote>`,
      }),
      wide({
        id: 'calculator', eyebrow: 'Work it out', h2: 'How many whirlybirds do I need?',
        lede: 'It comes down to the area of your ceiling, and to how much air can get in. For a single-storey home, use the floor area under the main roof.',
        body: `<div class="calc" data-vent-calc hidden>
        <div class="calc-in">
          <label for="ceiling-area">Your ceiling area</label>
          <p class="calc-area"><output for="ceiling-area" data-area>150</output> m²</p>
          <input type="range" id="ceiling-area" min="60" max="300" step="10" value="150">
        </div>
        <dl class="calc-out" aria-live="polite">
          <div><dt>At least</dt><dd data-min>2</dd></div>
          <div><dt>Closer spacing</dt><dd data-close>3</dd></div>
          <div><dt>Air inlets, in total</dt><dd><span data-inlet>0.30</span> m²</dd></div>
        </dl>
      </div>
      ${table(['Ceiling area', 'At least', 'Closer spacing', 'Air inlets, in total'], [
        ['100 m²', '1', '2', '0.2 m²'],
        ['150 m²', '2', '3', '0.3 m²'],
        ['200 m²', '2', '4', '0.4 m²'],
        ['250 m²', '3', '5', '0.5 m²'],
      ], '"At least" and the air inlets (eave or gable vents) follow the New South Wales rules for new homes: <a href="https://www.planningportal.nsw.gov.au/basix/thermal-performance/design-principles/roof-space-ventilation" target="_blank" rel="noopener">one wind-driven vent for each 100 m² of ceiling, or part of it, with eave or gable vents equal to 0.2% of the ceiling area</a>. Use it as a guide for a South Australian home. "Closer spacing" is one for every 60 m², which some installers use.', true)}`,
      }),
      split({
        id: 'no-difference', paper: true, eyebrow: 'Fair warning', h2: 'Why some people notice no difference.',
        aside: `<p>Search for whirlybirds and you'll find plenty of people who say theirs did nothing. There's usually a reason.</p>`,
        body: `        <h3>No way in for fresh air</h3>
        <p>This is the big one. If the eaves are sealed, the vent has nothing to draw on. Look under your eaves for vents, slots or perforated sheets, and check they aren't blocked by insulation.</p>
        <h3>One vent on a big roof</h3>
        <p>A single whirlybird on a 200 m² roof is half of even the lower count above.</p>
        <h3>The heat is coming from somewhere else</h3>
        <p>West-facing glass can heat a room faster than the ceiling does. If one room is hot and the rest are fine, look at its windows first.</p>
        <h3>The ceiling was already doing its job</h3>
        <p>With thick, well-laid insulation, a cooler roof space changes the rooms below less. You may notice it more in the air-con's work than on the thermometer.</p>
        <h3>What to fix first</h3>
        <ol class="steps">
          <li><strong>Ceiling insulation</strong> that's missing, thin or patchy. Our <a href="/ceiling-insulation-adelaide">insulation page</a> has the R-values for Adelaide.</li>
          <li><strong>Shade</strong> on the windows that take the afternoon sun.</li>
          <li><strong>Air coming in</strong> at the eaves.</li>
          <li><strong>Vents on top</strong> to let the heat out.</li>
        </ol>`,
      }),
      wide({
        id: 'compare', eyebrow: 'Side by side', h2: 'Whirlybird or solar roof vent?',
        lede: 'We fit both, so this isn\'t a sales pitch for one of them. A still, blazing afternoon suits the solar vent. A breezy spot and a small budget suit the whirlybird.',
        body: `${ventTable}
      <div class="shots shots-wide">
        ${photo('vent-roof', [468], 468, 263, 'A black SolarKing solar roof vent on a corrugated steel roof', 'A SolarKing on a corrugated steel roof')}
        ${photo('vent-panel', [468], 468, 263, 'The solar panel on top of a SolarKing roof vent, near the ridge of a steel roof', 'Its own solar panel runs the fan')}
      </div>
      <p class="after">${go('/whirlybirds-solar-roof-vents-adelaide', 'Roof vents, supplied and installed')} ${go('/solarking-solar-roof-vents-adelaide', 'More on solar roof vents')}</p>`,
      }),
      split({
        id: 'winter', paper: true, eyebrow: 'All year round', h2: 'Winter, rain and noise.',
        body: `        <h3>Do they make the house colder in winter?</h3>
        <p>The heat you pay for should be held in by your ceiling insulation, below the roof space. If the ceiling is well covered, a whirlybird turning above it takes little from your rooms. SolarKing's fan switches itself off once the roof space cools to about 25°C.</p>
        <h3>Do they help with damp?</h3>
        <p>They can. Showers, cooking and drying clothes all make moisture, and some of it ends up in the roof. Moving air helps it leave. Bathroom and kitchen fans should still blow outside, not into the roof.</p>
        <h3>Does rain get in?</h3>
        <p>The head is shaped to shed rain while air gets out. Leaks usually come from the base, where the vent meets the roof, so the flashing and sealing matter most.</p>
        <h3>Are they noisy?</h3>
        <p>A sound one is quiet. Squeaking, rattling or a wobble means the bearing is wearing out. If yours has stopped on a windy day, it needs looking at.</p>`,
      }),
      split({
        id: 'cost', eyebrow: 'What you\'ll pay for', h2: 'What changes the cost.',
        aside: `<p>We price it from a few questions, with no home visit.</p>${go('#quote', 'Price my roof vents')}`,
        body: `        <ul class="ticks">
          <li><strong>How many</strong> your ceiling area calls for.</li>
          <li><strong>Which kind:</strong> a solar vent costs more each, but moves more air.</li>
          <li><strong>Tile or metal:</strong> each is cut and sealed its own way.</li>
          <li><strong>Height and pitch:</strong> two storeys or a steep roof take more setting up.</li>
          <li><strong>Eave vents,</strong> if air can't get in now.</li>
        </ul>
        <h3>Ask any installer these</h3>
        <ul class="ticks">
          <li>How many do I need for my ceiling, and how did you work it out?</li>
          <li>Where will the fresh air come in?</li>
          <li>How will you seal it on my kind of roof?</li>
          <li>What's covered if it leaks?</li>
        </ul>`,
      }),
    ],
    others: ['vent', 'insulation', 'storage'],
    faqs: [
      { q: 'How much difference does a whirlybird make?', a: ['Most of the change is in the roof space, which sheds heat sooner. In the rooms below it\'s smaller, and depends on your insulation, your windows and whether fresh air can get into the roof.'] },
      { q: 'What are the disadvantages of whirlybirds?', a: ['They move less air on a still day, which is often when it\'s hottest. They need air coming in at the eaves, and the bearings wear out in the end.'] },
      { q: 'What is better than a whirlybird?', a: ['A <a href="/solarking-solar-roof-vents-adelaide">solar roof vent</a> moves more air when the sun is strongest. But if your ceiling insulation is thin or patchy, fixing that first will usually do more than any vent.'] },
      { q: 'Do whirlybirds let air in or out?', a: ['Out. Fresh air comes in lower down, through eave or gable vents and gaps in the roof.'] },
      { q: 'How many whirlybirds should a house have?', a: ['As a guide, one for every 50 to 100 m² of ceiling. That\'s two or three on a 150 m² home, along with about 0.3 m² of eave or gable vents.'] },
      { q: 'Is it worth getting a whirlybird?', a: ['If your roof space gets very hot or damp, your ceiling is insulated and air can get in at the eaves, yes: it runs for nothing. If the ceiling isn\'t insulated, start there.'] },
    ],
  },
  {
    slug: 'attic-ladder-guide',
    guide: true,
    kind: 'ladder',
    service: 'Attic ladder guide',
    title: 'Attic Ladder Guide: Types, Sizes & Cost | Attic Worx',
    description: 'How to choose an attic ladder: timber, aluminium or concertina, what to measure, the opening it needs, load ratings, and what changes the cost of having one fitted.',
    hero: {
      img: 'hero-guide-ladder',
      alt: 'The top of a pull-down attic ladder, with a grab rail beside the hatch in a floored roof space',
      stamp: 'Attic ladder guide',
      h1: ['Choosing an attic ladder:', 'types, sizes and cost.'],
      lede: 'The right ladder is the one made for your ceiling height, that fits your opening and is rated for you plus what you carry. Here\'s how to work that out in ten minutes with a tape measure.',
    },
    article: [
      split({
        id: 'measure', paper: true, eyebrow: 'Start here', h2: 'Four things to measure.',
        aside: `<nav class="toc" aria-label="In this guide"><a href="#types">Types of attic ladder</a><a href="#manhole">Will it fit my manhole?</a><a href="#use">How one works</a><a href="#cost">What changes the cost</a><a href="#diy">Fitting one yourself</a></nav>
        <p class="byline">By Attic Worx, Marion. Updated 31 December 2026.</p>`,
        body: `        <ol class="steps">
          <li><strong>Floor to ceiling.</strong> Measure right under the hatch, to the underside of the ceiling. Ladders are sold for a range of heights, and a ladder that's too short or too long won't sit at a safe angle.</li>
          <li><strong>The opening.</strong> Measure the length and the width of the hole itself, not the cover.</li>
          <li><strong>The floor below.</strong> A folding ladder swings out before it lands. Allow clear floor in front of the hatch, and space to step off at the bottom.</li>
          <li><strong>Above the hatch.</strong> Look up with a torch. Note any ducts, pipes, cables or timbers close to the opening, and how much height there is to stand up in.</li>
        </ol>
        <p>Take a photo of each while you're there. It saves a second trip up the step ladder.</p>`,
      }),
      wide({
        id: 'types', eyebrow: 'The main types', h2: 'Timber, aluminium or concertina?',
        lede: 'All three pull down from the ceiling. The differences are weight, feel and how much room they need.',
        body: table(['', 'Folding timber', 'Folding aluminium', 'Concertina'], [
          ['How it opens', 'Three hinged sections unfold', 'Hinged sections unfold', 'Stretches down like an accordion'],
          ['Feels', 'Solid, warm and quiet underfoot', 'Light and firm', 'Compact, with steeper steps'],
          ['Room it needs', 'A long opening and clear floor to swing', 'Much the same as timber', 'The least: suits tight halls and short openings'],
          ['Good for', 'Hallways, laundries and regular use', 'Garages, sheds and damp spots', 'Small manholes and awkward corners'],
          ['Watch for', 'Keep it dry', 'Can sound hollow and feel cold', 'Usually dearer for the same height'],
        ], 'Models vary, so check the maker\'s sheet for the exact height range, opening and load rating. The ladders in our photos are folding timber.'),
      }),
      split({
        id: 'manhole', paper: true, eyebrow: 'Openings', h2: 'Will it fit my manhole?',
        aside: '<p>This is the question that catches most people out.</p>',
        body: `        <p>Many ceilings only have a small, square access hole. A folding ladder needs a long, narrow one. As an example, <a href="https://atticgroup.com.au/product/attic-ladders/economy/attic-euro-ladder/" target="_blank" rel="noopener">one common timber model</a> is made for a cut-out of 550 by 1,150 mm.</p>
        <h3>If the hole is too small</h3>
        <p>It can often be made longer, or a new one made in a better spot, such as the garage or the end of a hall. Which way your ceiling timbers run decides how simple that is.</p>
        <h3>If your roof has trusses</h3>
        <p>Trusses are the factory-made triangles in many newer homes. The rule is simple: never cut one to make a hole bigger. They're engineered as a set, and a cut or drilled one can weaken the whole roof. The ladder goes between them.</p>
        <h3>Load rating</h3>
        <p>Many household ladders are rated to 150 kg, and some go higher. That has to cover you, your clothes and boots, and whatever you're carrying.</p>
        <h3>The hatch</h3>
        <p>An open or thin hatch is a gap in your ceiling insulation. Look for an insulated one with a good seal, above all in a hallway or living area.</p>`,
      }),
      wide({
        id: 'use', eyebrow: 'See one in use', h2: 'Down in three moves.',
        lede: 'One of our own jobs: a three-section timber ladder with a handrail, in a room with a high ceiling.',
        body: `${ladderSteps}
      <p class="after">${go('/attic-ladders-adelaide', 'Attic ladders, supplied and installed')}</p>`,
      }),
      split({
        id: 'cost', paper: true, eyebrow: 'What you\'ll pay for', h2: 'What changes the cost.',
        aside: `<p>The price of the ladder is only part of it. Ask for one figure that covers everything.</p>${go('#quote', 'Price a ladder')}`,
        body: `        <ul class="ticks">
          <li><strong>The ladder:</strong> material, load rating, reach and handrails.</li>
          <li><strong>Ceiling height:</strong> over about 3 metres the choice narrows and the price goes up.</li>
          <li><strong>The opening:</strong> using the one you have costs less than making it bigger or moving it.</li>
          <li><strong>The ceiling itself:</strong> lath and plaster in older homes takes longer than plasterboard.</li>
          <li><strong>Finishing:</strong> trim, patching and paint. Ask who does each.</li>
          <li><strong>A floor at the top:</strong> without one there's nowhere safe to step off. See <a href="/attic-storage-adelaide">attic storage floors</a>.</li>
        </ul>
        <h3>Ask any installer these</h3>
        <ul class="ticks">
          <li>Is this ladder made for my exact ceiling height?</li>
          <li>What load is it rated for?</li>
          <li>Does the price include changing the opening, the trim and taking away the rubbish?</li>
          <li>What's the warranty on the ladder, and on the work?</li>
        </ul>`,
      }),
      split({
        id: 'diy', eyebrow: 'Do it yourself?', h2: 'Fitting one yourself.',
        body: `        <p>If the opening is already the right size, the ceiling is a normal height and you have a helper, a handy person can fit a kit ladder. The maker's instructions tell you how.</p>
        <p>Get someone in if the hole has to be changed, if there are trusses, if cables or ducts are close by, or if the ceiling is high. The ladder and frame are heavy, and you'll be holding them above your head.</p>
        <h3>Using it safely</h3>
        <ul class="ticks">
          <li>Climb up and down facing the ladder, with a hand on the rail.</li>
          <li>Pass boxes up to someone rather than carrying them.</li>
          <li>Light the roof space before you go up.</li>
          <li>Only step where there's a floor. Plasterboard won't hold you.</li>
          <li>Close the hatch when you're done, and keep small children away from it.</li>
        </ul>`,
      }),
    ],
    others: ['ladder', 'storage', 'vent'],
    faqs: [
      { q: 'What size opening does an attic ladder need?', a: ['It depends on the model. A common folding timber ladder needs a cut-out of about 550 by 1,150 mm. Concertina ladders can suit shorter openings.'] },
      { q: 'What is the best attic ladder in Australia?', a: ['There isn\'t one best ladder. Choose by ceiling height first, then the opening, then the load rating. Timber suits most homes, and aluminium suits garages.'] },
      { q: 'What\'s the difference between an attic ladder and attic stairs?', a: ['Most people mean the same thing: a set of steps that pulls down from the ceiling and folds away. Fixed attic stairs are a real staircase. They take up floor space in the room below, and they suit a room you live in rather than a storage space.'] },
      { q: 'Can I put an attic ladder in an existing opening?', a: ['Yes, if it\'s long and wide enough. If not, the opening has to be made bigger, without cutting any roof trusses.'] },
      { q: 'Do attic ladders need to touch the ground?', a: ['Yes. Both feet should sit flat on the floor with every section in a straight line. If there\'s a gap or a bend, the ladder is the wrong length.'] },
      { q: 'Are pull-down attic ladders safe?', a: ['Far safer than balancing on a step ladder, if it\'s the right height, properly fixed and used within its load rating. A handrail and a floor at the top make a big difference.'] },
      { q: 'How much does it cost to put in an attic ladder?', a: ['The ladder, your ceiling height and the state of the opening decide it. Send us those three in the quote form and we\'ll price it for your home, with no visit needed.'] },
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
  const reviewNames = page.reviews ? [page.reviews.feature, ...page.reviews.rest] : [];

  const jsonld = [
    page.guide ? {
      '@context': 'https://schema.org',
      '@type': 'Article',
      '@id': `${url}#article`,
      headline: text(page.hero.h1.join(' ')),
      description: page.description,
      image: `${SITE}/assets/img/${wide}-800.jpg`,
      datePublished: '2026-12-31',
      dateModified: UPDATED,
      inLanguage: 'en-AU',
      mainEntityOfPage: url,
      author: { '@type': 'Organization', '@id': `${SITE}/#business`, name: 'Attic Worx', url: `${SITE}/` },
      publisher: { '@type': 'Organization', '@id': `${SITE}/#business`, name: 'Attic Worx', logo: { '@type': 'ImageObject', url: `${SITE}/icon-512.png` } },
    } : {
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
    ...(page.video ? [{ '@context': 'https://schema.org', '@type': 'VideoObject', ...page.video }] : []),
  ].map((o) => `<script type="application/ld+json">\n${JSON.stringify(o, null, 2)}\n</script>`).join('\n');

  // The form, with this page's service already ticked
  const form = quoteForm.replace(`id="svc-${page.kind}">`, `id="svc-${page.kind}" checked>`);
  if (form === quoteForm) throw new Error(`quote form: no svc-${page.kind} tile`);

  const side = page.guide ? '' : page.story.side().replace(card(page.kind), cardOn(page.kind, page));
  const story = page.guide ? '' : `<!-- Intro -->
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

  const features = page.guide ? '' : `<!-- What's included -->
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
        <h2 class="display h2" id="services-title" data-split>${page.guide ? 'We can do it for you.' : 'Make the whole roof work harder.'}</h2>
        <p class="lede">Storage, access, airflow and comfort. Tick as many as you like in the form and we'll price them together.</p>
      </div>
      <div class="svc-row">
${page.others.map((k) => indent(card(k).trim(), 8)).join('\n\n')}
      </div>
    </div>
  </section>
  <!-- /More services -->`;

  const reviews = page.guide ? '' : `<!-- Reviews -->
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

  const main = (page.guide
    ? [hero, trust, ...page.article, others, faq, cta]
    : [hero, trust, proofband, story, features, ...page.sections, others, reviews, faq, cta]).join('\n\n  ');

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

<meta property="og:type" content="${page.guide ? 'article' : 'website'}">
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

<script src="${jsSrc}" defer></script>${page.slug === 'whirlybird-guide' ? VENT_CALC : ''}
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
