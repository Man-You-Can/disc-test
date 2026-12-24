'use strict';
const svg={
  people:'M15 20v-1a6 6 0 0 0-12 0v1M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM16 4a3.5 3.5 0 0 1 0 6.7M17 14a5 5 0 0 1 4 5v1',
  ticket:'M3 5h18v5a2 2 0 1 0 0 4v5H3v-5a2 2 0 1 0 0-4ZM14.5 5v2m0 4v2m0 4v2',
  board:'M2 4h20M4 4v12h16V4M12 16v5m-4 0h8M8 12l3-3 2 2 3-3',
  sign:'M12 2v2m0 6v3m0 6v3M4 4h14l3 3-3 3H4ZM20 13H6l-3 3 3 3h14Z',
  user:'M5 21v-1a7 7 0 0 1 14 0v1M12 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8Z',
  gift:'M4 12v9h16v-9M3 8h18v4H3ZM12 8v13M12 8C1 8 6-4 12 8c11 0 6-12 0 0Z',
  grid:'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
  list:'M4 6h.1M8 6h12M4 12h.1M8 12h12M4 18h.1M8 18h12',
  chart:'M4 20v-9m5 9V4m6 16v-6m5 6V7',
  stairs:'M3 20h6v-5h6v-5h6M3 12l9-9M6 3h6v6',
  pentagon:'M12 2 22 9l-4 12H6L2 9ZM12 8l4 3-1.6 5H9.6L8 11Z',
  pulse:'M2 12h5l3-9 4 18 3-9h5',
  bag:'M3 7h18v13H3ZM8 7V4h8v3M3 12q9 3 18 0M12 13v2',
  search:'M18 10a7.5 7.5 0 1 0-15 0 7.5 7.5 0 0 0 15 0Zm-2 6 5 5',
  arrow:'M4 12h16m-6-6 6 6-6 6',down:'m6 9 6 6 6-6',plus:'M4 12h16M12 4v16',check:'m4 12 5 5L20 6'
};
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${svg[k]}"/></svg>`;
module.exports=icon;
