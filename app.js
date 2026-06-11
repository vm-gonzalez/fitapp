/* =====================================================================
   SISTEMA — Solo Leveling Workout PWA  (v2)
   · Tope de 100 por estadística
   · Crecimiento realista (retornos decrecientes + sobrecarga progresiva)
   · Registro de peso por ejercicio con detección de récords
   · Sonidos sintetizados (Web Audio, sin archivos externos)
   · Quest de ascenso: "Monarca de la Trinidad de Hierro"
===================================================================== */

/* ---------- almacenamiento (con fallback en memoria) ---------- */
const Store = (() => {
  let mem = {}, ok = false;
  try { localStorage.setItem('__t','1'); localStorage.removeItem('__t'); ok = true; } catch(e){}
  return {
    get:(k)=>{ try{ return ok? localStorage.getItem(k): (k in mem? mem[k]: null);}catch(e){return mem[k]??null;} },
    set:(k,v)=>{ try{ ok? localStorage.setItem(k,v): mem[k]=v; }catch(e){ mem[k]=v; } },
    del:(k)=>{ try{ ok? localStorage.removeItem(k): delete mem[k]; }catch(e){ delete mem[k]; } }
  };
})();
const KEY = 'sl_save_v2';
const clamp = (n,a,b)=>Math.max(a,Math.min(b,n));
const round = Math.round;
const $ = (s,el=document)=>el.querySelector(s);
const today = ()=> new Date().toISOString().slice(0,10);
let S = null;

function defaults(s){
  s.logs ||= {};                                   // peso por ejercicio
  s.settings ||= {sound:true};
  s.ascend ||= {unlocked:false, stage:0, done:false};
  if(s.class === undefined) s.class = null;        // clase elegida (nivel 10)
  if(!s.initial) s.initial = {...s.stats};
  const cap = (s.ascend && s.ascend.done) ? 200 : 100;
  ['STR','AGI','VIT','INT'].forEach(k=> s.stats[k]=clamp(s.stats[k],0,cap));
  // si ya pasó el nivel 10 y nunca eligió clase, queda pendiente de elegir
  s.classPending = (s.level>=10 && !s.class);
  refreshAscend(s);
  return s;
}
function load(){
  const raw = Store.get(KEY);
  if(raw){ try{ S = defaults(JSON.parse(raw)); }catch(e){ S=null; } }
}
function save(){ Store.set(KEY, JSON.stringify(S)); }

