// Assemble localized guides from the same trait definitions and scales used by the test.
const copy = require('./bigfive-guide.json');
const traits = [
  ['O', 'openness', 'IT', 'OP'], ['C', 'conscientiousness', 'IN', 'OR'],
  ['E', 'extraversion', 'EN', 'AS'], ['A', 'agreeableness', 'CO', 'PO'],
  ['N', 'neuroticism', 'VO', 'WI']
];
module.exports = function addGuide(L) {
  const b = L.content.bigfive;
  if (!b || b.nav) return L;
  const t = copy[L.lang], s = b.sections, r = b.result, levels = r.levels;
  const model = L.content.tests.foot.bigfive, score = L.content.paper.score;
  const pdf = model + ' (PDF)';
  const section = (h, ...p) => ({ h, p });
  const article = (slug, h1, lead, sections, extra = {}) => ({
    slug, h1, title: h1 + ' | ' + model, description: lead, lead, sections, ...extra
  });
  const traitPages = traits.map(([key, slug, first, second]) => {
    const trait = b.traits[key];
    return article(slug, trait.name, trait.what, [
      ...[0, 2, 4].map((n, i) => section(levels[n], trait[['low','mid','high'][i]])),
      ...[first, second].map(a => section(b.aspects[a].name, levels[4] + ' — ' + b.aspects[a].high, levels[0] + ' — ' + b.aspects[a].low))
    ], { related: ['aspects','results'] });
  });
  b.articles = [
    article('what', s[0].h, s[0].p[0], [section(model, ...s[0].p.slice(1)), s[1], s[2], s[4]], {related:['aspects','disc'], sources:s[5].ul}),
    article('aspects', t.aspects, s[2].p[0], [section(s[2].h, ...s[2].p.slice(1))], {cards:'aspects', cardsTitle:t.aspects, related:['results']}),
    ...traitPages,
    article('results', t.results, r.lead, [s[2],s[4]], {related:['aspects','faq']}),
    article('work', t.work, t.workText, [section(b.traits.C.name,b.traits.C.high,b.traits.C.low),section(b.traits.O.name,b.traits.O.high,b.traits.O.low)], {related:['conscientiousness','openness','disc']}),
    article('relationships', t.relationships, t.relationshipsText, [section(b.traits.A.name,b.traits.A.high,b.traits.A.low),section(b.traits.E.name,b.traits.E.high,b.traits.E.low)], {related:['agreeableness','extraversion']}),
    article('disc', s[3].h, s[3].p[0], [section(L.content.tests.chooseTitle,...L.content.tests.choose)], {related:['what','work']}),
    article('faq', b.faqTitle, b.facts.join(' · '), [], {faq:b.faq, related:['what','results']})
  ];
  L.ui['nav.bigfive'] = model;
  b.nav = [{slug:'',label:b.start},{slug:'pdf',label:pdf},...b.articles.map(a => ({slug:a.slug,label:a.h1}))];
  b.articlesUi = { title:model, eyebrow:model, ctaTitle:b.h1, ctaText:b.facts.join(' · '), ctaButton:b.start,
    faqTitle:b.faqTitle, sourcesTitle:s[5].h, relatedTitle:model, traitMore:'{name}' };
  const aspectSum = t.aspects + ' (10–50)';
  b.paper = { title:pdf, h1:pdf, description:b.hint, lead:b.facts[0], download:L.ui['pages.pdf.download'], meta:'PDF · {size}', sections:[section(s[2].h,b.hint,t.scoreText)], online:b.start, onlineNote:b.lead,
    entry:{eyebrow:pdf,title:score.title,lead:t.scoreText,colAspect:t.aspects,colSum:aspectSum,traitSum:score.sum,note:r.scaleCap,errEmpty:aspectSum,button:score.button,alt:score.alt,altButton:b.start,introLink:score.title},
    print:{title:pdf,sub:b.facts[0],name:L.ui['print.name'],date:L.ui['print.date'],ctaTitle:b.start,ctaText:'{url}',howTitle:s[2].h,howText:b.hint,scoreTitle:t.results,scoreText:t.scoreText,colScale:t.aspects,colAspect:'Σ (10–50)',colTrait:'Σ (20–100)',levelsTitle:t.results,levelsText:r.lead,meaningTitle:s[1].h,high:levels[4],low:levels[0],qrTitle:score.title,qrText:aspectSum,note:s[5].ul[0]}
  };
  return L;
};
