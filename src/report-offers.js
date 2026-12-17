'use strict';

const catalog = require('./report-editions.json');
const copy = require('./report-copy.json');

// Shared by the storefront, receipts and the mail generator. Keep the original
// certificate and payment templates for orders that predate the two editions.
module.exports = function applyReportOffers(L) {
  const c = L.content, e = catalog[L.lang], t = copy[L.lang], p = c.product;
  if (!p?.pay) return L;
  if (!e || !t) throw new Error('Missing DISC offer translations: ' + L.lang);
  const standard = e.standardName + ' · ' + e.small;
  const premium = e.premiumName + ' · ' + e.large;
  const both = standard + ' / ' + premium;
  const topics = e.items.slice(0, 3);
  const extra = e.items.slice(3).join(' · ');
  const gift = c.gift;
  c.giftOriginal = {cert:gift.cert, mail:gift.mail, rmail:gift.rmail};
  gift.cert = {...gift.cert, desc:e.small + ' · ' + (e.compact || e.items).slice(0, 3).join(' · ')};
  gift.mail = {...gift.mail, intro:gift.mail.intro + ' ' + standard + '.'};
  gift.rmail = {...gift.rmail, intro:gift.recipient.title + '. ' + gift.cert.desc};
  gift.getLead = standard;
  gift.faq[0].a = t.giftFree + ' ' + standard + '.';
  gift.services.text += ' ' + e.small + '.';
  gift.facts.unshift(e.small);
  if (c.workshop) c.workshop.lead += ' ' + t.each + ' · ' + e.large + '.';
  c.business.facts.push(t.each + ' · ' + e.large);
  c.business.services.orgText += ' ' + t.each + ' · ' + e.large + '.';
  c.faq.items[1].a = t.free + ' ' + both + '.';
  c.services.lead = t.free;
  c.services.description = t.free + ' ' + both;
  c.howMade.sections[0].p[0] = t.made + ' ' + standard + '. ' + premium + ' · ' + extra + '.';
  c.howMade.benefits[3].p = t.free;
  c.offer.edition = c.offer.edition.replace(/16(?=[. 日年\u00a0])/g, '17');
  c.reportTerms = t.terms;
  p.pay.thanks.next = [t.sender, p.pay.thanks.next[1]];
  c.reportMail = {};
  for (const key of ['standard','premium']) {
    const name = e[key + 'Name'], label = key === 'standard' ? standard : premium;
    c.reportMail[key] = {
      subject:name + ' · {label}', intro:t.ready,
      attached:name + ' · ' + t.attached,
      how:c.extendedMail.how.replace('13', key === 'standard' ? '8' : '13'),
      footer:c.extendedMail.footer.replace(c.services.name, name).replace(e.standardName, name),
      remind:{subject:name + ' · ' + t.pending, intro:label + '. ' + t.reminder}
    };
  }
  c.mailing.promo.size = standard + '. ' + premium + ' · ' + extra + '.';
  c.mailing.promo.priceLine = e.standardName + ' · {price}';
  c.mailing.promo.list = topics;
  c.mailing.promo.button = e.compare;
  c.mailing.promo.standard = standard;
  c.mailing.promo.upgrade = premium + ' · ' + e.items[5];
  return L;
};
