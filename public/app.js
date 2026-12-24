const $=s=>document.querySelector(s);
const state={
  user:null,
  apps:[],
  serviceHealth:{},
  icons:[],
  cities:[],
  weatherData:{},
  layout:{positions:{},theme:'dark',iconStyle:'clay',wallpaper:'aurora'},
  selectedIcon:'🖥️',
  category:'All',
  z:40,
  idleTimer:null,
  lastActivity:Date.now()
};

const api=async(url,opts={})=>{const r=await fetch('/api'+url,{credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',...(opts.headers||{})},...opts});if(!r.ok){let d={};try{d=await r.json()}catch{}throw new Error(d.error||`Request failed (${r.status})`)}return r.status===204?null:r.json()};
function toast(s){const t=$('#toast');t.textContent=s;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2200)}
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

async function boot(){
  try{
    const me=await api('/me');
    if(!me.user){showLogin(me.oidcEnabled);return}
    state.user=me.user;
    $('#addGlobalAppBtn')?.classList.toggle('hidden', state.user.role!=='admin');
    $('#login').classList.add('hidden');
    $('#desktop').classList.remove('hidden');
    $('#userName').textContent=state.user.name;
    if(state.user.avatarUrl){
      $('#userMenu').innerHTML=`<img src="${esc(state.user.avatarUrl)}" alt="Profile" referrerpolicy="no-referrer">`;
      $('#userMenu').classList.add('has-photo');
    }else{
      $('#userMenu').textContent=(state.user.name||'U')[0].toUpperCase();
      $('#userMenu').classList.remove('has-photo');
    }
    $('#greeting').textContent=`Good ${new Date().getHours()<12?'morning':new Date().getHours()<18?'afternoon':'evening'}, ${state.user.name.split(' ')[0]}`;
    const [apps,layout,icons]=await Promise.all([api('/apps'),api('/layout'),api('/icons')]);
    state.apps=apps;
    state.icons=icons;
    state.layout={...state.layout,...layout};
    if (!layout.openModeDefault) state.layout.openModeDefault='window';
    state.cities=Array.isArray(layout.cities)&&layout.cities.length?layout.cities:[{name:'Current Location',isGeo:true,lat:null,lon:null},{name:'New York',lat:40.7128,lon:-74.0060},{name:'London',lat:51.5074,lon:-0.1278},{name:'Tokyo',lat:35.6762,lon:139.6503}];
    render();
    clock();
    setInterval(clock,1000);
    loadMultiCityWeather();
    loadServiceHealth();
    setInterval(loadServiceHealth, 60000);
    startInactivityProtection();
  }catch(e){showLogin(false);}
}

function startInactivityProtection(){
  const idleLimit=5*60*60*1000;
  const reset=()=>{state.lastActivity=Date.now();clearTimeout(state.idleTimer);state.idleTimer=setTimeout(async()=>{try{await api('/logout',{method:'POST'});}catch{}location.reload();},idleLimit);};
  ['pointerdown','keydown','touchstart','scroll'].forEach(event=>document.addEventListener(event,reset,{passive:true}));
  reset();
  setInterval(async()=>{if(Date.now()-state.lastActivity<idleLimit){try{await api('/session/heartbeat',{method:'POST'});}catch{location.reload();}}},4*60*1000);
}

function showLogin(oidcEnabled){
  $('#login').classList.remove('hidden');
  $('#desktop').classList.add('hidden');
  const oidcBtn = $('#oidcLogin');
  if(oidcEnabled) {
    oidcBtn.classList.remove('hidden');
  } else {
    oidcBtn.classList.add('hidden');
  }
}

$('#loginForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=new FormData(e.target);
  try{
    await api('/login',{method:'POST',body:JSON.stringify({email:f.get('email'),password:f.get('password')})});
    location.reload();
  }catch(err){
    $('#loginError').textContent=err.message;
  }
});
$('#oidcLogin').onclick=()=>location.href='/api/auth/oidc';

function render(){
  renderIcons();
  document.body.dataset.theme=state.layout.theme||'dark';
  $('#desktop').dataset.wallpaper=state.layout.wallpaper||'aurora';
}

function renderIcons(){
  const globalRoot=$('#globalIcons');
  const personalRoot=$('#personalIcons');
  if(!globalRoot || !personalRoot) return;

  globalRoot.innerHTML='';
  personalRoot.innerHTML='';

  const globals = state.apps.filter(a => a.is_global);
  const personals = state.apps.filter(a => !a.is_global);

  if (globals.length === 0) globalRoot.innerHTML = '<p class="muted">No global shortcuts configured by administrator.</p>';
  if (personals.length === 0) personalRoot.innerHTML = '<p class="muted">No personal shortcuts added yet.</p>';

  globals.forEach((a, i) => globalRoot.appendChild(createIconElement(a, i)));
  personals.forEach((a, i) => personalRoot.appendChild(createIconElement(a, i)));
}

function createIconElement(a, i){
  const el=document.createElement('div');
  el.className='desktop-icon';
  el.draggable=true;
  el.dataset.id=a.id;
  const pos=state.layout.positions?.[a.id];
  if(pos){el.style.order=pos.order??i}
  const service=state.serviceHealth[String(a.id)]||null;
  const serviceStatus=service?.status||'checking';
  const serviceLabel=service?({online:'Online',offline:'Offline',degraded:'Offline — application unhealthy',unknown:'DNS/status unavailable'}[service.status]||'Checking'):'Checking availability';
  const serviceDetail=service?.detail?` · ${service.detail}`:'';
  el.innerHTML=`<div class="icon-3d ${esc(state.layout.iconStyle||a.icon_style||'clay')}" style="--icon-color:${esc(a.color||'#7186ff')}">${a.icon?.startsWith('/uploads/')?`<img src="${esc(a.icon)}" style="width:42px;height:42px;object-fit:contain">`:esc(a.icon||'🖥️')}<span class="app-health-dot ${serviceStatus==='online'?'is-online':serviceStatus==='offline'||serviceStatus==='degraded'?'is-offline':'is-unknown'}" aria-label="${esc(serviceLabel)}"></span>${serviceStatus==='offline'||serviceStatus==='degraded'?'<span class="app-offline-stamp" aria-label="Offline">OFFLINE</span>':''}</div><div class="icon-label">${esc(a.name)}</div>`;
  el.title=serviceLabel+serviceDetail;
  el.addEventListener('click',()=>openApp(a));
  el.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',String(a.id));e.dataTransfer.effectAllowed='move';el.classList.add('dragging');});
  el.addEventListener('dragend',()=>el.classList.remove('dragging'));
  el.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='move';});
  el.addEventListener('drop',async e=>{
    e.preventDefault();const draggedId=e.dataTransfer.getData('text/plain');const dragged=document.querySelector(`.desktop-icon[data-id="${CSS.escape(draggedId)}"]`);
    if(!dragged||dragged===el||dragged.parentElement!==el.parentElement)return;
    const rect=el.getBoundingClientRect();el.parentElement.insertBefore(dragged,e.clientY>rect.top+rect.height/2?el.nextSibling:el);
    const items=[...el.parentElement.querySelectorAll('.desktop-icon')];items.forEach((node,index)=>{node.style.order=index;state.layout.positions[node.dataset.id]={order:index};});
    try{await api('/layout',{method:'PUT',body:JSON.stringify(state.layout)});toast('Desktop layout saved');}catch{toast('Could not save desktop layout');}
  });
  el.addEventListener('contextmenu',e=>{e.preventDefault();context(e.clientX,e.clientY,a)});
  return el;
}