/* =====================================================================
   SONIDO — sintetizado con Web Audio (funciona offline, sin archivos)
===================================================================== */
const Sound = { on:true, ctx:null };
function ac(){
  if(!Sound.ctx){ try{ Sound.ctx = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} }
  if(Sound.ctx && Sound.ctx.state==='suspended') Sound.ctx.resume();
  return Sound.ctx;
}
function note(freq, t0, dur, type='sine', vol=0.18){
  const c = ac(); if(!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type=type; o.frequency.value=freq;
  o.connect(g); g.connect(c.destination);
  const t = c.currentTime + t0;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t+0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
  o.start(t); o.stop(t+dur+0.02);
}
const SFX = {
  blip:   ()=>{ note(660,0,0.06,'square',0.07); },
  tab:    ()=>{ note(520,0,0.05,'triangle',0.06); },
  confirm:()=>{ note(523,0,0.10,'sine',0.16); note(784,0.07,0.14,'sine',0.16); },
  complete:()=>{ [440,554,659,880].forEach((f,i)=>note(f,i*0.07,0.18,'sine',0.16)); },
  pr:     ()=>{ note(1175,0,0.10,'triangle',0.18); note(1568,0.08,0.18,'triangle',0.16); },
  levelup:()=>{ [523,659,784,1047].forEach((f,i)=>note(f,i*0.075,0.22,'sine',0.17)); note(1568,0.34,0.4,'sine',0.12); },
  rankup: ()=>{ [392,523,659].forEach(f=>note(f,0,0.9,'sawtooth',0.06));
               [659,880,1047,1319].forEach((f,i)=>note(f,0.12+i*0.10,0.5,'triangle',0.16));
               note(1760,0.62,0.7,'sine',0.13); },
  ascend: ()=>{ [261,329,392].forEach(f=>note(f,0,1.3,'sawtooth',0.07));
               [523,659,784,1047].forEach((f,i)=>note(f,0.25+i*0.12,0.6,'sine',0.16));
               note(1568,0.95,1.0,'sine',0.12); }
};
function sfx(n){ if(Sound.on && SFX[n]) try{ SFX[n](); }catch(e){} }

/* =====================================================================
   1) ESTADÍSTICAS, NIVEL Y RANGO INICIALES
   La FORMA (qué stat predomina) sale de la fisiología (IMC, grasa
   Deurenberg, masa magra, descanso, edad). La MAGNITUD (cuán altas, y
   por tanto el rango) sale de la EXPERIENCIA previa y la FRECUENCIA.
===================================================================== */
function calcStats(p){
  const hM = p.height/100, bmi = p.weight/(hM*hM);
  const sexF = p.sex==='m'?1 : p.sex==='f'?0 : 0.5;
  let bf = clamp(1.20*bmi + 0.23*p.age - 10.8*sexF - 5.4, 5, 50);
  const lean = p.weight*(1-bf/100);
  // forma fisiológica
  const rawSTR = lean*0.72;
  const rawVIT = clamp(100-Math.abs(bmi-22)*6,20,100)*0.40 + clamp(p.sleep/8*100,30,110)*0.22;
  const rawAGI = clamp(110-Math.abs(bmi-21)*5 - p.age*0.6, 20, 110)*0.50;
  const rawINT = 22 + p.sleep*2.2 + ((p.goal==='strength'||p.goal==='recomp')?6:0);
  // magnitud por experiencia (principiante/intermedio/avanzado) y días/semana
  const expF = [0.50,1.00,1.50][p.exp];
  const dayF = 0.85 + (p.days-3)*0.07;
  const mag  = expF*dayF;
  const f = (x)=> clamp(round(x*mag), 8, 82);
  return { STR:f(rawSTR), AGI:f(rawAGI), VIT:f(rawVIT), INT:f(rawINT),
           bmi:+bmi.toFixed(1), bf:round(bf), lean:round(lean) };
}
// nivel inicial según experiencia previa y frecuencia.
// Principiante arranca bajo; intermedio ya viene con recorrido; avanzado parte como veterano.
function startLevel(p){
  const base = [1,10,20][p.exp];
  const dayB = (p.days-3) * [1,2,3][p.exp];
  return clamp(base + dayB, 1, 40);
}

// tope de estadísticas: 100 normal, 200 tras ascender a Monarca
function statCap(){ return (S && S.ascend && S.ascend.done) ? 200 : 100; }
const sv = (k)=> Math.min(statCap(), Math.round(S.stats[k]));   // valor mostrado
function classOf(st){
  if(S && S.class) return S.class.name;                   // clase elegida
  const e=[['STR','Berserker'],['VIT','Guardián'],['AGI','Asesino'],['INT','Estratega']];
  e.sort((a,b)=> st[b[0]]-st[a[0]]); return e[0][1];
}

/* =====================================================================
   CLASES — se eligen al alcanzar el nivel 10.
   Las opciones dependen del OBJETIVO elegido al inicio. Cada clase da
   un pequeño impulso inmediato a sus stats foco y un +15% permanente a
   las ganancias futuras en esos stats.
===================================================================== */
const CLASS_GAIN_MULT = 1.15;
const CLASSES = {
  muscle: [
    {id:'coloso',    name:'Coloso de Acero',       focus:['STR','VIT'], desc:'Masa y dureza. Empuje pesado y estructura resistente.'},
    {id:'berserker', name:'Berserker Sombrío',     focus:['STR','AGI'], desc:'Potencia explosiva: fuerza con velocidad de ejecución.'},
    {id:'titan',     name:'Titán Rúnico',          focus:['STR','INT'], desc:'Hipertrofia inteligente: volumen guiado por técnica.'}
  ],
  fat: [
    {id:'cazador',   name:'Cazador Ágil',          focus:['AGI','VIT'], desc:'Acondicionamiento: quema y resistencia cardiovascular.'},
    {id:'asesino',   name:'Asesino de las Sombras',focus:['AGI','INT'], desc:'Definición y movilidad extrema con estrategia.'},
    {id:'fenix',     name:'Fénix Ardiente',        focus:['VIT','AGI'], desc:'Recomposición: déficit sostenible y energía constante.'}
  ],
  strength: [
    {id:'monarca_f', name:'Monarca de la Fuerza',  focus:['STR'],       desc:'Fuerza máxima: cargas altas, repeticiones bajas.'},
    {id:'rompe',     name:'Rompecadenas',          focus:['STR','VIT'], desc:'Powerlifter: fuerza con base sólida y recuperación.'},
    {id:'guerrero',  name:'Guerrero Rúnico',       focus:['STR','INT'], desc:'Fuerza técnica: progresión calculada y precisa.'}
  ],
  recomp: [
    {id:'estratega', name:'Estratega Templado',    focus:['INT','VIT'], desc:'Equilibrio total: recomposición guiada por datos.'},
    {id:'guardian',  name:'Guardián Equilibrado',  focus:['VIT','STR'], desc:'Base robusta: músculo y salud a la par.'},
    {id:'tejedor',   name:'Tejedor de Runas',      focus:['INT','AGI'], desc:'Adaptación: flexibilidad metabólica y técnica.'}
  ]
};
function classOptions(){ return CLASSES[S.profile.goal] || CLASSES.muscle; }
function chooseClass(opt){
  S.class = {id:opt.id, name:opt.name, focus:opt.focus};
  opt.focus.forEach(k=> S.stats[k] = clamp(S.stats[k]+3, 0, 100));  // impulso de despertar de clase
  S.classPending = false; refreshAscend(S); save();
}
const RANKS=[{r:'E',min:0},{r:'D',min:120},{r:'C',min:180},{r:'B',min:240},
  {r:'A',min:300},{r:'S',min:360},{r:'★',min:400}];
function rankOf(){
  if(S.ascend && S.ascend.done) return '♔';
  const t=sv('STR')+sv('AGI')+sv('VIT')+sv('INT'); let r='E';
  RANKS.forEach(x=>{ if(t>=x.min) r=x.r; }); return r;
}

/* =====================================================================
   2) NUTRICIÓN
===================================================================== */
function calcNutrition(p){
  let bmr = 10*p.weight + 6.25*p.height - 5*p.age + (p.sex==='m'?5 : p.sex==='f'?-161 : -78);
  const act = p.days<=3?1.45 : p.days===4?1.55 : p.days===5?1.65 : 1.725;
  const tdee = bmr*act, adj = {muscle:1.10,fat:0.82,strength:1.05,recomp:1.0}[p.goal];
  const kcal = round(tdee*adj/10)*10;
  const protein = round(p.weight*2.0), fat = round(p.weight*0.9);
  const carbs = clamp(round((kcal - protein*4 - fat*9)/4),0,9999);
  return {bmr:round(bmr), tdee:round(tdee), kcal, protein, fat, carbs};
}

/* =====================================================================
   3) PLAN PPL  (gain = peso de importancia por stat: 1.0 primario … 0.4)
===================================================================== */
const ROUTINES = {
  Push:{ name:'PUSH — Empuje', focus:'Pecho · Hombro · Tríceps', gain:{STR:1.0,VIT:0.5,INT:0.4},
    ex:[ ['Press de banca','4 × 6-10'],['Press militar','3 × 8-12'],
         ['Press inclinado mancuerna','3 × 8-12'],['Elevaciones laterales','3 × 12-15'],
         ['Fondos / Extensión tríceps','3 × 10-12'] ] },
  Pull:{ name:'PULL — Tracción', focus:'Espalda · Bíceps', gain:{STR:0.8,AGI:0.6,INT:0.4},
    ex:[ ['Dominadas / Jalón al pecho','4 × 6-10'],['Remo con barra','4 × 8-12'],
         ['Remo con mancuerna','3 × 10-12'],['Face pull','3 × 15'],
         ['Curl de bíceps','3 × 10-12'] ] },
  Legs:{ name:'LEGS — Piernas', focus:'Cuádriceps · Femoral · Glúteo', gain:{VIT:0.9,STR:0.8,AGI:0.5},
    ex:[ ['Sentadilla','4 × 6-10'],['Peso muerto rumano','3 × 8-12'],
         ['Prensa / Zancadas','3 × 10-12'],['Curl femoral','3 × 12'],
         ['Elevación de gemelos','4 × 15'] ] }
};
function scheduleFor(days){
  const m={3:['Push','Pull','Legs'],4:['Push','Pull','Legs','Push'],
    5:['Push','Pull','Legs','Push','Pull'],6:['Push','Pull','Legs','Push','Pull','Legs']};
  return m[days]||m[3];
}
function currentRoutineKey(){
  const sch=scheduleFor(S.profile.days); return sch[S.rotation%sch.length];
}

/* =====================================================================
   4) CRECIMIENTO REALISTA — retornos decrecientes + sobrecarga
   ganancia = STEP · importancia · (1 - 0.55·stat/100)
   → rápida al principio (newbie gains), lenta cerca de 100.
===================================================================== */
const STEP = 0.85;
function gainStep(stat, importance){
  return STEP * importance * (1 - 0.45*(stat/statCap()));
}
function xpForNext(level){ return Math.floor(100*Math.pow(1.12, level-1)); }

function refreshAscend(s){
  const all = ['STR','AGI','VIT','INT'].every(k=> Math.min(100,Math.round(s.stats[k]))>=100);
  if(all && !s.ascend.done) s.ascend.unlocked = true;
  return s.ascend.unlocked;
}

/* completar misión diaria normal (con pesos registrados) */
function completeQuest(weights){
  const key = currentRoutineKey(), r = ROUTINES[key];
  const prevRank = rankOf();

  // registrar pesos y detectar récords
  let prs = 0;
  for(const [ex,w] of Object.entries(weights||{})){
    if(!(w>0)) continue;
    const L = S.logs[ex] || {best:0,last:0,hist:[]};
    if(w > L.best){ L.best = w; prs++; }
    L.last = w;
    L.hist.push({d:today(), w});
    if(L.hist.length>60) L.hist = L.hist.slice(-60);
    S.logs[ex] = L;
  }

  // ganancias con retornos decrecientes
  const gains = {STR:0,AGI:0,VIT:0,INT:0};
  for(const k in r.gain) gains[k] += gainStep(S.stats[k], r.gain[k]);
  // bono de sobrecarga progresiva (récords) → al stat primario del día
  const prim = Object.keys(r.gain)[0];
  gains[prim] += prs * 0.45 * (1 - 0.45*(S.stats[prim]/statCap()));
  // racha
  if(S.streak>=3) gains[prim] += 0.2;
  // el eslabón más débil mejora un poco (auto-balance, realista)
  const lo = ['STR','AGI','VIT','INT'].reduce((a,b)=> S.stats[a]<S.stats[b]?a:b);
  gains[lo] += 0.18;
  // pasiva de clase: +15% a las ganancias en los stats foco
  if(S.class) S.class.focus.forEach(k=> gains[k] *= CLASS_GAIN_MULT);

  const CAP = statCap();
  for(const k in gains) S.stats[k] = clamp(S.stats[k]+gains[k], 0, CAP);

  // XP
  const xpGain = 90 + r.ex.length*10 + S.streak*4 + prs*25;
  S.xp += xpGain;

  // racha / fechas
  const t = today();
  if(S.lastDate !== t){
    const y = new Date(Date.now()-86400000).toISOString().slice(0,10);
    S.streak = (S.lastDate===y) ? S.streak+1 : 1;
    S.lastDate = t;
  }
  S.totalWorkouts++; S.rotation++;
  S.history.push({d:t, key, xp:xpGain, prs});

  // niveles (bonus pequeño a los 2 stats más bajos)
  const prevLevel = S.level;
  let levels=0, lvGains={STR:0,AGI:0,VIT:0,INT:0};
  while(S.xp >= xpForNext(S.level)){
    S.xp -= xpForNext(S.level); S.level++; levels++;
    const order=['STR','AGI','VIT','INT'].sort((a,b)=>S.stats[a]-S.stats[b]);
    [order[0],order[1]].forEach(k=>{ const g=Math.min(0.4,CAP-S.stats[k]); S.stats[k]+=g; lvGains[k]+=g; });
  }
  // ¿alcanzó el nivel 10 y aún no eligió clase?
  const classUnlocked = (prevLevel<10 && S.level>=10 && !S.class);
  if(classUnlocked) S.classPending = true;

  const justUnlocked = !S.ascend.unlocked && refreshAscend(S);
  refreshAscend(S);
  // ¿subió de rango?
  const newRank = rankOf();
  const RO = ['E','D','C','B','A','S','★','♔'];
  const rankUp = (RO.indexOf(newRank) > RO.indexOf(prevRank)) ? {from:prevRank, to:newRank} : null;
  save();
  return {gains, xpGain, levels, lvGains, prs, routine:r, justUnlocked, classUnlocked, rankUp};
}

/* =====================================================================
   ASCENSO — Monarca de la Trinidad de Hierro
===================================================================== */
const ASCENSION = {
  title:'Monarca de la Trinidad de Hierro',
  creed:'«Empujar, tirar, resistir… el ciclo infinito que da forma al guerrero perfecto.»',
  rule:'Regla del Monarca: progresas superando tu propio registro con técnica impecable y descanso suficiente — nunca cargando más de lo que tu cuerpo puede mover con seguridad. El ciclo forja al guerrero; no lo rompe.',
  stages:[
    {key:'EMPUJAR', sub:'Dominio del empuje',
      ex:[['Press de banca','5 × 5 · supera tu récord +2.5 kg'],['Press militar','4 × 6'],
          ['Press inclinado','4 × 8'],['Fondos lastrados','4 × 8'],['Tríceps','3 × 12 + dropset']]},
    {key:'TIRAR', sub:'Dominio de la tracción',
      ex:[['Dominadas lastradas','5 × 5'],['Remo con barra','5 × 5'],
          ['Peso muerto','3 × 5 · técnica perfecta'],['Remo mancuerna','4 × 10'],['Curl','4 × 12 rest-pause']]},
    {key:'RESISTIR', sub:'Dominio de la resistencia',
      ex:[['Sentadilla','5 × 5'],['Peso muerto rumano','4 × 8'],['Prensa','4 × 12'],
          ['Zancadas','3 × 12 / pierna'],['Gemelos + plancha','5 × 15 · 3 × 60 s']]}
  ]
};
function advanceAscension(){
  S.ascend.stage++;
  let done=false;
  if(S.ascend.stage >= ASCENSION.stages.length){ S.ascend.done=true; S.ascend.unlocked=false; done=true; }
  save(); return done;
}

/* =====================================================================
   RENDER
===================================================================== */
const SCR={boot:$('#boot'),onboard:$('#onboard'),awaken:$('#awaken'),app:$('#app'),tabbar:$('#tabbar')};
function show(id){ for(const k in SCR) if(SCR[k]) SCR[k].classList.add('hidden'); SCR[id].classList.remove('hidden'); }

/* ---------- BOOT ---------- */
let refusals=0;
$('#boot-yes').onclick = ()=>{ sfx('confirm'); startOnboard(); };
$('#boot-no').onclick = ()=>{
  sfx('blip'); refusals++;
  const t=$('#boot-title'), x=$('#boot-text');
  if(refusals===1){ t.innerHTML='El Sistema no acepta<br>un rechazo.'; x.innerHTML='La negativa ha sido <b style="color:var(--red)">denegada</b>.<br>¿Deseas convertirte en <b style="color:var(--cyan)">Jugador</b>?'; }
  else if(refusals===2){ x.innerHTML='Penalización pendiente por inacción.<br>Última oportunidad: ¿aceptas el <b style="color:var(--cyan)">Sistema</b>?'; }
  else { $('#boot-no').disabled=true; x.innerHTML='El rechazo ya no es una opción.'; }
};

/* ---------- ONBOARDING ---------- */
const STEPS=[
  {k:'name',q:'Identifícate',type:'text',label:'Nombre del Jugador',ph:'Tu nombre'},
  {k:'sex',q:'Registro biológico',type:'seg',label:'Sexo',opts:[['m','Hombre'],['f','Mujer'],['o','Otro']]},
  {k:'age',q:'Edad',type:'num',label:'Años',ph:'25',min:14,max:90},
  {k:'height',q:'Altura',type:'num',label:'Centímetros',ph:'175',min:120,max:230},
  {k:'weight',q:'Peso actual',type:'num',label:'Kilogramos',ph:'70',min:35,max:250},
  {k:'exp',q:'Nivel de combate',type:'seg',label:'Experiencia entrenando',opts:[[0,'Principiante'],[1,'Intermedio'],[2,'Avanzado']]},
  {k:'days',q:'Frecuencia',type:'seg',label:'Días que puedes entrenar / semana',opts:[[3,'3'],[4,'4'],[5,'5'],[6,'6']]},
  {k:'sleep',q:'Recuperación',type:'num',label:'Horas de sueño promedio',ph:'7',min:3,max:12},
  {k:'goal',q:'Objetivo principal',type:'seg',label:'¿Qué buscas?',opts:[['muscle','Ganar músculo'],['fat','Perder grasa'],['strength','Fuerza'],['recomp','Recomposición']]},
];
let obIdx=0, draft={};
function startOnboard(){ obIdx=0; draft={}; show('onboard'); renderStep(); }
function renderStep(){
  const s=STEPS[obIdx];
  $('#ob-step').textContent=`ANÁLISIS DEL JUGADOR · ${obIdx+1} / ${STEPS.length}`;
  $('#dots').innerHTML=STEPS.map((_,i)=>`<i class="${i<=obIdx?'on':''}"></i>`).join('');
  let body=`<div class="sys-title" style="margin-bottom:14px">${s.q}</div><div class="field"><label>${s.label}</label>`;
  if(s.type==='seg'){
    body+=`<div class="seg" id="seg">`+s.opts.map(o=>`<button data-v="${o[0]}" class="${String(draft[s.k])===String(o[0])?'on':''}">${o[1]}</button>`).join('')+`</div>`;
  } else {
    const t=s.type==='num'?'number':'text';
    body+=`<input class="input" id="inp" type="${t}" inputmode="${s.type==='num'?'numeric':'text'}" placeholder="${s.ph||''}" value="${draft[s.k]??''}">`;
  }
  body+=`</div>`;
  $('#ob-body').innerHTML=body;
  $('#ob-back').style.visibility=obIdx===0?'hidden':'visible';
  $('#ob-next').textContent=obIdx===STEPS.length-1?'Despertar':'Siguiente';
  if(s.type==='seg'){
    $('#seg').querySelectorAll('button').forEach(b=> b.onclick=()=>{ sfx('blip'); draft[s.k]=b.dataset.v; renderStep(); });
  } else {
    const inp=$('#inp'); inp.focus();
    inp.oninput=()=> draft[s.k]=inp.value;
    inp.onkeydown=e=>{ if(e.key==='Enter') $('#ob-next').click(); };
  }
}
$('#ob-back').onclick=()=>{ if(obIdx>0){ sfx('blip'); obIdx--; renderStep(); } };
$('#ob-next').onclick=()=>{
  const s=STEPS[obIdx]; let v=draft[s.k];
  if(v===undefined||v===''||v===null){ flash($('#ob-body')); return; }
  if(s.type==='num'){ v=+v; if(isNaN(v)||v<s.min||v>s.max){ flash($('#ob-body')); return; } }
  sfx('blip');
  if(obIdx<STEPS.length-1){ obIdx++; renderStep(); } else finishOnboard();
};
function flash(el){ el.animate([{filter:'none'},{filter:'drop-shadow(0 0 8px #ff4d6d)'},{filter:'none'}],{duration:400}); }
function finishOnboard(){
  const p={ name:(draft.name||'Jugador').slice(0,18), sex:draft.sex||'o', age:+draft.age,
    height:+draft.height, weight:+draft.weight, exp:+draft.exp||0, days:+draft.days||3,
    sleep:+draft.sleep||7, goal:draft.goal||'muscle' };
  const st=calcStats(p);
  const lvl=startLevel(p);
  S={ profile:p, stats:{STR:st.STR,AGI:st.AGI,VIT:st.VIT,INT:st.INT},
      initial:{STR:st.STR,AGI:st.AGI,VIT:st.VIT,INT:st.INT},
      meta:{bmi:st.bmi,bf:st.bf,lean:st.lean},
      level:lvl, xp:0, rotation:0, streak:0, totalWorkouts:0, lastDate:null,
      history:[], logs:{}, settings:{sound:Sound.on}, ascend:{unlocked:false,stage:0,done:false},
      class:null, classPending:(lvl>=10), created:today() };
  save(); runAwaken();
}

/* ---------- AWAKENING ---------- */
function runAwaken(){
  show('awaken'); sfx('ascend');
  const f=document.createElement('div'); f.className='flash'; document.body.appendChild(f);
  setTimeout(()=>f.remove(),700);
  setTimeout(()=> enterApp('estado', true), 1700);
}

/* ---------- APP ---------- */
let tab='estado';
function enterApp(t='estado', reveal=false){
  show('app'); SCR.tabbar.classList.remove('hidden');
  Sound.on = S.settings.sound!==false; syncMute();
  tab=t; renderHead(); renderTabs(); render(reveal);
  if(S.classPending && !S.class) setTimeout(classOverlay, reveal?1300:500);
}
$('#mute').onclick=()=>{ Sound.on=!Sound.on; if(S){ S.settings.sound=Sound.on; save(); } syncMute(); if(Sound.on) sfx('blip'); };
function syncMute(){ $('#mute').classList.toggle('off', !Sound.on); }
function renderHead(){
  const rk=rankOf();
  $('#hd-name').textContent=S.profile.name.toUpperCase();
  $('#hd-class').textContent=S.ascend.done? 'MONARCA DE LA TRINIDAD DE HIERRO' : `${classOf(S.stats).toUpperCase()} — RANGO ${rk}`;
  $('#hd-rank').textContent=rk;
  $('#hd-rank').classList.toggle('monarch-chip', S.ascend.done);
}
function renderTabs(){
  document.querySelectorAll('.tab').forEach(b=>{
    b.classList.toggle('on', b.dataset.tab===tab);
    b.onclick=()=>{ sfx('tab'); tab=b.dataset.tab; renderTabs(); render(); };
  });
}
function render(reveal=false){
  if(tab==='estado') viewEstado(reveal);
  else if(tab==='mision') viewMision();
  else if(tab==='nutricion') viewNutricion();
  else viewMetas();
}
const STAT_META={STR:['Fuerza','Empuje · carga · potencia'],AGI:['Agilidad','Velocidad · movilidad'],
  VIT:['Vitalidad','Resistencia · recuperación'],INT:['Inteligencia','Constancia · técnica']};
function statBar(k,reveal){
  const cap=statCap(), cur=sv(k), ini=Math.round(S.initial[k]), gain=cur-ini;
  const finalPct=clamp(cur/cap*100,3,100);
  return `<div class="stat" data-k="${k}">
    <div class="top"><div class="lab">${STAT_META[k][0]} <small>· ${STAT_META[k][1]}</small></div>
      <div class="val">${cur}<small style="color:var(--dim);font-size:12px"> / ${cap}</small>${gain>0?`<em>+${gain}</em>`:''}</div></div>
    <div class="bar"><i data-final="${finalPct}" style="width:${reveal?0:finalPct}%"></i></div></div>`;
}
function animateBars(){ setTimeout(()=>document.querySelectorAll('.stat .bar > i').forEach(i=>{ if(i.dataset.final) i.style.width=i.dataset.final+'%'; }),60); }

function viewEstado(reveal){
  const need=xpForNext(S.level), xpPct=clamp(S.xp/need*100,0,100);
  const ascBanner = S.ascend.unlocked? `<div class="callout" style="border-color:var(--gold);background:rgba(255,209,102,.08);margin-bottom:14px">
      <b style="color:var(--gold)">⚔ Quest de ascenso disponible.</b> Has alcanzado 100 en todas tus estadísticas. Ve a <b>Misión</b> para enfrentar la <b>Trinidad de Hierro</b>.</div>` : '';
  $('#view').innerHTML=`
    ${ascBanner}
    <div class="panel">
      <div class="panel-h">Estatus del Jugador</div>
      <div class="lvl-row"><b>Lv. ${S.level}</b><span>EXP</span></div>
      <div class="bar"><i style="width:${reveal?0:xpPct}%" data-final="${xpPct}"></i></div>
      <div class="xp-meta"><span>${S.xp} / ${need} EXP</span><span>Racha ${S.streak}🔥 · ${S.totalWorkouts} misiones</span></div>
      <div class="class-line">
        <span class="cl-k">Clase</span>
        ${ S.ascend.done
            ? `<span class="cl-v gold">Monarca de la Trinidad de Hierro</span>`
            : S.class
              ? `<span class="cl-v">${S.class.name}</span><span class="cl-tag">+15% ${S.class.focus.join('/')}</span>`
              : S.classPending
                ? `<span class="cl-v cyan" id="cl-pick">▶ Elegir clase</span>`
                : `<span class="cl-v dim">Sin clase · se elige en Lv. 10</span>` }
      </div>
    </div>
    <div class="panel"><div class="panel-h">Estadísticas <small style="color:var(--dim);letter-spacing:.04em">· máx ${statCap()}</small></div>
      <div class="stats">${['STR','VIT','AGI','INT'].map(k=>statBar(k,reveal)).join('')}</div></div>
    <div class="panel"><div class="panel-h">Lectura física</div>
      <div class="kpi-row">
        <div class="kpi"><div class="n">${S.meta.bmi}</div><div class="l">IMC</div></div>
        <div class="kpi"><div class="n">${S.meta.bf}%</div><div class="l">Grasa est.</div></div>
        <div class="kpi"><div class="n">${S.meta.lean} kg</div><div class="l">Masa magra</div></div>
        <div class="kpi"><div class="n">${S.profile.days}×</div><div class="l">Días / semana</div></div>
      </div></div>
    <a href="#" class="small-link" id="reset">↺ Reiniciar Sistema</a>`;
  $('#reset').onclick=e=>{ e.preventDefault(); if(confirm('¿Borrar todo el progreso y volver a despertar?')){ Store.del(KEY); location.reload(); } };
  const cp=$('#cl-pick'); if(cp) cp.onclick=()=> classOverlay();
  animateBars();
}

/* ---------- MISIÓN (con registro de peso + ascenso) ---------- */
function viewMision(){
  if(S.ascend.unlocked){ return viewAscension(); }
  const key=currentRoutineKey(), r=ROUTINES[key];
  const rows=r.ex.map((e,i)=>{
    const L=S.logs[e[0]]||{best:0,last:0};
    return `<li class="ex" data-i="${i}">
      <span class="chk">✓</span>
      <div class="nm"><b>${e[0]}</b><span>${e[1]}</span></div>
      <div class="wlog">
        <input type="number" inputmode="decimal" min="0" step="0.5" data-ex="${e[0]}" placeholder="kg" value="${L.last||''}">
        <span class="u">kg</span>
        <span class="rec">Récord <b>${L.best||'—'}</b><br>Última ${L.last||'—'}</span>
      </div></li>`;
  }).join('');
  const sch=scheduleFor(S.profile.days), pos=S.rotation%sch.length;
  $('#view').innerHTML=`
    <div class="panel">
      <span class="quest-tag">MISIÓN DIARIA · OBLIGATORIA</span>
      <div class="quest-title">${r.name}</div><div class="quest-sub">${r.focus}</div>
      <ul class="ex-list">${rows}</ul>
      <div class="reward"><span>Recompensa: <b>~${90+r.ex.length*10} EXP</b></span><span>Récord superado = <b>bono de stats</b></span></div>
      <div class="btn-row"><button class="btn primary" id="finish">Completar misión</button></div>
      <p class="sys-text dim" style="text-align:left;font-size:13px;margin-top:12px">
        Anota el peso de tu serie principal. Si superas tu récord, el Sistema premia la sobrecarga progresiva. Marca cada ejercicio al terminar.</p>
    </div>
    <div class="panel"><div class="panel-h">Rotación de la semana</div>
      <div class="rot-row">
        ${sch.map((d,i)=>`<span class="rot-chip${i===pos?' on':''}">${d.slice(0,4).toUpperCase()}</span>`).join('')}
      </div></div>`;
  document.querySelectorAll('.ex').forEach(li=> li.onclick=(ev)=>{ if(ev.target.tagName==='INPUT') return; li.classList.toggle('done'); sfx('blip'); });
  const fin=$('#finish');
  fin.onclick=()=>{
    const all=[...document.querySelectorAll('.ex')];
    const done=all.filter(x=>x.classList.contains('done')).length;
    if(done<Math.ceil(all.length*0.6)){ flash($('#view')); fin.textContent=`Completa al menos ${Math.ceil(all.length*0.6)} ejercicios`; setTimeout(()=>fin.textContent='Completar misión',1600); return; }
    const weights={}; document.querySelectorAll('.wlog input').forEach(inp=>{ const v=parseFloat(inp.value); if(v>0) weights[inp.dataset.ex]=v; });
    const res=completeQuest(weights);
    renderHead(); showRewards(res);
  };
}

function viewAscension(){
  const a=S.ascend, A=ASCENSION;
  const stages=A.stages.map((s,i)=>{
    const cls = i<a.stage?'done' : i===a.stage?'active':'';
    const list=s.ex.map(e=>`<li><span>${e[0]}</span><b style="color:#fff;font-weight:600">${e[1]}</b></li>`).join('');
    return `<div class="asc-stage ${cls}">
      <div class="sh"><span class="n">${i<a.stage?'✓':i+1}</span> FASE ${i+1} · ${s.key} <small style="color:var(--dim);font-weight:400;letter-spacing:.04em"> — ${s.sub}</small></div>
      <ul class="sl">${list}</ul>
      ${i===a.stage?`<div class="btn-row" style="margin-top:12px"><button class="btn primary" id="asc-go">Superar la fase ${i+1}</button></div>`:''}
    </div>`;
  }).join('');
  $('#view').innerHTML=`
    <div class="panel asc">
      <span class="quest-tag">⚔ QUEST DE ASCENSO · RANGO ♔</span>
      <div class="quest-title">${A.title}</div>
      <div class="creed">${A.creed}</div>
      <div class="sys-divider"></div>
      ${stages}
    </div>
    <div class="callout"><b>${A.rule.split(':')[0]}:</b>${A.rule.split(':').slice(1).join(':')}</div>`;
  const go=$('#asc-go');
  if(go) go.onclick=()=>{
    sfx('complete');
    const finished=advanceAscension();
    if(finished){ ascendOverlay(); }
    else { toast(`FASE ${a.stage} SUPERADA`, 'La Trinidad continúa…'); renderHead(); render(); }
  };
}

/* ---------- NUTRICIÓN ---------- */
function viewNutricion(){
  const n=calcNutrition(S.profile);
  const goalTxt={muscle:'Superávit para ganar músculo',fat:'Déficit para perder grasa',strength:'Ligero superávit para fuerza',recomp:'Mantenimiento para recomposición'}[S.profile.goal];
  const pK=n.protein*4,fK=n.fat*9,cK=n.carbs*4,tot=pK+fK+cK||1, meals=mealPlan(n);
  $('#view').innerHTML=`
    <div class="panel"><div class="panel-h">Plan energético</div>
      <div class="kpi-row"><div class="kpi"><div class="n">${n.kcal}</div><div class="l">kcal objetivo</div></div>
        <div class="kpi"><div class="n">${n.tdee}</div><div class="l">Gasto (TDEE)</div></div></div>
      <p class="sys-text dim" style="text-align:left;font-size:13px;margin-top:4px">${goalTxt} · BMR ${n.bmr} kcal</p></div>
    <div class="panel"><div class="panel-h">Macronutrientes diarios</div>
      <div class="macro"><span class="mlab">Proteína</span><div class="bar"><i style="width:${pK/tot*100}%;background:linear-gradient(90deg,#ff7a59,#ff4d6d)"></i></div><span class="mg">${n.protein} g</span></div>
      <div class="macro"><span class="mlab">Carbos</span><div class="bar"><i style="width:${cK/tot*100}%;background:linear-gradient(90deg,#43e08a,#4cc9ff)"></i></div><span class="mg">${n.carbs} g</span></div>
      <div class="macro"><span class="mlab">Grasas</span><div class="bar"><i style="width:${fK/tot*100}%;background:linear-gradient(90deg,#ffd166,#ff8a3d)"></i></div><span class="mg">${n.fat} g</span></div></div>
    <div class="panel"><div class="panel-h">Ejemplo de día (${meals.length} comidas)</div>
      ${meals.map(m=>`<div class="meal"><b>${m.t}</b><p>${m.d}</p></div>`).join('')}</div>
    <div class="callout"><b>Nota:</b> objetivos orientativos calculados desde tu peso, altura, edad y actividad. Ajusta según cómo evolucione tu peso semana a semana. Para condiciones médicas, consulta a un profesional de salud.</div>`;
}
function mealPlan(n){
  const pPer=round(n.protein/4);
  return [
    {t:'Desayuno',d:`Avena con leche, ${clamp(round(pPer/14),2,3)} huevos y fruta. Aprox. ${pPer} g de proteína para arrancar el día.`},
    {t:'Almuerzo',d:`Proteína magra (pollo, pavo o legumbres) + arroz/papa + verduras. Plato principal de carbohidratos y ~${pPer} g de proteína.`},
    {t:'Pre/Post-entreno',d:`Yogur griego o batido de proteína con plátano. Recupera y aporta ~${pPer} g de proteína alrededor de la misión.`},
    {t:'Cena',d:`Pescado o carne magra + ensalada + grasas buenas (palta, aceite de oliva, frutos secos). Cierra las grasas del día.`}
  ];
}

/* ---------- METAS ---------- */
function weeksToMax(){
  const sch=scheduleFor(S.profile.days); let st={...S.stats}, wk=0;
  const focus = S.class? S.class.focus : [];
  const CAP = statCap();
  const max=()=>['STR','AGI','VIT','INT'].every(k=>st[k]>=CAP);
  while(!max() && wk<800){
    for(const key of sch){ const r=ROUTINES[key];
      for(const k in r.gain){ let g=gainStep(st[k], r.gain[k]); if(focus.includes(k)) g*=CLASS_GAIN_MULT; st[k]=Math.min(CAP, st[k]+g); }
      const lo=["STR","AGI","VIT","INT"].reduce((a,b)=>st[a]<st[b]?a:b); st[lo]=Math.min(CAP, st[lo]+0.18);
    } wk++;
  } return wk;
}
function viewMetas(){
  const stats=['STR','VIT','AGI','INT'], cap=statCap();
  const rows=stats.map(k=>{ const cur=sv(k), pct=clamp(cur/cap*100,1,100);
    return `<div class="goal"><div class="gt"><b>${STAT_META[k][0]}</b><span>${cur} / ${cap}</span></div><div class="bar"><i style="width:${pct}%"></i></div></div>`; }).join('');
  const avg=round(stats.reduce((a,k)=>a+sv(k)/cap*100,0)/4);
  const allMax = stats.every(k=>sv(k)>=cap);
  const wk=weeksToMax(), months=(wk/4.345).toFixed(1);
  const date=new Date(Date.now()+wk*7*86400000).toLocaleDateString('es',{month:'long',year:'numeric'});
  let proj;
  if(S.ascend.done){
    proj = allMax
      ? `<b style="color:var(--gold)">Has alcanzado el techo absoluto:</b> 200 en todas tus estadísticas. Eres una leyenda viviente.`
      : `Como Monarca, tu techo es ahora <b style="color:var(--gold)">200</b>. A tu ritmo llegas a 200 en todo en <b style="color:var(--cyan)">~${months} meses</b> (aprox. ${date}). El territorio del Monarca es el más exigente.`;
  } else if(avg>=100){
    proj = `<b style="color:var(--gold)">¡Listo para ascender!</b> Enfrenta la Trinidad de Hierro en Misión y rompe el límite de 100.`;
  } else {
    proj = `A tu ritmo (${S.profile.days} misiones/semana) alcanzas 100 en todo en <b style="color:var(--cyan)">~${months} meses</b> (aprox. ${date}). El tramo final es el más duro: las ganancias se frenan cerca del máximo, como en la realidad.`;
  }
  // top de pesos registrados
  const top=Object.entries(S.logs).sort((a,b)=>b[1].best-a[1].best).slice(0,5);
  const lifts= top.length? top.map(([ex,L])=>`<div class="milestone"><span class="dot" style="background:var(--gold);border-color:var(--gold)"></span><div class="mtxt"><b>${ex}</b><span>Récord ${L.best} kg</span></div></div>`).join('')
    : `<p class="sys-text dim" style="text-align:left;font-size:14px">Aún sin registros. Anota tus pesos en Misión y verás tus récords aquí.</p>`;
  const finalCallout = S.ascend.done
    ? `<div class="callout" style="margin-top:6px;border-color:var(--gold);background:rgba(255,209,102,.08)">
        <b style="color:var(--gold)">Techo de Monarca:</b> al ascender, el límite de estadísticas se elevó de 100 a <b>200</b>. El ciclo de la Trinidad de Hierro no termina nunca.</div>`
    : `<div class="callout" style="margin-top:6px;border-color:var(--purple);background:rgba(157,107,255,.08)">
        <b style="color:var(--purple)">Ascenso final:</b> al llegar a 100 en Fuerza, Agilidad, Vitalidad e Inteligencia se desbloquea
        <b>«Monarca de la Trinidad de Hierro»</b> y el límite sube a 200: ${ASCENSION.creed}</div>`;
  $('#view').innerHTML=`
    <div class="panel"><div class="panel-h">Objetivo: ${cap} en todo</div>
      <div class="lvl-row"><b>${avg}%</b><span>media de stats</span></div>
      <div class="bar"><i style="width:${avg}%;background:linear-gradient(90deg,var(--purple),var(--cyan))"></i></div>
      <p class="sys-text dim" style="text-align:left;font-size:13px;margin-top:10px">${proj}</p></div>
    <div class="panel"><div class="panel-h">${S.ascend.done?'Camino al techo (200)':'Camino al Monarca'}</div>${rows}
      ${finalCallout}</div>
    <div class="panel"><div class="panel-h">Tus récords de peso</div>${lifts}</div>`;
}

/* ---------- RECOMPENSAS (secuencia: level up → clase → rango) ---------- */
function showRewards(res){
  if(res.prs>0) sfx('pr'); else sfx('complete');
  const gtxt=Object.entries(res.gains).filter(([,v])=>v>=0.05).map(([k,v])=>`+${v.toFixed(1)} ${k}`).join('  ');
  const prTxt=res.prs>0?` · 🏆 ${res.prs} récord${res.prs>1?'s':''}`:'';
  toast('MISIÓN COMPLETADA', `+${res.xpGain} EXP · ${gtxt}${prTxt}`);

  const steps=[];
  if(res.levels>0) steps.push(done=>{ sfx('levelup'); levelUpOverlay(res, done); });
  if(res.classUnlocked || (S.classPending && !S.class)) steps.push(done=> classOverlay(done));
  if(res.rankUp) steps.push(done=> rankUpOverlay(res.rankUp, done));

  const finalize=()=>{
    renderHead();
    if(res.justUnlocked){ tab='mision'; renderTabs(); render(); toast('QUEST DE ASCENSO','La Trinidad de Hierro te espera ⚔'); }
    else { if(tab==='mision'){ tab='estado'; renderTabs(); } render(); }
  };
  if(!steps.length){ finalize(); return; }
  let i=0; const run=()=>{ if(i>=steps.length) return finalize(); steps[i++](run); };
  setTimeout(run, 520);
}
function toast(tt,ts){ const el=$('#toast');
  el.innerHTML=`<div class="toast-card"><span class="ic">▲</span><div><div class="tt">${tt}</div><div class="ts">${ts}</div></div></div>`;
  setTimeout(()=> el.innerHTML='',3400);
}
function levelUpOverlay(res, next){
  const lu=$('#levelup'); lu.classList.remove('hidden');
  const g=Object.entries(res.lvGains).filter(([,v])=>v>0).map(([k,v])=>`+${v.toFixed(1)} ${k}`).join('  ')||'Refuerzo del Sistema';
  lu.innerHTML=`<div class="lu"><div class="k">LEVEL UP</div><div class="big">Lv. ${S.level}</div>
    <div class="gains">${g}</div><div style="margin-top:18px"><button class="btn primary" id="lu-ok" style="padding:11px 26px">Continuar</button></div></div>`;
  $('#lu-ok').onclick=()=>{ sfx('blip'); lu.classList.add('hidden'); renderHead(); next? next() : ((tab==='mision'?tab='estado':0), renderTabs(), render()); };
}

/* ---------- ASCENSO DE RANGO ---------- */
function rankUpOverlay(ru, next){
  sfx('rankup'); renderHead();
  const lu=$('#levelup'); lu.classList.remove('hidden');
  const f=document.createElement('div'); f.className='flash'; document.body.appendChild(f); setTimeout(()=>f.remove(),700);
  lu.innerHTML=`<div class="lu rankup">
    <div class="k">RANGO ASCENDIDO</div>
    <div class="rank-jump"><span class="rj-from">${ru.from}</span><span class="rj-arrow">▶</span><span class="rj-to">${ru.to}</span></div>
    <div class="gains">Has ascendido al <b style="color:#fff">Rango ${ru.to}</b></div>
    <div style="margin-top:20px"><button class="btn primary" id="lu-ok" style="padding:11px 30px">Continuar</button></div></div>`;
  $('#lu-ok').onclick=()=>{ sfx('blip'); lu.classList.add('hidden');
    const chip=$('#hd-rank'); chip.classList.add('rankup-pulse'); setTimeout(()=>chip.classList.remove('rankup-pulse'),1400);
    next? next() : ((tab==='mision'?tab='estado':0), renderTabs(), render()); };
}

/* ---------- SELECCIÓN DE CLASE (nivel 10) ---------- */
function classOverlay(next){
  sfx('confirm');
  const lu=$('#levelup'); lu.classList.remove('hidden');
  const opts=classOptions();
  const cards=opts.map((o,i)=>`
    <button class="class-card" data-i="${i}">
      <div class="cc-name">${o.name}</div>
      <div class="cc-focus">${o.focus.map(f=>`<span>${STAT_META[f][0]}</span>`).join('')}</div>
      <div class="cc-desc">${o.desc}</div>
    </button>`).join('');
  lu.innerHTML=`<div class="lu class-pick">
    <div class="k">NIVEL 10 · DESPERTAR DE CLASE</div>
    <div class="cp-title">Elige tu clase</div>
    <div class="cp-sub">Según tu objetivo: ${ {muscle:'Ganar músculo',fat:'Perder grasa',strength:'Fuerza',recomp:'Recomposición'}[S.profile.goal] }. Otorga un impulso inmediato y +15% a las ganancias futuras en sus stats.</div>
    <div class="class-grid">${cards}</div>
    <div class="cp-foot">Esta elección es permanente.</div>
  </div>`;
  lu.querySelectorAll('.class-card').forEach(btn=> btn.onclick=()=>{
    const opt=opts[+btn.dataset.i];
    sfx('ascend'); chooseClass(opt);
    const f=document.createElement('div'); f.className='flash'; document.body.appendChild(f); setTimeout(()=>f.remove(),700);
    lu.innerHTML=`<div class="lu ascend"><div class="k">CLASE DESPERTADA</div>
      <div class="big cls-name">${opt.name}</div>
      <div class="gains" style="color:var(--green)">+3 ${opt.focus.join('  +3 ')} · pasiva +15% activada</div>
      <div style="margin-top:20px"><button class="btn primary" id="lu-ok" style="padding:11px 30px">Continuar</button></div></div>`;
    $('#lu-ok').onclick=()=>{ sfx('confirm'); lu.classList.add('hidden'); renderHead(); next? next() : (tab='estado', renderTabs(), render()); };
  });
}
function ascendOverlay(){
  sfx('ascend'); renderHead();
  const f=document.createElement('div'); f.className='flash'; document.body.appendChild(f); setTimeout(()=>f.remove(),700);
  const lu=$('#levelup'); lu.classList.remove('hidden');
  lu.innerHTML=`<div class="lu ascend"><div class="k">ASCENSO COMPLETO</div>
    <div class="big">Monarca de la<br>Trinidad de Hierro</div>
    <div class="gains" style="color:var(--cyan-bright);font-style:italic;max-width:320px;margin:10px auto 0">${ASCENSION.creed}</div>
    <div class="gains" style="color:var(--gold);margin-top:12px;font-weight:700">⬆ Límite de estadísticas: 100 → 200</div>
    <div style="margin-top:20px"><button class="btn primary" id="lu-ok" style="padding:11px 30px">Reclamar el título</button></div></div>`;
  $('#lu-ok').onclick=()=>{ sfx('confirm'); lu.classList.add('hidden'); tab='estado'; renderTabs(); render(); };
}

/* =====================================================================
   ARRANQUE
===================================================================== */
load();
if(S && S.profile){ Sound.on = S.settings.sound!==false; enterApp('estado'); }
else { show('boot'); }
syncMute();

if('serviceWorker' in navigator){
  window.addEventListener('load',()=> navigator.serviceWorker.register('sw.js').catch(()=>{}));
}
