/* ivarsoy.no live data: MET Norway (weather, sea, sun) + Kartverket (tide).
   Fetched in the visitor's browser, cached 10 minutes. All times shown in Norwegian time. */
(() => {
  const C = JSON.parse(document.getElementById('iv-t').textContent);
  const NN = C.lang === 'nn';
  const tr=(nn,en)=>NN?nn:en;
  const TZ = 'Europe/Oslo';
  const LOC = NN ? 'nb-NO' : 'en-GB';   // nb-NO formats numbers and times the same way as Nynorsk, and every browser has it
  const CACHE = 'iv-data-v1', FRESH = 10 * 60e3;
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  // Daily totals only. No event history or browser identifier. A feature counts
  // once per page, even if the user keeps dragging, playing or changing years.
  const metric = (() => {
    const key='iv-statistics-v1', seen=new Set(), queue=new Set();
    let enabled=false, expiry=0, timer, active, seconds=0, start;
    const read=()=>{
      try {
        const item=JSON.parse(localStorage.getItem(key));
        if (item?.until>Date.now() && ['yes','no'].includes(item.choice)) return item;
      } catch {}
      return {};
    };
    function flush(){
      clearTimeout(timer);
      if (!enabled || !queue.size || Date.now()>=expiry) return;
      const events=JSON.stringify([...queue]);
      queue.clear();
      fetch(C.api+'counts',{method:'POST',body:events,credentials:'omit',referrerPolicy:'no-referrer',keepalive:true}).catch(()=>{});
    }
    function mark(label){
      if(!enabled||seen.has(label)||Date.now()>=expiry)return;
      seen.add(label);
      queue.add(label);
      if(queue.size===1)timer=setTimeout(flush,1200);
    }
    function visibleTime(){
      const now=performance.now();
      if(start!=null)seconds+=(now-start)/1000;
      start=!document.hidden && enabled ? now : null;
      for(const t of [10,30,60,180,600]) if(seconds>=t)mark('s'+t);
      if(seconds>=600)clearInterval(active);
    }
    function context(){
      const ua=navigator.userAgent;
      mark('sample');mark(C.lang);
      mark(innerWidth<700?'mobile':innerWidth<1100?'tablet':'desktop');
      mark(/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)?'ios':
        /Android/.test(ua)?'android':/Macintosh/.test(ua)?'mac':/Windows/.test(ua)?'windows':'otheros');
      mark(/FBAN|FBAV|Instagram|; wv\)/.test(ua)?'inapp':/Edg/.test(ua)?'edge':/Firefox|FxiOS/.test(ua)?'firefox':
        /Chrome|CriOS/.test(ua)?'chrome':/Safari/.test(ua)?'safari':'otherbrowser');
      let host='';
      try {host=new URL(document.referrer).hostname;} catch {}
      mark(/(^|\.)(facebook\.com|fb\.com|messenger\.com)$/.test(host)||/FBAN|FBAV/.test(ua)?'facebook':
        /(^|\.)instagram\.com$/.test(host)||/Instagram/.test(ua)?'instagram':
        /(^|\.)(google|bing|duckduckgo|yahoo)\./.test(host)?'search':
        host===location.hostname?'internal':host?'otherlink':'direct');
      if(/^#(pin=|[a-u]$)/i.test(location.hash))mark('shared');
      const nav=performance.getEntriesByType?.('navigation')?.[0];
      if(nav)mark(nav.type==='reload'?'reload':nav.type==='back_forward'?'back':'newnav');
      const speed=()=>{const ms=nav?.loadEventEnd;if(ms)mark(ms<2000?'fast':ms<=4000?'ok':'slow')};
      if(document.readyState==='complete')setTimeout(speed,0);
      else window.addEventListener('load',()=>setTimeout(speed,0),{once:true});
    }
    function apply({choice,until}){
      $('askStats').hidden=!!choice;
      for(const btn of document.querySelectorAll('#privacy [data-choice]'))
        btn.setAttribute('aria-pressed',String(choice===btn.dataset.choice));
      $('choiceState').textContent=choice==='yes'?tr('Du deler bruksstatistikk.','You’re sharing usage statistics.'):
        tr('Du deler ikkje bruksstatistikk.','Usage statistics are off.');
      expiry=until||0;
      const next=choice==='yes';
      if(next===enabled)return;
      enabled=next;
      if(enabled){
        context();
        visibleTime();
        active=setInterval(visibleTime,5000);
      }else{
        clearInterval(active);clearTimeout(timer);start=null;queue.clear();
      }
    }
    apply(read());
    for(const btn of document.querySelectorAll('[data-choice]'))btn.onclick=()=>{
      const setting={choice:btn.dataset.choice,until:Date.now()+180*86400000};
      try{localStorage.setItem(key,JSON.stringify(setting))}catch{}
      apply(setting);
    };
    window.addEventListener('storage',e=>{if(e.key===key||e.key===null)apply(read())});
    window.addEventListener('pagehide',flush);
    window.addEventListener('pageshow',e=>{if(e.persisted)apply(read())});
    document.addEventListener('visibilitychange',()=>{
      if(!enabled)return;
      visibleTime();
      if(document.hidden)flush();
    });
    window.addEventListener('error',()=>mark('error'));
    window.addEventListener('unhandledrejection',()=>mark('error'));
    window.addEventListener('scroll',()=>{
      if(enabled && innerWidth<1000 && scrollY+innerHeight>=document.documentElement.scrollHeight-25)mark('bottom');
    },{passive:true});
    const buttons={expand:'expand',basemap:'sat',houseDetails:'info',houseCopy:'copyhouse',pointLink:'pinlink',
      pointElevation:'terrain',inspectTerrain:'measure',findPeak:'peak',photoToggle:'pins',islandHistory:'history',
      buildingCompare:'comparehouse',weatherView:'forecast',tideView:'tide',play:'play',windKey:'wind',
      weather:'weather',lbLocate:'locate',pickUse:'geotag',retry:'retry',source1969:'external',sourceRecent:'external'};
    document.addEventListener('click',e=>{
      if(!enabled)return;
      const el=e.target.closest('button,a');
      if(!el)return;
      if(Object.hasOwn(buttons,el.id))mark(buttons[el.id]);
      if(el.closest('.lang'))mark('language');
      if(el.matches('.seaOpen'))mark('water');
      if(el.matches('.chronicle a'))mark('recording');
    },true);
    document.addEventListener('change',e=>{
      if(e.target.name==='windStyle')mark('style');
      if(e.target.id==='upFile'&&e.target.files.length)mark('pickfile');
      if(['lbYear','lbLocation'].includes(e.target.id))mark('filter');
    });
    for(const [id,label] of [['skyButton','light'],['tideSvg','scrub']]){
      $(id).addEventListener('pointerdown',()=>mark(label));
    }
    return mark;
  })();


  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d = 1) => (v == null || isNaN(v) ? '–' : new Intl.NumberFormat(LOC, { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false }).format(v));
  const hm = (t) => new Intl.DateTimeFormat(LOC, { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t));
  const hh = (t) => new Intl.DateTimeFormat(LOC, { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(new Date(t));
  const dayIdx = (t) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(new Date(t)));
  const dateKey = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(t));
  const dir = (deg) => C.dirs[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16];
  const BF = [0.3, 1.6, 3.4, 5.5, 8.0, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
  const beaufort = (ms) => { let i = 0; while (i < BF.length && ms >= BF[i]) i++; return i; };
  const sky = (code) => code ? (C.sky[code.replace(/_(day|night|polartwilight)$/, '').replace(/andthunder$/, '')] || '') + (/andthunder/.test(code) ? ' · ' + C.sky.thunder : '') : '';
  function dayPosition(t) {
    const [h,m] = hm(t).split(/[:.]/).map(Number);
    return (h * 60 + m) / 14.4 + '%';
  }
  /* ---------- chart: fit, zoom and pan; labels keep a steady screen size ---------- */
  const svg = $('chart');
  const [FX, FY, FW, FH] = svg.dataset.frame.split(',').map(Number);
  const CX = FX + FW / 2, CY = FY + FH / 2, MAXS = 28;
  // The northern roofs span about 350 by 570 metres. Leave room above
  // them for the map controls, and below for the wind and building key.
  function defView(r) {
    const [bw,bh] = base(r);
    const phone = r.width < 550;
    return { s:Math.max(1,Math.min(MAXS,bw/1110,bh/(phone?1575:1390))),
      cx:-100, cy:phone ? -545 : -586 };
  }
  // Interpolate the chart's spaced roof symbols back to the footprint centres.
  const homes = [...svg.querySelectorAll('.feat [data-ref]')].map(el => {
    const {e:x, f:y} = el.transform.baseVal.getItem(0).matrix;
    const [mx,my,ox,oy] = el.dataset.roofs?.split(',').map(Number) ?? [x,y,x,y];
    return {el, x, y, mx, my, ox, oy};
  });
  const boathouses = [...svg.querySelectorAll('.feat .f-naust')].map(el => {
    const box = el.getBBox();
    return {el, x:box.x + box.width/2, y:box.y + box.height/2, width:Math.max(box.width,box.height)};
  });
  const piers = [...svg.querySelectorAll('.feat .f-dock')].map(el => [el, el.getTotalLength()]);
  let lastScale;
  function structures(u) {
    if (lastScale === u) return;
    lastScale = u;
    const roof = Math.min(16, 5.7 + 15/u, 110/u - 1.4);
    const spacing = (roof + 1.4)*u;
    svg.style.setProperty('--roof', u * roof/16);
    svg.style.setProperty('--pier', Math.min(3, 1 + 2/u));
    svg.classList.toggle('detail', u < 1.55);
    const mid = Math.max(0, Math.min(1, (spacing-10)/45));
    const overview = Math.max(0, (spacing-55)/55);
    const position = (centre, medium, wide) => centre + (medium-centre)*mid + (wide-medium)*overview;
    const placed = homes.map(({el, x, y, mx, my, ox, oy}) => {
      const px = position(x,mx,ox), py = position(y,my,oy);
      el.setAttribute('transform', `translate(${px} ${py})`);
      return {x:px/u, y:py/u, size:roof};
    });
    for (const {el, x, y, width} of boathouses) {
      const size = Math.max(Math.min(7, 3 + 20/u), width/u);
      el.style.setProperty('--mark', size*u/width);
      const overlap = u > 1 && placed.some(p =>
        Math.hypot(x/u-p.x, y/u-p.y) < size/2 + p.size/2 + 0.5);
      el.toggleAttribute('data-hide', overlap);
      if (!overlap) placed.push({x:x/u, y:y/u, size});
    }
    for (const [el, length] of piers) el.toggleAttribute('data-hide', length/u < 4);
  }
  const view = { s: 1, cx: CX, cy: CY };
  let isDef = true, defS = 1.3;
  let VB = [FX, FY, FW, FH];
  const photoPins = $('photoPins'), photoToggle = $('photoToggle');
  let markers = [], picking = null;
  const base = (r) => { const asp = r.width / r.height; let h = FH, w = h * asp; if (w > FW) { w = FW; h = w / asp; } return [w, h]; };
  let redraw=0;
  function scheduleDraw(){if(!redraw)redraw=requestAnimationFrame(draw)}
  function draw() {
    if(redraw){cancelAnimationFrame(redraw);redraw=0}
    const r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dv = defView(r); defS = dv.s;
    if (isDef) Object.assign(view, dv);
    const [bw, bh] = base(r), w = bw / view.s, h = bh / view.s;
    if (view.s <= 1.001) { view.s = 1; view.cx = CX; view.cy = CY; }
    else { view.cx = Math.min(Math.max(view.cx, FX + w / 2), FX + FW - w / 2); view.cy = Math.min(Math.max(view.cy, FY + h / 2), FY + FH - h / 2); }
    if (isDef) { view.cx = dv.cx; view.cy = dv.cy; }
    const x = view.cx - w / 2, y = view.cy - h / 2;
    hidePoint();
    const previous = VB;
    VB = [x, y, w, h];
    svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
    const u = w / r.width;                      // metres per screen pixel
    svg.style.setProperty('--u', u.toFixed(3));
    structures(u);
    if (satellite) paintSatellite(r);
    fx.move(previous);
    for (const t of svg.querySelectorAll('[data-lat]')) { t.setAttribute('x', x + w - 8 * u); t.setAttribute('y', +t.dataset.lat - 4 * u); t.setAttribute('text-anchor', 'end'); }
    for (const t of svg.querySelectorAll('[data-lon]')) { t.setAttribute('x', +t.dataset.lon + 4 * u); t.setAttribute('y', y + 16 * u); }
    const sc = $('scale');
    const bar = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000].filter((n) => n <= w * (r.width < 320 ? 0.11 : 0.19)).pop() || 100;
    const fmt = (n) => (n >= 1000 ? `${n / 1000} km` : `${n} m`);
    sc.querySelector('.s1').setAttribute('width', bar / 2);
    sc.querySelector('.s2').setAttribute('width', bar / 2);
    sc.querySelector('.s2').setAttribute('x', bar / 2);
    for (const rc of sc.querySelectorAll('rect')) rc.setAttribute('height', 6 * u);
    const ts = sc.querySelectorAll('text');
    ts[0].textContent = bar / u < 54 ? '' : '0';
    ts[1].textContent = '';
    ts[2].setAttribute('x', bar); ts[2].textContent = fmt(bar);
    for (const tx of ts) tx.setAttribute('y', -5 * u);
    sc.setAttribute('transform', `translate(${x + w - bar - 15 * u} ${y + h - (satellite && detailed ? 40 : 20) * u})`);
    svg.classList.toggle('more', view.s >= 2.2);
    svg.classList.toggle('pan', view.s > 1);
    svg.classList.toggle('zoomed', view.s > defS + 0.01);   // phones: one finger only moves the map after zooming in
    $('zOut').disabled = view.s <= 1;
    $('zIn').disabled = view.s >= MAXS;
    hovered = null;
    placePin();
    placePhotos();
    if (picking) placeTarget();
    if (sharedPoint) project(shared,sharedPoint);
    if (aisOn) placeShips();
    clearTimeout(draw.t); draw.t = setTimeout(declutter, 120);
  }
  // hide names that are cut by the frame or would overlap a more important name, the compass or the buttons
  function declutter() {
    const box = svg.getBoundingClientRect(), m = 4;
    const taken = ['.rose', '.zoom', '.maptools', '#layers', '.legend', '#scale', '#homeTag'].map((q) => document.querySelector(q)?.getBoundingClientRect()).filter(Boolean);
    for (const mark of map.querySelectorAll('.feat path,.photoPin button')) {
      const rect = mark.getBoundingClientRect();
      if (rect.width || rect.height) taken.push(rect);
    }
    const order = [...svg.querySelectorAll('.labels > text, .labels > g, .glab text')].sort((p, q) => q.classList.contains('n-big') - p.classList.contains('n-big'));
    for (const el of order) {   // the island's own name first, so it is never the one hidden
      el.removeAttribute('data-hide');
      if (el.classList.contains('zl') && !svg.classList.contains('more')) continue;
      const b = el.getBoundingClientRect();
      if (!b.width) continue;
      const out = b.left < box.left + m || b.right > box.right - m || b.top < box.top + m || b.bottom > box.bottom - m - (satellite && detailed ? 20 : 0);
      const hit = taken.some((t) => b.left < t.right + 3 && b.right > t.left - 3 && b.top < t.bottom + 2 && b.bottom > t.top - 2);
      if (out || hit) el.setAttribute('data-hide', ''); else taken.push(b);
    }
  }
  function zoomAt(f, px, py) {
    metric('zoom');
    const r = svg.getBoundingClientRect(), [x, y, w, h] = VB;
    const fx = px == null ? 0.5 : (px - r.left) / r.width, fy = py == null ? 0.5 : (py - r.top) / r.height;
    const mx = x + fx * w, my = y + fy * h;
    const s2 = Math.min(MAXS, Math.max(1, view.s * f));
    if (Math.abs(s2 - view.s) < 1e-3) return;
    isDef = false;
    const [bw, bh] = base(r), w2 = bw / s2, h2 = bh / s2;
    view.s = s2; view.cx = mx - fx * w2 + w2 / 2; view.cy = my - fy * h2 + h2 / 2;
    scheduleDraw();
  }
  $('zIn').addEventListener('click', () => zoomAt(1.6));
  $('zOut').addEventListener('click', () => zoomAt(1 / 1.6));
  const map = $('map'), full = $('bigMap'), expand = $('expand');
  const mapHome = map.parentElement;
  const basemap = $('basemap'), satLayer = $('satLayer'), mask = $('waterMask');
  const layerLabel = basemap.querySelector('span');
  let satellite = false, photo, errorTimer;

  const aerial = $('aerial');
  const [lat0, lon0, kx, ky] = svg.dataset.geo.split(',').map(Number);
  let detailed = false, sharpening = false, imagery;
  // ArcGIS uses projected metres at 96 dpi. Match the chart at its centre
  // and compensate for its slightly different north/south metres per degree.
  function positionImagery(r) {
    const [x,y,w,h] = VB;
    const lat = lat0 - (y+h/2)/ky, lon = lon0 + (x+w/2)/kx;
    const scale = w/r.width * (Math.PI*6378137/180/kx) * 96/.0254;
    const stretch = kx / (ky*Math.cos(lat*Math.PI/180));
    aerial.style.height = (100*stretch) + '%';
    aerial.style.transform = `scaleY(${1/stretch})`;
    aerial.style.transformOrigin = 'top';
    if (imagery.ready) {
      imagery.view.center = [lon, lat];
      imagery.view.scale = scale;
    } else {
      imagery.setAttribute('center', `${lon},${lat}`);
      imagery.setAttribute('scale', scale);
    }
  }
  let esriReady;
  function prepareImagery(){
    if(customElements.get('arcgis-map'))return Promise.resolve();
    if(!esriReady)esriReady=new Promise((resolve,reject)=>{
      const module=document.createElement('script');
      module.type='module'; module.src='https://js.arcgis.com/5.0/';
      module.onload=()=>customElements.whenDefined('arcgis-map').then(resolve);
      module.onerror=()=>{esriReady=null;reject(Error('Imagery unavailable'))};
      document.head.append(module);
    });
    return esriReady;
  }
  function warmSatellite(){
    if(!navigator.connection?.saveData)prepareImagery().catch(()=>{});
  }
  basemap.addEventListener('pointerenter',warmSatellite,{once:true});
  basemap.addEventListener('focus',warmSatellite,{once:true});
  async function loadImagery(signal) {
    await prepareImagery();
    signal.throwIfAborted();
    imagery = document.createElement('arcgis-map');
    imagery.setAttribute('auto-destroy-disabled','');
    imagery.setAttribute('item-id','86de95d4e0244cba80f0fa2c9403a7b2');
    positionImagery(svg.getBoundingClientRect());
    aerial.append(imagery);
    await imagery.viewOnReady();
    signal.throwIfAborted();
    const v = imagery.view;
    v.constraints.snapToZoom = false;
    v.constraints.rotationEnabled = false;
    // The SVG handles keyboard and touch input. Leave the attribution accessible.
    v.container.querySelector('.esri-view-surface')?.setAttribute('inert', '');
    positionImagery(svg.getBoundingClientRect());
    await v.whenLayerView(v.map.basemap.baseLayers.getItemAt(0));
    await new Promise(resolve => {
      function ready() {
        if (signal.aborted || (!v.updating && v.stationary)) resolve();
        else setTimeout(ready, 100);
      }
      ready();
    });
  }
  async function sharpen() {
    if (detailed || sharpening) return;
    sharpening = true;
    $('satStatus').textContent = C.satDetail;
    const controller = new AbortController();
    let timer;
    try {
      await Promise.race([loadImagery(controller.signal), new Promise((_,reject) => {
        timer = setTimeout(reject, 20000);
      })]);
      detailed = true;
      metric('sharp');
      map.classList.add('detailed');
      setBasemap(satellite);
    } catch {
      controller.abort();
      imagery?.destroy();
      imagery = null;
      aerial.replaceChildren();
      $('satStatus').textContent = C.satFallback;
      metric('low');
    } finally {
      clearTimeout(timer);
      sharpening = false;
    }
  }
  function loadLayer(file) {
    const img = new Image();
    img.src = C.base + file;
    return img.decode().then(() => img);
  }
  function paintSatellite(r) {
    const [x,y,w,h] = VB;
    mask.setAttribute('transform', `scale(${r.width/w} ${r.height/h}) translate(${-x} ${-y})`);
    if (imagery) positionImagery(r);
    if (detailed) return;
    // Local mosaic while the higher resolution map loads.
    const ctx = satLayer.getContext('2d'), ratio = Math.min(2, devicePixelRatio || 1);
    const width = Math.round(r.width*ratio), height = Math.round(r.height*ratio);
    if (satLayer.width !== width || satLayer.height !== height) {
      satLayer.width = width; satLayer.height = height;
    }
    const sx = width/w, sy = height/h;
    ctx.setTransform(sx,0,0,sy,-x*sx,-y*sy);
    ctx.drawImage(photo, FX,FY,FW,FH);
  }
  function setBasemap(on) {
    satellite = on;
    satLayer.hidden = !on || detailed;
    aerial.hidden = !on && detailed;
    aerial.inert = !on || !detailed;
    map.classList.toggle('satellite', on);
    layerLabel.textContent = on ? C.chart : C.satellite;
    svg.setAttribute('aria-label', on ? C.satelliteLabel : C.mapLabel);
    draw();
  }
  basemap.hidden = false;
  basemap.addEventListener('click', async () => {
    if (basemap.hasAttribute('aria-busy')) return;
    clearTimeout(errorTimer);
    $('satError').textContent = '';
    if (satellite) return setBasemap(false);
    if (photo) {
      setBasemap(true);
      return sharpen();
    }
    basemap.setAttribute('aria-busy','true');
    layerLabel.textContent = C.satLoading;
    try {
      const island = svg.querySelector('.ivar').getAttribute('d');
      mask.setAttribute('d', `M${FX} ${FY}h${FW}v${FH}h${-FW}Z` + island + svg.querySelector('.land').getAttribute('d'));
      warmSatellite();
      photo = await loadLayer('sentinel-2025.jpg');
      setBasemap(true);
      sharpen();
    } catch {
      photo = null;
      setBasemap(false);
      $('satError').textContent = C.satError;
      metric('nosat');
      errorTimer = setTimeout(() => { $('satError').textContent = ''; }, 6000);
    } finally {
      basemap.removeAttribute('aria-busy');
    }
  });
  function fullLabel() {
    expand.title = full.open ? C.collapse : C.expand;
    expand.setAttribute('aria-label', expand.title);
    expand.querySelector('path').setAttribute('d', full.open ? 'M5 5l14 14M5 19L19 5' : 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6');
  }
  expand.addEventListener('click', () => {
    if (full.open) return full.close();
    // Keep the space the chart occupied so a phone does not lose its scroll position.
    const gap = document.createElement('div');
    gap.id = 'mapGap'; gap.className = 'map';
    map.before(gap);
    full.append(map);
    full.showModal();
    fullLabel(); draw(); svg.focus({ preventScroll: true });
  });
  full.addEventListener('close', () => {
    mapHome.querySelector('#mapGap').replaceWith(map);
    if(measuring)measure(false);
    const focus = picking ? $('upMap') : expand;
    if (picking) {
      Object.assign(view, picking.view);
      isDef = picking.isDef;
      picking = null;
      full.classList.remove('picking');
      $('photoTarget').hidden = true;
    }
    fullLabel(); draw(); focus.focus({ preventScroll: true });
  });
  svg.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const pan = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1]}[e.key];
    if (pan && view.s > 1) {
      view.cx += pan[0] * VB[2] / 6; view.cy += pan[1] * VB[3] / 6;
      isDef = false; draw();
    } else if (e.key === '+' || e.key === '=') zoomAt(1.6);
    else if (e.key === '-') zoomAt(1 / 1.6);
    else if (e.key === 'Home') { isDef = true; draw(); }
    else return;
    e.preventDefault();
  });
  document.fonts.ready.then(declutter);
  const controls = new ResizeObserver(declutter);
  controls.observe(document.querySelector('.maptools'));
  controls.observe(document.querySelector('.legend'));
  // Pick the nearest *drawn* roof, including offset symbols in a crowded bay.
  const picker = $('houseSelect'), copyHouse = $('houseCopy'), pin = $('homePin'), tag = $('homeTag');
  const buildingIcon = $('buildingIcon'), defaultIcon = buildingIcon.getAttribute('d');
  const houseTools = picker.closest('.structures'), language = document.querySelector('.lang a');
  let picked, hovered, copyTimer;
  function roofPosition(home) {
    const {e,f} = home.el.transform.baseVal.getItem(0).matrix;
    return [(e - VB[0])/lastScale, (f - VB[1])/lastScale];
  }
  function nearestRoof(e) {
    const rect = svg.getBoundingClientRect();
    let best, radius = e.pointerType === 'touch' ? 19 : 10;
    for (const home of homes) {
      const [x,y] = roofPosition(home);
      const distance = Math.hypot(e.clientX-rect.left-x,e.clientY-rect.top-y);
      if (distance < radius) { best = home; radius = distance; }
    }
    return best;
  }
  function placePin() {
    const home = picked || hovered;
    pin.hidden = !home;
    if (!home) return;
    const [x,y] = roofPosition(home), width = map.clientWidth, height = map.clientHeight;
    if (x<0 || x>width || y<0 || y>height) { pin.hidden = true; return; }
    const {ref} = home.el.dataset;
    if (tag.textContent !== ref) tag.textContent = ref;
    tag.hidden = false;
    const radius = Math.min(11, Math.round(home.el.firstElementChild.getBoundingClientRect().width/2)+3);
    pin.style.setProperty('--radius',radius+'px');
    placeCallout(pin,tag,x,y,radius,[...photoPins.querySelectorAll('button')]);
  }
  // Both types of callout keep their anchors fixed when moving a label out
  // of the way of another marker or map control.
  function placeCallout(pin,tag,x,y,radius,obstacles,side=0) {
    const width = map.clientWidth, height = map.clientHeight;
    tag.hidden = false;
    const w = tag.offsetWidth, h = tag.offsetHeight, rect = svg.getBoundingClientRect();
    const avoid = ['.rose','.zoom','.maptools','#layers','.legend','#scale'].map(q => map.querySelector(q).getBoundingClientRect());
    for (const el of obstacles) if (el.offsetWidth) avoid.push(el.getBoundingClientRect());
    const dots = homes.map(roofPosition);
    // Try both sides of the cluster before extending the leader past other roofs.
    let best, score = Infinity;
    for (const gap of [18,34,54,78]) {
      for (const [dx,dy] of [[gap,-h/2],[-w-gap,-h/2],[-w/2,-h-gap],[-w/2,gap],
                             [gap,4],[-w-gap,4],[gap,-h-4],[-w-gap,-h-4],[gap,10],[-w-gap,10],
                             [gap,gap],[-w-gap,gap],[gap,-h-gap],[-w-gap,-h-gap]]) {
        const l=x+dx, t=y+dy, r=l+w, b=t+h;
        if (l<4 || t<4 || r>width-4 || b>height-(detailed && satellite ? 21 : 4)) continue;
        const blocked = avoid.some(a => l+rect.left<a.right+3 && r+rect.left>a.left-3 && t+rect.top<a.bottom+3 && b+rect.top>a.top-3);
        const covered = dots.filter(([u,v]) => u>l-10 && u<r+10 && v>t-10 && v<b+10).length;
        const tx = Math.max(dx,Math.min(0,dx+w)), ty = Math.max(dy+4,Math.min(0,dy+h-4));
        const length = Math.hypot(tx,ty);
        const crosses = dots.some(([u,v]) => {
          const along = ((u-x)*tx+(v-y)*ty)/length;
          return along>0 && along<length && Math.abs((v-y)*tx-(u-x)*ty)/length < 5;
        });
        // Even a long leader is better than covering a neighbouring roof.
        const wrongSide = side && side*tx<=0;
        const cost = (blocked ? 10000 : 0) + covered*200 + (wrongSide ? 92 : 0) + (crosses ? 42 : 0) + length;
        if (cost<score) { score=cost; best={dx,dy,tx,ty,length}; }
      }
      if (score<gap+10) break;
    }
    pin.style.left = x+'px'; pin.style.top = y+'px';
    const line = pin.firstElementChild;
    line.hidden = tag.hidden = !best || score>=10000;
    if (tag.hidden) return;
    const {dx,dy,tx,ty,length} = best;
    tag.style.left = dx+'px'; tag.style.top = dy+'px';
    line.style.width = (length-radius)+'px';
    line.style.transform = `rotate(${Math.atan2(ty,tx)}rad) translateX(${radius}px)`;
  }
  function placePhotos() {
    if (photoPins.hidden || !markers.length) return;
    const avoid = [tag,...svg.querySelectorAll('.n-big')];
    if (isDef) for (const el of avoid.slice(1)) el.removeAttribute('data-hide');
    const mid = markers.reduce((sum,m)=>sum+m.place.x,0)/markers.length;
    for (const {place, root, button} of markers) {
      const x = (place.x-VB[0])/lastScale, y = (place.y-VB[1])/lastScale;
      root.hidden = x<0 || y<0 || x>map.clientWidth || y>map.clientHeight;
      if (root.hidden) continue;
      placeCallout(root,button,x,y,4,avoid,Math.sign(place.x-mid));
      if (button.hidden) root.hidden = true;
      else avoid.push(button);
    }
  }
  function selectHome(home, locate=false) {
    if(home)metric('house');
    picked = home;
    hovered = null;
    const ref = home?.el.dataset.ref || '';
    picker.value = ref;
    buildingIcon.setAttribute('d', home?.el.firstElementChild.getAttribute('d') ?? defaultIcon);
    $('houseLabel').textContent = picker.selectedOptions[0].textContent;
    houseTools.classList.toggle('picked', !!home);
    if(ref && sharedPoint){sharedPoint=null;shared.hidden=true}
    language.hash = ref;
    clearTimeout(copyTimer);
    copyHouse.textContent = C.copyHome;
    if (ref || linkedHome()) history.replaceState(history.state, '', location.pathname+location.search+(ref ? '#'+ref : ''));
    if (home && locate) {
      // The picker and shared links focus the building. A direct tap never zooms.
      isDef = false;
      view.cx = home.x; view.cy = home.y; view.s = Math.max(6,view.s);
      draw();
    } else {
      placePin();
      declutter();
    }
  }
  function linkedHome() {
    // Canonicalise previous links and lower-case letters to the same pin.
    const key = location.hash.slice(1).toLowerCase();
    return homes.find(({el}) => {
      const {ref, legacy, address} = el.dataset;
      return ref.toLowerCase() === key || legacy === key || address === key;
    });
  }
  function readHomeLink() {
    const home = linkedHome();
    if (home || picked) selectHome(home,true);
  }
  picker.addEventListener('change', () => selectHome(homes.find(h => h.el.dataset.ref === picker.value), true));
  $('houseClear').addEventListener('click', () => { selectHome(); picker.focus({preventScroll:true}); });
  copyHouse.addEventListener('click', async () => {
    const url = new URL(location.pathname, location.origin);
    url.hash = picker.value;
    try {
      await navigator.clipboard.writeText(url.href);
      if (url.hash !== location.hash) return;
      copyHouse.textContent = C.copiedHome;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => { copyHouse.textContent = C.copyHome; }, 2000);
    } catch { window.prompt(C.homeLink, url.href); }
  });
  window.addEventListener('hashchange', readHomeLink);
  map.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !picking && !measuring && picked && windNote.hidden) {
      e.preventDefault();
      selectHome();
    }
  });
  function hoverRoof(home) {
    svg.classList.toggle('nearHome', !!home);
    if (picked || hovered === home) return;
    hovered = home;
    placePin();
  }
  svg.addEventListener('pointerleave', () => hoverRoof());
  // Convert the exact screen pixel to chart metres, even after zooming,
  // panning or opening the map in the large dialog. Never use a spaced roof.
  const mapPoint = $('mapPoint'), copyPoint = $('copyPoint');
  let hold, dismissPoint, copyRun=0, longPress=false;
  function hidePoint() {
    copyRun++;
    clearTimeout(dismissPoint);
    mapPoint.hidden = true;
  }
  async function copyCoordinates(retry=false) {
    const run = ++copyRun, value = $('pointData').textContent;
    clearTimeout(dismissPoint);
    try {
      await navigator.clipboard.writeText(value);
      if (run!==copyRun) return;
      $('pointState').textContent = C.pointCopied;
      dismissPoint = setTimeout(hidePoint,10000);
    } catch {
      if (run!==copyRun) return;
      // Some mobile browsers only grant clipboard access from a direct tap.
      $('pointState').textContent = C.copyPoint;
      if (retry) window.prompt(C.copyPoint,value);
    }
  }
  // Photo locations use the same projection as right-click coordinate copying.
  const upCoords = $('upCoords');
  const formatCoords = (lat,lon) => lat.toFixed(6)+', '+lon.toFixed(6);
  function cameraPoint(lat,lon) {
    const x = (lon-lon0)*kx, y = (lat0-lat)*ky;
    if (x>=FX && x<=FX+FW && y>=FY && y<=FY+FH) return {x,y,value:formatCoords(lat,lon)};
  }
  function readCoords() {
    const parts = upCoords.value.trim().match(/^(\d{1,2}(?:\.\d+)?)\s*[,;]\s*(\d{1,3}(?:\.\d+)?)$/);
    if (parts) return cameraPoint(+Number(parts[1]).toFixed(6),+Number(parts[2]).toFixed(6));
  }
  function placeTarget() {
    const {point} = picking, target = $('photoTarget');
    target.hidden = !point;
    if (!point) return;
    target.style.left = (point.x-VB[0])/lastScale+'px';
    target.style.top = (point.y-VB[1])/lastScale+'px';
  }
  function chooseSpot(point) {
    picking.point = point;
    $('pickReadout').textContent = point?.value || C.upSpot;
    $('pickUse').disabled = !point;
    placeTarget();
  }
  $('upMap').addEventListener('click',()=>{
    picking = {view:{...view},isDef};
    full.classList.add('picking');
    const point = readCoords();
    if (point) {
      isDef = false;
      view.cx = point.x; view.cy = point.y; view.s = Math.max(8,view.s);
    }
    expand.click();
    chooseSpot(point);
  });
  $('pickCancel').addEventListener('click',()=>full.close());
  $('pickUse').addEventListener('click',()=>{
    if (!picking?.point) return;
    upCoords.value = picking.point.value;
    upCoords.dispatchEvent(new Event('input'));
    full.close();
  });
  // Heights from the island-only Kartverket grid, sampled every four metres.
  let gridRequest, measuring = false, sharedPoint, spot;
  const shared = $('shared'), pointBox = $('pointBox'), pointLink = $('pointLink');
  function heights() {
    if (!gridRequest) gridRequest = fetch(C.base+'elevation.bin').then(async r=>{
      if (!r.ok) throw Error();
      const buffer = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const [left,top,w,h] = new Int16Array(buffer,0,4), data = new Uint8Array(buffer,8);
      if (w*h!==data.length) throw Error();
      return (x,y) => {
        const i = Math.round((x-left)/4), j = Math.round((y-top)/4);
        if (i<0 || j<0 || i>=w || j>=h) return null;
        const z = data[j*w+i];
        return z===255 ? null : z;
      };
    }).catch(()=>{gridRequest=null;return null});
    return gridRequest;
  }
  function project(el,point) {
    const x=(point.x-VB[0])/lastScale, y=(point.y-VB[1])/lastScale;
    el.hidden = x<0 || y<0 || x>VB[2]/lastScale || y>VB[3]/lastScale;
    el.style.left=x+'px';el.style.top=y+'px';
  }
  function centre(point,s=9) {
    isDef=false;view.cx=point.x;view.cy=point.y;view.s=s;
    draw();
    if (!full.open) map.scrollIntoView({block:'center',behavior:'instant'});
  }
  function readSpot() {
    const m=location.hash.match(/^#pin=(\d{2}\.\d{6}),(\d{1,3}\.\d{6})$/);
    sharedPoint=m && cameraPoint(+m[1],+m[2]);
    shared.hidden=true;
    if (!sharedPoint) {if(!picked)language.hash='';return;}
    if (picked) selectHome();
    language.hash=location.hash;
    shared.title=sharedPoint.value;
    centre(sharedPoint);
  }
  window.addEventListener('hashchange',readSpot);
  shared.onclick=()=>displayPoint(sharedPoint);
  function displayPoint(point,copy=false) {
    metric('pin');
    if (!point) return;
    spot=point;
    clearTimeout(dismissPoint);
    hoverRoof();
    $('pointData').textContent = point.value;
    $('pointState').textContent = C.copyPoint;
    pointLink.textContent=C.shareSpot;
    const label=$('pointElevation');
    label.hidden=true;
    project(mapPoint,point);
    function position() {
      const px=parseFloat(mapPoint.style.left),py=parseFloat(mapPoint.style.top);
      const w=pointBox.offsetWidth, h=pointBox.offsetHeight;
      pointBox.style.left=(Math.max(6,Math.min(map.clientWidth-w-6,px-w/2))-px)+'px';
      pointBox.style.top=(py>h+18 ? -h-12 : 12)+'px';
    }
    position();
    heights().then(at=>{
      if (spot!==point || mapPoint.hidden) return;
      const z=at?.(point.x,point.y);
      label.hidden=z==null && !measuring;
      label.disabled=z==null;
      label.querySelector('span').textContent=z!=null ? '≈ '+z+' '+C.height : at ? (NN?'Utanfor høgdekartet':'Outside elevation coverage') : C.failed;
      label.title=C.heights;
      position();
    });
    if (copy) copyCoordinates();
  }
  pointLink.onclick=async()=>{
    const url=new URL(location.pathname,location.origin);
    url.hash='pin='+spot.value.replace(' ','');
    clearTimeout(dismissPoint);
    try {await navigator.clipboard.writeText(url.href);pointLink.textContent=C.linkDone;}
    catch {window.prompt(C.shareSpot,url.href)}
  };
  function measure(on) {
    measuring=on;map.classList.toggle('measuring',on);$('measureDone').hidden=!on;
    hidePoint();
  }
  $('measureDone').onclick=()=>{measure(false);if(full.open) full.close()};
  function drawProfile() {
    const box=$('profile');
    box.textContent=C.reading;
    heights().then(at=>{
      if (!at) {box.textContent=C.failed;return;}
      // Straight transect from the head of the inlet to the name point.
      const pts=[];
      for(let i=0;i<=120;i++){
        const u=i/120,z=at(-104+197*u,-674+500*u);
        if (z!=null) pts.push([10+380*u,101-z*1.18]);
      }
      if (!pts.length) {box.textContent=C.failed;return;}
      box.innerHTML=`<svg viewBox="0 0 400 138" role="img" aria-label="${NN?'Frå nausta til Storhaugen':'From the boathouses to Storhaugen'}">
        <path fill="var(--land)" d="M${pts.join('L')}V102H${pts[0][0]}Z"/>
        <path stroke="var(--rule)" stroke-dasharray="4 4" d="M10 42H390M10 72H390"/>
        <path stroke="var(--ink)" stroke-width="2" fill="none" d="M${pts.join('L')}"/>
        <circle fill="var(--red)" cx="390" cy="${pts.at(-1)[1]}" r="5"/>
        <g font-size="15" fill="currentColor"><text x="10" y="123">${NN?'Nausta':'Boathouses'}</text><text x="390" y="123" text-anchor="end">Storhaugen</text><text x="376" y="16" text-anchor="end">75 m</text></g></svg>`;
    });
  }

  function markPoint(clientX,clientY) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const {x,y} = new DOMPoint(clientX,clientY).matrixTransform(matrix.inverse());
    const lat = lat0-y/ky, lon = lon0+x/kx;
    if (picking) return chooseSpot(cameraPoint(lat,lon));
    displayPoint(cameraPoint(lat,lon),!measuring);
  }
  copyPoint.addEventListener('click',()=>copyCoordinates(true));
  svg.addEventListener('contextmenu',e=>{
    e.preventDefault();
    clearTimeout(hold);
    if (ptrs.size>1 || (longPress && e.pointerType!=='mouse')) return;
    if (ptrs.size) longPress = true;
    markPoint(e.clientX,e.clientY);
  });
  svg.addEventListener('keydown',e=>{
    if (((picking||measuring) && e.key==='Enter') || e.key==='ContextMenu' || (e.key==='F10' && e.shiftKey)) {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      markPoint(rect.left+rect.width/2,rect.top+rect.height/2);
    }
  });
  document.addEventListener('pointerdown',e=>{
    if (!mapPoint.contains(e.target)) hidePoint();
  });
  document.addEventListener('keydown',e=>{if (e.key==='Escape') hidePoint();});
  window.addEventListener('blur',()=>clearTimeout(hold));
  const ptrs = new Map();
  let pinch = null, drag = null, moved = false, lastTap = 0, lastXY = null;
  svg.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    clearTimeout(hold);
    longPress = false;
    ptrs.set(e.pointerId, { x:e.clientX,y:e.clientY }); moved = false;
    if (ptrs.size===1 && e.pointerType==='touch') {
      hold = setTimeout(()=>{
        if (!ptrs.has(e.pointerId) || moved || pinch) return;
        longPress = true; lastTap = 0;
        markPoint(e.clientX,e.clientY);
      },520);
    }
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s: view.s }; drag = null; }
    else if (ptrs.size === 1 && view.s > 1) { drag = { x: e.clientX, y: e.clientY, cx: view.cx, cy: view.cy }; try { svg.setPointerCapture(e.pointerId); } catch {} svg.classList.add('dragging'); }
  });
  svg.addEventListener('pointermove', (e) => {
    if (longPress && ptrs.has(e.pointerId)) return;
    if (!ptrs.has(e.pointerId)) {
      if (!picking && e.pointerType === 'mouse') hoverRoof(nearestRoof(e));
      return;
    }
    const previous = ptrs.get(e.pointerId);
    if (!drag && Math.hypot(e.clientX-previous.x,e.clientY-previous.y)>4) moved = true;
    if (drag || pinch) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()];
      zoomAt((pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d) / view.s, (a.x + b.x) / 2, (a.y + b.y) / 2);
      moved = true;
    } else if (drag) {
      const k = VB[2] / svg.getBoundingClientRect().width, dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) { metric('pan'); moved = true; isDef = false; }
      view.cx = drag.cx - dx * k; view.cy = drag.cy - dy * k; scheduleDraw();
    }
  });
  const release = (e) => {
    clearTimeout(hold);
    if (!ptrs.delete(e.pointerId)) return;
    if (ptrs.size < 2) pinch = null;
    if (ptrs.size) return;
    svg.classList.remove('dragging');
    drag = null;
    if(redraw)draw();
    if (moved || longPress || e.type !== 'pointerup') return;
    if (picking||measuring) return markPoint(e.clientX,e.clientY);
    const home = nearestRoof(e);
    if (home || picked) { lastTap = 0; selectHome(home); return; }
    const t = Date.now();                               // double tap / double click zooms in
    if (t - lastTap < 320 && lastXY && Math.hypot(e.clientX - lastXY.x, e.clientY - lastXY.y) < 30) { zoomAt(2, e.clientX, e.clientY); lastTap = 0; }
    else { lastTap = t; lastXY = { x: e.clientX, y: e.clientY }; }
  };
  svg.addEventListener('pointerup', release);
  svg.addEventListener('pointercancel', release);
  svg.addEventListener('lostpointercapture', release);
  // Mouse wheel / trackpad zooms the map. Zooming out past the start view lets the page scroll as normal (phones, narrow windows).
  svg.addEventListener('wheel', (e) => {
    const f = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.002));
    if (f < 1 && view.s <= 1.0001 && !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault(); zoomAt(f, e.clientX, e.clientY);
  }, { passive: false });
  new ResizeObserver(()=>{
    // Expanding the map into measurement mode changes its size after the first draw.
    const keepPoint = measuring && !mapPoint.hidden;
    draw();
    if (keepPoint) displayPoint(spot);
  }).observe(svg);

  const windKey = $('windKey'), windNote = $('windNote');
  function explainWind(open) {
    windKey.setAttribute('aria-expanded', String(open));
    windNote.hidden = !open;
  }
  windKey.addEventListener('click', () => explainWind(windNote.hidden));
  document.addEventListener('pointerdown', e => {
    if (!windNote.hidden && !windKey.contains(e.target) && !windNote.contains(e.target)) explainWind(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !windNote.hidden) {
      e.preventDefault();
      explainWind(false);
      windKey.focus({ preventScroll: true });
    }
  });

  /* Wind and waves sit under the land. Rain, snow, cloud and fog sit above it. */
  const fx = (() => {
    const sea = $('fxSea'), skyC = $('fxSky'), a = sea.getContext('2d'), b = skyC.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion:reduce)'), margin = 56;
    let hidden = false;
    const W = { on: false, ws: 0, to: 0, waveHeight: 0, waveTo: 0, rain: 0, snow: 0, cloud: 0, fog: 0 };
    let w = 0, h = 0, ink = '#122634', paper = '#f2efe8', dark = false, seen = true, raf = 0, last = 0, t = 0, slow = 0, q = 1;
    let driftX = 0, driftY = 0, travel = 0;
    let drops = [], clouds = [], puff = null;
    const rnd = (n) => Math.random() * n, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    function colours() {
      const cs = getComputedStyle(document.documentElement);
      ink = cs.getPropertyValue('--ink').trim() || ink; paper = cs.getPropertyValue('--paper').trim() || paper;
      dark = /^#[0-4]/.test(paper);
      puff = document.createElement('canvas'); puff.width = puff.height = 128;   // one soft cloud shade, drawn many times
      const p = puff.getContext('2d'), g = p.createRadialGradient(64, 64, 4, 64, 64, 64), c = dark ? '160,180,192' : '18,38,52';
      g.addColorStop(0, `rgba(${c},1)`); g.addColorStop(0.5, `rgba(${c},.55)`); g.addColorStop(1, `rgba(${c},0)`);
      p.fillStyle = g; p.fillRect(0, 0, 128, 128);
    }
    function size() {
      const r = sea.getBoundingClientRect(), d = q < 1 ? 1 : Math.min(2, window.devicePixelRatio || 1);
      w = r.width; h = r.height;
      for (const c of [sea, skyC]) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
      a.setTransform(d, 0, 0, d, 0, 0); b.setTransform(d, 0, 0, d, 0, 0);
      seed();
    }
    // Wind moves through chart coordinates. Integrate the forecast at the current
    // map scale so each m/s still reads as 3.5 CSS pixels/s, even after a zoom.
    const speed = () => W.ws * 3.5;
    // Both layers use the same map-anchored sampling. Blend two grid sizes at
    // fractional zooms, so a pinch never gathers the marks in one place.
    function field(pitch, angle, draw, dx = 0, dy = 0, salt = 0, inset = .12) {
      const u = VB[2]/w, left = VB[0] - dx, top = VB[1] - dy;
      const cs = Math.cos(angle), sn = Math.sin(angle);
      const target = u * pitch / Math.sqrt(q), coarse = 2 ** Math.ceil(Math.log2(target));
      const mix = ((coarse/target) ** 2 - 1) / 3;
      a.save();
      a.rotate(angle);
      function cells(spacing, density) {
        if (density <= 0) return;
        const x0 = Math.floor((left - margin*u) / spacing), x1 = Math.floor((left + (w+margin)*u) / spacing);
        const y0 = Math.floor((top - margin*u) / spacing), y1 = Math.floor((top + (h+margin)*u) / spacing);
        const level = Math.imul(Math.log2(spacing), 83492791) ^ salt;
        for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
          const rank = ((i ^ j) & 1)*2 + (j & 1);
          if (rank >= density) continue;
          let hash = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ level;
          hash = Math.imul(hash ^ hash >>> 16, 0x7feb352d);
          hash = Math.imul(hash ^ hash >>> 15, 0x846ca68b);
          hash ^= hash >>> 16;
          const x = ((i + inset + (hash & 1023)*(1-2*inset)/1024)*spacing - left)/u;
          const y = ((j + inset + ((hash >>> 10) & 1023)*(1-2*inset)/1024)*spacing - top)/u;
          if (x < -margin || y < -margin || x > w+margin || y > h+margin) continue;
          // Local x is the travel direction, y is across it.
          draw(x*cs + y*sn, y*cs - x*sn, hash >>> 20, Math.min(1, density - rank), x, y);
        }
      }
      cells(coarse, 4*(1-mix));
      cells(coarse/2, 4*mix);
      a.restore();
    }

    // The short stroke shares the first part of the long stroke's curve.
    // Its tip can roll away from its partner, tangent to the curve at f.
    function sweep(x, y, length, b1, b2, f, width, roll = 0) {
      const span = length*f, xA = x + span/3, xB = x + span*2/3;
      const yA = y + f*b1, yB = y + f*(2*(1-f)*b1 + f*b2);
      const endY = y + 3*f*(1-f)*((1-f)*b1 + f*b2);
      a.beginPath();
      a.moveTo(x, y);
      if (roll) {
        const side = Math.sign(roll), radius = w < 500 ? 3.5 : 4.5;
        const start = Math.atan2(endY-yB, span/3) - side*Math.PI/2;
        const nx = Math.cos(start), ny = Math.sin(start);
        const cx = x + span - nx*radius, cy = endY - ny*radius;
        const edge = side*.82*Math.min(1, Math.abs(roll));
        a.bezierCurveTo(xA, yA-width, xB, yB-width, x+span+nx*edge, endY+ny*edge);
        a.arc(cx, cy, radius+edge, start, start+roll, side < 0);
        a.arc(cx, cy, radius-edge, start+roll, start, side > 0);
      } else {
        a.bezierCurveTo(xA, yA-width, xB, yB-width, x+span, endY);
      }
      a.bezierCurveTo(xB, yB+width, xA, yA+width, x, y);
      a.fill();
    }

    // Lay the strokes out in chart coordinates along the wind. Zooming reveals
    // intermediate rows and columns while keeping the existing strokes in place.
    function flow() {
      const angle = W.to - Math.PI/2, c = Math.cos(angle), s = Math.sin(angle);
      const u = VB[2]/w;
      const left = (VB[0]*c + VB[1]*s)/u, top = (VB[1]*c - VB[0]*s)/u;
      const along = (driftX*c + driftY*s)/u;
      const pitch = w < 500 ? 39 : 70;
      const target = u*pitch/Math.sqrt(q), grid = 2 ** Math.floor(Math.log2(target));
      const mix = 2*grid/target - 1, gap = grid/u, step = gap*3.1;
      const x0 = Math.min(0,w*c) + Math.min(0,h*s) - pitch;
      const x1 = Math.max(0,w*c) + Math.max(0,h*s) + pitch;
      const y0 = Math.min(0,-w*s) + Math.min(0,h*c) - pitch;
      const y1 = Math.max(0,-w*s) + Math.max(0,h*c) + pitch;
      a.save();
      a.rotate(angle);
      a.fillStyle = satellite ? '#fdfbf7' : dark ? '#def5ff' : '#133f5b';
      for (let j = Math.ceil((y0+top)/gap); j*gap <= y1+top; j++) {
        const row = j*grid, weight = j%2 ? mix : 1;
        const offset = along - left + 1024*Math.sin(row*2.17)/u;
        const y = j*gap - top + pitch*.085*Math.sin(row*5.23);
        for (let i = Math.ceil((x0-offset)/step); i*step+offset <= x1; i++) {
          const strength = weight * (i%2 ? mix : 1);
          if (strength < .02) continue;
          const phase = Math.sin(i*grid*3.61 + row)*Math.PI;
          const length = pitch*(1.16 + .11*Math.cos(phase));
          const x = i*step + offset - length/2;
          const turn = phase + travel/(56 + 10*Math.cos(phase));
          const bend = Math.cos(turn)*length*.12;
          const curl = Math.sin(turn)*length*.14;
          a.globalAlpha = strength*.88;
          sweep(x, y, length, bend+curl, bend-curl, 1, 1.72);
          // Keep most strokes open. Only the peak of a gust curls,
          // independently of the forecast speed used for drift.
          const side = phase < 0 ? 1 : -1;
          const beat = turn*1.35 + Math.cos(phase*4);
          const lift = Math.max(0, (Math.sin(beat)-.7)/.3);
          const roll = lift*lift*(3-2*lift);
          a.globalAlpha = strength*(.62 + .14*roll);
          sweep(x, y + side*4.8, length, bend+curl, bend-curl,
            .66 - .06*Math.cos(beat), 1.15, side*3.85*roll);
        }
      }
      a.restore();
    }

    // Cache the distance to the nearest shore once, in chart coordinates.
    // Fade the entire arrow near land so the point never becomes a stray dash.
    function shoreDistances() {
      const unit = 6, cols = Math.ceil(FW/unit)+2, rows = Math.ceil(FH/unit)+2;
      const canvas = document.createElement('canvas');
      canvas.width = cols; canvas.height = rows;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(1/unit, 0, 0, 1/unit, 1-FX/unit, 1-FY/unit);
      for (const path of svg.querySelectorAll('.land,.ivar')) ctx.fill(new Path2D(path.getAttribute('d')), 'evenodd');
      const pixels = ctx.getImageData(0, 0, cols, rows).data;
      const dist = new Uint8Array(cols*rows);
      // Two passes over a small raster. A step costs 3 across or 4 diagonally.
      for (let row=1; row<rows-1; row++) {
        for (let i=row*cols+1; i<(row+1)*cols-1; i++) {
          if (pixels[4*i+3]) continue;
          dist[i] = Math.min(255, dist[i-1]+3, dist[i-cols]+3, dist[i-cols-1]+4, dist[i-cols+1]+4);
        }
      }
      for (let i=dist.length-cols-2; i>cols; i--) {
        dist[i] = Math.min(dist[i], dist[i+1]+3, dist[i+cols]+3, dist[i+cols-1]+4, dist[i+cols+1]+4);
      }
      // Interpolate between samples to keep the fade smooth at close zoom.
      return (x, y) => {
        const col = (x-FX)/unit+.5, row = (y-FY)/unit+.5;
        if (col<0 || row<0 || col>=cols-1 || row>=rows-1) return 0;
        const i = Math.floor(row)*cols + Math.floor(col), fx = col%1, fy = row%1;
        const top = dist[i]*(1-fx) + dist[i+1]*fx;
        const bottom = dist[i+cols]*(1-fx) + dist[i+cols+1]*fx;
        return (top*(1-fy) + bottom*fy)*unit/3;
      };
    }
    let shoreDistance;
    const styleKey = 'iv-wind-style';
    const arrows = windNote.querySelector('input[value="arrows"]');
    try { arrows.checked = localStorage.getItem(styleKey) === 'arrows'; } catch {}
    function describeWind() {
      $('windMeaning').textContent = arrows.checked ? C.windArrows : C.windLines;
    }
    describeWind();
    windNote.addEventListener('change', e => {
      try { localStorage.setItem(styleKey, e.target.value); } catch {}
      describeWind();
      go();
    });
    // Speed controls travel. Arrow density depends only on the available area.
    function wind() {
      if (!W.ws) return;
      if (!arrows.checked) return flow();
      shoreDistance ??= shoreDistances();
      const u = VB[2]/w;
      const pitch = Math.sqrt(w*h / (w < 500 ? 52 : 40)) * clamp(Math.sqrt(view.s/defS), 1, 1.4);
      const placed = [];
      const half = w < 500 ? 7.5 : 9.5, wing = half*.72;
      a.strokeStyle = satellite ? '#fdfbf7' : ink;
      a.lineCap = a.lineJoin = 'round';
      a.lineWidth = w < 500 ? 2.2 : 2.4;
      field(pitch, W.to - Math.PI/2, (x, y, seed, opacity, px, py) => {
        const clearance = shoreDistance(VB[0]+px*u, VB[1]+py*u)/u;
        // Prevent two grid levels drawing arrows on top of each other.
        for (const p of placed) {
          const gap = Math.hypot(x-p.x, y-p.y);
          if (gap < 36) opacity *= 1-p.alpha*clamp((36-gap)/12, 0, 1);
        }
        const alpha = opacity * clamp((clearance-half)/7, 0, 1);
        if (alpha < .015) return;
        placed.push({x,y,alpha});
        a.globalAlpha = alpha * (satellite ? 1 : .95);
        a.beginPath();
        a.moveTo(x-half, y);
        a.lineTo(x+half, y);
        a.moveTo(x+half-wing, y-wing);
        a.lineTo(x+half, y);
        a.lineTo(x+half-wing, y+wing);
        a.stroke();
      }, driftX, driftY, 0x89a33f4, .25);
    }

    // Ocean forecasts give height and direction, not a period. Illustrate the
    // swell with overlapping crests that rise, travel, and break independently.
    function crest(x, y, seed, opacity) {
      const strength = Math.min(1, Math.sqrt(W.waveHeight/2.5));
      const phase = (t/(3.6 + (seed & 7)*.22) + seed/4096) % 1;
      const lift = Math.sin(phase*Math.PI);
      const r = (5 + 8*strength + ((seed >> 3) & 7)) * (.55 + .45*lift);
      const front = x + (phase-.5) * (32 + 22*strength);
      const tilt = ((seed >> 6) % 9 - 4)*.45;
      const alpha = opacity * lift * (.56 + .2*strength);
      // Use the chart's blue-green water hue for the wave face in both themes.
      const face = dark || satellite ? 'hsl(186, 65%, 70%)' : 'hsl(186, 65%, 29%)';
      // A darker face under the foaming edge keeps the crest readable on pale water.
      const bow = r*(.28 + .16*lift);
      const edge = front - bow*.5;
      a.fillStyle = face;
      a.globalAlpha = alpha * .94;
      a.beginPath();
      a.moveTo(edge, y-r);
      a.quadraticCurveTo(front+bow*.62, y-r*.24, edge+tilt, y+r);
      a.quadraticCurveTo(front+bow*.62-7.5, y, edge, y-r);
      a.fill();
      a.lineCap = 'round';
      a.globalAlpha = alpha;
      a.strokeStyle = '#fff';
      a.lineWidth = 1.55;
      a.beginPath();
      a.moveTo(front - bow*.18, y-r*.69);
      a.quadraticCurveTo(front + bow*.38, y-r*.2, front - bow*.14 + tilt*.55, y+r*.69);
      a.stroke();
    }
    function waves() {
      if (!W.waveHeight) return;
      const pitch = (w < 500 ? 112 : 156) / Math.sqrt(clamp(.7 + W.waveHeight*.5, .7, 1.35));
      field(pitch, W.waveTo - Math.PI/2, crest, 0, 0, 0x2f03d15);
    }
    function seed() {
      const area = w * h;
      drops = Array.from({ length: Math.round(area / 420000 * (W.snow ? 90 + W.snow * 160 : W.rain ? 60 + W.rain * 190 : 0)) }, () => ({ x: rnd(w), y: rnd(h), z: 0.6 + rnd(0.8), s: W.snow && Math.random() < W.snow / (W.snow + W.rain) }));
      clouds = W.cloud > 15 ? Array.from({ length: Math.round(3 + W.cloud / 12) }, () => ({ x: rnd(w), y: rnd(h), r: (0.22 + rnd(0.3)) * Math.max(w, h), z: 0.7 + rnd(0.6) })) : [];
    }
    function step(dt) {
      t += dt;
      const vx = Math.sin(W.to), vy = -Math.cos(W.to), distance = speed() * dt;
      const metres = distance * VB[2]/w;
      travel += distance;
      driftX += vx * metres;
      driftY += vy * metres;
      for (const d of drops) {
        if (d.s) { d.x += (vx * W.ws * 9 + Math.sin(t * 1.3 + d.z * 40) * 14) * dt; d.y += 48 * d.z * dt; }
        else { d.x += vx * W.ws * 15 * dt; d.y += 560 * d.z * dt; }
        if (d.y > h + 12) { d.y = -12; d.x = rnd(w); } if (d.x < -20) d.x += w + 40; else if (d.x > w + 20) d.x -= w + 40;
      }
      for (const c of clouds) {
        c.x += vx * speed() * 0.45 * c.z * dt; c.y += vy * speed() * 0.45 * c.z * dt;
        if (c.x < -c.r) c.x = w + c.r; else if (c.x > w + c.r) c.x = -c.r;
        if (c.y < -c.r) c.y = h + c.r; else if (c.y > h + c.r) c.y = -c.r;
      }
    }
    function paint() {
      a.clearRect(0, 0, w, h); b.clearRect(0, 0, w, h);
      waves();
      wind();
      if (clouds.length && puff) { b.globalAlpha = (dark ? 0.07 : 0.085) * W.cloud / 100; for (const c of clouds) b.drawImage(puff, c.x - c.r, c.y - c.r * 0.7, c.r * 2, c.r * 1.4); }
      if (W.fog > 5) { b.globalAlpha = 0.5 * W.fog / 100; b.fillStyle = paper; b.fillRect(0, 0, w, h); }
      if (drops.length) {
        const lx = Math.sin(W.to) * W.ws * 15 / 560;
        b.strokeStyle = b.fillStyle = ink; b.lineWidth = 1; b.globalAlpha = dark ? 0.4 : 0.3; b.beginPath();
        for (const d of drops) if (!d.s) { const l = 13 * d.z; b.moveTo(d.x, d.y); b.lineTo(d.x - lx * l, d.y - l); }
        b.stroke(); b.globalAlpha = dark ? 0.75 : 0.45; b.beginPath();
        for (const d of drops) if (d.s) { b.moveTo(d.x + 1.7 * d.z, d.y); b.arc(d.x, d.y, 1.7 * d.z, 0, 7); }
        b.fill();
      }
      b.globalAlpha = 1;
    }
    function frame(now) {
      raf = 0;
      if (hidden || !W.on || document.hidden || !seen || still.matches || !w) { last = 0; return; }
      raf = requestAnimationFrame(frame);
      if (last && now - last < 14) return;               // 60 a second is plenty, also on 120 Hz screens
      slow = last && now - last > 45 ? slow + 1 : Math.max(0, slow - 2);
      const dt = last ? Math.min(0.25, (now - last) / 1000) : 0; last = now;
      if (slow > 60 && q === 1) { q = 0.5; size(); }     // slow machine: fewer marks, no extra sharpness
      step(dt); paint();
    }
    // visitors who turned animations off get the same picture, standing still
    function go() { if (!W.on || hidden || !w) return; if (still.matches) paint(); else if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
    new ResizeObserver(() => { size(); go(); }).observe(sea);
    new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; go(); }).observe(sea);
    document.addEventListener('visibilitychange', go);
    still.addEventListener?.('change', go);
    matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { colours(); go(); });
    const toggle = $('weather');
    toggle.addEventListener('click', () => {
      hidden = !hidden;
      sea.hidden = skyC.hidden = hidden;
      toggle.classList.toggle('off', hidden);
      windKey.hidden = hidden || !W.ws;
      explainWind(false);
      toggle.title = hidden ? C.showWeather : C.hideWeather;
      toggle.setAttribute('aria-label', toggle.title);
      if (!hidden) { size(); go(); }
    });
    colours();
    return {
      move(previous) {
        if (!W.on || hidden || !w) return;
        // The sea layers reproject on every frame. Shift cloud shadows during a drag.
        const wrap = (v, span) => v - span * Math.floor(v/span);
        const dx = (previous[0] - VB[0]) * w/VB[2], dy = (previous[1] - VB[1]) * h/VB[3];
        if (previous[2] === VB[2]) {
          for (const c of clouds) {
            c.x = wrap(c.x + dx + c.r, w + 2*c.r) - c.r;
            c.y = wrap(c.y + dy + c.r, h + 2*c.r) - c.r;
          }
        }
        if (still.matches) paint();
      },
      clear() {
        W.on = false; toggle.hidden = windKey.hidden = true;
        explainWind(false);
        a.clearRect(0, 0, w, h); b.clearRect(0, 0, w, h);
      },
      recolour() { colours(); if (still.matches) go(); },
      set(n) {
        toggle.hidden = false;
        Object.assign(W, n, { on: true });
        windKey.hidden = hidden || !W.ws;
        if (W.ws) windKey.style.setProperty('--gust-time', clamp(160/speed(), 2.4, 7) + 's');
        if (windKey.hidden) explainWind(false);
        seed(); go();
      },
    };
  })();


  /* ---------- data ---------- */
  const iso = (d) => d.toISOString().slice(0, 16);
  function urls() {
    const now = new Date(), from = new Date(+now - 6 * 3600e3);
    const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now);
    return {
      lf: 'https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=59.9115&lon=5.2368',
      of: 'https://api.met.no/weatherapi/oceanforecast/2.0/complete?lat=59.9292&lon=5.2253',
      sr: `https://api.met.no/weatherapi/sunrise/3.0/sun?lat=59.9115&lon=5.2368&date=${ymd}&offset=+01:00`,
      tl: `https://vannstand.kartverket.no/tideapi.php?lat=59.9115&lon=5.2368&fromtime=${iso(from)}&totime=${iso(new Date(+now + 30 * 3600e3))}&datatype=all&refcode=cd&lang=nn&interval=10&dst=0&tzone=0&tide_request=locationdata`,
      tt: `https://vannstand.kartverket.no/tideapi.php?lat=59.9115&lon=5.2368&fromtime=${iso(from)}&totime=${iso(new Date(+now + 48 * 3600e3))}&datatype=tab&refcode=cd&lang=nn&dst=0&tzone=0&tide_request=locationdata`,
    };
  }
  async function getLive() {
    const out = { at: new Date().toISOString() };
    await Promise.allSettled(Object.entries(urls()).map(async ([k, u]) => {
      const r = await fetch(u, { mode: 'cors', signal: AbortSignal.timeout(7000) });
      if (!r.ok) throw new Error(k + ' ' + r.status);
      out[k] = k.startsWith('t') ? await r.text() : await r.json();
    }));
    if (!out.lf && !out.tl && !out.of) throw new Error('no data');
    return out;
  }
  const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE)); } catch { return null; } };
  const writeCache = (d) => { try { localStorage.setItem(CACHE, JSON.stringify(d)); } catch {} };

  // The tide service and the two MET feeds can fail independently. A
  // partial response must not replace a useful cache for the next ten minutes.
  function usable(d, key, now) {
    if (!d?.[key]) return false;
    if (key === 'tl') return !!tideSeries(d.tl, now);
    if (key === 'tt') return parseTide(d.tt).prediction?.some(p => p.t > now);
    const rows = d[key].properties?.timeseries;
    return Array.isArray(rows) && rows.some(p=>Math.abs(Date.parse(p.time)-now)<=hour &&
      Number.isFinite(p.data?.instant?.details?.[key==='lf' ? 'air_temperature' : 'sea_water_temperature']));
  }

  async function load(force) {
    const cached = readCache(), now = Date.now(), keys = ['lf','of','tl','tt'];
    if (!force && cached && Number.isFinite(Date.parse(cached.at)) && dateKey(cached.at) === dateKey(now) &&
        now - Date.parse(cached.at) < FRESH && keys.every(k=>usable(cached,k,now))) return render(cached,false);
    const d = await getLive().catch(()=>({}));
    const missing = keys.filter(k=>!usable(d,k,now));
    if (!missing.length) {
      writeCache(d);
      return render(d,false);
    }
    const backups = [cached];
    try {
      const r = await fetch(C.base+'snapshot.json', {signal:AbortSignal.timeout(5000)});
      if (r.ok) backups.push(await r.json());
    } catch {}
    const sources = backups.filter(b=>Number.isFinite(Date.parse(b?.at)) && Math.abs(now-Date.parse(b.at))<24*hour)
      .sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
    let stale = false;
    for (const key of missing) {
      const source = sources.find(b=>usable(b,key,now));
      if (!source) { delete d[key]; continue; }
      d[key] = source[key];
      if (!stale || Date.parse(source.at)<Date.parse(d.at)) d.at = source.at;
      stale = true;
    }
    if (!d.sr) d.sr = sources.find(b=>b.sr)?.sr;
    render(d,stale);
  }

  /* ---------- render ---------- */
  function setRow(k, v, s, warn) {
    const row = $('r-' + k); if (!row) return;
    row.querySelector('[data-v]').textContent = v;
    const sub = row.querySelector('[data-s]');
    sub.textContent = s || '\u00a0';
    sub.classList.toggle('warn', !!warn);
  }
  const nearest = (ts, t) => ts.reduce((a, b) => Math.abs(Date.parse(b.time) - t) < Math.abs(Date.parse(a.time) - t) ? b : a);
  let lastData = null;
  const cap = (x) => x ? x[0].toUpperCase() + x.slice(1) : x;
  const dirL = (deg) => C.dirsLong[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16];
  const waveWord = (h) => C.waveWords[h < 0.3 ? 0 : h < 0.6 ? 1 : h < 1.25 ? 2 : h < 2.5 ? 3 : 4];
  function report(point, next) {
    const w = point?.data?.instant?.details;
    let headline = C.missing;
    const details = [];
    if (w?.wind_speed != null) {
      const from = w.wind_speed < .3 || w.wind_from_direction == null ? '' : C.fromL+' '+dirL(w.wind_from_direction);
      headline = (cap(C.beaufort[beaufort(w.wind_speed)])+' '+from).trim();
      const code = point.data.next_1_hours?.summary?.symbol_code || point.data.next_6_hours?.summary?.symbol_code;
      if (sky(code)) details.push(cap(sky(code))+'.');
    }
    if (next) details.push((next.f==='high' ? C.tideRise : C.tideFall)+' '+hm(next.t)+'.');
    return {headline, say:details.join(' ')};
  }

  // Reserve only the space needed by this day's longest readings. Measure
  // once at the current width and font size, never while moving the cursor.
  const summary = document.querySelector('.now');
  function fitSummary() {
    if (!tide || !lastData) return;
    const series = lastData.lf?.properties?.timeseries || [];
    const sample = document.createElement('section');
    sample.className = 'now measure';
    sample.setAttribute('aria-hidden','true');
    sample.style.width = summary.getBoundingClientRect().width+'px';
    const titles = new Set(), lines = new Set(), seen = new Set();
    const times = series.map(p=>Date.parse(p.time));
    let i = 0;
    for (const {t} of tide.pts) {
      while (i+1<times.length && Math.abs(times[i+1]-t)<Math.abs(times[i]-t)) i++;
      const next = tide.ext.find(p=>p.t>t);
      const id = i+' '+next?.t;
      if (seen.has(id)) continue;
      seen.add(id);
      const words = report(Math.abs(times[i]-t)<=hour ? series[i] : null,next);
      titles.add(words.headline);
      lines.add(words.say);
    }
    for (const title of titles) {
      const h = document.createElement('h2');
      h.textContent = title;
      sample.append(h);
    }
    for (const line of lines) {
      const p = document.createElement('p');
      p.className = 'say'; p.textContent = line; sample.append(p);
    }
    summary.after(sample);
    const h = sample.getBoundingClientRect().height;
    sample.remove();
    summary.style.minHeight = Math.ceil(h)+'px';
  }
  document.fonts.ready.then(fitSummary);
  let fitTimer;
  window.addEventListener('resize',()=>{
    clearTimeout(fitTimer);
    fitTimer = setTimeout(fitSummary,75);
  });

  function render(d, stale) {
    lastData = d;
    const now = Date.now();
    lastStale = stale;
    lastWeatherTime = null;
    renderTide(d.tl, d.tt, now);
    if (!tide) forecastAt(now);
    if($('coast').open)waterHours();
    fitSummary();
  }
  function renderConditions(d, stale, now) {
    const lf = d.lf?.properties?.timeseries || [];
    const of = d.of?.properties?.timeseries || [];
    const near = ts => {
      const p = ts.length ? nearest(ts, now) : null;
      return p && Math.abs(Date.parse(p.time) - now) <= 3600e3 ? p : null;
    };
    const L = near(lf), O = near(of);
    for (const key of ['wind','waves','air','sea','daylight']) setRow(key, '–', '');
    const li = L?.data?.instant?.details || {};
    const oi = O?.data?.instant?.details || {};
    const waveHeight = oi.sea_surface_wave_height;
    const waveFrom = oi.sea_surface_wave_from_direction;
    const swell = {
      waveHeight: waveHeight > 0 && Number.isFinite(waveFrom) ? waveHeight : 0,
      waveTo: waveFrom == null ? 0 : (waveFrom + 180) * Math.PI/180,
    };
    if (L && li.wind_speed != null) {
      const code = L.data.next_1_hours?.summary?.symbol_code || L.data.next_6_hours?.summary?.symbol_code;
      const ws = li.wind_speed, gu = li.wind_speed_of_gust, warn = ws >= 10.8 || gu >= 17.2;
      const fl = li.apparent_air_temperature, calm = ws < 0.3, from = calm || li.wind_from_direction == null ? '' : `${C.fromL} ${dirL(li.wind_from_direction)}`;
      setRow('wind', `${num(ws)}\u00a0m/s`, gu != null && !calm ? `${C.gustUpTo} ${num(gu, 0)} m/s` : '', warn);
      setRow('air', `${num(li.air_temperature)}\u00a0°C`, fl != null ? `${C.feels} ${num(fl, 0)}\u00a0°C` : '');
      const to = ((li.wind_from_direction ?? 0) + 180) % 360;
      $('windArrow').style.transform = $('windPointer').style.transform = `rotate(${to}deg)`;
      $('windArrow').setAttribute('opacity', !from ? '0' : '1');
      $('windTo').textContent = `${C.windTo} ${dir(to)}`;
      $('windKph').textContent = `${num(ws*3.6, 0)} ${C.kph}`;
      $('windReading').textContent = `${num(ws)}\u00a0m/s ${from}. ${C.windNote.replace('{m}', num(ws * 10, 0))}` +
        (gu != null ? ` ${cap(C.gustUpTo)} ${num(gu,0)}\u00a0m/s.` : '');
      const n1 = L.data.next_1_hours || L.data.next_6_hours, wet = /rain|sleet|snow/.exec(code || '')?.[0];
      const mm = Math.max(n1?.details?.precipitation_amount || 0, wet ? 0.2 : 0);      // light drizzle counts too
      fx.set({ ...swell, ws: from ? ws : 0, to: to * Math.PI / 180,
        rain: wet === 'snow' ? 0 : wet === 'sleet' ? mm / 2 : wet ? mm : 0, snow: wet === 'snow' ? mm : wet === 'sleet' ? mm / 2 : 0,
        cloud: li.cloud_area_fraction ?? 0, fog: Math.max(li.fog_area_fraction || 0, /fog/.test(code || '') ? 60 : 0) });
    } else {
      if (swell.waveHeight) fx.set({ ...swell, ws: 0, to: 0, rain: 0, snow: 0, cloud: 0, fog: 0 });
      else fx.clear();
      $('windArrow').setAttribute('opacity','0');
    }
    if (O) {
      const current = oi.sea_water_speed;
      const flow = current && oi.sea_water_to_direction != null ? ' ' + dir(oi.sea_water_to_direction) : '';
      setRow('sea', `${num(oi.sea_water_temperature)}\u00a0°C`, current == null ? '' : `${C.current} ${num(current)} m/s${flow}`);
      if (waveHeight != null) setRow('waves', `${num(waveHeight)} m`, waveWord(waveHeight));
    }
    const {rise, set} = daylight(now), dusk = sunEvent(now,-6);
    const track = $('dayTrack');
    track.style.setProperty('--rise', dayPosition(rise));
    track.style.setProperty('--set', dayPosition(set));
    track.hidden = false;
    setRow('daylight', hm(rise)+'–'+hm(set), dusk ? C.darkFrom+' '+hm(dusk) : '');
    const words = report(L, tide?.ext.find(p=>p.t>now));
    $('headline').textContent = words.headline;
    $('say').textContent = words.say;
    const st = $('status');
    const complete = li.wind_speed != null && li.air_temperature != null && oi.sea_surface_wave_height != null &&
      oi.sea_water_temperature != null && tide && !tide.noLevels;
    $('retry').hidden = !stale && !!complete;
    st.classList.toggle('stale', !!stale);
    if(stale)metric('stale');
    if(!complete)metric('missing');
    st.textContent = stale ? `${C.stale} ${new Intl.DateTimeFormat(LOC, { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(d.at))}.` : (complete ? '' : tide?.noLevels && L ? C.noTide+'.' : C.partial);
  }


  // Sunrise equation for the next local day and for civil twilight.
  function sunEvent(now, elevation, rising = false) {
    const rad = Math.PI / 180, lat = 59.9115, lon = 5.2368;
    const ymd = dateKey(now).split('-').map(Number);
    const jd = Date.UTC(ymd[0], ymd[1] - 1, ymd[2], 12) / 86400000 + 2440587.5;
    const n = Math.round(jd - 2451545 + 0.0008 + lon / 360), js = n - lon / 360;
    const M = (357.5291 + 0.98560028 * js) % 360;
    const Cc = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
    const L = (M + Cc + 180 + 102.9372) % 360;
    const jt = 2451545 + js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
    const sd = Math.sin(L * rad) * Math.sin(23.4397 * rad), cd = Math.cos(Math.asin(sd));
    const cw = (Math.sin(elevation * rad) - Math.sin(lat * rad) * sd) / (Math.cos(lat * rad) * cd);
    if (cw < -1 || cw > 1) return null;
    return (jt + (rising ? -1 : 1) * Math.acos(cw) / rad / 360 - 2440587.5) * 86400000;
  }

  function parseTide(xml) {
    if (!xml) return {};
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const out = {};
    for (const dEl of doc.querySelectorAll('data')) {
      out[dEl.getAttribute('type')] = [...dEl.querySelectorAll('waterlevel')].map((w) => ({ t: Date.parse(w.getAttribute('time')), v: +w.getAttribute('value'), f: w.getAttribute('flag') })).filter(p => Number.isFinite(p.t) && Number.isFinite(p.v));
    }
    return out;
  }

  // Keep the vertical scale fixed while inspecting the 10-minute Kartverket samples.
  const plot = $('tideSvg'), level = $('level'), reset = $('tideNow');
  let tide = null, selected = null;
  /* The forecast clock follows the selected tide sample in Norwegian time.
     Keep the underlying data and chart fixed while the cursor moves. */
  const hour = 3600e3;
  let playback = 0, lastWeatherTime = null, lastStale = false;
  const steps = [...document.querySelectorAll('[data-step]')];
  const localDate = new Intl.DateTimeFormat(LOC, {timeZone:TZ, weekday:'short', day:'numeric', month:'short'});
  function daylight(ms) {
    const sun = lastData?.sr?.properties;
    const rise = Date.parse(sun?.sunrise?.time), set = Date.parse(sun?.sunset?.time);
    if (Number.isFinite(rise) && Number.isFinite(set) && dateKey(rise) === dateKey(ms)) return {rise,set};
    return {rise: sunEvent(ms,-0.833,true), set:sunEvent(ms,-0.833,false)};
  }
  const palettes={
    night:{paper:'#101d28',water:'#092335',land:'#1b3541',ivar:'#2c4854',lake:'#143344',ink:'#e8edef',soft:'#b2cad1',sky:'#132f48',hills:'#37576b',sea:'#214158',cliff:'#102634',shine:'#fcf1ca',roof:'#ccdbdd',window:'#ffda83',shed:'#8d483d',red:'#ff937c'},
    dusk:{paper:'#f5e6d6',water:'#8daeb7',land:'#ccb9ab',ivar:'#f5d7af',lake:'#87aaba',ink:'#202a36',soft:'#534946',sky:'#efaa7d',hills:'#986c69',sea:'#667f8a',cliff:'#3d434d',shine:'#fff3bd',roof:'#f4e2c9',window:'#ffe799',shed:'#a34938',red:'#a32e22'},
    day:{paper:'#f2efe8',water:'#d9e8e3',land:'#e9e5dc',ivar:'#fdfbf7',lake:'#cfe2e4',ink:'#122634',soft:'#46596a',sky:'#c5dde3',hills:'#819d9a',sea:'#91bbc2',cliff:'#35535a',shine:'#fff7c9',roof:'#253943',window:'#fcf5e1',shed:'#ba4b38',red:'#b53b32'}
  }
  const mixHex=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('')
  // Use the same instant for the map, horizon and clock. Now returns to live daylight.
  function sunlight(ms) {
    const {rise,set} = daylight(ms);
    const edge = Math.min(ms-rise,set-ms)/hour;
    return {rise,set,edge, t:Math.min(1,Math.max(0,(edge+.93)/1.02)),
      k:Math.min(1,Math.max(0,(edge-.09)/1.15))};
  }
  const shade = (key,{t,k}) => mixHex(mixHex(palettes.night[key],palettes.dusk[key],t),palettes.day[key],k);
  let lastLight = '';
  function updateTheme(phase,ms) {
    const [,month,day]=dateKey(ms).split('-').map(Number);
    const key = month+'/'+day+'/'+phase.t+'/'+phase.k;
    if (key === lastLight) return;
    lastLight = key;
    const season=month<3||month===12?'winter':month<6?'spring':month<9?'summer':'autumn';
    root.dataset.season=season;
    root.dataset.holiday=month===12||(month===1&&day<=6)?'jul':month===5&&day===17?'may':'';
    const [meadow,tint,seaTint]={
      winter:['#7ba99f','#b6d6de','#76a9d2'],spring:['#82be67','#bddaa3','#84c7be'],
      summer:['#4fa477','#dfdda0','#4aa6b0'],autumn:['#b79857','#eaba7f','#829eac']
    }[season];
    root.style.setProperty('--meadow',meadow);
    const dark = phase.t < .52;
    const theme = dark ? 'dark' : 'light';
    const recolour = root.dataset.theme !== theme;
    root.dataset.theme = theme;
    const colours = {};
    for (const key of ['paper','ink','soft','red','water','land','ivar','lake']) {
      const solid = ['ink','soft','paper','red'].includes(key) && phase.t<1;
      colours[key] = solid ? (dark?palettes.night:palettes.dusk)[key] : shade(key,phase);
      if(key==='ivar'||key==='land')colours[key]=mixHex(colours[key],tint,dark?.075:.16);
      if(key==='water')colours[key]=mixHex(colours[key],seaTint,dark?.06:.15);
      root.style.setProperty('--'+key,colours[key]);
    }
    root.style.setProperty('--halo',colours.ivar);
    root.style.setProperty('--sea-halo',colours.water);
    root.style.setProperty('--wl',colours.ink+'27');
    root.style.setProperty('--grid',colours.ink+'22');
    root.style.setProperty('--naust',colours.red);
    document.querySelector('meta[name="theme-color"]').content = colours.paper;
    if (recolour) fx.recolour();
  }
  function drawSky(ms) {
    const phase = sunlight(ms), {rise,set,edge,t} = phase;
    updateTheme(phase,ms);
    const night = edge<-.68, am = ms<(rise+set)/2;
    for (const key of ['sky','hills','sea','cliff','shine','roof','window','shed']) {
      skyButton.style.setProperty('--'+key,shade(key,phase));
    }
    const m=night?((ms-(am?set-24*hour:set))/(24*hour+rise-set)):(ms-rise)/(set-rise);
    const x=108+Math.max(0,Math.min(1,m))*154,y=65-45*Math.sin(Math.PI*m)
    $('stars').style.opacity=1-t;$('moon').style.opacity=night?1:0;$('arc').style.opacity=.52
    $('disc').setAttribute('transform','translate('+x+' '+y+')');$('glint').setAttribute('transform','translate('+x+' 0)')
    const period = night ? C.night : edge < -.12 ? (am ? C.dawn : C.dusk) :
      edge < .25 ? (am ? C.sunrise : C.sunset) : edge < 1.2 ? (am ? C.morning : C.evening) : C.daylight;
    const label = period+' · '+C.pickLight;
    $('skyButton').title = label;
    $('skyButton').setAttribute('aria-label',label);
    $('dayTrack').style.setProperty('--time',dayPosition(ms));
  }
  function forecastAt(ms) {
    drawSky(ms);
    const clock = $('clock');
    clock.textContent = (selected && dateKey(ms)!==dateKey(Date.now()) ? C.days[dayIdx(ms)]+' ' : '') + hm(ms);
    clock.dateTime = new Date(ms).toISOString();
    clock.title = localDate.format(ms)+' · '+hm(ms);
    clock.classList.toggle('previewing', selected != null);
    for (const b of steps) b.setAttribute('aria-pressed', +b.dataset.at === ms);
    const weatherTime = Math.floor((ms+hour/2-1)/hour)+'/'+dateKey(ms)+'/'+tide?.ext.find(p=>p.t>ms)?.t;
    if (weatherTime !== lastWeatherTime) {
      lastWeatherTime = weatherTime;
      renderConditions(lastData, lastStale, ms);
    }
  }
  function setSteps() {
    const events = new Map();
    const days = new Map();
    tide.minutes = [];
    for (const p of tide.pts) {
      const key = dateKey(p.t);
      if (!days.has(key)) days.set(key, daylight(p.t));
      const minute = hm(p.t).replace('.',':');
      const [h,m] = minute.split(':').map(Number);
      tide.minutes.push(60*h+m);
      if (minute === '00:00') events.set('night', p.t);
      if (minute === '12:00') events.set('noon', p.t);
    }
    for (const sun of days.values()) {
      for (const k of ['rise','set']) {
        const ms = sun[k];
        if (ms >= tide.start - 300000 && ms <= tide.pts.at(-1).t + 300000)
          events.set(k, tide.pts[tide.closest(ms)].t);
      }
    }
    for (const b of steps) {
      const at = events.get(b.dataset.step);
      b.disabled = !at;
      b.dataset.at = at || '';
      b.title = at ? localDate.format(at)+' · '+hm(at) : '';
    }
    $('play').disabled = false;
  }
  const lightMenu = $('lightMenu'), skyButton = $('skyButton');
  function showLightMenu(open) {
    skyButton.setAttribute('aria-expanded', open);
    lightMenu.hidden = !open;
    if (!open) return;
    const pos = skyButton.getBoundingClientRect();
    lightMenu.style.left = Math.max(10,Math.min(pos.left,innerWidth-lightMenu.offsetWidth-10))+'px';
    lightMenu.style.top = (pos.top > lightMenu.offsetHeight+15 ? pos.top-lightMenu.offsetHeight-6 : pos.bottom+6)+'px';
    lightMenu.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
  }
  // The marker follows the Norwegian clock along the illustrated horizon.
  // A tap still opens the sunrise, noon, sunset and midnight shortcuts.
  let skyDrag = null, didDrag = false, plotDrag = null, wheelReturn;
  skyButton.onclick = e => {
    if (!didDrag || !e.detail) showLightMenu(lightMenu.hidden);
    didDrag = false;
  };
  skyButton.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button || !tide) return;
    clearTimeout(wheelReturn);
    skyDrag = e.clientX;
    didDrag = false;
    skyButton.setPointerCapture(e.pointerId);
  });
  skyButton.addEventListener('pointermove',e=>{
    if (skyDrag == null || !tide || !skyButton.hasPointerCapture(e.pointerId)) return;
    if (!didDrag && Math.abs(e.clientX-skyDrag)<4) return;
    if (!didDrag) {stopPlayback();showLightMenu(false);didDrag=true;}
    const box = skyButton.getBoundingClientRect();
    const minutes = Math.round(Math.max(0,Math.min(1,(e.clientX-box.left)/box.width))*1430/10)*10;
    const index = tide.minutes.reduce((a,m,i)=>Math.abs(m-minutes)<Math.abs(tide.minutes[a]-minutes)?i:a,0);
    selectTime(index);
  });
  function finishSky() {
    if (skyDrag != null && didDrag) selectTime(null);
    skyDrag = null;
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) skyButton.addEventListener(type,finishSky);
  function shiftSky(by) {
    if (!tide) return;
    stopPlayback();showLightMenu(false);
    selectTime(+plot.getAttribute('aria-valuenow')+by);
  }
  skyButton.addEventListener('keydown',e=>{
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();shiftSky(e.key==='ArrowRight' ? 1 : -1);
  });
  let scrollDelta = 0;
  skyButton.addEventListener('wheel',e=>{
    if (!tide || e.ctrlKey || e.metaKey) return;
    const delta = Math.abs(e.deltaY)>Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (!delta) return;
    e.preventDefault();
    if (Math.sign(delta)!==Math.sign(scrollDelta)) scrollDelta=0;
    scrollDelta += delta*(e.deltaMode?16:1);
    const by = Math.trunc(scrollDelta/25);
    if (by) {
      shiftSky(by); scrollDelta-=25*by;
      wheelReturn = setTimeout(()=>{scrollDelta=0;selectTime(null);},450);
    }
  },{passive:false});
  document.addEventListener('pointerdown', e=>{
    if (!lightMenu.hidden && !lightMenu.contains(e.target) && !skyButton.contains(e.target)) showLightMenu(false);
  });
  document.addEventListener('focusin', e=>{
    if (!lightMenu.hidden && !lightMenu.contains(e.target) && !skyButton.contains(e.target)) showLightMenu(false);
  });
  window.addEventListener('resize',()=>showLightMenu(false));
  window.addEventListener('scroll',()=>showLightMenu(false),{passive:true});
  lightMenu.addEventListener('keydown', e=>{
    if (e.key==='Escape') {
      showLightMenu(false);
      skyButton.focus({preventScroll:true});
    }
  });
  function setPlaying(active) {
    const play = $('play');
    play.title = active ? C.pause : C.play;
    play.setAttribute('aria-label',play.title);
    play.setAttribute('aria-pressed', active);
  }
  function stopPlayback() {
    clearTimeout(wheelReturn);
    clearInterval(playback);
    playback = 0;
    setPlaying(false);
  }
  for (const b of steps) b.onclick = () => {
    stopPlayback();
    showLightMenu(false);
    if (tide) selectTime(tide.closest(+b.dataset.at));
    skyButton.focus({preventScroll:true});
  };
  $('play').onclick = () => {
    clearTimeout(wheelReturn);
    if (playback || !tide) return stopPlayback();
    setPlaying(true);
    playback = setInterval(() => {
      const i = +plot.getAttribute('aria-valuenow')+1;
      if (i >= tide.pts.length) {stopPlayback(); selectTime(null);}
      else selectTime(i);
    }, 270);
  };
  plot.addEventListener('pointerdown', stopPlayback);
  plot.addEventListener('keydown', stopPlayback);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopPlayback(); });
  window.addEventListener('pagehide', stopPlayback);

  function selectTime(index) {
    if (!tide) return;
    const { pts, current, X, Y, unit, weather } = tide;
    const i = Math.min(pts.length - 1, Math.max(0, index ?? current));
    const p = pts[i], live = i === current;
    selected = live ? null : p.t;
    const when = live ? C.now : hm(p.t);
    const ms = live ? Date.now() : p.t;
    const reading = weather && tide.hours.length ? nearest(tide.hours,ms) : null;
    const valid = reading && Math.abs(reading.t-ms)<=hour;
    const value = weather ? (valid ? num(reading.v)+'°' : '') : num(p.v,0)+' cm';
    level.textContent = value ? when+' · '+value : when;
    level.title = unit;
    reset.hidden = live;
    plot.setAttribute('aria-valuenow', i);
    plot.setAttribute('aria-valuetext', weather ?
      (valid ? [when,value+' C',sky(reading.code)].filter(Boolean).join(', ') : when+', '+C.missing) :
      when+', '+num(p.v,0)+' '+C.cd);
    $('cursor').setAttribute('transform', 'translate(' + X(p.t) + ' 0)');
    const dot = $('cursorDot');
    if (dot) {
      const y = weather ? p.air : p.v;
      dot.style.display = Number.isFinite(y) ? '' : 'none';
      if (Number.isFinite(y)) dot.setAttribute('cy',Y(y));
    }
    $('current').style.display = live ? 'none' : '';
    forecastAt(ms);
  }
  function point(e) {
    if (!tide) return;
    const b = plot.getBoundingClientRect();
    const fraction = (e.clientX - b.left) / b.width;
    selectTime(tide.closest(tide.start + fraction * tide.duration));
  }
  plot.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button || !tide) return;
    plotDrag = e.pointerId;
    plot.setPointerCapture(e.pointerId); point(e);
  });
  plot.addEventListener('pointermove', e => {
    if (plotDrag===e.pointerId && plot.hasPointerCapture(e.pointerId)) point(e);
  });
  function finishPlot(event) {
    if (plotDrag == null || (event && event.pointerId!==plotDrag)) return;
    plotDrag = null;
    selectTime(null);
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) plot.addEventListener(type,finishPlot);
  window.addEventListener('blur',()=>{ finishPlot(); finishSky(); });
  plot.addEventListener('keydown', e => {
    if (!tide) return;
    const i = +plot.getAttribute('aria-valuenow');
    const keys = {ArrowLeft:i-1, ArrowDown:i-1, ArrowRight:i+1, ArrowUp:i+1, PageDown:i-6, PageUp:i+6, Home:0, End:tide.pts.length-1, Escape:tide.current};
    if (!Object.hasOwn(keys, e.key)) return;
    e.preventDefault(); selectTime(keys[e.key]);
  });
  reset.addEventListener('click', () => { stopPlayback(); selectTime(null); plot.focus({preventScroll:true}); });

  const stepMs = 10*60e3;
  function tideSeries(xml, now) {
    const data = parseTide(xml), first = Math.floor(now/stepMs)*stepMs;
    for (const key of ['forecast','prediction']) {
      const pts = data[key]?.filter(p=>p.t>=first && p.t<=first+24*hour);
      if (pts?.length >= 144 && pts.every((p,i)=>p.t===first+i*stepMs))
        return {pts, unit:key==='forecast' ? C.tideUnit : C.tideOnly};
    }
    return null;
  }

  const tideView = $('tideView'), weatherView = $('weatherView');
  let preferWeather = false;
  function switchPlot(weather) {
    if (!tide || tide.weather===weather) return;
    preferWeather = weather;
    renderTide(lastData.tl,lastData.tt,tide.now);
  }
  tideView.onclick = () => switchPlot(false);
  weatherView.onclick = () => switchPlot(true);

  function weatherSymbol(code) {
    if (!code) return '';
    const cloud = '<path d="M6 16a4.5 4.5 0 0 1-.2-9A6.2 6.2 0 0 1 17.6 8H18a4 4 0 0 1 0 8Z"/>';
    const sun = '<circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4"/>';
    const moon = '<path d="M19 17A9 9 0 0 1 10 3a9.5 9.5 0 1 0 9 14Z"/>';
    const disc = code.includes('night') ? moon : sun;
    if (code.startsWith('clearsky')) return disc;
    if (code.startsWith('fog')) return '<path d="M3 6h15M6 10h15M2 14h15M5 18h16"/>';
    if (/thunder/.test(code)) return cloud+'<path d="M13 13l-3 6h4l-2 4" stroke="var(--red)"/>';
    if (/snow/.test(code)) return cloud+'<path d="M6 20h.1m6 2h.1m6-2h.1" stroke-width="3"/>';
    if (/rain|sleet/.test(code)) return cloud+'<path d="M8 19l-1 2m6-2-1 3m6-3-1 2"/>';
    if (/fair|partlycloudy/.test(code)) return '<g transform="translate(8 0) scale(.66)">'+disc+'</g><g transform="translate(0 6) scale(.94)" fill="var(--paper)">'+cloud+'</g>';
    return cloud;
  }

  // The forecast uses the same horizontal axis as the tide. Temperatures and
  // symbols are hourly readings. Interpolate only the drawn line between them.
  function airAt(hours, t) {
    const i = hours.findIndex(p=>p.t>=t), a = hours[i-1], b = hours[i];
    if (!a || !b || b.t-a.t>hour) {
      const p = nearest(hours,t);
      return Math.abs(p.t-t)<=hour/2 ? p.v : null;
    }
    return a.v+(b.v-a.v)*(t-a.t)/(b.t-a.t);
  }

  function renderTide(tl, tt, now) {
    const levels = tideSeries(tl,now), noLevels = !levels;
    const first = Math.floor(now/stepMs)*stepMs;
    const pts = levels?.pts || Array.from({length:145},(_,i)=>({t:first+i*stepMs}));
    const start = pts[0].t, end = pts.at(-1).t, duration = end-start;
    const hours = (lastData.lf?.properties?.timeseries || []).filter(p=>p?.data).map(p=>({
      t:Date.parse(p.time), time:p.time, v:p.data.instant?.details?.air_temperature,
      code:p.data.next_1_hours?.summary?.symbol_code || p.data.next_6_hours?.summary?.symbol_code
    })).filter(p=>p.t>=start-hour && p.t<=end+hour && Number.isFinite(p.v));
    const weather = noLevels || (preferWeather && hours.length>0);
    const tab = parseTide(tt).prediction || [];
    const closest = t => pts.reduce((a,p,i) => Math.abs(p.t-t) < Math.abs(pts[a].t-t) ? i : a, 0);
    const W = plot.clientWidth, H = plot.clientHeight;
    const bottom = H-22, top = weather ? (H<112 ? 34 : 57) : 22;
    const value = p=>weather ? p.air : p.v;
    if (weather && hours.length) for (const p of pts) p.air = airAt(hours,p.t);
    const vals = pts.map(value).filter(Number.isFinite);
    const lo = vals.length ? Math.min(...vals) : 0, hi = vals.length ? Math.max(...vals) : 0;
    // A few tenths of a degree should not look like a large swing.
    const span = Math.max(hi-lo,weather ? 2 : 1);
    const range = Math.max(1,bottom-top-(weather ? 8 : 24));
    const X = t => (t-start)*W/duration;
    const Y = v => top+range*(.5+((hi+lo)/2-v)/span);
    const current = closest(now), unit = weather ? C.temperature+' (°C)' : levels.unit;
    tide = {pts,start,duration,X,Y,closest,current,now,unit,noLevels,ext:tab,weather,hours};
    setSteps();
    tideView.disabled = noLevels;
    tideView.hidden = noLevels;
    weatherView.disabled = !hours.length;
    weatherView.hidden = !noLevels && !hours.length;
    tideView.setAttribute('aria-pressed',!weather);
    weatherView.setAttribute('aria-pressed',weather);
    plot.setAttribute('title', C.scrub);
    plot.setAttribute('viewBox', '0 0 '+W+' '+H);
    plot.setAttribute('tabindex','0'); plot.setAttribute('role','slider');
    plot.setAttribute('aria-disabled','false'); plot.setAttribute('aria-valuemin',0);
    plot.setAttribute('aria-valuemax',pts.length-1);
    plot.setAttribute('aria-label',(weather ? C.forecast : C.tidePick)+'. '+unit);
    const ext = tab.filter(p=>p.t>=start && p.t<=end);
    const labels = [];
    let g = '<path class="axis" d="M0 '+bottom+'H'+W+'"/>';
    const spacing = weather && W>=300 ? 4 : 6;
    const tickStart = Math.ceil(start/hour)*hour;
    for (let t=tickStart; t<=end; t+=hour) {
      if (weather) {
        if ((t-tickStart)%(spacing*hour) || t===end) continue;
      } else if (+hh(t)%6) continue;
      const x = X(t), tx = Math.max(weather ? 17 : 9,Math.min(W-(weather ? 17 : 9),x));
      g += `<path class="axis" d="M${x} ${weather ? top-4 : 6}V${bottom+3}"/><text class="soft" x="${tx}" y="${H-4}" text-anchor="middle">${hh(t)}</text>`;
      if (weather) {
        const row = hours.find(h=>h.t===t);
        if (!row) continue;
        labels.push([hm(t),num(row.v)+'°',sky(row.code)].filter(Boolean).join(' '));
        const small = H<112, size=small ? 16 : 23;
        const icon = weatherSymbol(row.code);
        const tempY = small ? 21 : 44;
        const txIcon = small ? Math.max(1,x-21) : tx-size/2;
        const txTemp = small && icon ? txIcon+29 : tx;
        if (icon) g += `<g class="weatherIcon" transform="translate(${txIcon} ${small ? 7 : 2}) scale(${size/24})"><title>${esc(cap(sky(row.code)))}</title>${icon}</g>`;
        g += `<text class="degree" x="${txTemp}" y="${tempY}" text-anchor="middle">${num(row.v,0)}°</text>`;
      }
    }
    const path = [];
    for (const p of pts) {
      const v = value(p);
      if (!Number.isFinite(v)) continue;
      const x = X(p.t).toFixed(1), y = Y(v).toFixed(1);
      const last = path.at(-1);
      if (!last || last.t!==p.t-stepMs) path.push({from:x,to:x,t:p.t,line:'M'+x+' '+y});
      else {last.t=p.t;last.to=x;last.line+='L'+x+' '+y;}
    }
    for (const segment of path) {
      g += `<path class="fillc" d="${segment.line}L${segment.to} ${bottom}H${segment.from}Z"/><path class="curve" d="${segment.line}"/>`;
    }
    if (!vals.length) g += `<text class="lab" x="50%" y="46%" text-anchor="middle">${esc(C.missing)}</text>`;
    const cursorTop = weather ? top-6 : 3;
    g += `<path id="current" class="nowl past" d="M${X(pts[current].t)} ${cursorTop}V${bottom}"/><g id="cursor"><path class="nowl" d="M0 ${cursorTop}V${bottom}"/>${vals.length ? '<circle id="cursorDot" class="dot" r="5"/>' : ''}</g>`;
    if (!weather) for (const p of ext) {
      const x = X(p.t), y = Y(pts[closest(p.t)].v), up = p.f === 'high';
      const tx = Math.min(W-34, Math.max(34, x));
      const label = (up ? C.high : C.low)+' '+hm(p.t);
      labels.push(label);
      g += `<circle class="ext" cx="${x}" cy="${y}" r="2.8"/><text class="lab" x="${tx}" y="${up ? y-10 : y+18}" text-anchor="middle">${esc(label)}</text>`;
    }
    plot.setAttribute('aria-description',labels.join(', ')||(vals.length ? C.scrub : C.missing));
    plot.innerHTML = g;
    selectTime(selected == null ? current : closest(selected));
  }

  /* ---------- gallery and photo suggestions (ivarsoy-photos service) ---------- */
  let photos = [], cur = 0;
  const lb = $('lb'), upd = $('up'), form = $('upForm');
  // Approved photos are baked into the page and served from ivarsoy.no itself (fast CDN). photos.json adds ones approved since the last deploy.
  let baked = []; try { baked = JSON.parse($('galData').textContent) || []; } catch {}
  const BAKED = new Set(baked.map((p) => p.id));
  const imgUrl = (p, v) => BAKED.has(p.id) ? `${C.base}bilde/${p.id}${v}.webp` : `${C.api}img/${p.id}${v === '-m' ? '' : v}.webp`;
  photos = baked;
  const reviewed = new Map();
  function revealPhotos(on, focusId) {
    photoPins.hidden = !on;
    photoToggle.setAttribute('aria-pressed',String(on));
    for (const m of markers) m.button.classList.toggle('located', m.id === focusId);
    if (on && !markers.some(m => {
      const {x,y} = m.place;
      return x>=VB[0] && x<=VB[0]+VB[2] && y>=VB[1] && y<=VB[1]+VB[3];
    })) isDef = true;
    draw();
    declutter();
  }
  function updateMarkers() {
    photoPins.replaceChildren();
    markers = [];
    reviewed.clear();
    for (const p of photos) {
      if (!Array.isArray(p.coords) || !p.coords.every(Number.isFinite)) continue;
      const place = cameraPoint(...p.coords);
      if (!place) continue;
      reviewed.set(p.id, place);
      const root = document.createElement('div'), button = document.createElement('button');
      const thumb = new Image();
      root.className = 'photoPin';
      thumb.alt = '';
      thumb.src = imgUrl(p,'-s');
      button.type = 'button';
      button.title = [p.caption,C.photoArea].filter(Boolean).join(' · ');
      button.setAttribute('aria-label',button.title);
      button.append(thumb);
      button.addEventListener('click', () => {
        const i = photos.findIndex(item=>item.id===p.id);
        if (i>=0) { show(i); openDlg(lb); }
      });
      root.append(document.createElement('i'),button);
      if(Number.isFinite(p.bearing)){
        const arrow=document.createElement('span');
        arrow.className='bearing';arrow.style.transform='rotate('+p.bearing+'deg)';
        root.append(arrow);
        button.title+=' · '+bearingText(p);
        button.setAttribute('aria-label',button.title);
      }
      photoPins.append(root);
      markers.push({root,button,place,id:p.id});
    }
    photoToggle.hidden = !markers.length;
    if (!markers.length) revealPhotos(false);
    else placePhotos();
  }
  photoToggle.addEventListener('click',()=>revealPhotos(photoPins.hidden));
  $('lbLocate').addEventListener('click',()=>{
    const m = markers.find(item=>item.id===$('lbImg').dataset.id);
    if (!m) return;
    lb.close();
    selectHome();
    isDef = false;
    view.cx = m.place.x; view.cy = m.place.y; view.s = Math.max(8,view.s);
    draw();
    revealPhotos(true,m.id);
    if (!full.open) map.scrollIntoView({block:'center',behavior:'instant'});
    m.button.focus({preventScroll:true});
  });
  async function loadGallery() {
    let live;
    try { const r = await fetch(C.api + 'photos.json', { mode: 'cors' }); live = r.ok ? await r.json() : null; }
    catch { live = null; }
    if(!Array.isArray(live))metric('photosfail');
    if (!Array.isArray(live) || live.map((p) => p.id).join() === photos.map((p) => p.id).join()) return;
    const currentId = $('lbImg').dataset.id;
    photos = live.map(p => {
      const local = baked.find(item=>item.id===p.id);
      return {...local,...p, coords:p.coords || local?.coords, caption:p.caption || local?.caption || ''};
    });
    updateMarkers();
    if (lb.open) {
      const currentIndex = photos.findIndex(p=>p.id===currentId);
      if (currentIndex<0) lb.close();
      else show(currentIndex);
    }
    $('galGrid').innerHTML = photos.map((p, i) => `<button type="button" data-i="${i}" data-id="${esc(p.id)}" aria-label="${esc(p.caption || C.galTitle)}"><img src="${esc(imgUrl(p, '-s'))}" alt="${esc(p.caption || '')}" width="640" height="480" loading="lazy" decoding="async"></button>`).join('');
    $('galEmpty').hidden = photos.length > 0;
    fitGallery();
  }
  // Show the thumbnails that fit (phones: four), and "+N" on the last one when there are more
  const FIT = matchMedia('(min-width:1000px) and (min-height:580px)');
  function fitGallery() {
    const g = $('galGrid'), bs = [...g.querySelectorAll('button[data-i]')];
    bs.forEach((b) => { b.hidden = false; b.removeAttribute('data-more'); });
    g.style.removeProperty('--rows');
    if (!bs.length) return;
    let fits = 4;
    if (FIT.matches) {
      // as many rows as fit with thumbnails at least ~90 px tall; the photos stretch to fill the box
      const cols = 2, rows = Math.max(1, Math.min(Math.ceil(bs.length / cols), Math.floor((g.clientHeight + 8) / 98)));
      g.style.setProperty('--rows', rows);
      fits = rows * cols;
    }
    if (bs.length <= fits) return;
    bs.forEach((b, i) => { if (i >= fits) b.hidden = true; });
    bs[fits - 1].dataset.more = '+' + (bs.length - fits + 1);
  }
  new ResizeObserver(() => fitGallery()).observe($('galGrid').parentElement);
  FIT.addEventListener?.('change', fitGallery);
  // The two original photos have an approximate date, kept separate from confirmed years.
  const areaFilter=$('lbLocation'),yearFilter=$('lbYear');
  let subset=[];
  function areaOf(p) {
    if(p.building)return C.building+' '+p.building;
    if(!p.coords)return C.unplaced;
    const pt=reviewed.get(p.id);
    if(!pt)return C.elsewhere;
    if(pt.y<-690&&pt.x>-320&&pt.x<120)return C.northBay;
    if(pt.y>=-690&&pt.y<-320&&pt.x>-220&&pt.x<110)return C.field;
    return C.elsewhere;
  }
  const yearOf=p=>p.uncertainYear?C.eitherYear:p.year?String(p.year):C.unknownYear;
  function filters(area='',year='') {
    for(const [el,all,key,value] of [[areaFilter,C.filterArea,areaOf,area],[yearFilter,C.filterYear,yearOf,year]]){
      const choices=[...new Set(photos.map(key))].sort();
      el.replaceChildren(new Option(all,''),...choices.map(k=>new Option(k,k)));
      el.value=choices.includes(value)?value:'';
    }
    subset=photos.filter(p=>(!areaFilter.value||areaOf(p)===areaFilter.value)&&(!yearFilter.value||yearOf(p)===yearFilter.value));
    if(!subset.length&&photos.length)return filters();
  }
  areaFilter.onchange=()=>{
    const area=areaFilter.value;
    filters(area,yearFilter.value);
    if(area&&!areaFilter.value)filters(area);
    show(photos.indexOf(subset[0]),true);
  };
  yearFilter.onchange=()=>{
    const year=yearFilter.value;
    filters(areaFilter.value,year);
    if(year&&!yearFilter.value)filters('',year);
    show(photos.indexOf(subset[0]),true);
  };
  function advance(delta){
    metric('browse');
    if(subset.length<2)return;
    const pos=subset.indexOf(photos[cur]);
    show(photos.indexOf(subset[(pos+delta+subset.length)%subset.length]),true);
  }
  let touchStart;
  $('lbImg').addEventListener('touchstart',e=>{
    touchStart=e.touches.length===1?e.touches[0]:null;
  },{passive:true});
  $('lbImg').addEventListener('touchcancel',()=>touchStart=null);
  $('lbImg').addEventListener('touchend',e=>{
    if(!touchStart)return;
    const dx=e.changedTouches[0].clientX-touchStart.clientX;
    const dy=e.changedTouches[0].clientY-touchStart.clientY;
    touchStart=null;
    if(Math.abs(dx)>46 && Math.abs(dx)>Math.abs(dy)*1.5 && (window.visualViewport?.scale||1)<=1.01)advance(dx<0?1:-1);
  },{passive:true});
  function houseInfo(){
    if(!picked)return;
    const home=picked,ref=home.el.dataset.ref;
    $('buildingName').textContent=picker.selectedOptions[0].textContent;
    const position=$('buildingPosition');
    position.textContent=formatCoords(lat0-home.y/ky,lon0+home.x/kx);
    $('farmNote').hidden=ref!=='C';
    heights().then(at=>{
      const z=at?.(home.x,home.y);
      if(picked===home&&z!=null&&position.textContent.indexOf('≈')<0)position.textContent+=' · ≈ '+z+' '+C.height;
    });
    const group=$('buildingPhotos');group.replaceChildren();
    const near=p=>{const q=reviewed.get(p.id);return q?Math.hypot(q.x-home.x,q.y-home.y):Infinity};
    for(const [label,items] of [[C.tagged,photos.filter(p=>p.building===ref)],[C.nearby,photos.filter(p=>!p.building&&near(p)<180).sort((a,b)=>near(a)-near(b)).slice(0,4)]]){
      if(!items.length)continue;
      const title=document.createElement('h3');
      title.textContent=label;group.append(title);
      for(const p of items){
        const b=document.createElement('button'),img=new Image();
        img.src=imgUrl(p,'-s');img.alt=p.caption||C.galTitle;
        b.append(img);
        if(!p.building)b.append(num(near(p),0)+' m');
        b.onclick=()=>{building.close();show(photos.indexOf(p));openDlg(lb)};
        group.append(b);
      }
    }
    $('buildingAdd').onclick=()=>{
      building.close();
      function addPhoto(){
        $('sendBtn').click();
        $('morePhoto').open=true;
        $('upBuilding').value=ref;
      }
      // The picker reuses the expanded chart. Let it return home first.
      if(full.open){
        full.addEventListener('close',addPhoto,{once:true});
        full.close();
      }else addPhoto();
    };
    building.showModal();
  }
  $('houseDetails').onclick=houseInfo;

  const bearingText=p=>p.estimated ? tr('Om lag mot sør','Facing roughly south') : C.direction+' '+dir(p.bearing);
  function show(i,keep=false) {
    if(!keep)filters();
    if (!photos.length) return;
    cur = (i + photos.length) % photos.length;
    const p = photos[cur], img = $('lbImg');
    img.removeAttribute('srcset'); img.src = imgUrl(p, '');
    if (BAKED.has(p.id)) { img.sizes = '(max-width: 900px) 100vw, 90vw'; img.srcset = `${imgUrl(p, '-m')} 1200w, ${imgUrl(p, '')} 2000w`; }
    const place = reviewed.get(p.id), caption = p.caption || '';
    img.dataset.id = p.id;
    $('lbLocate').hidden = !place;
    img.width = p.w; img.height = p.h; img.alt = caption;
    $('lbCount').textContent=(subset.indexOf(p)+1)+' / '+subset.length;
    $('lbCap').textContent = [caption, p.year||p.uncertainYear?yearOf(p):'', p.building?C.building+' '+p.building:'', Number.isFinite(p.bearing)?bearingText(p):'', p.by ? `${C.photoBy} ${p.by}` : ''].filter(Boolean).join(' · ');
    $('lbPrev').hidden = $('lbNext').hidden = subset.length < 2;
  }
  for(const [dlg,name] of [[lb,'gallery'],[upd,'upload']]){
    new MutationObserver(()=>{if(dlg.open)metric(name)}).observe(dlg,{attributes:true,attributeFilter:['open']});
  }
  const openDlg = (d) => { try { d.showModal(); } catch { d.setAttribute('open', ''); } };
  $('galGrid').addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (b) { show(+b.dataset.i); openDlg(lb); } });
  $('lbPrev').addEventListener('click', () => advance(-1));
  $('lbNext').addEventListener('click', () => advance(1));
  $('lbClose').addEventListener('click', () => lb.close());
  lb.addEventListener('keydown', (e) => { if(e.target.tagName==='SELECT')return; if (e.key === 'ArrowLeft') advance(-1); if (e.key === 'ArrowRight') advance(1); });
  lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });

  const msg = (t, err) => { if(err)metric('uploadfail'); const m = $('upMsg'); m.textContent = t; m.classList.toggle('err', !!err); };
  upCoords.addEventListener('input',()=>{
    upCoords.removeAttribute('aria-invalid');
    if ($('upMsg').textContent===C.upErr.coords) msg('');
  });
  const resetForm = () => { form.reset(); $('morePhoto').open=false; upCoords.removeAttribute('aria-invalid'); $('upPrev').hidden = true; $('upPickLabel').textContent = C.upPick; };
  $('sendBtn').addEventListener('click', () => { resetForm(); msg(''); $('upSend').disabled = false; openDlg(upd); });
  $('upClose').addEventListener('click', () => upd.close());
  $('upFile').addEventListener('change', () => {
    const f = $('upFile').files[0]; if (!f) return;
    $('upPickLabel').textContent = f.name;
    const pv = $('upPrev'); if (pv.dataset.url) URL.revokeObjectURL(pv.dataset.url);
    pv.dataset.url = pv.src = URL.createObjectURL(f); pv.hidden = false;
  });
  async function shrink(f) {   // big phone photos are scaled down before sending (the server does it again anyway)
    if (f.size < 4e6 && /^image\/(jpeg|png|webp)$/.test(f.type)) return f;
    try {
      const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
      const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return await new Promise((res) => c.toBlob((b) => res(b || f), 'image/jpeg', 0.88));
    } catch { return f; }
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = $('upFile').files[0];
    if (!f) return msg(C.upErr.photo, true);
    const point = readCoords();
    if (upCoords.value.trim() && !point) {
      upCoords.setAttribute('aria-invalid','true');
      upCoords.focus();
      return msg(C.upErr.coords,true);
    }
    const year=$('upYear').value.trim(),bearing=$('upBearing').value,ref=$('upBuilding').value;
    if (year && (!/^\d{4}$/.test(year) || +year<1800 || +year>+dateKey(Date.now()).slice(0,4))) {
      $('morePhoto').open=true;$('upYear').focus();return msg(C.upErr.details,true);
    }
    if(bearing && !point){upCoords.focus();return msg(C.upErr.coords,true)}
    if (!$('upOk').checked) return msg(C.upErr.consent, true);
    $('upSend').disabled = true; msg(C.upSending);
    metric('submit');
    try {
      const blob = await shrink(f);
      if (blob.size > 15 * 1024 * 1024) { $('upSend').disabled = false; return msg(C.upErr.size, true); }
      const fd = new FormData();
      fd.append('photo', blob, 'photo'); fd.append('caption', $('upCaption').value); fd.append('name', $('upName').value);
      if (point) fd.append('coords', point.value);
      if(year)fd.append('year',year);
      if(bearing)fd.append('bearing',bearing);
      if(ref)fd.append('building',ref);
      fd.append('ok', '1'); fd.append('website', form.elements.website.value);
      const r = await fetch(C.api + 'upload', { method: 'POST', body: fd, mode: 'cors' });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) { metric('uploaded'); resetForm(); msg(C.upThanks); }
      else msg(C.upErr[j.error] || C.upErr.net, true);
    } catch { msg(C.upErr.net, true); }
    $('upSend').disabled = false;
  });

  const building=$('building'), traffic=$('traffic');
  for (const d of document.querySelectorAll('dialog.book')) {
    d.querySelector('.exit').onclick=()=>d.close();
    d.addEventListener('click',e=>{
      if(e.target!==d)return;
      const r=d.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
    });
  }
  function openBook(id) {
    stopPlayback();
    const dialog=$(id);
    dialog.showModal();
    dialog.querySelector('.pages').scrollTop=0;
  }
  $('islandHistory').onclick=()=>openBook('isle');
  for(const b of document.querySelectorAll('[data-privacy]'))b.onclick=()=>openBook('privacy');
  const messageForm=$('messageForm'), messageStatus=$('messageStatus'), messageBody=$('messageBody');
  let sending=false;
  for(const b of document.querySelectorAll('[data-topic]'))b.onclick=()=>{
    if(!sending){
      messageForm.reset();messageStatus.textContent='';messageForm.hidden=false;
      $('topic').value=b.dataset.topic;
      if(b.closest('#building')&&picked)messageBody.value=C.building+' '+picked.el.dataset.ref+'\n';
      if(b.closest('#lb'))messageBody.value=tr('Bilde','Photo')+' '+$('lbImg').dataset.id+'\n';
    }
    metric('feedback');
    openBook('contact');
  };
  messageForm.onsubmit=async e=>{
    e.preventDefault();
    if(sending)return;
    const data=Object.fromEntries(new FormData(messageForm));
    if(data.message.trim().length<3){
      messageStatus.textContent=tr('Skriv ei kort melding først.','Please enter a short message.');
      messageBody.focus();return;
    }
    const send=messageForm.querySelector('button');
    sending=send.disabled=true;
    messageStatus.classList.remove('err');messageStatus.textContent=C.upSending;
    try{
      const r=await fetch(C.api+'feedback',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
        body:JSON.stringify(data),signal:AbortSignal.timeout(14000)});
      if(!r.ok||!(await r.json()).ok)throw new Error(String(r.status));
      metric('sent');
      messageForm.reset();messageForm.hidden=true;
      messageStatus.textContent=tr('Takk! Meldinga er send til ivarsoy.no.','Thank you. Your message has been sent to ivarsoy.no.');
      messageStatus.focus();
    }catch(err){
      metric('sendfail');
      messageStatus.classList.add('err');
      messageStatus.textContent=err.message==='429'?tr('For mange meldingar. Prøv igjen om ein time.','Too many messages. Try again in an hour.'):
        err.message==='400'?tr('Sjekk meldinga og e-postadressa.','Check the message and email address.'):
        tr('Fekk ikkje sendt meldinga. Prøv igjen.','Couldn’t send the message. Please try again.');
    }finally{sending=send.disabled=false}
  };

  for(const el of document.querySelectorAll('.seaOpen'))el.onclick=()=>{
    waterHours();
    openBook('coast');
  };
  $('pointElevation').onclick=()=>{
    $('selectedHeight').textContent=$('pointElevation').textContent.trim()+' · '+spot.value;
    hidePoint();
    drawProfile();
    openBook('heights');
  };
  $('farm').onclick=()=>{
    $('isle').close();
    selectHome(homes.find(h=>h.el.dataset.ref==='C'),true);
    if(!full.open)map.scrollIntoView({block:'center'});
    houseInfo();
  };
  $('findPeak').onclick=()=>{
    $('heights').close();
    const point=cameraPoint(lat0+174/ky,lon0+93/kx);
    centre(point,6);displayPoint(point);
  };
  $('inspectTerrain').onclick=()=>{
    $('heights').close();
    if(!full.open)expand.click();
    measure(true);
    centre(spot,Math.max(view.s,5));
    displayPoint(spot);
  };
  function waterHours() {
    const now=Date.now(), limit=now+24*hour;
    const rows=(lastData?.of?.properties?.timeseries||[]).filter(p=>{
      const t=Date.parse(p.time);
      return t>=now-hour/2 && t<limit && p.data?.instant?.details;
    });
    const timed=t=>C.days[dayIdx(t)]+' '+hm(t);
    const turns=(tide?.ext||[]).filter(p=>p.t>=now&&p.t<limit);
    const box=$('waterHours');
    const turnLabels=turns.map(p=>`<span>${p.f==='high'?C.high:C.low} ${timed(p.t)}</span>`).join('');
    const field=(p,k)=>p.data.instant.details[k];
    function windowFor(key) {
      let min=Infinity,best=null;
      for(let i=0;i<rows.length-1;i++){
        const pair=rows.slice(i,i+2),values=pair.map(p=>field(p,key)),t=Date.parse(rows[i].time);
        if(t<now||Date.parse(rows[i+1].time)-t!==hour||!values.every(Number.isFinite))continue;
        const mean=(values[0]+values[1])/2;
        if(mean<min){min=mean;best=timed(t)+'–'+hm(t+hour)}
      }
      return best;
    }
    const wave=windowFor('sea_surface_wave_height'),current=windowFor('sea_water_speed');
    box.innerHTML=`<h3>${C.tide} · 24 ${tr('timar','hours')}</h3>
      <div class="turns">${turnLabels||C.noTide}</div>
      ${wave?'<p>'+tr('Lågast bølgjer','Lowest waves')+' · <strong>'+wave+'</strong></p>':''}
      ${current?'<p>'+tr('Svakast straum','Weakest current')+' · <strong>'+current+'</strong></p>':''}
      ${rows.length?`<table><thead><tr><th>${tr('Tid','Time')}</th><th>${C.sea} °C</th><th>${C.waves} m</th><th>${C.current} m/s</th></tr></thead><tbody>${rows.map(p=>{
        const d=p.data.instant.details;
        const flow=d.sea_water_speed>0&&d.sea_water_to_direction!=null?dir(d.sea_water_to_direction):'';
        return '<tr><td>'+C.days[dayIdx(Date.parse(p.time))]+' '+hm(Date.parse(p.time))+'</td><td>'+num(d.sea_water_temperature)+'</td><td>'+num(d.sea_surface_wave_height)+'</td><td>'+num(d.sea_water_speed,2)+' '+flow+'</td></tr>';
      }).join('')}</tbody></table>`:'<p>'+C.failed+'</p>'}`;
  }
  // Kystverket GeoJSON ends each recent track at the last reported position.
  let aisOn=true, ships=[], aisTime=0, aisAbort, aisTimer, activeShip;
  const vessels=$('vessels'), aisToggle=$('aisToggle');
  function placeShips(){
    for(const ship of ships){
      project(ship.el,ship);
      ship.el.classList.toggle('active',ship.id===activeShip);
    }
  }
  function toggleShips(on){
    if(!on)metric('hideais');
    aisOn=on;activeShip=null;
    vessels.hidden=!on;
    aisToggle.setAttribute('aria-pressed',on);
    aisToggle.textContent=on?C.hideBoats:C.showBoats;
    if(on)placeShips();
    watchFleet();
  }
  function showBoats(ship){
    metric('boats');
    activeShip=ship?.id;
    placeShips();
    openBook('traffic');
    watchFleet();
  }
  $('boatsOpen').onclick=()=>showBoats();
  aisToggle.onclick=()=>{
    toggleShips(!aisOn);
    traffic.close();
  };
  function focusShip(ship){
    metric('track');
    if(!aisOn)toggleShips(true);
    traffic.close();
    activeShip=ship.id;
    centre(ship,6);
  }
  function paintFleet(){
    ships=ships.filter(s=>Date.now()-s.at<600000);
    vessels.replaceChildren();
    const list=$('aisList'); list.replaceChildren();
    for(const ship of ships) {
      const b=ship.el=document.createElement('button');
      b.type='button';b.title=ship.name+' · '+ship.speed+' · '+hm(ship.at);
      b.setAttribute('aria-label',b.title);
      b.innerHTML=`<svg aria-hidden="true" viewBox="-12 -12 24 24" width="21" height="21" style="transform:rotate(${ship.heading||0}deg)"><path d="${ship.heading==null?'M0 -7L7 0 0 7 -7 0Z':'M0 -10L6 7 0 4 -6 7Z'}"/></svg>`;
      b.onclick=()=>showBoats(ship);
      vessels.append(b);
      const row=document.createElement('button');row.type='button';
      row.innerHTML=`<strong>${esc(ship.name)}</strong><b>${ship.speed}</b><span>${num(ship.distance/1000)} km ${dir(ship.bearing)} · ${hm(ship.at)}</span><span>${ship.heading==null?'':dir(ship.heading)} ↗</span>`;
      row.onclick=()=>focusShip(ship);
      if(ship.id===activeShip){row.className='chosen';list.prepend(row)}
      else list.append(row);
    }
    $('aisStatus').textContent=ships.length?'AIS · '+hm(aisTime)+' · '+tr('oppdaterer kvart minutt','updates every minute'):C.noBoats;
    placeShips();
  }
  async function watchFleet(){
    clearTimeout(aisTimer);
    if(document.hidden || !(aisOn || traffic.open)){
      aisAbort?.abort();return;
    }
    if(aisAbort)return;
    const now=Date.now();
    if(now-aisTime<60000) {
      paintFleet();
      aisTimer=setTimeout(watchFleet,60020-(now-aisTime));return;
    }
    if(!ships.length)$('aisStatus').textContent=C.reading;
    const controller=aisAbort=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),15000);
    try{
      const r=await fetch(C.api+'boats.json',{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
      if(!r.ok)throw Error();
      const {features}=await r.json(),next=[];
      for(const f of features){
        const pt=f.geometry?.coordinates?.at(-1),p=f.properties;
        if(!pt||!p||!Number.isFinite(pt[0])||!Number.isFinite(pt[1]))continue;
        const x=(pt[0]-lon0)*kx,y=(lat0-pt[1])*ky;
        if(x<FX||x>FX+FW||y<FY||y>FY+FH)continue;
        const at=Date.parse(String(p.date_time_utc||'').replace(/Z?$/,'Z'));
        if(!Number.isFinite(at)||now-at>600000||at>now+60000)continue;
        const heading=[p.true_heading,p.speed>0.5?p.cog:null].find(a=>Number.isFinite(a)&&a>=0&&a<360);
        const speed=Number.isFinite(p.speed)&&p.speed>=0&&p.speed<102.3?num(p.speed)+' kn':'–';
        next.push({x,y,at,heading,speed,id:p.mmsi,name:p.ship_name?.trim()||C.boat,distance:Math.hypot(x,y),bearing:Math.atan2(x,-y)*180/Math.PI});
      }
      ships=next.sort((a,b)=>a.distance-b.distance);
      aisTime=Date.now();
      paintFleet();
    }catch{
      if(!controller.signal.aborted||!document.hidden)metric('aisfail');
      paintFleet();$('aisStatus').textContent=C.failed;
    }finally{
      clearTimeout(timeout);aisAbort=null;
      if(!document.hidden&&(aisOn||traffic.open))aisTimer=setTimeout(watchFleet,60000);
    }
  }
  traffic.addEventListener('close',watchFleet);
  document.addEventListener('visibilitychange',watchFleet);

  updateMarkers();
  loadGallery();
  readHomeLink();readSpot();
  // AIS reports never change the viewport. Only choosing a boat moves the map.
  watchFleet();

  // Keep both dates aligned. The divider clips the same viewport in each.
  function initHistory() {
    const dialog = $('history'), stage = $('compare'), slider = $('split');
    const handle = stage.querySelector('.handle');
    const films = [], pointers = new Map();
    let scale = 1, x = 0, y = 0, gesture = null;
    const limit = (n, max) => Math.max(-max, Math.min(max, n));
    function split(value) {
      slider.value = value;
      const n = +slider.value;
      stage.style.setProperty('--pos', n+'%');
      $('older').hidden = n*stage.clientWidth < 7500;
      $('newer').hidden = (100-n)*stage.clientWidth < 7500;
      for (const b of dialog.querySelectorAll('[data-split]')) {
        b.setAttribute('aria-pressed', +b.dataset.split === (n > 0 && n < 100 ? 40 : n));
      }
      slider.setAttribute('aria-valuetext', selects[0].value+', '+n+'%. '+selects[1].value+', '+(100-n)+'%');
    }
    function paint() {
      x = limit(x, stage.clientWidth*(scale-1)/2);
      y = limit(y, stage.clientHeight*(scale-1)/2);
      for (const film of films) film.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
      stage.classList.toggle('enlarged',scale>1);
      $('histOut').disabled = $('histReset').disabled = scale===1;
      $('histIn').disabled = scale===5;
      $('histReset').textContent = num(scale,Number.isInteger(scale) ? 0 : 1)+'×';
    }
    // Anchor each zoom to the same point in the two photographs.
    function zoom(to, anchor = {x:0,y:0}, dest = anchor) {
      metric('magnify');
      const next = Math.max(1, Math.min(5, to));
      x = dest.x + (x - anchor.x)*next/scale;
      y = dest.y + (y - anchor.y)*next/scale;
      scale = next;
      renderLater();
    }
    function local(e) {
      const r = stage.getBoundingClientRect();
      return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2};
    }
    function pinch() {
      const [a,b] = [...pointers.values()];
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)||1};
    }
    function start(e) {
      if (e.target.closest('select,button') || e.button || pointers.size >= 2) return;
      stage.setPointerCapture(e.pointerId);
      const p = local(e);
      pointers.set(e.pointerId,p);
      if (pointers.size === 2) {
        gesture = {mode:'pinch', last:pinch()};
        return;
      }
      const line = (+slider.value/100-.5)*stage.clientWidth;
      const divide = scale===1 || Math.abs(p.x-line)<24 || handle.contains(e.target);
      gesture = {mode:divide?'divide':'pan',last:p};
      if (!divide) stage.classList.add('dragging');
      else if (!handle.contains(e.target)) split(50+p.x/stage.clientWidth*100);
    }
    function move(e) {
      if (!pointers.has(e.pointerId)) return;
      const p = local(e), {mode,last} = gesture;
      pointers.set(e.pointerId,p);
      if (mode === 'pinch') {
        const centre = pinch();
        zoom(scale*centre.d/last.d,last,centre);
        gesture.last = centre;
      } else if (mode === 'pan') {
        x += p.x-last.x; y += p.y-last.y;
        renderLater();
        gesture.last = p;
      } else if (mode === 'divide') {metric('slide');split(50+p.x/stage.clientWidth*100);}
    }
    function end(e) {
      if (!pointers.delete(e.pointerId)) return;
      // The finger left over from a pinch can pan, but never moves the divider.
      gesture = pointers.size ? {mode:'pan',last:[...pointers.values()][0]} : null;
      stage.classList.remove('dragging');
    }
    stage.addEventListener('pointerdown',start);
    stage.addEventListener('pointermove',move);
    for (const event of ['pointerup','pointercancel','lostpointercapture']) stage.addEventListener(event,end);
    stage.addEventListener('wheel', e=>{
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode===1 ? 16 : e.deltaMode===2 ? stage.clientHeight : 1);
      zoom(scale*Math.exp(-delta*.0025),local(e));
    },{passive:false});
    stage.addEventListener('dblclick',e=>{
      if (!handle.contains(e.target)) zoom(scale>=4?1:scale*2,local(e));
    });
    slider.oninput = () => {metric('slide');split(slider.value)};
    for (const b of dialog.querySelectorAll('[data-split]')) b.onclick = () => split(b.dataset.split);
    $('histIn').onclick = () => zoom(scale*1.5);
    $('histOut').onclick = () => zoom(scale/1.5);
    $('histReset').onclick = () => zoom(1);
    dialog.addEventListener('keydown',e=>{
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName==='SELECT') return;
      const pan = {ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
      if (e.key==='+' || e.key==='=') zoom(scale*1.5);
      else if (e.key==='-') zoom(scale/1.5);
      else if (e.key==='0') zoom(1);
      else if (pan && scale>1 && (e.target!==slider || e.shiftKey)) {
        x += pan[0]*60; y += pan[1]*60; paint();
      } else return;
      e.preventDefault();
    });
    new ResizeObserver(()=>{if(dialog.open){paint();split(slider.value)}}).observe(stage);
    const selects=[$('older'),$('newer')],sources=[$('source1969'),$('sourceRecent')];
    let anchor=null;
    // The viewer is cross-origin. We can time its document, not the final imagery tiles.
    const pending=new Set(), progress=$('filmProgress'), retryFilms=$('filmRetry');
    let started,slow,settle;
    function loading(){
      if(!dialog.open||!pending.size)return;
      clearTimeout(settle);clearTimeout(slow);
      started=performance.now();
      progress.hidden=false;
      retryFilms.hidden=true;
      $('filmText').textContent=tr('Hentar flyfoto','Loading aerial photos')+' · '+[...pending].map(i=>selects[i].value).join(' / ');
      slow=setTimeout(()=>{
        if(!dialog.open||!pending.size)return;
        metric('cmpwait');
        $('filmText').textContent=tr('Det tek tid å hente flyfoto.','The aerial photos are taking a while.');
        retryFilms.hidden=false;
      },12000);
    }
    function loaded(i){
      pending.delete(i);
      if(!dialog.open||!started)return;
      if(pending.size){
        $('filmText').textContent=tr('Hentar flyfoto','Loading aerial photos')+' · '+selects[[...pending][0]].value;
        return;
      }
      clearTimeout(slow);
      const ms=performance.now()-started;
      metric(ms<3000?'cmpfast':ms<=10000?'cmpmid':'cmpslow');
      started=null;
      retryFilms.hidden=true;
      $('filmText').textContent=tr('Dra skiljet for å samanlikne','Drag the divider to compare');
      settle=setTimeout(()=>{progress.hidden=true},3000);
    }
    $('filmReload').onclick=()=>{
      metric('cmpretry');
      refreshFilm(0,true);refreshFilm(1,true);
    };
    retryFilms.onclick=()=>{
      metric('cmpretry');
      for(const i of pending)refreshFilm(i,true);
      loading();
    };
    function renderLater(){
      if(renderLater.queued)return;
      renderLater.queued=requestAnimationFrame(()=>{
        renderLater.queued=0;
        if(dialog.open)paint();
      });
    }
    function refreshFilm(i,force=false) {
      const select=selects[i],option=select.selectedOptions[0];
      const url=new URL(option.dataset.url);
      if(anchor){
        // Local linear transformation to ETRS89 / UTM 33N at the chart origin.
        // Checked against Kartverket at the northern and southern buildings.
        const east=Math.round(-44697.784+.99481*anchor.x-.14885*anchor.y);
        const north=Math.round(6681858.896-.14797*anchor.x-.99981*anchor.y);
        for(const [key,val] of Object.entries({xmin:east-160,xmax:east+160,ymin:north-135,ymax:north+135}))url.searchParams.set(key,val);
      }
      sources[i].href=url.href;
      sources[i].textContent=option.dataset.title+' '+option.value+' ↗';
      dialog.querySelector(i?'[data-split="0"]':'[data-split="100"]').textContent=option.value;
      const film=films[i];
      if(film&&(force||film.firstChild?.src!==url.href)){
        const frame=document.createElement('iframe');
        frame.inert=true;frame.tabIndex=-1;
        frame.title='Norge i bilder · '+option.value;
        pending.add(i);
        frame.onload=()=>{if(frame===film.firstChild)loaded(i)};
        frame.src=url.href;
        film.replaceChildren(frame);
        loading();
      }
      for(const o of select.options)o.disabled=o.value===selects[1-i].value;
    }
    for(const select of selects){
      select.onchange=()=>{
        metric('years');metric('y'+select.value);
        refreshFilm(0);refreshFilm(1);split(slider.value);
      };
    }
    function prepare() {
      if (films.length) return;
      dialog.classList.add('ready');
      for (const target of ['past','recent']) {
        const film=document.createElement('div');
        film.className='film';films.push(film);
        $(target).append(film);
        refreshFilm(films.length-1);
      }
    }
    function open(home=null,year){
      metric('compare');
      stopPlayback();
      if(anchor!==home||year){
        scale=1;x=y=0;slider.value=40;
      }
      anchor=home;
      if(year){
        selects[0].value='1969';
        selects[1].value='2026';
        slider.value=year==='1969'?100:0;
      }
      prepare();
      refreshFilm(0);refreshFilm(1);
      dialog.inert=false;
      dialog.showModal();
      split(slider.value);paint();
      loading();
    }
    $('buildingCompare').onclick=()=>{building.close();open(picked)};
    for(const b of $('isle').querySelectorAll('[data-survey]')){
      b.onclick=()=>{$('isle').close();open(null,b.dataset.survey)};
    }
    // Start only after the chart has painted. On metered or very slow
    // connections wait for interest in the comparison instead.
    const connection = navigator.connection;
    const defer = (navigator.deviceMemory && navigator.deviceMemory<=2) || matchMedia('(max-width:700px)').matches || connection?.saveData || /2g$/.test(connection?.effectiveType);
    const warm = () => {
      if (document.hidden || films.length || defer) return;
      if ('requestIdleCallback' in window) requestIdleCallback(prepare,{timeout:1200});
      else setTimeout(prepare,500);
    };
    window.addEventListener('load',warm,{once:true});
    document.addEventListener('visibilitychange',warm);
    $('histOpen').addEventListener('pointerenter',prepare,{once:true});
    $('histOpen').addEventListener('pointerdown',prepare,{once:true,passive:true});
    $('histOpen').addEventListener('focus',prepare,{once:true});
    $('histOpen').onclick = ()=>open();
    $('histClose').onclick = () => dialog.close();
    dialog.addEventListener('click', e=>{
      const r = dialog.getBoundingClientRect();
      if (e.target === dialog && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)) dialog.close();
    });
    dialog.addEventListener('close',()=>{
      dialog.inert = true;
      if(pending.size)metric('cmpquit');
      clearTimeout(slow);clearTimeout(settle);progress.hidden=true;started=null;
      pointers.clear(); gesture = null; stage.classList.remove('dragging');
      $('histOpen').focus({preventScroll:true});
    });
    // Previously shared view links still reach the matching control on the map.
    const url = new URL(location.href), requested = url.searchParams.get('view');
    if (requested==='history' || requested==='forecast') {
      url.searchParams.delete('view');
      history.replaceState(history.state,'',url);
      if (requested==='history') open();
    }
  }
  initHistory();

  // Live mode tracks the clock. A chosen forecast time stays put until "Now".
  function tick() {
    if (selected == null) {
      const ms = Date.now();
      if (lastData) forecastAt(ms);
      else {
        $('clock').textContent = hm(ms);
        drawSky(ms);
      }
    }
    setTimeout(tick,60010 - Date.now()%60000);
  }
  tick();
  let last = null;
  const run = (force) => load(force).then(() => { last = Date.now(); });
  $('retry').addEventListener('click', async () => {
    $('retry').disabled = true;
    try { await run(true); } finally { $('retry').disabled = false; }
  });
  run(false);
  setInterval(() => { if (!document.hidden) run(true); }, FRESH);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (selected == null) drawSky(Date.now());
    if (last && Date.now()-last>FRESH) run(true);
  });
  // A layout change must not slide the time range into a new ten-minute slot.
  let rt;
  new ResizeObserver(() => {
    clearTimeout(rt);
    rt = setTimeout(()=>{
      if (lastData) renderTide(lastData.tl, lastData.tt, tide?.now ?? Date.now());
    },100);
  }).observe(plot);
})();
