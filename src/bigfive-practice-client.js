// Worksheets stay in the document. Mirror the full answer for printing, including long entries.
(function () {
  'use strict';
  function prepare() {
    document.querySelectorAll('.bfp-sheet textarea').forEach(function (field) {
      field.nextElementSibling.textContent = field.value;
    });
  }
  window.addEventListener('beforeprint', prepare);
  window.addEventListener('afterprint', function () {
    document.body.removeAttribute('data-bfp-mode');
    document.querySelectorAll('.bfp-text').forEach(function (node) { node.textContent = ''; });
  });
  document.querySelectorAll('[data-bfp-print]').forEach(function (button) {
    button.addEventListener('click', function () {
      document.body.setAttribute('data-bfp-mode', button.dataset.bfpPrint);
      prepare();
      window.print();
    });
  });
})();