/* Multi-City Weather Engine */
async function loadMultiCityWeather() {
  const grid = $('#multiCityWeatherGrid');
  if(!grid) return;
  grid.innerHTML = '';

  for (let idx = 0; idx < state.cities.length; idx++) {
    const city = state.cities[idx];
    const card = document.createElement('div');
    card.className = 'weather-card';
    card.id = `weather-card-${idx}`;
    card.dataset.city = city.name;
    card.innerHTML = `
      <div class="weather-card-top">
        <span class="city-name">${esc(city.name)}</span>
        ${city.isGeo ? '<span class="badge weather-badge">GPS</span>' : `<button class="weather-remove" onclick="removeCity(${idx})">✕</button>`}
      </div>
      <div class="weather-temp">--°C</div>
      <div class="weather-desc">Fetching weather...</div>
      <div class="city-clock" data-city-clock>Local time: --</div>
      <div class="weather-sub-details">Humidity: --% | Wind: -- km/h</div>
    `;
    grid.appendChild(card);

    if (city.isGeo) {
      fetchGeoWeather(card);
    } else {
      fetchCityWeather(city.lat, city.lon, card);
    }
  }
}

async function fetchCityWeather(lat, lon, cardEl) {
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`);
    if(!r.ok) throw new Error('API Error');
    const data = await r.json();
    const c = data.current;
    const timezone = data.timezone || 'UTC';
    const city = state.cities.find(x => x.name === cardEl.dataset.city);
    if (city && !city.timezone) { city.timezone = timezone; persistCities(); }
    const labels = {0:'Clear sky',1:'Mostly clear',2:'Partly cloudy',3:'Overcast',45:'Fog',51:'Drizzle',61:'Rain',71:'Snow',95:'Thunderstorm'};

    cardEl.querySelector('.weather-temp').textContent = `${Math.round(c.temperature_2m)}°C`;
    cardEl.querySelector('.weather-desc').textContent = labels[c.weather_code] || 'Clear';
    cardEl.querySelector('.weather-sub-details').textContent = `Humidity: ${c.relative_humidity_2m}% | Wind: ${Math.round(c.wind_speed_10m)} km/h`;
    renderCityTime(cardEl, city?.timezone || timezone);
  } catch(e) {
    cardEl.querySelector('.weather-temp').textContent = '--';
    cardEl.querySelector('.weather-desc').textContent = 'Unavailable';
  }
}

async function fetchGeoWeather(cardEl) {
  const getWeather = async (lat, lon, place) => {
    cardEl.querySelector('.city-name').textContent = place;
    await fetchCityWeather(lat, lon, cardEl);
  };

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      async pos => {
        const { latitude, longitude } = pos.coords;
        let place = 'Current Location';
        try {
          const rev = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`);
          if (rev.ok) {
            const p = await rev.json();
            place = p.city || p.locality || 'Current Location';
          }
        } catch{}
        await getWeather(latitude, longitude, place);
      },
      async () => {
        try {
          const r = await fetch('https://ipapi.co/json/');
          const d = await r.json();
          await getWeather(d.latitude, d.longitude, d.city || 'Local Area');
        } catch(e) {
          cardEl.querySelector('.weather-desc').textContent = 'Location disabled';
        }
      }
    );
  }
}

