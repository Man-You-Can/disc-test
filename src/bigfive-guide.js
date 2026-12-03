// Navigation labels stay short even when an article has a descriptive title.
const copy = require('./bigfive-guide.json');
module.exports = function addGuide(L) {
  const b = L.content.bigfive;
  if (!b || b.nav) return L;
  const t = copy[L.lang], s = b.sections, r = b.result, levels = r.levels;
  const model = L.content.tests.foot.bigfive, score = L.content.paper.score;
  const pdf = model + ' (PDF)';
  const section = (h, ...p) => ({ h, p });
  const menu = [
    ['', b.start], ['pdf', pdf], ['what', s[0].h], ['aspects', t.aspects],
    ['openness', b.traits.O.name], ['conscientiousness', b.traits.C.name],
    ['extraversion', b.traits.E.name], ['agreeableness', b.traits.A.name],
    ['neuroticism', b.traits.N.name], ['results', t.results], ['work', t.work],
    ['relationships', t.relationships], ['disc', s[3].h], ['faq', b.faqTitle]
  ];
  L.ui['nav.bigfive'] = model;
  b.nav = menu.map(([slug, label]) => ({ slug, label }));
  const aspectSum = t.aspects + ' (10–50)';
  b.paper = { title:pdf, h1:pdf, description:b.hint, lead:b.facts[0], download:L.ui['pages.pdf.download'], meta:'PDF · {size}', sections:[section(s[2].h,b.hint,t.scoreText)], online:b.start, onlineNote:b.lead,
    entry:{eyebrow:pdf,title:score.title,lead:t.scoreText,colAspect:t.aspects,colSum:aspectSum,traitSum:score.sum,note:r.scaleCap,errEmpty:aspectSum,button:score.button,alt:score.alt,altButton:b.start,introLink:score.title},
    print:{title:pdf,sub:b.facts[0],name:L.ui['print.name'],date:L.ui['print.date'],ctaTitle:b.start,ctaText:'{url}',howTitle:s[2].h,howText:b.hint,scoreTitle:t.results,scoreText:t.scoreText,colScale:t.aspects,colAspect:'Σ (10–50)',colTrait:'Σ (20–100)',levelsTitle:t.results,levelsText:r.lead,meaningTitle:s[1].h,high:levels[4],low:levels[0],qrTitle:score.title,qrText:aspectSum,note:s[5].ul[0]}
  };
  return L;
};
