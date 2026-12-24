'use strict';
const copy=require('../locales/services/checkout.json');
module.exports=function view({L,e,t,x,packNames,payEndpoint}){
  const {lang,ui}=L, i=copy[lang];
  const singles=['DISC','DISC_PLUS','BF','BF_PLUS','CAREER','THINKING'];
  const keys=('code login pay reset retry loading registration price invalidPin credentials invalidRegistration invalidInn cnpj duplicate '+
    'invalid conflict pending blocked unavailable session forbidden missing pilot rate range countryFixed market').split(' ');
  for(const key of Object.keys(copy.en))if(!i[key])throw Error('Missing checkout translation '+lang+' '+key);
  const labels=Object.fromEntries(keys.map(k=>[k,t[k]]));
  const options=ids=>ids.map(id=>`<option value="${id}">${e(t[id])}</option>`).join('');
  const input=(key,attrs='',label=t[key])=>`<label><span>${e(label)}</span><input name="${key}" required ${attrs}></label>`;
  const check=k=>`<label class="co-check"><input type="checkbox" required name="${k}"><span>${e(t[k])}</span></label>`;
  const button=(a,label)=>`<button type="button" class="co-link" data-co="${a}">${e(label)}</button>`;
  const group=(stages,body,cls='')=>`<fieldset hidden disabled data-stages="${stages}" class="${cls}">${body}</fieldset>`;
  const legal=`<details><summary>${e(t.terms)}</summary>${[t.notice,t.privacy,t.limits,t.package].map(v=>`<p>${e(v)}</p>`).join('')}</details>`;
  const html=`<dialog id="checkout" aria-labelledby="co-title" class="ym-hide-content ym-disable-keys">
    <div class="co-top"><h2 id="co-title">${e(i.title)}</h2>
      <button type="button" autofocus aria-label="${e(t.close)}" data-co="close">×</button></div>
    <form method="dialog" class="co-layout">
      <div class="co-summary">
        <label><span>${e(ui['nav.services'])}</span><select name="orderItem">
          <optgroup label="${e(t.chooseKit)}">${options(packNames)}</optgroup>
          <optgroup label="${e(x.single)}">${options(singles)}</optgroup>
        </select></label>
        <small data-parts></small>
        <div class="co-count"><label for="co-n">${e(t.participants)}</label>
          <div dir="ltr"><button type="button" data-co="minus" aria-label="${e(t.participants)} −">−</button>
          <input type="number" id="co-n" name="n" required step="1" inputmode="numeric" aria-describedby="co-range">
          <button type="button" data-co="plus" aria-label="${e(t.participants)} +">+</button></div>
        </div>
        <small id="co-range"></small>
        <div class="co-total" aria-live="polite">
          <div><span>${e(t.total)}</span><bdi data-amount></bdi></div>
          <small data-per></small>
        </div>
      </div>
      <div class="co-panel">
        ${group('choose login signup register',`<b>${e(i.ask)}</b>
          <div class="co-choices"><button type="button" data-co="login">${e(i.yes)}</button>
          <button type="button" data-co="signup">${e(i.no)}</button></div>`)}
        ${group('forgot reset',`<b>${e(t.reset)}</b>${button('login',t.back)}`,'co-line')}
        ${group('login signup forgot',input('email','type="email" autocomplete="username" maxlength="120" dir="ltr"'))}
        ${group('signup',`<small>${e(i.otp)}</small>`)}
        ${group('register reset',`<div class="co-sent"><span id="co-code-note" data-code-note role="status"></span> ${button('edit',t.edit)}
          <small data-link-hint>${e(require('../locales/cabinet/confirmation.json')[lang].linkHint)}</small></div>
          <div class="co-pin">${input('pin','pattern="[0-9]{4}" maxlength="4" inputmode="numeric" autocomplete="one-time-code" aria-describedby="co-code-note" dir="ltr"')}
          ${button('resend',i.resend)}</div>`)}
        ${group('login register reset',input('password','type="password" minlength="10" maxlength="200" autocomplete="current-password"'))}
        ${group('owner company limited',`<div class="co-line"><bdi data-mail></bdi>${button('logout',t.logout)}</div>`)}
        ${group('owner',`<label>${e(t.company)}<select required name="org"></select></label><small data-country></small>`)}
        ${group('limited',`<p>${e(i.owner)}</p><a class="co-link" href="../business/account/">${e(x.account)}</a>${button('company',t.create)}`)}
        ${group('register company',`<div class="co-grid">
          ${input('name','autocomplete="name" maxlength="80"',i.fullName)}
          ${input('position','autocomplete="organization-title" maxlength="100"')}
          <label>${e(t.country)}<select required name="country" title="${e(t.market)}"><option value="">—</option></select></label>
          ${input('registration','autocomplete="off" maxlength="96"')}
        </div>
        ${input('legal','autocomplete="organization" maxlength="150"')}
        <small>${e(t.countryFixed)}</small>
        ${legal}`)}
        ${group('register',check('accountTerms'))}
        ${group('register company',check('authorized'))}
        ${group('owner company register',`<div class="co-legal"><a href="../offer/" target="_blank" rel="noopener">${e(ui['nav.offer'])}</a>
          <a href="../privacy/" target="_blank" rel="noopener">${e(ui['nav.privacy'])}</a></div>`)}
        <div data-error role="alert" hidden tabindex="-1"></div>
        <div data-progress role="status" hidden>${e(t.loading)}</div>
        <button type="submit" class="primary" hidden></button>
        ${group('login',button('forgot',t.reset))}
      </div>
    </form>
  </dialog>`;
  return {html,hint:i.hint,settings:{lang,endpoint:payEndpoint+'/business/v1/',labels:{...labels,...require('../locales/cabinet/confirmation.json')[lang],createPay:i.createPay,
    newPassword:i.newPassword,received:i.received,signupCode:i.signupCode,password:t.password}}};
};