function removeCity(index) {
  state.cities.splice(index, 1);
  persistCities();
  loadMultiCityWeather();
}

const MAJOR_CITIES = [
  { name: 'New York', lat: 40.7128, lon: -74.0060 },
  { name: 'Los Angeles', lat: 34.0522, lon: -118.2437 },
  { name: 'Chicago', lat: 41.8781, lon: -87.6298 },
  { name: 'Houston', lat: 29.7604, lon: -95.3698 },
  { name: 'Phoenix', lat: 33.4484, lon: -112.0740 },
  { name: 'San Francisco', lat: 37.7749, lon: -122.4194 },
  { name: 'Seattle', lat: 47.6062, lon: -122.3321 },
  { name: 'Miami', lat: 25.7617, lon: -80.1918 },
  { name: 'Boston', lat: 42.3601, lon: -71.0589 },
  { name: 'Denver', lat: 39.7392, lon: -104.9903 },
  { name: 'Toronto', lat: 43.6532, lon: -79.3832 },
  { name: 'Vancouver', lat: 49.2827, lon: -123.1207 },
  { name: 'Mexico City', lat: 19.4326, lon: -99.1332 },
  { name: 'São Paulo', lat: -23.5505, lon: -46.6333 },
  { name: 'Buenos Aires', lat: -34.6037, lon: -58.3816 },
  { name: 'London', lat: 51.5074, lon: -0.1278 },
  { name: 'Paris', lat: 48.8566, lon: 2.3522 },
  { name: 'Berlin', lat: 52.5200, lon: 13.4050 },
  { name: 'Madrid', lat: 40.4168, lon: -3.7038 },
  { name: 'Rome', lat: 41.9028, lon: 12.4964 },
  { name: 'Amsterdam', lat: 52.3676, lon: 4.9041 },
  { name: 'Zurich', lat: 47.3769, lon: 8.5417 },
  { name: 'Stockholm', lat: 59.3293, lon: 18.0686 },
  { name: 'Istanbul', lat: 41.0082, lon: 28.9784 },
  { name: 'Dubai', lat: 25.2048, lon: 55.2708 },
  { name: 'Singapore', lat: 1.3521, lon: 103.8198 },
  { name: 'Tokyo', lat: 35.6762, lon: 139.6503 },
  { name: 'Seoul', lat: 37.5665, lon: 126.9780 },
  { name: 'Hong Kong', lat: 22.3193, lon: 114.1694 },
  { name: 'Shanghai', lat: 31.2304, lon: 121.4737 },
  { name: 'Bangkok', lat: 13.7563, lon: 100.5018 },
  { name: 'Mumbai', lat: 19.0760, lon: 72.8777 },
  { name: 'New Delhi', lat: 28.6139, lon: 77.2090 },
  { name: 'Sydney', lat: -33.8688, lon: 151.2093 },
  { name: 'Melbourne', lat: -37.8136, lon: 144.9631 },
  { name: 'Auckland', lat: -36.8485, lon: 174.7633 },
  { name: 'Cairo', lat: 30.0444, lon: 31.2357 },
  { name: 'Johannesburg', lat: -26.2041, lon: 28.0473 }
];

