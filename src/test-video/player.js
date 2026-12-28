// Included only on DISC landing pages with a video in the current locale.
function bindDiscVideo(cfg) {
  if (!window.AbortController) return;
  const row = view.querySelector('.startrow');
  const lead = view.querySelector(':scope > .lead');
  if (!row || !lead) return;
  const hero = document.createElement('div');
  hero.className = 'disc-intro';
  const copy = document.createElement('div');
  const film = document.createElement('section');
  film.className = 'disc-film no-print';
  film.setAttribute('aria-labelledby','disc-film-title');
  film.innerHTML = '<h2 id="disc-film-title">'+esc(cfg.title)+'</h2>'+
    '<div class="disc-film-stage"></div>'+
    '<button type="button" class="link" hidden>'+esc(cfg.alternative)+'</button>';
  const stage = film.querySelector('.disc-film-stage');
  const alternative = film.querySelector('.link');
  // Leave saved report offers above both columns at their full width.
  const heading = view.querySelector(':scope > h1');
  const first = heading && heading.nextElementSibling === lead ? view.querySelector('.eyebrow') || heading : lead;
  const last = view.querySelector('#weekPasses') || row;
  first.before(hero);
  while (hero.nextElementSibling) {
    const item = hero.nextElementSibling;
    copy.appendChild(item);
    if (item === last) break;
  }
  const benefits = view.querySelector(':scope > .homeget');
  const sample = benefits && benefits.querySelector('.hgcard');
  if (sample) {
    // The sample and the video share one column and stay together on small screens.
    const preview = document.createElement('div');
    preview.className = 'disc-preview';
    preview.append(sample, film);
    hero.append(copy, preview, benefits);
  } else {
    // A returning visitor has their actual report above the intro instead of a sample.
    hero.append(copy, film);
  }

  function poster() {
    stage.classList.remove('is-offline');
    alternative.hidden = true;
    stage.innerHTML = '<button type="button" class="disc-watch" aria-label="'+esc(cfg.watch+' · '+cfg.duration)+'">'+
      '<img width="1120" height="630" src="'+esc(cfg.poster)+'" alt="">'+
      '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true"><path fill="currentColor" d="M22 17.5q0-2 2-1l17 10.3q2 1.2 0 2.4L24 39.5q-2 1-2-1z"/></svg>'+
      '<span>'+esc(cfg.duration)+'</span></button>';
    stage.firstElementChild.onclick = open;
  }
  poster();

  function open() {
    stage.classList.remove('is-offline');
    stage.innerHTML = '<p role="status">'+esc(cfg.loading)+'</p>';
    const route = new AbortController();
    const opened = performance.now();
    let mode = 'route', timer, player, media, started = false, requested;
    const active = name => mode === name && film.isConnected;
    function track(event, extra) {
      if (window.discTrack) window.discTrack('disc-video-'+event, Object.assign({lang:L.lang, player:mode},extra));
    }
    function dispose() {
      clearTimeout(timer);
      clearTimeout(backup);
      route.abort();
      if (player) { try { player.destroy(); } catch (_) {} player = null; }
      if (media) {
        media.pause(); media.removeAttribute('src'); media.load(); media = null;
      }
      stage.replaceChildren();
    }
    function close() {
      if (mode === 'closed') return;
      mode = 'closed';
      dispose();
      observer.disconnect();
      window.removeEventListener('pagehide', close);
      if (film.isConnected) poster();
    }
    // A test, a saved report or a new intro replaces the contents of #view.
    const observer = new MutationObserver(()=>{ if (!film.isConnected) close(); });
    observer.observe(view, {childList:true});
    function playing() {
      clearTimeout(timer);
      if (started) return;
      started = true;
      const latency = requested ? Math.round(performance.now()-requested) : 0;
      track('play',{openToPlayMs:Math.round(performance.now()-opened),waitMs:latency});
    }
    function offline(reason) {
      if (!active('direct')) return;
      track('error',{reason});
      close();
      stage.classList.add('is-offline');
      stage.innerHTML = '<p role="status"><strong>'+esc(cfg.unavailable)+'</strong><br>'+esc(cfg.summary)+'</p><button class="link" type="button">'+esc(cfg.retry)+'</button>';
      stage.querySelector('button').onclick = open;
    }
    function direct(reason) {
      if (!active('route') && !active('youtube')) return;
      if (mode === 'youtube') {
        if (reason !== 'manual') track('error',{reason});
        track('fallback',{reason});
      }
      mode = 'direct';
      dispose();
      alternative.hidden = true;
      started = false; requested = 0;
      const video = media = document.createElement('video');
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.crossOrigin = 'anonymous';
      video.poster = cfg.poster;
      video.setAttribute('aria-label',cfg.title);
      const captions = document.createElement('track');
      captions.kind = 'subtitles';
      captions.label = cfg.subtitleLanguage;
      captions.srclang = L.lang;
      captions.default = true;
      captions.src = cfg.media+cfg.captions;
      video.appendChild(captions);
      const timeout = () => {
        clearTimeout(timer);
        timer = setTimeout(()=>offline('timeout'),15000);
      };
      video.onloadedmetadata = () => {
        if (!active('direct')) return;
        if (video.paused) clearTimeout(timer);
        track('ready',{loadMs:Math.round(performance.now()-opened)});
      };
      video.onerror = () => offline('media');
      video.onplay = () => { if (active('direct')) {requested = performance.now(); timeout();} };
      video.onwaiting = () => { if (active('direct') && !video.paused) timeout(); };
      video.onpause = () => { if (active('direct')) clearTimeout(timer); };
      video.onplaying = () => { if (active('direct')) playing(); };
      video.onended = () => { if (active('direct')) track('finish'); };
      stage.replaceChildren(video);
      // Mobile data saving can defer metadata until Play. An idle viewer is not a failure.
      timer = setTimeout(()=>{
        if (video.networkState === video.NETWORK_LOADING && !video.readyState) offline('timeout');
      },15000);
      video.src = cfg.media+cfg.movie;
      // Set the initial mode just once. Play, pause and seeking respect the viewer's choice.
      captions.track.mode = 'showing';
      // Only a deliberate click on this poster or on the manual alternative starts MP4.
      // If the browser requires a fresh gesture, the native controls remain available.
      if (reason === 'region' || reason === 'manual') video.play().catch(()=>{});
    }
    function youtube() {
      if (!active('route')) return;
      mode = 'youtube';
      alternative.hidden = false;
      timer = setTimeout(()=>direct('load-timeout'),8000);
      loadDiscYouTube().then(YT=>{
        if (!active('youtube')) return;
        const frame = document.createElement('div');
        stage.replaceChildren(frame);
        player = new YT.Player(frame,{
          host:'https://www.youtube.com',
          videoId:cfg.youtube,
          playerVars:{autoplay:0,playsinline:1,rel:0,hl:L.lang,cc_lang_pref:L.lang,cc_load_policy:1,origin:location.origin},
          events:{
            onReady(e) {
              if (!active('youtube')) return;
              clearTimeout(timer);
              e.target.getIframe().title = cfg.title;
              track('ready',{loadMs:Math.round(performance.now()-opened)});
            },
            onStateChange(e) {
              if (!active('youtube')) return;
              clearTimeout(timer);
              if (e.data === YT.PlayerState.BUFFERING) {
                if (!requested) requested = performance.now();
                timer = setTimeout(()=>direct('buffer-timeout'),12000);
              } else if (e.data === YT.PlayerState.PLAYING) playing();
              else if (e.data === YT.PlayerState.ENDED) track('finish');
            },
            onError(e) { if (active('youtube')) direct('youtube-'+e.data); }
          }
        });
      }).catch(()=>{ if (active('youtube')) direct('api'); });
    }

    alternative.onclick = () => direct('manual');
    window.addEventListener('pagehide', close);
    track('open');
    // The video choice is independent of checkout routing.
    function hint(host) {
      return fetch('https://'+host+'.disc-test.org/video-route',{
        credentials:'omit',signal:route.signal,referrerPolicy:'no-referrer'
      }).then(r=>r.ok ? r.text() : Promise.reject()).then(text=>{
        const choice = text.trim();
        if (choice!=='direct' && choice!=='youtube') throw Error('Unknown video route');
        return choice;
      });
    }
    function choose(choice) {
      if (!active('route')) return;
      clearTimeout(timer);
      clearTimeout(backup);
      route.abort();
      if (!cfg.youtube || choice==='direct') direct('region');
      else youtube();
    }
    const backup = setTimeout(()=>{
      if (active('route')) hint('api2').then(choose,()=>{});
    },400);
    timer = setTimeout(()=>choose('youtube'),2000);
    hint('api1').then(choose,()=>{});
  }
}
var discYouTubeReady;
function loadDiscYouTube() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (!discYouTubeReady) discYouTubeReady = new Promise((resolve,reject)=>{
    const script = document.createElement('script');
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    script.onerror = () => { discYouTubeReady = null; script.remove(); reject(); };
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(script);
  });
  return discYouTubeReady;
}
