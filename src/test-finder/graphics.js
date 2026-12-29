'use strict';
const paths = {
  "right": "M5 12h14m-6-6 6 6-6 6",
  "next": "m9 6 6 6-6 6",
  "down": "m6 9 6 6 6-6",
  "swap": "M3 7h17l-4-4M21 17H4l4 4",
  "time": "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6.5V12l3.5 2",
  "temperament": "M12 2.5a9.5 9.5 0 1 1-9.5 9.5M12 2.5V12H2.5m9.5 0 6.7 6.7M7.5 2v5.5H2A7.5 7.5 0 0 1 7.5 2Z",
  "career": "M3 7h18v13H3zM8 7V4h8v3M3 11q9 5 18 0M12 12v3",
  "disc": "M3 4h13v10H9l-5 4v-4H3zM19 8h2v10h-2v3l-5-3h-3M7 8h5",
  "attachment": "M12 21 3.8 12.5C-2 5.2 7 0 12 6.5 17 0 26 5.2 20.2 12.5Z",
  "eq": "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 14.5q4 5 8 0M9 9v1M15 9v1",
  "iq": "M3 3h8v8H3zM16 3l5 8h-9ZM3 20l4-6 4 6ZM21 17a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  "soc": "M10 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M2 19v-2a5 5 0 0 1 10 0v2m0-2a5 5 0 0 1 10 0v2",
  "layout": "M3 4h18v16H3zM3 9h18M10 9v11",
  "pen": "M4 16 17 3l4 4L8 20l-5 1ZM13 7l4 4",
  "chart": "M4 4v16h17M8 15v-3m5 3V6m5 9V9",
  "check": "m5 12 4 4L19 6",
  "up": "M12 20V4m-7 7 7-7 7 7",
  "example": "M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0"
};
const svg=(name,n=18)=>'<svg aria-hidden="true" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
const tone=t=>'style="--tone:var(--'+t+')"';
// Illustrative results, generated once at build time. No access to visitor data.
const colors = ['red', 'gold', 'green', 'blue'];
function example(key, charts, esc) {
  const labels = charts[key];
  const plot = (width, html) => `<div class="plot" style="--key:${width}em">${html}</div>`;
  function stripe(i, value, text, color) {
    return `<div class="stripe" ${tone(color)}><span>${esc(labels[i])}</span>
      <span class="track" aria-hidden="true"><i style="width:${value}%"></i></span><b>${text}</b></div>`;
  }
  switch (key) {
    case 'temperament':
      return `<div class="map" role="img" aria-label="${esc(charts.map)}">` +
        labels.map((name,i) => `<span ${tone(['green','gold','blue','red'][i])}>${esc(name)}</span>`).join('') +
        '<i class="point"></i></div>';
    case 'disc':
      return plot(8.6, [79,67,25,29].map((n,i) => stripe(i,n,n+'%',colors[i])).join(''));
    case 'bigfive':
      return plot(8, stripe(0,86,86,'purple') + stripe(1,22,22,'purple') +
        `<span class="scale">${esc(charts.scale)}</span>`);
    case 'types':
      return plot(5.4, stripe(0,20,'1/5','gold') + stripe(1,80,'4/5','green'));
    case 'iq':
      return plot(8, [5,3,6,4].map((n,i) =>
        `<div class="dotrow"><span>${esc(labels[i])}</span><span class="stripdots" role="img" aria-label="${n} ${esc(charts.correct)}">` +
        '<i class="y"></i>'.repeat(n) + '<i></i>'.repeat(6-n) + '</span></div>').join(''));
    default:
      return '<div class="jobs">' + labels.map(([icon,name]) =>
        `<span>${svg(icon)}${esc(name)}</span>`).join('') + '</div>';
  }
}
module.exports = {example, svg, tone};