$('#addCityBtn')?.addEventListener('click', () => {
  const optionsHtml = MAJOR_CITIES.map((c, idx) =>
    `<option value="${idx}">${esc(c.name)} (${c.lat.toFixed(2)}, ${c.lon.toFixed(2)})</option>`
  ).join('');

  modal(`
    <div class="modal-head">
      <div><h2>Add Weather City</h2><p>Pick a major city to auto-populate coordinates, or type a custom city and coordinates.</p></div>
      <button class="close-btn" data-close>×</button>
    </div>
    <form id="cityForm">
      <div class="field">
        <label>Major Cities Preset</label>
        <select id="majorCitySelect">
          <option value="">-- Select a major city (auto-fills coordinates) --</option>
          ${optionsHtml}
        </select>
      </div>
      <div class="field"><label>City Name</label><input id="cityNameInput" name="name" placeholder="e.g. Paris" required></div>
      <div class="field"><label>Timezone (IANA, optional)</label><input id="cityTimezoneInput" name="timezone" placeholder="Auto-detected from coordinates (e.g. Asia/Manila)"></div>
      <div class="form-grid">
        <div class="field"><label>Latitude</label><input id="cityLatInput" name="lat" type="number" step="any" placeholder="48.8566" required></div>
        <div class="field"><label>Longitude</label><input id="cityLonInput" name="lon" type="number" step="any" placeholder="2.3522" required></div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
        <button type="button" class="secondary" data-close>Cancel</button>
        <button class="primary">Add City</button>
      </div>
    </form>
  `);

  const presetSelect = $('#majorCitySelect');
  const nameInput = $('#cityNameInput');
  const latInput = $('#cityLatInput');
  const lonInput = $('#cityLonInput');

  presetSelect?.addEventListener('change', () => {
    const idx = Number(presetSelect.value);
    if (Number.isInteger(idx) && presetSelect.value !== '' && MAJOR_CITIES[idx]) {
      const chosen = MAJOR_CITIES[idx];
      if (nameInput) nameInput.value = chosen.name;
      if (latInput) latInput.value = String(chosen.lat);
      if (lonInput) lonInput.value = String(chosen.lon);
    }
  });

  $('#cityForm').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    state.cities.push({
      name: String(f.get('name')).trim(),
      lat: parseFloat(f.get('lat')),
      lon: parseFloat(f.get('lon')),
      timezone: String(f.get('timezone')||'').trim() || null
    });
    persistCities();
    closeModal();
    loadMultiCityWeather();
    toast('City added to weather radar');
  };
});

function renderCityTime(card, timezone){const node=card?.querySelector('[data-city-clock]');if(!node)return;try{node.textContent=`${new Intl.DateTimeFormat([],{timeZone:timezone,weekday:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(new Date())} · ${timezone}`;}catch{node.textContent='Timezone unavailable';}}
function refreshCityClocks(){document.querySelectorAll('.weather-card').forEach(card=>{const city=state.cities.find(c=>c.name===card.dataset.city);if(city?.timezone)renderCityTime(card,city.timezone);});}
async function persistCities(){if(!state.user)return;state.layout.cities=state.cities;try{await api('/layout',{method:'PUT',body:JSON.stringify(state.layout)});}catch(e){toast('Could not save city settings');}}
function clock(){refreshCityClocks();}

