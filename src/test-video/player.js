// Included only on DISC landing pages with a video in the current locale.
function bindDiscVideo(cfg) {
  if (typeof HTMLDialogElement === 'undefined' || !window.AbortController) return;
  const start = view.querySelector('#start');
  const opener = document.createElement('button');
  opener.type = 'button';
  opener.className = 'disc-watch';
  opener.setAttribute('aria-haspopup','dialog');
  opener.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.8"/><path d="M10 7.6v8.8l7-4.4z" fill="currentColor"/></svg>'+
    '<span>'+esc(cfg.watch)+'</span><small>· '+esc(cfg.duration)+'</small>';
  start.closest('.startrow').after(opener);
  opener.addEventListener('click', open);

  function open() {
    const dlg = document.createElement('dialog');
    dlg.className = 'disc-film';
    dlg.setAttribute('aria-labelledby', 'disc-film-title');
    const resume = view.querySelector('#resume');
    dlg.innerHTML = '<div class="disc-film-head"><h2 id="disc-film-title">'+esc(cfg.title)+'</h2>'+
      '<button class="disc-film-close" type="button" aria-label="'+esc(cfg.close)+'" autofocus><svg width="21" height="21" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 4l12 12M4 16L16 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button></div>'+
      '<div class="disc-film-stage"><p role="status">'+esc(cfg.loading)+'</p></div>'+
      '<div class="disc-film-actions"><button type="button" class="link" hidden>'+esc(cfg.alternative)+'</button>'+
      '<button type="button" class="btn">'+esc(resume ? cfg.resume : t('intro.start'))+'</button></div>';
    const stage = dlg.querySelector('.disc-film-stage');
    const alternative = dlg.querySelector('.link');
    const route = new AbortController();
    const opened = performance.now();
    let mode = 'route', timer, player, media, started = false, requested;
    const active = name => mode === name && dlg.open && opener.isConnected;
    function track(event, extra) {
      if (window.discTrack) window.discTrack('disc-video-'+event, Object.assign({lang:L.lang, player:mode},extra));
    }
    function dispose() {
      clearTimeout(timer);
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
      if (dlg.open) dlg.close();
      dlg.remove();
      window.removeEventListener('hashchange', close);
      window.removeEventListener('pagehide', close);
      opener.focus({preventScroll:true});
    }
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
      mode = 'offline';
      dispose();
      stage.classList.add('is-offline');
      stage.innerHTML = '<p role="status"><strong>'+esc(cfg.unavailable)+'</strong><br>'+esc(cfg.summary)+'</p>';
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
      video.poster = cfg.media+cfg.poster;
      video.setAttribute('aria-label',cfg.title);
      const captions = document.createElement('track');
      captions.kind = 'subtitles';
      captions.label = cfg.subtitleLanguage;
      captions.srclang = L.lang;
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
          host:'https://www.youtube-nocookie.com',
          videoId:cfg.youtube,
          playerVars:{autoplay:0,playsinline:1,rel:0,hl:L.lang,cc_lang_pref:L.lang,origin:location.origin},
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

    dlg.querySelector('.disc-film-close').onclick = close;
    dlg.addEventListener('close', close);
    dlg.addEventListener('click', e=>{
      if (e.target !== dlg) return;
      const rect = dlg.getBoundingClientRect();
      if (e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom) close();
    });
    alternative.onclick = () => direct('manual');
    dlg.querySelector('.btn').onclick = () => { close(); (resume || start).click(); };
    document.body.appendChild(dlg);
    dlg.showModal();
    window.addEventListener('hashchange', close);
    window.addEventListener('pagehide', close);
    track('open');
    // Use the two DISC API endpoints directly so closing a video never affects checkout routing.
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
