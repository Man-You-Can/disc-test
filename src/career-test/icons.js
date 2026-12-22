'use strict';
module.exports = function icon(name) {
  const lines = {
    R:'M14 6a5.5 5.5 0 0 0-7 7L2.8 17.2a2.8 2.8 0 0 0 4 4L11 17a5.5 5.5 0 0 0 7-7l-4 4-4-4z',
    I:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6M6.5 10 9 8l2 2 2-3',
    A:'M12 2c1 6 3.5 9 9 10-5.5 1-8 4-9 10-1-6-3.5-9-9-10 5.5-1 8-4 9-10Zm7 0v5m-2.5-2.5h5M4 17v4m-2-2h4',
    S:'M15 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM5 20v-1a6.5 5 0 0 1 13 0v1M17 5a4 4 0 0 1 0 7m2 3a5 5 0 0 1 3 5M6 5a4 4 0 0 0 0 7m-2 3a5 5 0 0 0-3 5',
    E:'M3 17 10 10l4 4 7-9m-7 0h7v7M3 21h18',
    C:'M3 5h4v4H3zm0 10h4v4H3zm8-8h10M11 17h10',
    arrow:'M4 12h16m-7-7 7 7-7 7', back:'M20 12H4m7 7-7-7 7-7',
    list:'M4 5h1m-1 7h1m-1 7h1M9 5h11M9 12h11M9 19h11',
    clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
    check:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM8 12l3 3 5-6',
    compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16.5 7.5l-3 6-6 3 3-6z',
    print:'M6 8V3h12v5M6 18H3V8h18v10h-3M6 14h12v7H6zm11-3h1',
    file:'M6 3h8l5 5v13H5V3h1zm8 0v5h5M9 12h6m-6 4h6',
    close:'M6 6l12 12M6 18 18 6',
    zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zm-2 5 6 6M7 10h6m-3-3v6',
    flag:'M5 22V3q4-2 8 0t7 0v10q-3 2-7 0t-8 0'
  };
  return '<svg aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="'+lines[name]+'"/></svg>';
};