function repaintServiceIndicators(){
  document.querySelectorAll('.desktop-icon').forEach(el=>{
    const a=state.apps.find(item=>String(item.id)===String(el.dataset.id));
    if(!a)return;
    const service=state.serviceHealth[String(a.id)];
    const status=service?.status||'checking';
    const icon=el.querySelector('.icon-3d');
    if(!icon)return;
    icon.querySelector('.app-offline-stamp')?.remove();
    const dot=icon.querySelector('.app-health-dot');
    if(dot){dot.className=`app-health-dot ${status==='online'?'is-online':status==='offline'||status==='degraded'?'is-offline':'is-unknown'}`;dot.setAttribute('aria-label',status==='online'?'Online':status==='offline'||status==='degraded'?'Offline':'Not configured or checking');}
    if(status==='offline'||status==='degraded'){
      const stamp=document.createElement('span');stamp.className='app-offline-stamp';stamp.textContent='OFFLINE';stamp.setAttribute('aria-label','Offline');icon.appendChild(stamp);
    }
    el.title=(service?({online:'Online',offline:'Offline',degraded:'Offline — application unhealthy',unknown:'DNS/status unavailable'}[status]||'Checking'):'Checking availability')+(service?.detail?` · ${service.detail}`:'');
  });
}

async function loadServiceHealth(){
  if(!state.user) return;
  try{
    const data=await api('/monitor/apps');
    state.serviceHealth=Object.fromEntries((data.services||[]).map(s=>[String(s.id),s]));
    repaintServiceIndicators();
  }catch(e){ /* Keep the last known status during temporary dashboard API failures. */ }
}

function openApp(a){
  // Called directly from a user gesture so browsers allow the new window.
  // Open the shortcut's configured destination; do not route through an iframe/gateway.
  const opened=window.open(a.url,'_blank','noopener,noreferrer');
  if(!opened) toast('Your browser blocked the new window. Allow pop-ups for this dashboard and try again.');
}

function context(x,y,a){
  const m=$('#contextMenu');
  const canManage=a.is_global ? state.user.role==='admin' : Number(a.user_id)===Number(state.user.id);
  m.innerHTML=`<button data-open>↗ Open ${esc(a.name)}</button><button data-copy>⧉ Copy URL</button>${canManage?'<button data-edit>✎ Edit shortcut</button><button data-delete>⌫ Remove shortcut</button>':''}`;
  m.style.left=Math.min(x,innerWidth-190)+'px';
  m.style.top=Math.min(y,innerHeight-160)+'px';
  m.classList.remove('hidden');
  m.querySelector('[data-open]').onclick=()=>{openApp(a);m.classList.add('hidden')};
  m.querySelector('[data-copy]').onclick=()=>{navigator.clipboard?.writeText(a.url);toast('URL copied');m.classList.add('hidden')};
  m.querySelector('[data-edit]')?.addEventListener('click',()=>{m.classList.add('hidden');appModal(a,a.is_global?'global':'personal')});
  m.querySelector('[data-delete]')?.addEventListener('click',async()=>{if(confirm(`Remove ${a.name}?`)){try{await api('/apps/'+a.id,{method:'DELETE'});state.apps=state.apps.filter(x=>x.id!==a.id);renderIcons();toast('Shortcut removed')}catch(err){toast(err.message)}}m.classList.add('hidden')})
}

document.addEventListener('click',e=>{if(!e.target.closest('#contextMenu'))$('#contextMenu').classList.add('hidden')});

function modal(html){$('#modalRoot').innerHTML=`<div class="modal-backdrop"><div class="modal">${html}</div></div>`;$('#modalRoot').querySelector('.modal-backdrop').addEventListener('click',e=>{if(e.target.classList.contains('modal-backdrop'))closeModal()});$('#modalRoot').querySelectorAll('[data-close]').forEach(b=>b.onclick=closeModal)}
function closeModal(){$('#modalRoot').innerHTML=''}

