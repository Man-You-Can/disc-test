'use strict';
// The questionnaire owns the counter. Never infer the current step from the URL,
// answer count or DOM mutations (some tests also allow editing earlier answers).
function testHeader(label = '', scroll = true) {
  if (Array.isArray(label)) {
    const [n,total] = label;
    label = testHeader.step.replace('{n}', n).replace('{total}', total);
  }
  const bar = document.querySelector('header.topbar');
  const app = bar.closest('#app');
  const active = !!label;
  if (app) {
    app.classList.toggle('taking-test', active);
    bar.querySelector('.sitenav').hidden = active;
  } else {
    // The standalone thinking test has no site header outside the questions.
    bar.hidden = !active;
  }
  let counter = bar.querySelector('.test-counter');
  if (!active) {
    counter?.remove();
    return;
  }
  if (!counter) {
    counter = document.createElement('span');
    counter.className = 'step test-counter';
    counter.setAttribute('role','status');
    bar.querySelector('.tools').prepend(counter);
  }
  if (counter.textContent !== label) counter.textContent = label;
  if (scroll) window.scrollTo({top:0,behavior:'instant'});
}

module.exports = testHeader;