function appModal(existing=null,scope='personal'){
  const targetScope=existing?(existing.is_global?'global':'personal'):scope;
  state.selectedIcon=existing?.icon||'🖥️';
  modal(`
    <div class="modal-head">
      <div><h2>${existing?'Edit shortcut':'Add application shortcut'}</h2><p>${targetScope==='global'?'Global shortcuts are shared across all users.':'Personal shortcuts are visible only on your dashboard.'}</p></div>
      <button class="close-btn" data-close>×</button>
    </div>
    <form id="appForm">
      <div class="form-grid">
        <div class="field"><label>Application name</label><input name="name" required value="${esc(existing?.name||'')}"></div>
        <div class="field"><label>Category</label><input name="category" value="${esc(existing?.category||(targetScope==='personal'?'Personal Shortcuts':'Global Shortcuts'))}"></div>
        <div class="field" style="grid-column:1/-1"><label>Application URL</label><input name="url" type="url" required value="${esc(existing?.url||'')}"></div>
        <div class="field" style="grid-column:1/-1">
          <label>Choose Icon</label>
          <div style="display:flex;gap:8px">
            <button type="button" class="secondary" id="openIconPicker">Choose icon (${esc(existing?.icon||state.selectedIcon)})</button>
            <input name="icon" id="iconInput" value="${esc(existing?.icon||state.selectedIcon)}" style="width:80px;text-align:center">
          </div><div id="iconPickerInline" class="icon-picker hidden" aria-label="Choose shortcut icon"></div><div id="iconPickerActions" class="icon-picker-actions hidden"><span>Icon selected</span><button type="button" class="primary tiny-btn" id="iconPickerDone">OK</button></div><div style="font-size:10px;color:#9ca8c4;margin-top:5px">Select an icon, then press OK to confirm.</div>
        </div>
        <div class="field"><label>Color</label><input name="color" type="color" value="${esc(existing?.color||'#7186ff')}" style="height:39px;padding:4px"></div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:18px">
        <button type="button" class="secondary" data-close>Cancel</button>
        <button class="primary">Save shortcut</button>
      </div>
    </form>
  `);

  $('#openIconPicker').onclick = () => renderIconLibraryInline();

  $('#appForm').onsubmit=async e=>{
    e.preventDefault();
    const f=new FormData(e.target);
    const data=Object.fromEntries(f.entries());
    data.scope=targetScope;
    try{
      if(existing){
        const a=await api('/apps/'+existing.id,{method:'PUT',body:JSON.stringify(data)});
        state.apps=state.apps.map(x=>x.id===a.id?a:x);
        renderIcons();loadServiceHealth();closeModal();toast('Shortcut updated');
      }else{
        const a=await api('/apps',{method:'POST',body:JSON.stringify(data)});
        state.apps.push(a);
        renderIcons();loadServiceHealth();closeModal();toast('Application added');
      }
    }catch(err){toast(err.message)}
  };
}

async function renderIconLibraryInline() {
  if(!state.icons.length) state.icons = await api('/icons');
  const grid=$('#iconPickerInline'); if(!grid) return;
  grid.innerHTML=state.icons.map(i=>`<button type="button" class="icon-choice" data-icon-value="${esc(i.emoji)}" title="${esc(i.name)}"><span class="icon-choice-tile" style="--icon-color:${esc(i.color)}">${esc(i.emoji)}</span><small>${esc(i.name)}</small></button>`).join('');
  grid.classList.toggle('hidden');
  const actions=$('#iconPickerActions'); if(actions) actions.classList.toggle('hidden',grid.classList.contains('hidden'));
  $('#iconPickerDone')?.addEventListener('click',()=>{grid.classList.add('hidden');actions?.classList.add('hidden');});
  grid.querySelectorAll('[data-icon-value]').forEach(b=>b.addEventListener('click',()=>{
    const value=b.dataset.iconValue; state.selectedIcon=value;
    const input=$('#iconInput'); if(input) input.value=value;
    const trigger=$('#openIconPicker'); if(trigger) trigger.textContent=`Choose icon (${value})`;
    grid.querySelectorAll('.icon-choice').forEach(x=>x.classList.toggle('selected',x===b));
  }));
}

$('#addAppBtn').onclick=()=>appModal(null,'personal');
$('#addGlobalAppBtn').onclick=()=>{if(state.user?.role==='admin')appModal(null,'global');};
$('#searchBtn').onclick=searchModal;
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();searchModal();}if(e.key==='Escape'){$('#contextMenu').classList.add('hidden');}});
function accountModal(){modal(`<div class="modal-head"><div><h2>Account</h2><p>Signed in as ${esc(state.user.email)} · ${esc(state.user.role)}</p></div><button class="close-btn" data-close>×</button></div><div class="account-actions"><button class="secondary" id="accountSettings">Dashboard settings</button>${state.user.role==='admin'?'<button class="secondary" id="manageUsers">Manage users</button>':''}<button class="primary" id="logoutBtn">Log out</button></div>`);$('#accountSettings').onclick=()=>settingsModal();$('#manageUsers')?.addEventListener('click',usersModal);$('#logoutBtn').onclick=async()=>{try{await api('/logout',{method:'POST'});location.replace('/');}catch(e){toast(e.message)}};}
function settingsModal(){
  modal(`<div class="modal-head"><div><h2>Dashboard settings</h2><p>Your personal workspace preferences. Administrator-managed global shortcuts remain shared.</p></div><button class="close-btn" data-close>×</button></div>
    <div class="field"><label>Icon appearance</label><select id="iconAppearance"><option value="clay" ${(state.layout.iconStyle||'clay')==='clay'?'selected':''}>3D Clay</option><option value="glass" ${state.layout.iconStyle==='glass'?'selected':''}>Glass</option><option value="flat" ${state.layout.iconStyle==='flat'?'selected':''}>Flat</option></select></div>
    <div class="account-actions"><button class="secondary" id="settingsAddShortcut">＋ Add personal shortcut</button><button class="primary" id="saveWorkspaceSettings">Save preferences</button><button class="secondary" id="settingsLogout">Log out</button></div>`);
  $('#settingsAddShortcut').onclick=()=>appModal(null,'personal');
  $('#saveWorkspaceSettings').onclick=async()=>{state.layout.openModeDefault='workspace';state.layout.iconStyle=$('#iconAppearance').value;try{await api('/layout',{method:'PUT',body:JSON.stringify(state.layout)});renderIcons();closeModal();toast('Workspace preferences saved');}catch(e){toast(e.message)}};
  $('#settingsLogout').onclick=async()=>{try{await api('/logout',{method:'POST'});location.replace('/');}catch(e){toast(e.message)}};
}
async function usersModal(){try{const users=await api('/users');modal(`<div class="modal-head"><div><h2>User management</h2><p>Create accounts and grant or remove administrator access.</p></div><button class="close-btn" data-close>×</button></div><form id="newUserForm" class="user-create"><div class="form-grid"><div class="field"><label>Name</label><input name="name" required></div><div class="field"><label>Email</label><input name="email" type="email" required></div><div class="field"><label>Temporary password</label><input name="password" type="password" minlength="8" required></div><div class="field"><label>Role</label><select name="role"><option value="user">User</option><option value="admin">Administrator</option></select></div></div><button class="primary">Create account</button></form><h3>Existing accounts</h3><div id="usersList">${users.map(u=>`<div class="admin-row"><div><strong>${esc(u.display_name)}</strong><br><span class="muted">${esc(u.email)}</span></div><div class="user-controls"><select data-role="${u.id}"><option value="user" ${u.role==='user'?'selected':''}>User</option><option value="admin" ${u.role==='admin'?'selected':''}>Admin</option></select><label><input type="checkbox" data-active="${u.id}" ${u.active?'checked':''}> Active</label><button class="secondary tiny-btn" data-save-user="${u.id}">Save</button></div></div>`).join('')}</div>`);$('#newUserForm').onsubmit=async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));try{await api('/users',{method:'POST',body:JSON.stringify(data)});toast('Account created');usersModal();}catch(err){toast(err.message)}};document.querySelectorAll('[data-save-user]').forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.saveUser,role=document.querySelector(`[data-role="${id}"]`).value,active=document.querySelector(`[data-active="${id}"]`).checked;try{await api('/users/'+id,{method:'PUT',body:JSON.stringify({role,active})});toast('User updated');usersModal();}catch(err){toast(err.message)}});}catch(e){toast(e.message)}}
function searchModal(){modal(`<div class="modal-head"><div><h2>Search shortcuts</h2><p>Find an application in your workspace.</p></div><button class="close-btn" data-close>×</button></div><div class="field"><input id="shortcutSearch" placeholder="Search by application name or category"></div><div id="searchResults" class="search-results"></div>`);const input=$('#shortcutSearch'),results=$('#searchResults');const draw=()=>{const q=input.value.toLowerCase(),matches=state.apps.filter(a=>(a.name+' '+a.category).toLowerCase().includes(q));results.innerHTML=matches.map(a=>`<button class="search-result" data-open-app="${a.id}">${esc(a.icon)} ${esc(a.name)} <small>${esc(a.category)}</small></button>`).join('')||'<p class="muted">No matching shortcuts.</p>';results.querySelectorAll('[data-open-app]').forEach(b=>b.onclick=()=>{const a=state.apps.find(x=>String(x.id)===b.dataset.openApp);closeModal();if(a)openApp(a);});};input.addEventListener('input',draw);draw();input.focus();}
$('#userMenu').addEventListener('click',accountModal);
boot();
