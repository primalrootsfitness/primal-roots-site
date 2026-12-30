/* Primal Roots app — live version (Supabase). Client + coach views. */
(function () {
  'use strict';
  var SUPABASE_URL = 'https://rzlobdptknxstdsvgcuu.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_QU2hnK0GW7MYSp15iOwf_g_0eWjtjB5';
  var COACH = { name: 'Wade', phone: '541-703-8179', email: 'wade@primalroots.fit', support: 'support@primalroots.fit', bookingLink: 'https://calendar.app.google/3cA5vLPcfc19vx5R9' };

  var IS_NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  /* Membership: JOIN_URL is the website join page. PORTAL_URL is the Stripe customer portal login link (Stripe > Settings > Customer portal). */
  var MEMBER = { joinUrl: 'https://www.primalroots.fit/join.html', portalUrl: 'https://billing.stripe.com/p/login/5kQ6oA3oD4Qq8ZV5LjaVa00' };
  var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } });
  var root = document.getElementById('app');

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  var NOW = new Date(), TODAY = ymd(NOW);
  var MONTH = ymd(new Date(NOW.getFullYear(), NOW.getMonth(), 1));
  var NEXT_MONTH = ymd(new Date(NOW.getFullYear(), NOW.getMonth() + 1, 1));
  function weekStart() { var d = new Date(NOW); var day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day); d.setHours(0, 0, 0, 0); return d; }
  function fmtDay(d) { d = d instanceof Date ? d : new Date(d); return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }); }
  function fmtShort(d) { d = d instanceof Date ? d : parseYmd(d); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }
  function fmtTime(d) { d = d instanceof Date ? d : new Date(d); return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); }
  function money(n) { return '$' + Math.round(+n || 0).toLocaleString(); }
  function first(name) { return String(name || '').trim().split(/\s+/)[0] || ''; }
  function q(p) { return p.then(function (r) { if (r.error) throw r.error; return r.data; }); }
  var USED = ['Attended', 'Late cancel', 'No-show'];

  var S = { loading: true, tab: 'today', sub: null, toast: null, data: {} };
  function toast(t) { draw(); toastLite(t); }
  function fail(e) { console.error(e); toast((e && e.message) ? 'Error: ' + e.message : 'Something went wrong. Try again.'); }
  function val(id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; }
  function checked(id) { var el = document.getElementById(id); return !!(el && el.checked); }

  var ICON = {
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    train: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="14" r="6"/><path d="M9 8.5V6a3 3 0 0 1 6 0v2.5"/></svg>',
    food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 3v8a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 0-3 3-3 6s1 4 3 4v8"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    me: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
    clients: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="8" r="3.5"/><path d="M2 20c.8-3.5 3.6-5 7-5s6.2 1.5 7 5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .6 3.4 2.2 4 5"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    lib: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7.5" height="7.5"/><rect x="13.5" y="3" width="7.5" height="7.5"/><rect x="3" y="13.5" width="7.5" height="7.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5"/></svg>',
    learn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z"/><path d="M12 6v13.5"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 12l5 5 9-10"/></svg>'
  };
  var MARK = '<svg class="mk" viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="100" cy="100" r="92" stroke-width="10"/><g transform="translate(100 104) scale(0.62) translate(-105 -120)" stroke-width="12"><path d="M60 40 C60 64 58 80 52 94 C44 104 40 112 44 120 H158 C168 120 170 110 162 106 C140 100 118 92 102 82 C92 76 86 64 84 50 V40"/></g><path d="M34 104 H166" stroke="#A4471E" stroke-width="7"/><g transform="translate(100 104) scale(0.58) translate(-100 -82)" stroke-width="13"><path d="M100 82 V180"/><path d="M100 96 C86 112 66 120 44 126"/><path d="M100 96 C114 112 134 120 156 126"/><path d="M100 124 C88 140 72 150 56 162"/><path d="M100 124 C112 140 128 150 144 162"/></g></g></svg>';

  /* ---------- auth ---------- */
  async function boot() {
    var r = await sb.auth.getSession();
    S.session = r.data.session;
    sb.auth.onAuthStateChange(function (evt, session) {
      var had = !!S.session; S.session = session;
      if (evt === 'SIGNED_OUT') { S.profile = null; S.data = {}; draw(); }
      else if (session && !had) { start(); }
    });
    if (S.session) await start(); else { S.loading = false; draw(); }
  }
  async function start() {
    S.loading = true; draw();
    try {
      var uid = S.session.user.id;
      var prof = await q(sb.from('profiles').select('*').eq('id', uid).maybeSingle());
      if (!prof) { await new Promise(function (r) { setTimeout(r, 1200); }); prof = await q(sb.from('profiles').select('*').eq('id', uid).maybeSingle()); }
      S.profile = prof || { role: 'client', email: S.session.user.email };
      S.role = S.profile.role;
      S.tab = 'today'; S.sub = null;
      if (S.role === 'coach') { await loadCoach(); await loadSections(); await loadLearn(); } else { await loadClient(); await loadAccess(); if (!S.data.client) S.tab = isElite() ? 'plan' : 'library'; }
      subscribe();
    } catch (e) { fail(e); }
    S.loading = false; draw();
    if (location.hash && /access_token|error/.test(location.hash)) history.replaceState(null, '', location.pathname);
  }
  async function sendLink(email) {
    var r = await sb.auth.signInWithOtp({ email: email, options: { emailRedirectTo: IS_NATIVE ? 'https://www.primalroots.fit/app/' : location.origin + location.pathname } });
    if (r.error) throw r.error;
  }
  async function loadAccess() {
    var D = S.data;
    try { D.membership = await q(sb.from('memberships').select('*').maybeSingle()); } catch (e) { D.membership = null; }
    try { S.access = !!(await q(sb.rpc('has_access'))); } catch (e) { console.warn(e); S.access = !!D.client; }
    D.library = []; D.favs = {};
    if (!S.access) return;
    try { D.library = await q(sb.from('exercise_library').select('*').order('name')); } catch (e) { console.warn(e); }
    try { (await q(sb.from('favorites').select('exercise_id'))).forEach(function (f) { D.favs[f.exercise_id] = 1; }); } catch (e) { console.warn(e); }
    await loadSections(); await loadLearn(); await loadElite();
  }
  async function loadLearn() { try { S.data.learn = await q(sb.from('learn_articles').select('*').order('sort')); } catch (e) { S.data.learn = null; console.warn(e); } }
  /* Sections come from the library_sections table when it exists; otherwise the built-in list is used. */
  var SEC_HIDDEN = {};
  async function loadSections() {
    try {
      var r = await q(sb.from('library_sections').select('*').order('sort'));
      S.data.sections = r || [];
      if (r && r.length) { CATS = r.map(function (x) { return x.name; }); CAT_BLURB = {}; SEC_HIDDEN = {}; SEC_GROUP = {}; r.forEach(function (x) { CAT_BLURB[x.name] = x.blurb || ''; SEC_GROUP[x.name] = x.grp || ''; if (x.hidden) SEC_HIDDEN[x.name] = 1; }); }
    } catch (e) { S.data.sections = null; console.warn(e); }
  }
  function memberLib() { return (S.data.library || []).filter(function (e) { return !e.hidden && !SEC_HIDDEN[e.category]; }); }

  /* ---------- realtime ---------- */
  var channel = null;
  function subscribe() {
    if (channel) sb.removeChannel(channel);
    var filter = S.role === 'coach' ? {} : { filter: 'client_id=eq.' + (S.data.client && S.data.client.id) };
    if (S.role !== 'coach' && !S.data.client) return;
    channel = sb.channel('messages-live').on('postgres_changes', Object.assign({ event: 'INSERT', schema: 'public', table: 'messages' }, filter), function (p) {
      var m = p.new, D = S.data;
      if (S.role === 'coach') {
        (D.threads[m.client_id] = D.threads[m.client_id] || []);
        if (!D.threads[m.client_id].some(function (x) { return x.id === m.id; })) D.threads[m.client_id].push(m);
        if (m.sender === 'client' && !(S.tab === 'inbox' && S.chatWith === m.client_id)) D.unread[m.client_id] = (D.unread[m.client_id] || 0) + 1;
        if (D.detail && D.detail.client.id === m.client_id && !D.detail.messages.some(function (x) { return x.id === m.id; })) D.detail.messages.push(m);
      } else {
        if (!D.messages.some(function (x) { return x.id === m.id; })) D.messages.push(m);
        if (m.sender === 'coach' && S.tab !== 'chat') D.unread = (D.unread || 0) + 1;
      }
      draw();
    }).subscribe();
  }

  var WEEK_AGO = ymd(new Date(NOW.getTime() - 6 * 864e5));
  /* ---------- client data ---------- */
  async function loadClient() {
    var uid = S.session.user.id, D = S.data = {};
    D.client = await q(sb.from('clients').select('*').eq('profile_id', uid).maybeSingle());
    /* Only Active and Paused clients get the coaching dashboard. Leads and Former clients see the member app. */
    if (D.client && ['Active', 'Paused'].indexOf(D.client.status || 'Active') < 0) { D.pastClient = D.client; D.client = null; }
    if (!D.client) return;
    var cid = D.client.id;
    var res = await Promise.all([
      q(sb.from('programs').select('*').eq('client_id', cid).eq('active', true).order('created_at', { ascending: false }).limit(1)),
      q(sb.from('checkins').select('*').eq('client_id', cid).order('day', { ascending: true }).limit(90)),
      q(sb.from('nutrition_plans').select('*').eq('client_id', cid).maybeSingle()),
      q(sb.from('food_logs').select('*').eq('client_id', cid).gte('logged_at', new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate()).toISOString()).order('logged_at')),
      q(sb.from('water_logs').select('*').eq('client_id', cid).eq('day', TODAY).maybeSingle()),
      q(sb.from('messages').select('*').eq('client_id', cid).order('created_at').limit(300)),
      q(sb.from('sessions').select('*').eq('client_id', cid).gte('starts_at', new Date(MONTH + 'T00:00:00').toISOString()).order('starts_at')),
      q(sb.from('payments').select('*').eq('client_id', cid).eq('month', MONTH)),
      q(sb.from('documents').select('*').eq('client_id', cid).order('signed_on', { ascending: false })),
      q(sb.from('workout_completions').select('*').eq('client_id', cid).gte('completed_at', weekStart().toISOString())),
      q(sb.from('set_logs').select('*').eq('client_id', cid).eq('logged_on', TODAY)),
      q(sb.from('meal_guide').select('*').eq('id', 1).maybeSingle()).catch(function () { return null; }),
      q(sb.from('habits').select('*').eq('active', true).order('position')).catch(function () { return []; }),
      q(sb.from('habit_logs').select('*').eq('client_id', cid).gte('day', WEEK_AGO)).catch(function () { return []; }),
      q(sb.from('food_items').select('*').order('category').order('name')).catch(function () { return []; })
    ]);
    D.guide = res[11]; D.habits = res[12]; D.habitLogs = res[13]; D.foods = res[14];
    D.program = res[0][0] || null; D.checkins = res[1]; D.nutrition = res[2]; D.food = res[3]; D.water = res[4] ? res[4].glasses : 0;
    D.messages = res[5]; D.sessions = res[6]; D.payments = res[7]; D.documents = res[8]; D.completions = res[9];
    D.logs = {}; res[10].forEach(function (l) { D.logs[l.exercise_id + '_' + l.set_number] = l; });
    D.unread = D.messages.filter(function (m) { return m.sender === 'coach' && !m.read_at; }).length;
    D.workouts = []; D.exercises = {};
    if (D.program) {
      D.workouts = await q(sb.from('workouts').select('*').eq('program_id', D.program.id).order('position'));
      if (D.workouts.length) {
        var ex = await q(sb.from('exercises').select('*').in('workout_id', D.workouts.map(function (w) { return w.id; })).order('position'));
        ex.forEach(function (e) { (D.exercises[e.workout_id] = D.exercises[e.workout_id] || []).push(e); });
        var libIds = ex.map(function (e) { return e.library_id; }).filter(Boolean);
        D.lib = {};
        if (libIds.length) { try { (await q(sb.from('exercise_library').select('id,video_url,cues').in('id', libIds))).forEach(function (l) { D.lib[l.id] = l; }); } catch (e) { console.warn(e); } }
      }
    }
    D.todayCheckin = D.checkins.find(function (c) { return c.day === TODAY; }) || null;
  }
  function sessionStats(sessions) {
    var used = 0, rolled = 0, next = null, nowMs = Date.now();
    sessions.forEach(function (s) {
      var t = new Date(s.starts_at);
      var inMonth = ymd(t) >= MONTH && ymd(t) < NEXT_MONTH;
      if (inMonth && USED.indexOf(s.status) > -1) used++;
      if (inMonth && s.status === 'Cancelled 24h+') rolled++;
      if (s.status === 'Scheduled' && t.getTime() > nowMs && (!next || t < new Date(next.starts_at))) next = s;
    });
    return { used: used, rolled: rolled, next: next };
  }
  function payStatus(payments, client) {
    if (!payments.length) return null;
    var due = payments.reduce(function (a, p) { return a + (+p.amount_due || 0); }, 0), paid = payments.reduce(function (a, p) { return a + (+p.amount_paid || 0); }, 0);
    return paid >= due ? 'Paid' : 'Due';
  }

  /* ---------- client screens ---------- */
  function noClientScreen() {
    return '<div class="empty" style="margin-top:20px"><h3>Almost there</h3><p>You are signed in as <b>' + esc(S.session.user.email) + '</b>, but your coach has not set up your account under this email yet.</p><p class="small">If you used a different email with Wade, sign out and use that one. Questions? Email ' + COACH.email + '.</p><button class="btn ghost" data-act="signout">Sign out</button></div>';
  }
  function todayWorkout() {
    var D = S.data; if (!D.workouts.length) return null;
    var dows = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], d = dows[NOW.getDay()];
    return D.workouts.find(function (w) { return (w.day_label || '').slice(0, 3).toLowerCase() === d.toLowerCase(); }) ||
      D.workouts.find(function (w) { return !isDone(w.id); }) || D.workouts[0];
  }
  function isDone(wid) { return S.data.completions.some(function (c) { return c.workout_id === wid; }); }
  function textCard() {
    var num = COACH.phone.replace(/[^0-9]/g, '');
    return '<a class="card tap textwade" href="sms:+1' + num + '" style="text-decoration:none;color:inherit"><div class="row"><div><p class="label">Questions?</p><h3>Text ' + COACH.name + '</h3><p class="muted small">' + COACH.phone + ' · scheduling, questions, anything</p></div><span class="chip solid">Text</span></div></a>';
  }
  function clientToday() {
    var D = S.data, c = D.client, st = sessionStats(D.sessions), w = todayWorkout();
    var left = c.sessions_per_month != null ? Math.max(0, c.sessions_per_month - st.used) : '—';
    var doneN = D.workouts.filter(function (x) { return isDone(x.id); }).length;
    var last = D.messages.slice(-1)[0];
    return '<div><p class="label">' + esc(fmtDay(NOW)) + '</p><h2>Good to see you, ' + esc(c.first_name || first(c.full_name)) + '.</h2></div>' +
      (st.next ? '<div class="card dark"><p class="label">Next session with ' + COACH.name + '</p><h3>' + esc(fmtDay(st.next.starts_at)) + ' · ' + esc(fmtTime(st.next.starts_at)) + '</h3><p class="muted small">Private garage gym, Bend. Bring water and shoes you can take off.</p></div>'
        : '<a class="card tap" href="' + COACH.bookingLink + '" target="_blank" rel="noopener" style="text-decoration:none;color:inherit"><p class="label">Next session</p><h3>Nothing booked yet</h3><p class="muted small">Tap to book a time with ' + COACH.name + '.</p></a>') +
      (w ? '<button class="card tap" data-go="workout" data-id="' + w.id + '"><div class="row"><p class="label">Today\'s training</p><span class="chip' + (w.in_person ? ' solid' : '') + '">' + (isDone(w.id) ? 'Done' : w.in_person ? 'In person' : 'On your own') + '</span></div><h3>' + esc(w.title) + '</h3><p class="muted small">' + (D.exercises[w.id] || []).length + ' exercises' + (w.minutes ? ' · about ' + w.minutes + ' min' : '') + '</p></button>'
        : '<div class="card"><p class="label">Training</p><p class="muted">' + COACH.name + ' is building your program. It will show up here.</p></div>') +
      '<div class="stats"><div class="stat"><b>' + left + '</b><span>Sessions left</span></div><div class="stat"><b>' + st.rolled + '</b><span>Rolled over</span></div><div class="stat"><b>' + doneN + '/' + D.workouts.length + '</b><span>Workouts this week</span></div></div>' +
      habitsCard() +
      '<button class="card tap" data-go="checkin"><div class="row"><div><p class="label">Daily check-in</p><h3>' + (D.todayCheckin ? 'Checked in today' : 'How are you feeling?') + '</h3></div><span class="chip ' + (D.todayCheckin ? 'ok' : 'warn') + '">' + (D.todayCheckin ? 'Done' : '30 sec') + '</span></div></button>' +
      (CHAT_ON ? (last ? '<button class="card tap" data-tab="chat"><p class="label">Latest message</p><p>' + esc(last.body) + '</p><p class="muted small">' + (last.sender === 'coach' ? COACH.name : 'You') + ' · ' + esc(fmtDay(last.created_at)) + '</p></button>' : '') : textCard());
  }
  function clientTrain() {
    var D = S.data, p = D.program;
    if (!p) return '<div><p class="label">Your program</p><h2>Coming soon</h2></div><div class="empty">' + COACH.name + ' is building your program. You\'ll see your workouts here once it\'s ready.</div>';
    return '<div><p class="label">Your program</p><h2>' + esc(p.name) + '</h2><p class="muted small">Week ' + (p.current_week || 1) + ' of ' + (p.weeks || 4) + '</p></div>' +
      '<div class="bar"><i style="width:' + Math.min(100, (p.current_week || 1) / (p.weeks || 4) * 100) + '%"></i></div>' +
      (D.workouts.length ? D.workouts.map(function (w) {
        return '<button class="card tap" data-go="workout" data-id="' + w.id + '"><div class="row"><span class="label">' + esc(w.day_label || '') + '</span>' + (isDone(w.id) ? '<span class="chip ok">Done</span>' : '<span class="chip' + (w.in_person ? ' solid' : '') + '">' + (w.in_person ? 'In person' : 'On your own') + '</span>') + '</div><h3>' + esc(w.title) + '</h3><p class="muted small">' + esc(w.focus || '') + (w.focus ? ' · ' : '') + (D.exercises[w.id] || []).length + ' exercises</p></button>';
      }).join('') : '<div class="empty">No workouts in this program yet.</div>');
  }
  function workoutDetail(id) {
    var D = S.data, w = D.workouts.find(function (x) { return x.id === id; }); if (!w) return '';
    var ex = D.exercises[id] || [];
    return '<div><p class="label">' + esc([w.day_label, w.focus].filter(Boolean).join(' · ')) + '</p><h2>' + esc(w.title) + '</h2></div>' +
      ex.map(function (e) {
        var sets = '';
        for (var s = 1; s <= (e.sets || 1); s++) {
          var k = e.id + '_' + s, lg = D.logs[k] || {}, draft = (S.drafts || {})[k] || {};
          sets += '<div class="set"><span>Set ' + s + '</span><input aria-label="Load, set ' + s + '" value="' + esc(draft.load != null ? draft.load : lg.load != null ? lg.load : (e.load || '')) + '" data-dl="' + k + '" data-f="load"><input aria-label="Reps, set ' + s + '" value="' + esc(draft.reps != null ? draft.reps : lg.reps != null ? lg.reps : (e.reps || '')) + '" data-dl="' + k + '" data-f="reps"><button class="done" aria-label="Mark set ' + s + ' done" aria-pressed="' + (lg.done ? 'true' : 'false') + '" data-act="set" data-ex="' + e.id + '" data-n="' + s + '">' + ICON.check + '</button></div>';
        }
        var L = (D.lib || {})[e.library_id] || {}, vid = e.video_url || L.video_url, cue = e.detail || L.cues;
        var thumb = vid ? '<a class="thumb" href="' + esc(vid) + '" target="_blank" rel="noopener" style="text-decoration:none">Watch<br>demo</a>' : '<div class="thumb">Demo<br>soon</div>';
        return '<div class="ex"><div class="exhead">' + thumb + '<div class="exbody"><b>' + esc(e.name) + '</b><span class="muted small">' + (e.sets || 1) + ' × ' + esc(e.reps || '') + (e.load ? ' · ' + esc(e.load) : '') + '</span>' + (cue ? '<span class="small">' + esc(cue) + '</span>' : '') + '</div></div><div class="sets"><div class="set"><span></span><span>Load</span><span>Reps</span><span></span></div>' + sets + '</div></div>';
      }).join('') +
      '<div class="fld"><label for="wnote">Notes for ' + COACH.name + '</label><textarea id="wnote" rows="2" placeholder="How did it feel? Anything hurt?"></textarea></div>' +
      (isDone(id) ? '<p class="ok">Completed this week ✓</p>' : '<button class="btn block" data-act="complete" data-id="' + id + '">Finish workout</button>');
  }
  function checkinScreen() {
    var c = S.ck || {};
    function scale(key, label) { return '<div class="fld"><label>' + label + '</label><div class="scale">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return '<button aria-pressed="' + (c[key] === n ? 'true' : 'false') + '" data-act="ck" data-k="' + key + '" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div></div>'; }
    return '<div><p class="label">Daily check-in</p><h2>How are you today?</h2></div>' +
      '<div class="fld"><label for="ckw">Morning bodyweight (lb)</label><input id="ckw" inputmode="decimal" value="' + esc(c.weight || '') + '" placeholder="e.g. 210.2"></div>' +
      scale('sleep', 'Sleep quality') + scale('energy', 'Energy') + scale('soreness', 'Soreness') + scale('stress', 'Stress') +
      '<div class="fld"><label for="ckn">Anything ' + COACH.name + ' should know?</label><textarea id="ckn" rows="2">' + esc(c.note || '') + '</textarea></div>' +
      '<button class="btn block" data-act="saveck">Save check-in</button>';
  }
  function clientFood() {
    var seg = '<div class="seg" role="group" style="grid-template-columns:1fr 1fr"><button aria-pressed="' + (S.foodView !== 'shop' ? 'true' : 'false') + '" data-act="foodview" data-v="meals">Meal guide</button><button aria-pressed="' + (S.foodView === 'shop' ? 'true' : 'false') + '" data-act="foodview" data-v="shop">Shopping guide</button></div>';
    if (S.foodView === 'shop') return seg + '<div><p class="label">Food</p><h2>Shopping guide</h2><p class="muted small">What to buy, what to skip, and what to grab instead. Ingredients are listed from most to least, so read the label.</p></div>' + foodList(false);
    return seg + clientMeals();
  }
  function clientMeals() {
    var D = S.data, g = D.guide, n = D.nutrition, days = (g && g.days) || [];
    var di = S.mealDay != null ? S.mealDay : (NOW.getDay() + 6) % 7; if (di >= days.length) di = 0;
    var day = days[di];
    var personal = n && ((n.guidelines || []).length || n.summary) ? '<div class="card dark"><p class="label">Notes from ' + COACH.name + '</p>' + (n.summary ? '<p>' + esc(n.summary) + '</p>' : '') + ((n.guidelines || []).length ? '<ul style="margin:0;padding-left:18px">' + n.guidelines.map(function (x) { return '<li style="margin-bottom:6px">' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '</div>' : '';
    var guide = g ? '<div><p class="label">Food</p><h2>Meal guide</h2>' + (g.intro ? '<p class="muted small">' + esc(g.intro) + '</p>' : '') + '</div>' + personal +
      (days.length ? '<div class="cats" role="group" aria-label="Example days">' + days.map(function (d, i) { return '<button class="chip' + (i === di ? ' on' : '') + '" data-act="mealday" data-v="' + i + '">' + esc(d.name || 'Day ' + (i + 1)) + '</button>'; }).join('') + '</div>' +
        '<div class="meals">' + (day.meals || []).map(function (m) { return '<div class="mealcard"><p class="label">' + esc(m.meal) + '</p><h3>' + esc(m.idea) + '</h3>' + (m.tip ? '<p class="small muted">' + esc(m.tip) + '</p>' : '') + '</div>'; }).join('') + '</div>' : '') +
      ((g.guidelines || []).length ? '<div class="card"><p class="label">Guidelines</p><ul style="margin:0;padding-left:18px">' + g.guidelines.map(function (x) { return '<li style="margin-bottom:6px">' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '')
      : '<div><p class="label">Food</p><h2>Meal guide</h2></div>' + personal + '<div class="empty">' + COACH.name + ' is putting your meal guide together.</div>';
    return guide +
      '<div class="row" style="margin-top:6px"><h3>Track today</h3><button class="btn ghost mini" data-go="addfood">+ Log a meal</button></div>' +
      (D.food.length ? '<div class="list">' + D.food.map(function (f) { return '<div class="meal"><span class="when">' + esc(f.meal || '') + '</span><span>' + esc(f.description) + '</span><span class="muted small">' + esc(fmtTime(f.logged_at)) + '</span></div>'; }).join('') + '</div>' : '<p class="muted small">Logging meals is optional, but it helps ' + COACH.name + ' coach you.</p>') +
      '<div class="card"><div class="row"><p class="label">Water</p><span class="muted small">' + D.water + ' of 8 glasses</span></div><div class="bar"><i style="width:' + Math.min(100, D.water / 8 * 100) + '%"></i></div><div class="row"><button class="btn ghost mini" data-act="water" data-d="-1">−</button><button class="btn mini" data-act="water" data-d="1">+ Glass</button></div></div>' +
      '<p class="muted small">These are general food ideas, not medical nutrition therapy. If you have a medical condition, food allergies or take medication, check with your doctor.</p>';
  }
  function addFood() {
    return '<div><p class="label">Food log</p><h2>Add a meal</h2></div><div class="form"><div class="fld"><label for="fw">Meal</label><select id="fw"><option>Breakfast</option><option>Lunch</option><option>Snack</option><option>Dinner</option></select></div>' +
      '<div class="fld"><label for="fd">What did you eat?</label><textarea id="fd" rows="3" placeholder="e.g. 8 oz steak, potatoes, butter"></textarea></div><button class="btn block" data-act="savefood">Save meal</button></div>';
  }
  function chatView(messages, asCoach, cid) {
    return '<div class="chat">' + (messages.length ? messages.map(function (m) {
      var mine = asCoach ? m.sender === 'coach' : m.sender === 'client';
      return '<div class="msg ' + (mine ? 'me' : 'them') + '">' + esc(m.body) + '<time>' + esc(fmtDay(m.created_at)) + ' · ' + esc(fmtTime(m.created_at)) + '</time></div>';
    }).join('') : '<p class="muted">No messages yet. Say hi.</p>') + '</div>' +
      '<form class="composer" data-send="' + (cid || '') + '"><input aria-label="Message" id="msgin" placeholder="Message' + (asCoach ? '' : ' ' + COACH.name) + '…" autocomplete="off"><button type="submit">Send</button></form>';
  }
  function spark(vals) {
    if (vals.length < 2) return '<p class="muted small">Log your bodyweight in your daily check-in to see your trend here.</p>';
    var w = 320, h = 110, p = 18, min = Math.min.apply(null, vals) - 0.5, max = Math.max.apply(null, vals) + 0.5;
    var pts = vals.map(function (v, i) { return [p + i * (w - 2 * p) / (vals.length - 1), h - p - (v - min) / (max - min) * (h - 2 * p)]; });
    var d = pts.map(function (q, i) { return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' ');
    var last = pts[pts.length - 1];
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Bodyweight trend"><line x1="' + p + '" x2="' + (w - p) + '" y1="' + (h - p) + '" y2="' + (h - p) + '" stroke="#E3E0DA"/><path d="' + d + ' L' + last[0] + ' ' + (h - p) + ' L' + pts[0][0] + ' ' + (h - p) + ' Z" fill="#A4471E" fill-opacity=".08"/><path d="' + d + '" fill="none" stroke="#A4471E" stroke-width="2.5"/><circle cx="' + last[0] + '" cy="' + last[1] + '" r="4.5" fill="#A4471E"/><text x="' + (last[0] - 6) + '" y="' + (last[1] - 10) + '" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" fill="#15130F">' + vals[vals.length - 1] + ' lb</text></svg>';
  }
  function clientMe() {
    var D = S.data, c = D.client, st = sessionStats(D.sessions), ps = payStatus(D.payments, c);
    var wts = D.checkins.filter(function (x) { return x.weight != null; }).map(function (x) { return +x.weight; });
    return (CHAT_ON ? '' : textCard()) + '<div class="row"><div><p class="label">Your plan</p><h2>' + esc(c.plan || 'Coaching') + '</h2></div>' + (ps ? '<span class="chip ' + (ps === 'Paid' ? 'ok' : 'warn') + '">' + (ps === 'Paid' ? 'Paid this month' : 'Payment due') + '</span>' : '') + '</div>' +
      '<div class="stats"><div class="stat"><b>' + (c.sessions_per_month != null ? Math.max(0, c.sessions_per_month - st.used) : '—') + '</b><span>Sessions left</span></div><div class="stat"><b>' + (c.sessions_per_month != null ? c.sessions_per_month : '—') + '</b><span>Per month</span></div><div class="stat"><b>' + (c.monthly_price != null ? money(c.monthly_price) : '—') + '</b><span>Per month</span></div></div>' +
      '<a class="btn block" href="' + COACH.bookingLink + '" target="_blank" rel="noopener">Book a session</a>' +
      '<div class="card"><p class="label">Progress</p><div class="row"><h3>Bodyweight</h3>' + (wts.length > 1 ? '<span class="chip">' + (wts[wts.length - 1] - wts[0] > 0 ? '+' : '') + (wts[wts.length - 1] - wts[0]).toFixed(1) + ' lb</span>' : '') + '</div>' + spark(wts) + '</div>' +
      (c.goal ? '<div class="card"><p class="label">Your goal</p><p>' + esc(c.goal) + '</p></div>' : '') +
      '<div class="card"><p class="label">Documents</p>' + (D.documents.length ? '<div class="list">' + D.documents.map(function (d) { return '<div class="li">' + (d.url ? '<a href="' + esc(d.url) + '" target="_blank" rel="noopener">' + esc(d.name) + '</a>' : '<span>' + esc(d.name) + '</span>') + '<span class="muted small">' + (d.signed_on ? esc(fmtShort(d.signed_on)) : '') + '</span></div>'; }).join('') + '</div>' : '<p class="muted small">Your signed forms will show here.</p>') + '</div>' +
      '<div class="card"><p class="label">Plan details</p><div class="list"><div class="li"><span>Term</span><b>' + esc(c.term || '—') + '</b></div><div class="li"><span>Schedule</span><b>' + esc(c.schedule || '—') + '</b></div><div class="li"><span>Payment</span><b>' + esc(c.payment_method || '—') + '</b></div></div><p class="muted small">Cancel or reschedule at least 24 hours ahead and the session rolls over. Questions? Call or text ' + COACH.phone + '.</p></div>' +
      '<button class="btn ghost block" data-act="signout">Sign out</button>' + deleteCard();
  }

  /* ---------- coach data ---------- */
  async function loadCoach() {
    var D = S.data = {};
    var res = await Promise.all([
      q(sb.from('clients').select('*').order('full_name')),
      q(sb.from('sessions').select('*').gte('starts_at', new Date(MONTH + 'T00:00:00').toISOString()).order('starts_at')),
      q(sb.from('payments').select('*').eq('month', MONTH)),
      q(sb.from('checkins').select('client_id,day').order('day', { ascending: false }).limit(1000)),
      q(sb.from('messages').select('*').order('created_at').limit(2000)),
      q(sb.from('exercise_library').select('*').order('category').order('name')).catch(function () { return []; }),
      q(sb.from('workout_templates').select('*').order('name')).catch(function () { return []; }),
      q(sb.from('template_exercises').select('*').order('position')).catch(function () { return []; }),
      q(sb.from('meal_guide').select('*').eq('id', 1).maybeSingle()).catch(function () { return null; }),
      q(sb.from('habits').select('*').order('position')).catch(function () { return []; }),
      q(sb.from('food_items').select('*').order('category').order('name')).catch(function () { return []; }),
      q(sb.from('program_templates').select('*').order('name')).catch(function () { return []; })
    ]);
    D.guide = res[8]; D.habits = res[9]; D.foods = res[10]; D.progTpl = res[11];
    D.library = res[5]; D.templates = res[6]; D.tplEx = {};
    res[7].forEach(function (e) { (D.tplEx[e.template_id] = D.tplEx[e.template_id] || []).push(e); });
    D.clients = res[0]; D.sessions = res[1]; D.payments = res[2];
    D.lastCheckin = {}; res[3].forEach(function (c) { if (!D.lastCheckin[c.client_id]) D.lastCheckin[c.client_id] = c.day; });
    D.threads = {}; D.unread = {};
    res[4].forEach(function (m) { (D.threads[m.client_id] = D.threads[m.client_id] || []).push(m); if (m.sender === 'client' && !m.read_at) D.unread[m.client_id] = (D.unread[m.client_id] || 0) + 1; });
  }
  function cById(id) { return S.data.clients.find(function (c) { return c.id === id; }); }
  function clientMeta(c) {
    var D = S.data, ss = D.sessions.filter(function (s) { return s.client_id === c.id; }), st = sessionStats(ss);
    var ps = payStatus(D.payments.filter(function (p) { return p.client_id === c.id; }), c);
    var lc = D.lastCheckin[c.id], days = lc ? Math.round((parseYmd(TODAY) - parseYmd(lc)) / 864e5) : null;
    return { st: st, pay: ps, checkinDays: days };
  }
  async function loadDetail(id) {
    var res = await Promise.all([
      q(sb.from('coach_notes').select('*').eq('client_id', id).order('created_at', { ascending: false })),
      q(sb.from('messages').select('*').eq('client_id', id).order('created_at')),
      q(sb.from('programs').select('*').eq('client_id', id).eq('active', true).order('created_at', { ascending: false }).limit(1)),
      q(sb.from('nutrition_plans').select('*').eq('client_id', id).maybeSingle()),
      q(sb.from('documents').select('*').eq('client_id', id).order('signed_on', { ascending: false })),
      q(sb.from('checkins').select('*').eq('client_id', id).order('day', { ascending: false }).limit(14)),
      q(sb.from('workout_completions').select('*').eq('client_id', id).order('completed_at', { ascending: false }).limit(10)),
      q(sb.from('food_logs').select('*').eq('client_id', id).order('logged_at', { ascending: false }).limit(15)),
      q(sb.from('sessions').select('*').eq('client_id', id).order('starts_at', { ascending: false }).limit(40)),
      q(sb.from('payments').select('*').eq('client_id', id).order('month', { ascending: false }).limit(24)),
      q(sb.from('habit_logs').select('*').eq('client_id', id).gte('day', WEEK_AGO)).catch(function () { return []; })
    ]);
    var d = { client: cById(id), notes: res[0], messages: res[1], program: res[2][0] || null, nutrition: res[3], documents: res[4], checkins: res[5], completions: res[6], food: res[7], sessions: res[8], payments: res[9], habitLogs: res[10] || [], workouts: [], exercises: {} };
    if (d.program) {
      d.workouts = await q(sb.from('workouts').select('*').eq('program_id', d.program.id).order('position'));
      if (d.workouts.length) {
        var ex = await q(sb.from('exercises').select('*').in('workout_id', d.workouts.map(function (w) { return w.id; })).order('position'));
        ex.forEach(function (e) { (d.exercises[e.workout_id] = d.exercises[e.workout_id] || []).push(e); });
      }
    }
    S.data.detail = d;
  }

  /* ---------- coach screens ---------- */
  function coachToday() {
    var D = S.data, now = Date.now(), week = now + 7 * 864e5;
    var up = D.sessions.filter(function (s) { var t = new Date(s.starts_at).getTime(); return s.status === 'Scheduled' && t > now && t < week; });
    var active = D.clients.filter(function (c) { return c.status === 'Active'; });
    var flags = active.map(function (c) { var m = clientMeta(c), why = [];
      if (c.parq_status === 'Needs clearance') why.push('PAR-Q clearance needed');
      if (m.pay === 'Due') why.push('Payment due'); else if (m.pay === null && c.monthly_price) why.push('No payment logged this month');
      if (m.checkinDays == null) why.push('No check-ins yet'); else if (m.checkinDays >= 4) why.push('No check-in for ' + m.checkinDays + ' days');
      return { c: c, why: why }; }).filter(function (x) { return x.why.length; });
    var unread = Object.keys(D.unread).reduce(function (a, k) { return a + D.unread[k]; }, 0);
    return '<div><p class="label">' + esc(fmtDay(NOW)) + '</p><h2>Coach dashboard</h2></div>' +
      '<div class="stats"><div class="stat"><b>' + active.length + '</b><span>Active clients</span></div><div class="stat"><b>' + up.length + '</b><span>Sessions next 7 days</span></div>' + (CHAT_ON ? '<div class="stat"><b>' + unread + '</b><span>Unread messages</span></div>' : '') + '</div>' +
      (D.clients.length ? '' : '<div class="empty"><h3>Add your first client</h3><p class="small">Add them with the email they\'ll sign in with. When they go to primalroots.fit/app and sign in, their account connects automatically.</p><button class="btn" data-go="addclient">+ Add client</button></div>') +
      (flags.length ? '<div class="card"><p class="label">Needs attention</p>' + flags.map(function (x) { return '<button class="li tap" data-client="' + x.c.id + '"><span><b>' + esc(x.c.full_name) + '</b><br><span class="small muted">' + esc(x.why.join(' · ')) + '</span></span><span class="chip warn">Open</span></button>'; }).join('') + '</div>' : '') +
      '<div class="card"><div class="row"><p class="label">Upcoming sessions</p><button class="btn ghost mini" data-tab="schedule">Schedule</button></div>' + (up.length ? '<div class="list">' + up.map(function (s) { var c = cById(s.client_id) || { full_name: '?' }; return '<button class="li tap" data-client="' + s.client_id + '"><span><b>' + esc(c.full_name) + '</b><br><span class="small muted">' + esc(c.plan || '') + '</span></span><span class="small" style="text-align:right">' + esc(fmtDay(s.starts_at)) + '<br>' + esc(fmtTime(s.starts_at)) + '</span></button>'; }).join('') + '</div>' : '<p class="muted small">No sessions in the next 7 days.</p>') + '</div>' +
      '<button class="btn ghost block" data-act="signout">Sign out</button>';
  }
  function coachClients() {
    var D = S.data;
    var former = D.clients.filter(function (c) { return c.status === 'Former'; });
    var shown = S.showFormer ? D.clients : D.clients.filter(function (c) { return c.status !== 'Former'; });
    return '<div class="row"><div><p class="label">Roster</p><h2>Clients</h2></div><button class="btn mini" data-go="addclient">+ Add</button></div>' +
      (shown.length ? '<div class="list">' + shown.map(function (c) {
        var m = clientMeta(c), chip = c.parq_status === 'Needs clearance' ? ['warn', 'Clearance'] : c.status !== 'Active' ? ['', c.status] : m.pay === 'Paid' ? ['ok', 'Paid'] : m.pay === 'Due' ? ['warn', 'Due'] : ['', 'No payment'];
        return '<button class="li tap" data-client="' + c.id + '"><span style="display:flex;gap:12px;align-items:center"><span class="avatar">' + esc((c.first_name || c.full_name || '?')[0]) + '</span><span><b>' + esc(c.full_name) + '</b><br><span class="small muted">' + esc(c.plan || 'No plan set') + (c.sessions_per_month != null ? ' · ' + Math.max(0, c.sessions_per_month - m.st.used) + ' sessions left' : '') + (c.profile_id ? '' : ' · not signed in yet') + '</span></span></span><span class="chip ' + chip[0] + '">' + esc(chip[1]) + '</span></button>';
      }).join('') + '</div>' : '<div class="empty">No clients yet.</div>') +
      (former.length ? '<p class="small" style="text-align:center"><button class="linkbtn" data-act="togformer">' + (S.showFormer ? 'Hide former clients' : 'Show former clients (' + former.length + ')') + '</button></p>' : '');
  }
  var PLANS = ['The Taproot', 'The Full Root', 'The Root', 'Custom', 'Coaching only', 'Plans only'];
  var TERMS = ['Month to month', '3-month prepaid', '6-month prepaid'];
  var METHODS = ['Card', 'Cash', 'Zelle', 'ACH bank transfer'];
  function opt(list, cur) { return '<option value=""></option>' + list.map(function (o) { return '<option' + (o === cur ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join(''); }
  function clientForm(c) {
    c = c || {};
    return '<div class="form">' +
      '<div class="fld"><label for="cf_name">Full name *</label><input id="cf_name" value="' + esc(c.full_name || '') + '"></div>' +
      '<div class="fld"><label for="cf_email">Email they\'ll sign in with *</label><input id="cf_email" type="email" value="' + esc(c.email || '') + '"></div>' +
      '<div class="two"><div class="fld"><label for="cf_phone">Phone</label><input id="cf_phone" value="' + esc(c.phone || '') + '"></div><div class="fld"><label for="cf_status">Status</label><select id="cf_status">' + ['Active', 'Lead', 'Paused', 'Former'].map(function (o) { return '<option' + (o === (c.status || 'Active') ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="two"><div class="fld"><label for="cf_plan">Plan</label><select id="cf_plan">' + opt(PLANS, c.plan) + '</select></div><div class="fld"><label for="cf_spm">Sessions / month</label><input id="cf_spm" inputmode="numeric" value="' + esc(c.sessions_per_month != null ? c.sessions_per_month : '') + '"></div></div>' +
      '<div class="fld"><label>Coaching included</label><div class="two"><label class="opt"><input type="checkbox" id="cf_wp"' + (c.workout_plan || !c.id ? ' checked' : '') + '><span>Online fitness coaching<br><small class="muted">Workout plan, check-ins</small></span></label><label class="opt"><input type="checkbox" id="cf_np"' + (c.nutrition_plan ? ' checked' : '') + '><span>Online health &amp; nutrition coaching<br><small class="muted">Food tab, meal guide, habits</small></span></label></div></div>' +
      '<div class="two"><div class="fld"><label for="cf_price">Monthly price ($)</label><input id="cf_price" inputmode="decimal" value="' + esc(c.monthly_price != null ? c.monthly_price : '') + '"></div><div class="fld"><label for="cf_method">Payment method</label><select id="cf_method">' + opt(METHODS, c.payment_method) + '</select></div></div>' +
      '<div class="two"><div class="fld"><label for="cf_term">Term</label><select id="cf_term">' + opt(TERMS, c.term) + '</select></div><div class="fld"><label for="cf_bill">Billing day</label><input id="cf_bill" inputmode="numeric" value="' + esc(c.billing_day || '') + '"></div></div>' +
      '<div class="two"><div class="fld"><label for="cf_start">Start date</label><input id="cf_start" type="date" value="' + esc(c.start_date || '') + '"></div><div class="fld"><label for="cf_end">Term end</label><input id="cf_end" type="date" value="' + esc(c.term_end || '') + '"></div></div>' +
      '<div class="fld"><label for="cf_sched">Recurring schedule</label><input id="cf_sched" placeholder="e.g. Mon/Wed 6:00am" value="' + esc(c.schedule || '') + '"></div>' +
      '<div class="fld"><label for="cf_parq">PAR-Q status</label><select id="cf_parq">' + ['Cleared', 'Needs clearance', 'Clearance received'].map(function (o) { return '<option' + (o === (c.parq_status || 'Cleared') ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld"><label for="cf_goal">Main goal</label><textarea id="cf_goal" rows="2">' + esc(c.goal || '') + '</textarea></div>' +
      '<div class="fld"><label for="cf_avoid">Injuries / movements to avoid</label><textarea id="cf_avoid" rows="2">' + esc(c.avoid || '') + '</textarea></div>' +
      '<div class="fld"><label for="cf_ec">Emergency contact (name, phone)</label><input id="cf_ec" value="' + esc(c.emergency_contact || '') + '"></div>' +
      '<button class="btn block" data-act="saveclient" data-id="' + (c.id || '') + '">' + (c.id ? 'Save changes' : 'Add client') + '</button></div>';
  }
  function readClientForm() {
    var n = function (id) { var v = val(id); return v === '' ? null : +v; };
    var name = val('cf_name');
    return { full_name: name, first_name: first(name), email: val('cf_email').toLowerCase(), phone: val('cf_phone') || null, status: val('cf_status') || 'Active',
      plan: val('cf_plan') || null, sessions_per_month: n('cf_spm'), workout_plan: checked('cf_wp'), nutrition_plan: checked('cf_np'), monthly_price: n('cf_price'),
      payment_method: val('cf_method') || null, term: val('cf_term') || null, billing_day: n('cf_bill'), start_date: val('cf_start') || null, term_end: val('cf_end') || null,
      schedule: val('cf_sched') || null, parq_status: val('cf_parq') || 'Cleared', goal: val('cf_goal') || null, avoid: val('cf_avoid') || null, emergency_contact: val('cf_ec') || null };
  }
  function coachClient() {
    var d = S.data.detail; if (!d) return '<div class="loading">Loading…</div>';
    var c = d.client, m = clientMeta(c), tab = S.ctab || 'overview';
    var tabs = [['overview', 'Overview'], ['training', 'Training'], ['nutrition', 'Nutrition'], ['sessions', 'Sessions'], ['money', 'Payments'], ['notes', 'Notes']].concat(CHAT_ON ? [['chat', 'Messages']] : []).concat([['docs', 'Paperwork'], ['edit', 'Edit']]);
    var head = '<div class="row"><div><p class="label">' + esc(c.plan || 'No plan') + ' · ' + esc(c.status) + '</p><h2>' + esc(c.full_name) + '</h2><p class="muted small">' + esc(c.email) + (c.phone ? ' · ' + esc(c.phone) : '') + '</p></div><span class="avatar">' + esc((c.first_name || c.full_name)[0]) + '</span></div>' +
      (c.parq_status === 'Needs clearance' ? '<div class="flag"><b>PAR-Q:</b> needs physician clearance (Form 5) before training.</div>' : '') +
      (c.profile_id ? '' : '<div class="flag" style="border-color:var(--gold);background:#fbf6e6">Not signed in yet. Tell them to go to <b>primalroots.fit/app</b> and sign in with <b>' + esc(c.email) + '</b>.</div>') +
      '<div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:4px">' + tabs.map(function (t) { return '<button class="chip" style="cursor:pointer;' + (t[0] === tab ? 'background:var(--ink);color:#fff;border-color:var(--ink)' : '') + '" data-ct="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
    var body = '';
    if (tab === 'overview') {
      var ck = d.checkins[0];
      body = '<div class="stats"><div class="stat"><b>' + m.st.used + (c.sessions_per_month != null ? '/' + c.sessions_per_month : '') + '</b><span>Sessions used</span></div><div class="stat"><b>' + m.st.rolled + '</b><span>Rolled over</span></div><div class="stat"><b style="color:' + (m.pay === 'Paid' ? 'var(--ok)' : 'var(--rust)') + '">' + (m.pay || '—') + '</b><span>This month</span></div></div>' +
        (c.avoid ? '<div class="card"><p class="label">Watch for</p><p>' + esc(c.avoid) + '</p></div>' : '') +
        (c.goal ? '<div class="card"><p class="label">Goal</p><p>' + esc(c.goal) + '</p></div>' : '') +
        '<div class="card"><p class="label">Plan</p><div class="list"><div class="li"><span>Next session</span><b>' + (m.st.next ? esc(fmtDay(m.st.next.starts_at) + ' · ' + fmtTime(m.st.next.starts_at)) : 'Not booked') + '</b></div><div class="li"><span>Schedule</span><b>' + esc(c.schedule || '—') + '</b></div><div class="li"><span>Price</span><b>' + (c.monthly_price != null ? money(c.monthly_price) + '/mo' : '—') + (c.payment_method ? ' · ' + esc(c.payment_method) : '') + '</b></div><div class="li"><span>Term</span><b>' + esc(c.term || '—') + (c.term_end ? ' (ends ' + esc(fmtShort(c.term_end)) + ')' : '') + '</b></div><div class="li"><span>Emergency contact</span><b>' + esc(c.emergency_contact || '—') + '</b></div></div></div>' +
        '<div class="card"><p class="label">Latest check-in</p>' + (ck ? '<p><b>' + esc(fmtShort(ck.day)) + '</b> · ' + (ck.weight != null ? ck.weight + ' lb · ' : '') + 'Sleep ' + (ck.sleep || '—') + ' · Energy ' + (ck.energy || '—') + ' · Soreness ' + (ck.soreness || '—') + ' · Stress ' + (ck.stress || '—') + '</p>' + (ck.note ? '<p class="small">"' + esc(ck.note) + '"</p>' : '') : '<p class="muted small">No check-ins yet.</p>') + '</div>' +
        habitsOverview(d) +
        '<div class="card"><p class="label">Recent workouts</p>' + (d.completions.length ? d.completions.map(function (x) { var w = d.workouts.find(function (y) { return y.id === x.workout_id; }); return '<div class="li"><span>' + esc(w ? w.title : 'Workout') + (x.note ? '<br><span class="small muted">"' + esc(x.note) + '"</span>' : '') + '</span><span class="muted small">' + esc(fmtShort(ymd(new Date(x.completed_at)))) + '</span></div>'; }).join('') : '<p class="muted small">None yet.</p>') + '</div>' +
        '<div class="card"><p class="label">Recent food log</p>' + (d.food.length ? d.food.map(function (f) { return '<div class="li"><span><span class="tag">' + esc(f.meal || '') + '</span> ' + esc(f.description) + '</span><span class="muted small">' + esc(fmtShort(ymd(new Date(f.logged_at)))) + '</span></div>'; }).join('') : '<p class="muted small">Nothing logged yet.</p>') + '</div>';
    } else if (tab === 'training') body = programEditor(d);
    else if (tab === 'nutrition') body = nutritionEditor(d);
    else if (tab === 'sessions') {
      body = '<div class="ed"><p class="label">Add a session</p><div class="two" style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><input id="ss_at" type="datetime-local" aria-label="Date and time"><select id="ss_status" aria-label="Status">' + ['Scheduled', 'Attended', 'Late cancel', 'No-show', 'Cancelled 24h+', 'Coach cancelled'].map(function (o) { return '<option>' + o + '</option>'; }).join('') + '</select></div><button class="btn mini" data-act="addsession">Add session</button></div>' +
        '<div class="list">' + (d.sessions.length ? d.sessions.map(function (s) { return '<div class="li"><span><b>' + esc(fmtDay(s.starts_at)) + '</b> ' + esc(fmtTime(s.starts_at)) + '</span><select class="inline" data-sstatus="' + s.id + '" aria-label="Session status">' + ['Scheduled', 'Attended', 'Late cancel', 'No-show', 'Cancelled 24h+', 'Coach cancelled'].map(function (o) { return '<option' + (o === s.status ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></div>'; }).join('') : '<p class="muted small" style="padding:12px 0">No sessions logged.</p>') + '</div>' +
        '<p class="muted small">Late cancels and no-shows count as used. "Cancelled 24h+" rolls over.</p>';
    } else if (tab === 'money') {
      body = '<div class="ed"><p class="label">Log a payment</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="small">Month<input id="pm_month" type="month" value="' + MONTH.slice(0, 7) + '"></label><label class="small">Method<select id="pm_method">' + opt(METHODS, c.payment_method) + '</select></label><label class="small">Amount due ($)<input id="pm_due" inputmode="decimal" value="' + esc(c.monthly_price != null ? c.monthly_price : '') + '"></label><label class="small">Amount paid ($)<input id="pm_paid" inputmode="decimal"></label><label class="small">Date paid<input id="pm_date" type="date" value="' + TODAY + '"></label><label class="small">Note<input id="pm_note"></label></div><button class="btn mini" data-act="addpayment">Save payment</button></div>' +
        '<div class="list">' + (d.payments.length ? d.payments.map(function (p) { var ok = +p.amount_paid >= +p.amount_due; return '<div class="li"><span><b>' + esc(parseYmd(p.month).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })) + '</b><br><span class="small muted">' + money(p.amount_paid) + ' of ' + money(p.amount_due) + (p.method ? ' · ' + esc(p.method) : '') + (p.paid_on ? ' · ' + esc(fmtShort(p.paid_on)) : '') + (p.notes ? ' · ' + esc(p.notes) : '') + '</span></span><span class="chip ' + (ok ? 'ok' : 'warn') + '">' + (ok ? 'Paid' : +p.amount_paid > 0 ? 'Partial' : 'Unpaid') + '</span></div>'; }).join('') : '<p class="muted small" style="padding:12px 0">No payments logged.</p>') + '</div>';
    } else if (tab === 'notes') {
      body = '<div class="ed"><div class="fld"><label for="nt_body">Add a private note</label><textarea id="nt_body" rows="2"></textarea></div><div class="row"><select id="nt_cat" class="inline" aria-label="Category">' + ['General', 'Progress', 'Injury / pain', 'Nutrition', 'Programming', 'Personal', 'Billing'].map(function (o) { return '<option>' + o + '</option>'; }).join('') + '</select><button class="btn mini" data-act="addnote">Save note</button></div></div>' +
        '<div class="list">' + (d.notes.length ? d.notes.map(function (n) { return '<div class="li" style="align-items:flex-start"><span><span class="chip">' + esc(n.category) + '</span><br>' + esc(n.body) + '</span><span class="muted small">' + esc(fmtShort(ymd(new Date(n.created_at)))) + '</span></div>'; }).join('') : '<p class="muted small" style="padding:12px 0">No notes yet. Clients never see these.</p>') + '</div>';
    } else if (tab === 'chat') {
      body = '<button class="btn block" data-act="openchat" data-id="' + c.id + '">Open conversation</button>';
    } else if (tab === 'docs') {
      body = '<p class="muted small">Paste the Google Drive link to each signed form (from Primal Roots / Clients / ' + esc(c.full_name) + '). Clients can see these.</p>' +
        '<div class="ed"><div class="fld"><label for="dc_name">Document</label><select id="dc_name">' + ['Intake forms (Forms 1–4)', 'Client agreement (Form 7)', 'Physician clearance (Form 5)', 'Other'].map(function (o) { return '<option>' + o + '</option>'; }).join('') + '</select></div><div class="fld"><label for="dc_url">Link</label><input id="dc_url" placeholder="https://drive.google.com/…"></div><div class="fld"><label for="dc_date">Signed on</label><input id="dc_date" type="date" value="' + TODAY + '"></div><button class="btn mini" data-act="adddoc">Add document</button></div>' +
        '<div class="list">' + (d.documents.length ? d.documents.map(function (x) { return '<div class="li">' + (x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.name) + '</a>' : esc(x.name)) + '<span class="muted small">' + (x.signed_on ? esc(fmtShort(x.signed_on)) : '') + '</span></div>'; }).join('') : '<p class="muted small" style="padding:12px 0">No documents linked yet.</p>') + '</div>';
    } else if (tab === 'edit') body = clientForm(c) + (S.confirmDelClient === c.id
      ? '<div class="card" style="border-color:#A4471E"><p class="label">Delete client</p><p>This permanently deletes <b>' + esc(c.full_name) + '</b> and all their workouts, check-ins, sessions, payments and notes. Their login stays, but they lose the coaching dashboard. This can\'t be undone. Tip: if you might need their waiver or payment records later, set Status to Former instead.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn ghost" data-act="delclientno">Keep</button><button class="btn" style="background:#A4471E;border-color:#A4471E" data-act="delclientyes" data-id="' + esc(c.id) + '">Delete forever</button></div></div>'
      : '<p class="small" style="text-align:center;margin-top:14px"><button class="linkbtn" data-act="delclient" data-id="' + esc(c.id) + '">Delete this client</button></p>');
    return head + body;
  }
  function programEditor(d) {
    var quick = (S.data.progTpl || []).length ? '<div class="ed"><p class="label">' + (d.program ? 'Switch to a program template' : 'Assign a program template') + '</p><select id="pt_pick">' + S.data.progTpl.map(function (x) { return '<option value="' + x.id + '">' + esc(x.name) + ' (' + (x.days || []).length + ' workouts/wk)</option>'; }).join('') + '</select><button class="btn mini" data-act="assignone">Assign to ' + esc(first(d.client.full_name)) + '</button></div>' : '';
    var qbtn = '<div class="ed"><p class="label">Quick workout</p><p class="muted small" style="margin:0">Pick 3–6 exercises from your library. Sets, reps, cues and demo videos fill in automatically.</p><button class="btn block" data-act="quickwo">Pick exercises</button></div>';
    quick = qbtn + quick;
    if (!d.program) return quick + '<div class="ed"><p class="label">Or build one from scratch</p><div class="fld"><label for="pg_name">Program name</label><input id="pg_name" value="Ground Up — Phase 1"></div><div class="fld"><label for="pg_weeks">Weeks</label><input id="pg_weeks" inputmode="numeric" value="4"></div><button class="btn mini" data-act="createprogram">Create program</button></div>';
    var p = d.program;
    return quick + '<div class="ed"><div class="row"><p class="label">Program</p></div><div class="fld"><label for="pg_name">Name</label><input id="pg_name" value="' + esc(p.name) + '"></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label class="small">Current week<input id="pg_cur" inputmode="numeric" value="' + esc(p.current_week || 1) + '"></label><label class="small">Total weeks<input id="pg_weeks" inputmode="numeric" value="' + esc(p.weeks || 4) + '"></label></div><button class="btn mini ghost" data-act="saveprogram">Save program</button></div>' +
      d.workouts.map(function (w) {
        var ex = d.exercises[w.id] || [];
        return '<div class="ed" data-wid="' + w.id + '"><div style="display:grid;grid-template-columns:80px 1fr;gap:8px"><input aria-label="Day" data-w="day_label" value="' + esc(w.day_label || '') + '" placeholder="Mon"><input aria-label="Workout title" data-w="title" value="' + esc(w.title) + '" placeholder="Workout title"></div>' +
          '<div style="display:grid;grid-template-columns:1fr 70px;gap:8px"><input aria-label="Focus" data-w="focus" value="' + esc(w.focus || '') + '" placeholder="Focus, e.g. Lower body"><input aria-label="Minutes" data-w="minutes" inputmode="numeric" value="' + esc(w.minutes || '') + '" placeholder="Min"></div>' +
          '<label class="opt"><input type="checkbox" data-w="in_person"' + (w.in_person ? ' checked' : '') + '><span>In-person session</span></label>' +
          '<div class="exrow tag"><span>Exercise</span><span>Sets</span><span>Reps</span><span class="ld">Load</span><span></span></div>' +
          ex.map(function (e) { return exRow(e); }).join('') +
          '<div data-newex></div><div class="row" style="flex-wrap:wrap"><button class="btn mini" data-act="pick">+ From library</button><button class="btn ghost mini" data-act="addexrow">+ Blank</button><button class="btn mini gold" data-act="saveworkout" data-id="' + w.id + '">Save workout</button></div><div class="row"><button class="x" style="width:auto;padding:0 10px" data-act="savetpl" data-id="' + w.id + '">Save as template</button><button class="x" style="width:auto;padding:0 10px" data-act="delworkout" data-id="' + w.id + '">Delete workout</button></div></div>';
      }).join('') +
      '<button class="btn ghost block" data-act="addworkout">+ Add blank workout</button>' +
      (d.workouts.length ? '<button class="btn ghost block" data-act="saveasprog">Save this program as a template</button>' : '') +
      ((S.data.templates || []).length ? '<div class="ed"><p class="label">Add a workout from a template</p><select id="tpl_pick">' + S.data.templates.map(function (t) { return '<option value="' + t.id + '">' + esc(t.name) + ' (' + ((S.data.tplEx[t.id] || []).length) + ' exercises)</option>'; }).join('') + '</select><button class="btn mini" data-act="applytpl">Add to this program</button></div>' : '<p class="muted small">Tip: save a workout as a template to reuse it for other clients in one tap.</p>');
  }
  function exRow(e) {
    e = e || {};
    return '<div class="exgroup" data-eid="' + (e.id || '') + '" data-lib="' + esc(e.library_id || '') + '" style="display:grid;gap:4px"><div class="exrow"><input aria-label="Exercise name" data-e="name" value="' + esc(e.name || '') + '" placeholder="Exercise"><input aria-label="Sets" data-e="sets" inputmode="numeric" value="' + esc(e.sets || 3) + '"><input aria-label="Reps" data-e="reps" value="' + esc(e.reps || '') + '" placeholder="10"><input class="ld" aria-label="Load" data-e="load" value="' + esc(e.load || '') + '" placeholder="16 kg"><button class="x" aria-label="Remove exercise" data-act="rmex">×</button></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px"><input style="border:1px solid #c9c4ba;padding:7px;font-size:13px;min-width:0" aria-label="Coaching cue" data-e="detail" value="' + esc(e.detail || '') + '" placeholder="Coaching cue"><input style="border:1px solid #c9c4ba;padding:7px;font-size:13px;min-width:0" aria-label="Demo video link" data-e="video_url" value="' + esc(e.video_url || '') + '" placeholder="Demo video link (optional)"></div></div>';
  }
  function nutritionEditor(d) {
    var n = d.nutrition || {};
    return (d.client.nutrition_plan ? '' : '<div class="card" style="border-color:var(--rust)"><p class="small" style="margin:0"><b>Health &amp; nutrition coaching is off for ' + esc(first(d.client.full_name)) + '.</b> They don\'t see the Food tab, meal guide or habits. Turn it on under Edit → Coaching included.</p></div>') + '<p class="muted small">Every client sees your shared meal guide (Library tab → Meal guide). Add notes here that only ' + esc(first(d.client.full_name)) + ' sees, shown at the top of their Food tab.</p>' +
      '<div class="form"><div class="fld"><label for="nu_sum">Personal note</label><textarea id="nu_sum" rows="3" placeholder="e.g. Focus on eating breakfast every day this month.">' + esc(n.summary || '') + '</textarea></div>' +
      '<div class="fld"><label for="nu_g">Personal guidelines (one per line, optional)</label><textarea id="nu_g" rows="4" placeholder="Extra carbs on training days">' + esc((n.guidelines || []).join('\n')) + '</textarea></div>' +
      '<button class="btn block" data-act="savenutrition">Save notes</button></div>';
  }
  function mealGuideEditor() {
    var g = S.data.guide || { intro: '', guidelines: [], days: [] };
    var days = S.guideDraft || g.days || [];
    return '<p class="muted small">One meal guide that every client sees on their Food tab. One meal per line, written as <b>Meal: idea | tip</b>.</p>' +
      '<div class="form" id="guideform"><div class="fld"><label for="mg_intro">Intro</label><textarea id="mg_intro" rows="3">' + esc(g.intro || '') + '</textarea></div>' +
      '<div class="fld"><label for="mg_g">Guidelines (one per line)</label><textarea id="mg_g" rows="6">' + esc((g.guidelines || []).join('\n')) + '</textarea></div>' +
      days.map(function (d, i) { return '<div class="ed" data-day><div class="row"><input data-dn aria-label="Day name" value="' + esc(d.name || 'Day ' + (i + 1)) + '" style="flex:1;min-width:0;border:1px solid #c9c4ba;padding:8px"><button class="x" data-act="rmday" aria-label="Remove day">×</button></div><textarea data-dm rows="5" aria-label="Meals for this day">' + esc((d.meals || []).map(function (m) { return m.meal + ': ' + m.idea + (m.tip ? ' | ' + m.tip : ''); }).join('\n')) + '</textarea></div>'; }).join('') +
      '<button class="btn ghost mini" data-act="addday">+ Add a day</button>' +
      '<button class="btn block" data-act="saveguide">Save meal guide</button></div>';
  }
  function coachSchedule() {
    var D = S.data, days = [];
    for (var i = 0; i < 7; i++) { var d = new Date(NOW); d.setDate(d.getDate() + i); days.push(d); }
    return '<div><p class="label">Next 7 days</p><h2>Schedule</h2></div>' +
      '<div class="ed"><p class="label">Add a session</p><select id="sc_client" aria-label="Client">' + D.clients.filter(function (c) { return c.status === 'Active'; }).map(function (c) { return '<option value="' + c.id + '">' + esc(c.full_name) + '</option>'; }).join('') + '</select><input id="sc_at" type="datetime-local" aria-label="Date and time"><button class="btn mini" data-act="schedadd">Add</button></div>' +
      days.map(function (d) {
        var ss = D.sessions.filter(function (s) { return new Date(s.starts_at).toDateString() === d.toDateString(); });
        return '<div class="card"><p class="label">' + esc(fmtDay(d)) + '</p>' + (ss.length ? ss.map(function (s) { var c = cById(s.client_id) || { full_name: '?' }; return '<button class="li tap" data-client="' + s.client_id + '"><b>' + esc(fmtTime(s.starts_at)) + '</b><span>' + esc(c.full_name) + ' <span class="chip">' + esc(s.status) + '</span></span></button>'; }).join('') : '<p class="muted small">Open</p>') + '</div>';
      }).join('') + '<p class="muted small">Sessions booked through Google Calendar still live there for now. Log them here to track sessions used.</p>';
  }
  function coachInbox() {
    var D = S.data;
    if (S.chatWith) return chatView(D.threads[S.chatWith] || [], true, S.chatWith);
    return '<div><p class="label">Messages</p><h2>Inbox</h2></div>' + (D.clients.length ? '<div class="list">' + D.clients.map(function (c) {
      var m = (D.threads[c.id] || []).slice(-1)[0];
      return '<button class="li tap" data-act="openchat" data-id="' + c.id + '"><span style="display:flex;gap:12px;align-items:center"><span class="avatar">' + esc((c.first_name || c.full_name)[0]) + '</span><span><b>' + esc(c.full_name) + '</b><br><span class="small muted">' + esc(m ? m.body.slice(0, 48) + (m.body.length > 48 ? '…' : '') : 'No messages yet') + '</span></span></span>' + (D.unread[c.id] ? '<span class="chip solid">' + D.unread[c.id] + ' new</span>' : '') + '</button>';
    }).join('') + '</div>' : '<div class="empty">Add a client to start messaging.</div>');
  }



  /* ---------- daily habits + food list ---------- */
  function habitDone(logs, hid, day) { return logs.some(function (l) { return l.habit_id === hid && l.day === day && l.done; }); }
  function habitWeek(habits, logs) {
    if (!habits.length) return 0;
    var ids = habits.map(function (h) { return h.id; });
    var n = logs.filter(function (l) { return l.done && l.day >= WEEK_AGO && ids.indexOf(l.habit_id) > -1; }).length;
    return Math.round(n / (habits.length * 7) * 100);
  }
  /* Food tab, meal guide and habits only for clients with online health & nutrition coaching turned on. */
  function hasFood() { var c = S.data && S.data.client; return !!(c && c.nutrition_plan); }
  function habitsCard() {
    var D = S.data, H = D.habits || [], L = D.habitLogs || [];
    if (!H.length || !hasFood()) return '';
    var n = H.filter(function (h) { return habitDone(L, h.id, TODAY); }).length;
    return '<div class="card"><div class="row"><p class="label">Daily habits</p><span class="chip ' + (n === H.length ? 'ok' : '') + '">' + n + ' of ' + H.length + ' today</span></div>' +
      '<div class="habits">' + H.map(function (h) { var on = habitDone(L, h.id, TODAY);
        return '<button class="habit" aria-pressed="' + (on ? 'true' : 'false') + '" data-act="habit" data-id="' + h.id + '"><span class="hbox">' + (on ? ICON.check : '') + '</span><span><b>' + esc(h.name) + '</b>' + (h.description ? '<span class="small muted">' + esc(h.description) + '</span>' : '') + '</span></button>'; }).join('') + '</div>' +
      '<p class="muted small">Last 7 days: ' + habitWeek(H, L) + '% of habits done. Tap one to check it off.</p></div>';
  }
  function foodMatches(x, f, qy) {
    if (f === 'yes' && x.verdict !== 'yes') return false;
    if (f === 'no' && x.verdict !== 'no') return false;
    if (f === 'costco' && !(x.verdict === 'yes' && /costco/i.test(x.store || ''))) return false;
    return !qy || (x.name + ' ' + x.category + ' ' + (x.store || '') + ' ' + (x.swap || '') + ' ' + (x.note || '')).toLowerCase().indexOf(qy) > -1;
  }
  function foodList(asCoach) {
    var all = S.data.foods || [], f = S.foodF || '', qy = (S.foodQ || '').toLowerCase();
    var list = all.filter(function (x) { return foodMatches(x, f, qy); });
    var chips = [['', 'All'], ['yes', 'Buy'], ['no', 'Avoid'], ['costco', 'Costco list']];
    var out = '<input id="foodq" class="libsearch" type="search" placeholder="Search foods, brands, ingredients" value="' + esc(S.foodQ || '') + '" aria-label="Search foods">' +
      '<div class="cats">' + chips.map(function (c) { return '<button class="chip' + (f === c[0] ? ' on' : '') + '" data-act="foodf" data-v="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>';
    if (!all.length) return out + '<div class="empty">' + (asCoach ? 'Your food list is empty. Run the habits and foods setup code in Supabase, or add items with + New food.' : COACH.name + ' is putting your shopping guide together.') + '</div>';
    if (!list.length) return out + '<p class="muted small">Nothing matches.</p>';
    [['yes', 'Buy', 'Good to buy. Still check the label for the brand you pick.'], ['no', 'Avoid', 'Watch for these on labels, and what to use instead.']].forEach(function (v) {
      var items = list.filter(function (x) { return x.verdict === v[0]; }); if (!items.length) return;
      var cats = []; items.forEach(function (x) { if (cats.indexOf(x.category) < 0) cats.push(x.category); });
      out += '<div><h3>' + (f === 'costco' ? 'Costco list' : v[1]) + '</h3><p class="muted small">' + (f === 'costco' ? 'Example Costco run. Grab what fits your week.' : v[2]) + '</p></div>' +
        cats.map(function (c) {
          return '<div class="card"><p class="label">' + esc(c) + '</p><div class="list">' + items.filter(function (x) { return x.category === c; }).map(function (x) {
            var inner = '<span class="fi"><b>' + esc(x.name) + '</b>' + (x.swap ? '<span class="small">Instead: ' + esc(x.swap) + '</span>' : '') + (x.note ? '<span class="small muted">' + esc(x.note) + '</span>' : '') + '</span>' +
              '<span class="fchips"><span class="chip ' + (x.verdict === 'yes' ? 'ok' : 'warn') + '">' + (x.verdict === 'yes' ? 'Buy' : 'Avoid') + '</span>' + (x.store ? '<span class="tag">' + esc(x.store) + '</span>' : '') + '</span>';
            return asCoach ? '<button class="li tap" data-act="editfood" data-id="' + x.id + '">' + inner + '</button>' : '<div class="li">' + inner + '</div>';
          }).join('') + '</div></div>';
        }).join('');
    });
    return out;
  }
  function coachFoods() {
    var all = S.data.foods || [];
    return '<div class="row"><p class="muted small" style="margin:0">' + all.filter(function (x) { return x.verdict === 'yes'; }).length + ' to buy · ' + all.filter(function (x) { return x.verdict === 'no'; }).length + ' to avoid. Clients see this on their Food tab.</p><button class="btn mini" data-act="newfood">+ New</button></div>' +
      foodList(true) + '<button class="btn ghost block" data-act="foodimport">Import from spreadsheet</button>';
  }
  function foodCats() { var c = []; (S.data.foods || []).forEach(function (x) { if (c.indexOf(x.category) < 0) c.push(x.category); }); return c; }
  function foodForm() {
    var x = (S.data.foods || []).find(function (y) { return y.id === S.foodId; }) || { verdict: S.foodF === 'no' ? 'no' : 'yes' };
    return '<div><p class="label">' + (x.id ? 'Edit food' : 'New food') + '</p><h2>' + esc(x.name || 'New food') + '</h2></div><div class="form">' +
      '<div class="fld"><label for="fd_name">Food, brand or ingredient *</label><input id="fd_name" value="' + esc(x.name || '') + '" placeholder="e.g. Kirkland grass-fed ground beef"></div>' +
      '<div class="two"><div class="fld"><label for="fd_v">Verdict *</label><select id="fd_v"><option value="yes"' + (x.verdict === 'yes' ? ' selected' : '') + '>Buy</option><option value="no"' + (x.verdict === 'no' ? ' selected' : '') + '>Avoid</option></select></div>' +
      '<div class="fld"><label for="fd_cat">Category *</label><input id="fd_cat" list="fd_cats" value="' + esc(x.category || '') + '" placeholder="Meat & fish"><datalist id="fd_cats">' + foodCats().map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist></div></div>' +
      '<div class="fld"><label for="fd_store">Store (optional)</label><input id="fd_store" value="' + esc(x.store || '') + '" placeholder="Costco"></div>' +
      '<div class="fld"><label for="fd_swap">Instead, use (for Avoid items)</label><input id="fd_swap" value="' + esc(x.swap || '') + '" placeholder="Butter, tallow or olive oil"></div>' +
      '<div class="fld"><label for="fd_note">Note</label><textarea id="fd_note" rows="2">' + esc(x.note || '') + '</textarea></div>' +
      '<button class="btn block" data-act="savefooditem" data-id="' + (x.id || '') + '">Save</button>' +
      (x.id ? '<button class="x" style="width:auto;padding:0 10px;justify-self:start" data-act="delfood" data-id="' + x.id + '">Delete</button>' : '') + '</div>';
  }
  function foodImportScreen() {
    return '<div><p class="label">Bulk add</p><h2>Import foods</h2><p class="muted small">In Google Sheets or Excel, select your rows, copy, and paste below. Columns in this order:</p></div>' +
      '<div class="card small"><b>Name · Buy or Avoid · Category · Store · Instead · Note</b><span class="muted">Only Name, Buy or Avoid, and Category are required.</span></div>' +
      '<div class="fld"><label for="fimp">Paste rows</label><textarea id="fimp" rows="10" placeholder="Kirkland grass-fed ground beef	Buy	Meat & fish	Costco		Freezes well"></textarea></div>' +
      '<p class="err" id="fimperr" hidden></p><button class="btn block" data-act="dofoodimport">Import</button>';
  }
  function habitRow(h) {
    h = h || { active: true };
    return '<div class="ed" data-hab data-hid="' + (h.id || '') + '"><input data-hn aria-label="Habit" value="' + esc(h.name || '') + '" placeholder="Habit, e.g. 10 min walk after dinner" style="border:1px solid #c9c4ba;padding:8px;min-width:0"><textarea data-hd rows="2" aria-label="Description" placeholder="Short explanation (optional)">' + esc(h.description || '') + '</textarea><div class="row"><label class="opt"><input type="checkbox" data-ha' + (h.active !== false ? ' checked' : '') + '><span>Show to clients</span></label><button class="x" data-act="rmhabit" aria-label="Remove habit">×</button></div></div>';
  }
  function habitsEditor() {
    return '<p class="muted small">Every client sees these on their Today screen and checks them off each day. You see their last 7 days on each client\'s Overview.</p>' +
      '<div class="form"><div id="habrows" style="display:grid;gap:10px">' + (S.data.habits || []).map(habitRow).join('') + '</div>' +
      '<button class="btn ghost mini" data-act="addhabit">+ Add a habit</button><button class="btn block" data-act="savehabits">Save habits</button></div>';
  }
  function habitsOverview(d) {
    var H = (S.data.habits || []).filter(function (h) { return h.active !== false; }), L = d.habitLogs || [];
    if (!H.length) return '';
    var days = []; for (var i = 6; i >= 0; i--) days.push(ymd(new Date(NOW.getTime() - i * 864e5)));
    return '<div class="card"><div class="row"><p class="label">Habits, last 7 days</p><span class="chip">' + habitWeek(H, L) + '%</span></div><div class="list">' +
      H.map(function (h) { var n = days.filter(function (dy) { return habitDone(L, h.id, dy); }).length;
        return '<div class="li"><span>' + esc(h.name) + '</span><span class="hdots" aria-label="' + n + ' of 7 days">' + days.map(function (dy) { return '<i class="' + (habitDone(L, h.id, dy) ? 'on' : '') + '"></i>'; }).join('') + '</span></div>'; }).join('') + '</div></div>';
  }

  /* ---------- member library (members + in-person clients) ---------- */
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) ? u : ''; }
  function vframe(src) { return '<div class="vid"><iframe referrerpolicy="strict-origin-when-cross-origin" src="' + esc(src) + '" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen loading="lazy" title="Exercise demo"></iframe></div>'; }
  function videoEmbed(url) {
    url = safeUrl(url); var m;
    if (!url) return '<div class="vid none"><span>Video coming soon</span></div>';
    if ((m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/))) return vframe(IS_NATIVE ? 'https://www.primalroots.fit/yt.html?v=' + m[1] : 'https://www.youtube-nocookie.com/embed/' + m[1] + '?rel=0&modestbranding=1&playsinline=1');
    if ((m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]+)/))) return vframe('https://drive.google.com/file/d/' + m[1] + '/preview');
    if (/(iframe|player)\.mediadelivery\.net\/(embed|play)\//.test(url)) return vframe(url.replace('/play/', '/embed/'));
    if (/\.(mp4|mov|m4v|webm)(\?|#|$)/i.test(url)) return '<div class="vid"><video src="' + esc(url) + '" controls playsinline preload="metadata"></video></div>';
    return '<a class="btn ghost block" href="' + esc(url) + '" target="_blank" rel="noopener">Watch the demo</a>';
  }
  /* Exercise pictures: the tall Shorts frame first (sharp, no zoom), then wider fallbacks. e.thumb '1'-'3' picks a frame from 25/50/75% of the video. */
  function thumbChain(e, big) {
    var id = ytId(e.video_url); if (!id) { var t = ytThumb(e.video_url); return t ? [t] : []; }
    var b = 'https://i.ytimg.com/vi/' + id + '/';
    if (/^[123]$/.test(String(e.thumb || ''))) return [b + 'sd' + e.thumb + '.jpg', b + 'hq' + e.thumb + '.jpg'];
    return [b + 'oar2.jpg'].concat(big ? [b + 'maxresdefault.jpg'] : []).concat([b + 'hqdefault.jpg']);
  }
  function thumbImg(e, big) {
    var ch = thumbChain(e, big); if (!ch.length) return '';
    var cc = cropCls(e.crop); cc = cc ? ' class="' + cc + '"' : '';
    return '<img' + cc + ' src="' + esc(ch[0]) + '" data-chain="' + esc(ch.slice(1).join('|')) + '" alt="" loading="lazy" onload="prImg(this)" onerror="prImgErr(this)">';
  }
  function cropTok(c) { return String(c || '').split(/\s+/).filter(function (t) { return /^(left|right|top|bottom|whole|z15|z2)$/.test(t); }); }
  function cropCls(c) { return cropTok(c).map(function (t) { return 'c-' + t; }).join(' '); }
  function cropSet(c, axis, v) {
    var re = axis === 'x' ? /^(left|right)$/ : axis === 'z' ? /^(z15|z2)$/ : /^(top|bottom|whole)$/;
    var t = cropTok(c).filter(function (x) { return !re.test(x); });
    if (v) t.push(v); return t.join(' ');
  }
  function cropRows(cur, act, extra) {
    var tk = cropTok(cur), x = tk.filter(function (t) { return t === 'left' || t === 'right'; })[0] || '', y = tk.filter(function (t) { return /^(top|bottom|whole)$/.test(t); })[0] || '', z = tk.filter(function (t) { return t === 'z15' || t === 'z2'; })[0] || '';
    var b = function (axis, v, label, on) { return '<button type="button" class="cat crp' + (on ? ' on' : '') + '" data-act="' + act + '" data-axis="' + axis + '" data-v="' + v + '"' + (extra || '') + '>' + label + '</button>'; };
    return '<div class="fld"><label>Where you are in the picture</label><div class="cats wrap">' + b('x', 'left', 'Left', x === 'left') + b('x', '', 'Center', !x) + b('x', 'right', 'Right', x === 'right') + '</div><p class="small muted" style="margin:4px 0 0">Off to one side? Pick that side and the picture zooms toward you.</p></div>' +
      '<div class="fld"><label>Zoom</label><div class="cats wrap">' + b('z', '', 'Normal', !z) + b('z', 'z15', 'Closer', z === 'z15') + b('z', 'z2', 'Closest', z === 'z2') + '</div><p class="small muted" style="margin:4px 0 0">Small in the frame? Zoom in, then use Left/Right and Top/Bottom to aim at yourself. Sharpest with the Auto cover.</p></div>' +
      '<div class="fld"><label>Show which part</label><div class="cats wrap">' + b('y', 'top', 'Top', y === 'top') + b('y', '', 'Middle', !y) + b('y', 'bottom', 'Bottom', y === 'bottom') + b('y', 'whole', 'Whole frame', y === 'whole') + '</div><p class="small muted" style="margin:4px 0 0">Whole frame shows the entire video picture, head to toe, nothing cut off (turns zoom off).</p></div>';
  }
  function cropPick(k) { return cropRows(S[k] || '', 'croppick', ' data-k="' + k + '"'); }
  window.prImgErr = function (img) { var c = (img.getAttribute('data-chain') || '').split('|').filter(Boolean); if (!c.length) { img.onerror = null; return; } img.setAttribute('data-chain', c.slice(1).join('|')); img.src = c[0]; };
  window.prImg = function (img) { if (img.naturalWidth <= 120 && img.getAttribute('data-chain')) return window.prImgErr(img); img.classList.toggle('tall', img.naturalHeight > img.naturalWidth); };
  function coverPick(k, e) {
    var id = ytId(e.video_url); if (!id) return '';
    var cur = S[k] || '', b = 'https://i.ytimg.com/vi/' + id + '/';
    var opts = [['', 'Auto'], ['1', 'Early'], ['2', 'Middle'], ['3', 'Late']];
    return '<div class="fld"><label>Cover picture</label><div class="covpick">' + opts.map(function (o) {
      var ch = o[0] ? [b + 'sd' + o[0] + '.jpg', b + 'hq' + o[0] + '.jpg'] : [b + 'oar2.jpg', b + 'hqdefault.jpg'];
      return '<button type="button" class="cp' + (cur === o[0] ? ' on' : '') + '" data-act="thumbpick" data-k="' + k + '" data-v="' + o[0] + '"><span><img class="' + cropCls(S[k === 'qsThumb' ? 'qsCrop' : 'lfCrop']) + '" src="' + esc(ch[0]) + '" data-chain="' + esc(ch[1]) + '" alt="" loading="lazy" onload="prImg(this)" onerror="prImgErr(this)"></span><i>' + o[1] + '</i></button>';
    }).join('') + '</div><p class="small muted" style="margin:4px 0 0">Pick a frame that shows you doing the move.</p></div>';
  }
  function ytThumb(u, big) { var id = ytId(u); if (id) return 'https://i.ytimg.com/vi/' + id + (big ? '/maxresdefault.jpg' : '/hqdefault.jpg'); var m = String(u || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]+)/); return m ? 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w240' : ''; }
  function libRow(e) {
    var th = ytThumb(e.video_url);
    return '<button class="li tap mrow" data-act="openex" data-id="' + esc(e.id) + '">' +
      '<span class="mthumb">' + thumbImg(e) + '</span>' +
      '<span class="mrtxt"><b>' + esc(e.name) + '</b><br><span class="small muted">' +
      [e.level, e.equipment, (e.default_sets ? e.default_sets + ' × ' + (e.default_reps || '') : '')].filter(Boolean).map(esc).join(' · ') + '</span></span>' +
      (S.data.favs && S.data.favs[e.id] ? '<span class="mfav" aria-label="Saved">♥</span>' : '') + '</button>';
  }
  function ytId(u) { var m = String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/); return m ? m[1] : ''; }
  function secCover(c, lib) {
    var sx = (S.data.sections || []).find(function (x) { return x.name === c; }) || {};
    var pick = sx.cover_id ? lib.find(function (e) { return String(e.id) === String(sx.cover_id); }) : null;
    if (!pick || !ytId(pick.video_url)) pick = lib.find(function (e) { return inSec(e, c) && ytId(e.video_url); });
    return pick ? ytId(pick.video_url) : '';
  }
  function vCard(c, n, lib, tag) {
    var yt = secCover(c, lib);
    return '<' + (tag || 'button') + ' class="vsec"' + (tag ? '' : ' data-act="msec" data-v="' + esc(c) + '"') + '><div class="vbg"' + (yt ? ' data-yt="' + yt + '"' : '') + '></div><div class="vshade"></div>' +
      '<div class="vtxt"><span class="vcount">' + n + ' exercise' + (n === 1 ? '' : 's') + '</span><b>' + esc(c) + '</b><span class="vblurb">' + esc(CAT_BLURB[c] || '') + '</span></div></' + (tag || 'button') + '>';
  }
  /* Play section cover videos only while they're on screen. */
  var covObs = null;
  function mountCovers() {
    if (covObs) { covObs.disconnect(); covObs = null; }
    var els = root.querySelectorAll('.vbg[data-yt]'); if (!els.length || !window.IntersectionObserver) return;
    covObs = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        var el = en.target, id = el.dataset.yt;
        if (en.isIntersecting && !el.querySelector('iframe')) {
          /* The cover stays a dark card until the video is truly playing (yt.html tells us), so no frozen frame or play button shows. */
          var f = document.createElement('iframe');
          f.src = 'https://www.primalroots.fit/yt.html?c=1&v=' + id;
          f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.setAttribute('tabindex', '-1'); f.setAttribute('aria-hidden', 'true'); f.title = '';
          f.dataset.v = id; f.style.opacity = '0'; f.style.transition = 'opacity .8s';
          el.appendChild(f);
        } else if (!en.isIntersecting && el.querySelector('iframe')) { el.querySelector('iframe').remove(); }
      });
    }, { threshold: 0.2 });
    els.forEach(function (el) { covObs.observe(el); });
  }
  window.addEventListener('message', function (ev) {
    var m = ev.data; if (!m || m.prCover !== 'playing' || !/primalroots\.fit$/.test(String(ev.origin).replace(/^https?:\/\//, ''))) return;
    var fs = document.querySelectorAll('.vbg iframe'); for (var i = 0; i < fs.length; i++) if (fs[i].dataset.v === m.v && fs[i].contentWindow === ev.source) fs[i].style.opacity = '1';
  });
  function goalCover(g, lib) {
    var pick = lib.find(function (e) { return inRow(e, g, 'Start here') && ytId(e.video_url); }) || lib.find(function (e) { return inGoal(e, g) && ytId(e.video_url); });
    return pick ? ytId(pick.video_url) : '';
  }
  /* Goal cover clips are hosted on the site (sharp, instant, no YouTube buttons). Add a goal here once its clip is in media/covers. */
  var COVER_CLIPS = { 'Get Moving': 'get-moving', 'Move Better': 'move-better', 'Build Muscle': 'build-muscle', 'Get Faster': 'get-faster', 'Jump Higher': 'jump-higher', 'Power': 'power' };
  function coverClip(name) {
    var c = COVER_CLIPS[name]; if (!c) return '';
    var b = 'https://www.primalroots.fit/media/covers/' + c;
    return '<video src="' + b + '.mp4" poster="' + b + '.jpg" autoplay muted loop playsinline preload="auto" disablepictureinpicture aria-hidden="true"></video>';
  }
  function gCard(g, lib, tag) {
    var n = lib.filter(function (e) { return inGoal(e, g.name); }).length;
    return '<' + (tag || 'button') + ' class="vsec' + (tag ? ' banner' : '') + '"' + (tag ? '' : ' data-act="mgoal" data-v="' + esc(g.name) + '"') + '><div class="vbg">' + coverClip(g.name) + '</div><div class="vshade"></div>' +
      '<div class="vtxt"><span class="vcount">' + n + ' exercise' + (n === 1 ? '' : 's') + '</span><b>' + esc(g.name) + '</b><span class="vblurb">' + esc(g.blurb) + '</span></div></' + (tag || 'button') + '>';
  }
  function famCard(f) {
    var e = f.items[0], th = ytThumb(e.video_url, true), many = f.items.length > 1;
    var lv = many ? LEVELS.filter(function (l) { return f.items.some(function (x) { return (x.level || 'Build') === l; }); }) : [e.level || 'Build'];
    return '<button class="fcard" data-act="' + (many ? 'mfam' : 'openex') + '" data-id="' + esc(many ? f.key : e.id) + '">' +
      '<span class="fthumb">' + thumbImg(e, true) + (many ? '<i>' + f.items.length + ' variations</i>' : '') + '</span>' +
      '<b>' + esc(f.name) + '</b><span class="flvl">' + esc(lv.length > 1 ? lv[0] + ' to ' + lv[lv.length - 1] : lv[0]) + '</span></button>';
  }
  function famRow(f) {
    var e = f.items[0], th = ytThumb(e.video_url), many = f.items.length > 1;
    return '<button class="li tap mrow" data-act="' + (many ? 'mfam' : 'openex') + '" data-id="' + esc(many ? f.key : e.id) + '">' +
      '<span class="mthumb">' + (th ? '<img src="' + esc(th) + '" alt="" loading="lazy">' : '') + '</span>' +
      '<span class="mrtxt"><b>' + esc(f.name) + '</b><br><span class="small muted">' + (many ? f.items.length + ' variations · ' : '') + esc(e.level || 'Build') + (e.equipment ? ' · ' + esc(e.equipment) : '') + '</span></span></button>';
  }
  function upgradeCard() {
    if (IS_NATIVE || S.data.client) return '';
    return '<div class="upcard"><p class="label">Coming soon</p><h3>Want a plan built for you?</h3><p class="small">Take a quick quiz and Primal Roots Structured picks your program and tells you exactly what to do each day. $29/mo.</p></div>';
  }
  function memberLibrary() {
    var lib = memberLib(), qy = (S.mQ || '').trim().toLowerCase();
    var search = '<input id="mq" class="libsearch" type="search" placeholder="Search ' + lib.length + ' exercises" value="' + esc(S.mQ || '') + '" aria-label="Search exercises">';
    if (qy) {
      var hits = lib.filter(function (e) { return (e.name + ' ' + (e.family || '') + ' ' + (e.equipment || '') + ' ' + (e.cues || '') + ' ' + placesOf(e).join(' ')).toLowerCase().indexOf(qy) > -1; }).sort(byLevel);
      return '<div><p class="label">Search</p><h2>' + hits.length + ' result' + (hits.length === 1 ? '' : 's') + '</h2></div>' + search +
        '<div class="list">' + (hits.length ? hits.map(libRow).join('') : '<p class="muted small" style="padding:12px 0">Nothing matches that yet.</p>') + '</div>';
    }
    var goal = GOALS.find(function (g) { return g.name === S.mGoal; });
    if (!goal) {
      var gs = GOALS.filter(function (g) { return lib.some(function (e) { return inGoal(e, g.name); }); });
      return '<div class="mhero"><p class="label">Primal Roots</p><h2>What are you training for?</h2><p class="muted">Holistic, fascia-based training for every level. Pick a goal.</p></div>' + search +
        (gs.length ? '<div class="vlist">' + gs.map(function (g) { return gCard(g, lib); }).join('') + '</div>' : '<div class="empty"><h3>Library coming soon</h3><p class="small">' + COACH.name + ' is loading the exercises now. Check back shortly.</p></div>');
    }
    var inG = lib.filter(function (e) { return inGoal(e, goal.name); });
    if (S.mRow) {
      var fr = families(inG.filter(function (e) { return inRow(e, goal.name, S.mRow); }));
      return '<div><button class="chip" data-act="mrowall" data-v="" style="cursor:pointer">← ' + esc(goal.name) + '</button><h2 style="margin-top:10px">' + esc(S.mRow) + '</h2><p class="muted small">Easiest first.</p></div>' +
        '<div class="list">' + fr.map(famRow).join('') + '</div>';
    }
    var rows = goal.rows.map(function (r) { return [r, families(inG.filter(function (e) { return inRow(e, goal.name, r); }))]; }).filter(function (x) { return x[1].length; });
    return '<div><button class="chip" data-act="mgoal" data-v="" style="cursor:pointer">← All goals</button></div>' + gCard(goal, lib, 'div') +
      rows.map(function (x) {
        return '<div class="hrow"><div class="hhead"><h3>' + (x[0] === 'Start here' ? '★ ' : '') + esc(x[0]) + '</h3>' + (x[1].length > 4 ? '<button class="linkbtn" data-act="mrowall" data-v="' + esc(x[0]) + '">See all ' + x[1].length + '</button>' : '') + '</div>' +
          '<div class="hscroll">' + x[1].slice(0, 12).map(famCard).join('') + '</div></div>';
      }).join('') + (rows.length ? '' : '<div class="empty"><p class="small">Exercises for this goal are on the way.</p></div>') + upgradeCard();
  }
  function famView(key) {
    var lib = memberLib(), items = lib.filter(function (e) { return (e.family ? 'f:' + e.family.toLowerCase() : 'x:' + e.id) === key; }).sort(byLevel);
    if (!items.length) return '<div class="empty">Nothing here yet.</div>';
    return '<div><p class="label">' + items.length + ' variations · easiest first</p><h2>' + esc(items[0].family || items[0].name) + '</h2></div>' +
      LEVELS.map(function (l) { var it = items.filter(function (e) { return (e.level || 'Build') === l; }); return it.length ? '<p class="label" style="margin:10px 0 0">' + l + '</p><div class="list">' + it.map(libRow).join('') + '</div>' : ''; }).join('');
  }
  function exDetail(id) {
    var e = (S.data.library || []).find(function (x) { return String(x.id) === String(id); });
    if (!e) return '<div class="empty">That exercise is no longer in the library.</div>';
    var fav = S.data.favs && S.data.favs[e.id];
    return videoEmbed(e.video_url) +
      '<div><p class="label">' + esc([e.level, e.family].filter(Boolean).join(' · ') || 'Exercise') + '</p><h2>' + esc(e.name) + '</h2>' + (e.equipment ? '<p class="muted small">' + esc(e.equipment) + '</p>' : '') + '</div>' +
      '<div class="stats"><div class="stat"><b>' + esc(e.default_sets || '—') + '</b><span>Sets</span></div><div class="stat"><b>' + esc(e.default_reps || '—') + '</b><span>Reps</span></div><div class="stat"><b>' + esc(e.default_load || '—') + '</b><span>Load</span></div></div>' +
      (e.cues ? '<div class="card"><p class="label">Coaching cues</p><p style="white-space:pre-line;margin:0">' + esc(e.cues) + '</p></div>' : '') +
      '<button class="btn ' + (fav ? 'ghost ' : '') + 'block" data-act="fav" data-id="' + esc(e.id) + '">' + (fav ? 'Saved ✓ (tap to remove)' : 'Save to my list') + '</button>';
  }
  function mdLite(t) {
    var out = '', list = false;
    String(t || '').split(/\r?\n/).forEach(function (ln) {
      var l = ln.trim();
      if (/^- /.test(l)) { if (!list) { out += '<ul>'; list = true; } out += '<li>' + esc(l.slice(2)) + '</li>'; return; }
      if (list) { out += '</ul>'; list = false; }
      if (!l) return;
      if (/^## /.test(l)) out += '<h3>' + esc(l.slice(3)) + '</h3>'; else out += '<p>' + esc(l) + '</p>';
    });
    return out + (list ? '</ul>' : '');
  }
  function learnList() {
    var arts = (S.data.learn || []).filter(function (a) { return !a.hidden && a.section !== 'food'; });
    return '<div class="mhero"><p class="label">Learn</p><h2>Why we train this way</h2><p class="muted">Short reads on how fascia connects your body and why we train this way.</p></div>' +
      (arts.length ? '<div class="arts">' + arts.map(function (a, i) {
        return '<button class="art" data-act="openart" data-id="' + esc(a.id) + '"><span class="artn">' + String(i + 1).padStart(2, '0') + '</span><span class="artt"><b>' + esc(a.title) + '</b>' + (a.blurb ? '<span>' + esc(a.blurb) + '</span>' : '') + '</span><span class="arta" aria-hidden="true">→</span></button>';
      }).join('') + '</div>' : '<div class="empty"><h3>Coming soon</h3><p class="small">New reads are on the way.</p></div>');
  }
  function artView(id) {
    var a = (S.data.learn || []).find(function (x) { return String(x.id) === String(id); });
    if (!a) return '<div class="empty">That article is no longer here.</div>';
    return '<article class="artbody"><p class="label">Learn</p><h2>' + esc(a.title) + '</h2>' + (a.blurb ? '<p class="lede">' + esc(a.blurb) + '</p>' : '') +
      (a.video_url ? videoEmbed(a.video_url) : '') + mdLite(a.body) + '</article>';
  }
  function learnEditor() {
    var arts = S.data.learn;
    if (!arts) return '<div class="empty"><p>Run the latest Supabase setup SQL first, then come back to edit your Learn articles.</p></div>';
    return '<div><p class="label">Member app</p><h2>Learn articles</h2><p class="muted small">These show in the Learn tab. Use ## for a heading and - for a bullet point.</p></div>' +
      '<button class="btn block" data-act="artnew">+ New article</button>' +
      '<div class="list">' + arts.map(function (a, i) {
        return '<div class="li"><span><b>' + esc(a.title) + '</b>' + (a.hidden ? ' <span class="chip">Hidden</span>' : '') + '<br><span class="small muted">' + esc(a.blurb || '') + '</span></span>' +
          '<span style="display:flex;gap:4px;flex-shrink:0"><button class="chip" data-act="artmove" data-id="' + esc(a.id) + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="Move up">↑</button><button class="chip" data-act="artmove" data-id="' + esc(a.id) + '" data-d="1"' + (i === arts.length - 1 ? ' disabled' : '') + ' aria-label="Move down">↓</button><button class="chip" data-act="artedit" data-id="' + esc(a.id) + '">Edit</button></span></div>';
      }).join('') + '</div>';
  }
  function artForm() {
    var a = (S.data.learn || []).find(function (x) { return String(x.id) === String(S.subId); }) || {};
    return '<div><p class="label">' + (a.id ? 'Edit article' : 'New article') + '</p><h2>' + esc(a.title || 'New article') + '</h2></div><div class="form">' +
      '<div class="fld"><label for="ar_t">Title</label><input id="ar_t" value="' + esc(a.title || '') + '"></div>' +
      '<div class="fld"><label for="ar_b">Short description</label><input id="ar_b" value="' + esc(a.blurb || '') + '" placeholder="One line under the title"></div>' +
      '<div class="fld"><label for="ar_v">Video link (optional)</label><input id="ar_v" value="' + esc(a.video_url || '') + '" placeholder="YouTube link"></div>' +
      '<div class="fld"><label for="ar_body">Article</label><textarea id="ar_body" rows="16" placeholder="Write here. ## Heading, - bullet point">' + esc(a.body || '') + '</textarea></div>' +
      '<label class="tick"><input type="checkbox" id="ar_h"' + (a.hidden ? ' checked' : '') + '> <span><b>Hidden</b>: members won\'t see it</span></label>' +
      '<button class="btn block" data-act="artsave" data-id="' + esc(a.id || '') + '">Save article</button>' +
      (a.id ? '<button class="btn ghost block" data-act="artdel" data-id="' + esc(a.id) + '">Delete article</button>' : '') + '</div>';
  }
  function savedView() {
    var D = S.data, list = memberLib().filter(function (e) { return D.favs && D.favs[e.id]; });
    return '<div><p class="label">Your list</p><h2>Saved exercises</h2></div>' +
      (list.length ? '<div class="list">' + list.map(libRow).join('') + '</div>' : '<div class="empty"><h3>Nothing saved yet</h3><p class="small">Open any exercise and tap Save to build your own go-to list.</p><button class="btn ghost" data-tab="library">Browse the library</button></div>');
  }
  function memberStatus() {
    var m = S.data.membership; if (!m) return null;
    var end = m.current_period_end ? fmtShort(ymd(new Date(m.current_period_end))) : null;
    return { active: ['active', 'trialing', 'past_due'].indexOf(m.status) > -1, status: m.status, end: end };
  }
  function manageLine() {
    if (IS_NATIVE) return '<div class="card"><p class="label">Change or cancel your membership</p><p class="small" style="margin:4px 0 6px">Your membership is managed on the website where you joined. Go to:</p><p class="selectable" style="margin:0 0 6px;font:600 16px/1.2 var(--mono);user-select:all;-webkit-user-select:all">primalroots.fit/manage</p><p class="small muted" style="margin:0">Sign in there with this same email. The same link is in every receipt email.</p></div>';
    return MEMBER.portalUrl ? '<a class="btn ghost block" href="' + esc(MEMBER.portalUrl) + '" target="_blank" rel="noopener">Manage or cancel membership</a>' : '<p class="muted small">To change or cancel your membership, email ' + COACH.email + '.</p>';
  }
  function memberMe() {
    var ms = memberStatus();
    return '<div><p class="label">Account</p><h2>' + esc(S.session.user.email) + '</h2></div>' +
      '<div class="card"><div class="row"><p class="label">Membership</p><span class="chip ' + (ms && ms.active ? 'ok' : 'warn') + '">' + (ms ? (ms.status === 'past_due' ? 'Payment issue' : ms.active ? 'Active' : 'Inactive') : 'Active') + '</span></div>' +
      (ms && ms.end ? '<p class="small muted" style="margin:6px 0 0">' + (ms.active ? 'Renews ' : 'Ended ') + esc(ms.end) + '</p>' : '') + '</div>' +
      (isElite() ? '<div class="card"><div class="row"><p class="label">Plan</p><span class="chip ok">Elite Complex</span></div><div class="row" style="gap:10px;margin-top:8px"><button class="btn ghost" data-tab="saved" style="flex:1">Saved exercises</button><button class="btn ghost" data-act="equiz" style="flex:1">Retake quiz</button></div></div>'
        : !IS_NATIVE && S.tier === 'library' ? '<div class="card"><p class="label">Elite Complex</p><p style="margin:4px 0 10px">Get a plan built for you: a quick quiz, your training days, daily check-offs, food habits and a morning reminder.</p><a class="btn block" href="' + MEMBER.joinUrl + '#elite">See Elite Complex</a></div>' : '') +
      manageLine() + '<a class="card tap" href="mailto:' + COACH.support + '" style="text-decoration:none;color:inherit;display:block"><p class="label">Questions?</p><h3>Email support</h3><p class="small muted" style="margin:4px 0 0">' + COACH.support + '</p></a>' +
      '<button class="btn ghost block" data-act="signout">Sign out</button>' + deleteCard();
  }
  function paywall() {
    var email = esc(S.session.user.email), ms = memberStatus();
    return '<div class="empty" style="margin-top:20px"><h3>' + (ms && !ms.active ? 'Your membership has ended' : 'No membership found') + '</h3>' +
      '<p>You are signed in as <b>' + email + '</b>, and there is no active Primal Roots membership on this email.</p>' +
      (IS_NATIVE ? '<p class="small">Memberships are managed on the Primal Roots website. If you already joined, sign in with the email you used at checkout.</p>'
        : '<a class="btn block" href="' + MEMBER.joinUrl + '">Join the library</a><p class="small">Already joined? Make sure you signed in with the same email you used at checkout. It can take a minute to unlock.</p>') +
      '<p class="small">In-person client? ' + COACH.name + ' sets up your account under the email you gave him. Questions? Email ' + COACH.email + '.</p>' +
      '<button class="btn ghost block" data-act="recheck">Check again</button><button class="btn ghost block" data-act="signout">Sign out</button></div>' + deleteCard();
  }
  function deleteCard() {
    if (!S.confirmDel) return '<p class="small" style="text-align:center;margin-top:18px"><button class="linkbtn" data-act="delacct">Delete my account</button></p>';
    var ms = memberStatus();
    return '<div class="card" style="border-color:#A4471E"><p class="label">Delete account</p><p>This permanently deletes your login and saved exercises. It can\'t be undone.</p>' +
      (ms && ms.active ? '<p class="small"><b>Cancel your membership first</b> so you aren\'t billed again. ' + (IS_NATIVE ? 'Go to primalroots.fit/manage to cancel it.' : (MEMBER.portalUrl ? '<a href="' + esc(MEMBER.portalUrl) + '" target="_blank" rel="noopener">Manage membership</a>.' : 'Email ' + COACH.support + ' to cancel.')) + '</p>' : '') +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn ghost" data-act="delcancel">Keep it</button><button class="btn" style="background:#A4471E;border-color:#A4471E" data-act="delconfirm">Delete forever</button></div></div>';
  }

  /* ---------- exercise library ---------- */
  var CATS = ['Warm-ups & Fascia Flow', 'Mobility & Elasticity', 'Feet & Ankles', 'Vertical Jump', 'Speed & Agility', 'Power', 'Upper Body', 'Lower Body', 'Core & Rotation', 'Hand-Eye Coordination', 'Conditioning'];
  var CAT_BLURB = { 'Warm-ups & Fascia Flow': 'Wake up the body and get the fascia moving before you train.', 'Mobility & Elasticity': 'Range of motion, springiness and joints that last.', 'Feet & Ankles': 'Strong, springy feet are the root of everything.', 'Vertical Jump': 'Plyos, landings and reactive work to jump higher.', 'Speed & Agility': 'Acceleration, footwork and change of direction.', 'Power': 'Explosive kettlebell, mace and medicine ball work.', 'Upper Body': 'Chest, back, shoulders and arms.', 'Lower Body': 'Leg strength and size, for performance and looks.', 'Core & Rotation': 'Rotation, anti-rotation and static holds.', 'Hand-Eye Coordination': 'Reaction, tracking and catching drills.', 'Conditioning': 'Carries, engine work and finishers.' };
  /* Old section names still import into the right new section. */
  var CAT_ALIAS = { 'feet & ankles': 'Feet & Ankles', 'feet': 'Feet & Ankles', 'legs': 'Lower Body', 'chest': 'Upper Body', 'back': 'Upper Body', 'shoulders': 'Upper Body', 'arms': 'Upper Body', 'core': 'Core & Rotation', 'rotation': 'Core & Rotation', 'static holds': 'Core & Rotation', 'plyos': 'Power', 'carries': 'Conditioning', 'mobility': 'Mobility & Elasticity', 'warm-ups': 'Warm-ups & Fascia Flow', 'warmups': 'Warm-ups & Fascia Flow', 'vertical': 'Vertical Jump', 'speed': 'Speed & Agility', 'agility': 'Speed & Agility', 'hand-eye': 'Hand-Eye Coordination' };
  var OLD_FOCUS = { legs: 'Legs', chest: 'Chest', back: 'Back', shoulders: 'Shoulders', arms: 'Arms', carries: 'Carries', 'static holds': 'Static holds', rotation: 'Rotation', plyos: 'Plyos' };
  var GROUPS = [['Strength, Power & Aesthetics', 'Functional and rotational strength, power, speed and vertical, plus muscle and aesthetics.'], ['Mobility & Fascia', 'Fascial flow, mobility, low back and hips, feet and elasticity.']];
  var SEC_GROUP = {};
  /* Goals layout: exercises list the goal rows they belong to as "Goal::Row". */
  var GOALS = [
    { name: 'Get Moving', blurb: 'Brand new, or carrying some extra weight? Start here. Easy, low-impact moves to get you going.', rows: ['Start here', 'Seated & Supported', 'Standing Basics', 'Easy Flow', 'Walk & Build Up'] },
    { name: 'Move Better', blurb: 'Gentle, foundational bodyweight work for your feet, hips, low back and flow.', rows: ['Start here', 'Feet & Foot-to-Glute', 'Hips & Low Back', 'Flow, Spine & Shoulders'] },
    { name: 'Build Muscle', blurb: 'Loaded strength for size and shape.', rows: ['Start here', 'Push', 'Pull', 'Legs & Glutes'] },
    { name: 'Power', blurb: 'Explosive rotation, throws and upper body, with a core that transfers force.', rows: ['Start here', 'Throws & Slams', 'Explosive Upper', 'Explosive Lower', 'Landmine', 'Mace', 'Core & Rotation'] },
    { name: 'Jump Higher', blurb: 'Springy feet, strong hips and explosive jumps.', rows: ['Start here', 'Foundation', 'Plyos & Jumps', 'Power Builders'] },
    { name: 'Get Faster', blurb: 'Sprint mechanics, quick feet and a bigger engine.', rows: ['Start here', 'Foundation', 'Sprint Drills', 'Footwork & Agility', 'Conditioning'] }
  ];
  var GOAL_NAMES = GOALS.map(function (g) { return g.name; });
  var LEVELS = ['Foundation', 'Build', 'Advanced'];
  function placesOf(e) { var p = (e.places || []).map(function (x) { return x === 'Jump Higher::Landings' ? 'Jump Higher::Plyos & Jumps' : x.indexOf('Rotational Power::') === 0 ? 'Power::' + x.slice(18) : x; }).map(function (x) { return x === 'Power::Rotations' || x === 'Power::Core' ? 'Power::Core & Rotation' : x; }); return p.filter(function (x, i) { return p.indexOf(x) === i; }); }
  function inGoal(e, g) { return placesOf(e).some(function (p) { return p.indexOf(g + '::') === 0; }); }
  function inRow(e, g, r) { return placesOf(e).indexOf(g + '::' + r) > -1; }
  function lvlIdx(e) { var i = LEVELS.indexOf(e.level); return i < 0 ? 1 : i; }
  function byLevel(a, b) { return lvlIdx(a) - lvlIdx(b) || a.name.localeCompare(b.name); }
  /* Group exercises into families: one card per family, variations inside. */
  function families(list) {
    var map = {}, out = [];
    list.slice().sort(byLevel).forEach(function (e) {
      var k = 'x:' + e.id;
      if (!map[k]) { map[k] = { key: k, name: e.family || e.name, items: [] }; out.push(map[k]); }
      map[k].items.push(e);
    });
    out.forEach(function (f) { if (f.items.length === 1) f.name = f.items[0].name; });
    return out.sort(function (a, b) { return lvlIdx(a.items[0]) - lvlIdx(b.items[0]) || a.name.localeCompare(b.name); });
  }
  /* One-time guess of goals, level and family from the old sections, names and equipment. Wade reviews it in Quick sort. */
  var FAMILY_RULES = [[/back extension/i, 'Back extensions'], [/samurai|seiza/i, 'Samurai & seiza sitting'], [/push.?up/i, 'Push-ups'], [/(lunge.*(hold|iso))|(iso.*lunge)/i, 'Lunge holds'], [/landmine.*press|press.*landmine/i, 'Landmine presses'], [/landmine/i, 'Landmine rotations'], [/hip thrust|glute bridge|glute drive/i, 'Hip thrusts & bridges'], [/stability ball/i, 'Stability ball core'], [/slam/i, 'Med ball slams'], [/\brows?\b/i, 'Rows'], [/arm (circle|swing)|arm swings|loose arm/i, 'Arm swings & circles'], [/\broll/i, 'Rolls'], [/split squat/i, 'Split squats'], [/step.?up/i, 'Step-ups'], [/sldl|single.?leg (rdl|deadlift)/i, 'Single-leg RDLs'], [/deep squat/i, 'Deep squat holds'], [/squat/i, 'Squats'], [/lunge/i, 'Lunges'], [/kb swing|kettlebell swing/i, 'KB swings'], [/heel raise|calf raise/i, 'Heel raises'], [/marble/i, 'Marble work'], [/towel/i, 'Towel curls'], [/bear|crawl/i, 'Crawls'], [/twist/i, 'Twists'], [/press/i, 'Presses'], [/punch/i, 'Punches']];
  function guessFamily(n) { for (var i = 0; i < FAMILY_RULES.length; i++) if (FAMILY_RULES[i][0].test(n)) return FAMILY_RULES[i][1]; return null; }
  function guessLevel(e) {
    var n = e.name + ' ' + (e.equipment || '');
    if (/plyo|explosive|advanced|weighted|crossover|depth|single.?leg back extension|clap/i.test(n)) return 'Advanced';
    if (/hold|iso\b|sitting|seiza|samurai|circle|arm swing|walk|curl|marble|rock|flow|stretch|towel|heel raise|head roll|trunk twist|loose/i.test(n)) return 'Foundation';
    return 'Build';
  }
  function guessPlaces(e) {
    var n = e.name, P = {}, add = function (x) { P[x] = 1; };
    var loaded = /kettlebell|\bkb\b|landmine|barbell|dumbbell|plate|mace|cable|med ball|weighted|club/i.test(n + ' ' + (e.equipment || ''));
    [e.category].concat(e.extra_sections || []).forEach(function (c) {
      if (c === 'Feet & Ankles') { add('Move Better::Feet & Foot-to-Glute'); if (/lunge|ball of foot|slant|heel raise|iso|hold/i.test(n)) { add('Jump Higher::Foundation'); add('Get Faster::Foundation'); } }
      else if (c === 'Low Back & Hips' || c === 'Mobility & Elasticity') add(/arm|shoulder|neck|head|spine|trunk|forearm|thoracic/i.test(n) ? 'Move Better::Flow, Spine & Shoulders' : 'Move Better::Hips & Low Back');
      else if (c === 'Warm-ups & Fascia Flow') add(/foot|feet|toe|marble|samurai|seiza/i.test(n) ? 'Move Better::Feet & Foot-to-Glute' : 'Move Better::Flow, Spine & Shoulders');
      else if (c === 'Upper Body') add(/row|pull|curl|chin/i.test(n) ? 'Build Muscle::Pull' : 'Build Muscle::Push');
      else if (c === 'Lower Body') { add('Build Muscle::Legs & Glutes'); if (/ball of foot|iso|hold|slant/i.test(n)) add('Jump Higher::Foundation'); }
      else if (c === 'Core & Rotation') add(/landmine/i.test(n) ? 'Power::Landmine' : /mace|club/i.test(n) ? 'Power::Mace' : /slam|throw|toss|pass/i.test(n) ? 'Power::Throws & Slams' : /twist|rotat|swing|pendulum|windmill|golf/i.test(n) ? 'Power::Core & Rotation' : 'Power::Core & Rotation');
      else if (c === 'Power') add(/slam|throw|toss|pass|punch/i.test(n) ? 'Power::Throws & Slams' : /landmine/i.test(n) ? 'Power::Landmine' : /mace|club/i.test(n) ? 'Power::Mace' : 'Jump Higher::Power Builders');
      else if (c === 'Vertical Jump') add(/iso|hold|heel|ball of foot/i.test(n) ? 'Jump Higher::Foundation' : 'Jump Higher::Plyos & Jumps');
      else if (c === 'Speed & Agility') add(/sprint|skip|knee|drive/i.test(n) ? 'Get Faster::Sprint Drills' : 'Get Faster::Footwork & Agility');
      else if (c === 'Hand-Eye Coordination') add('Get Faster::Footwork & Agility');
      else if (c === 'Conditioning') add('Get Faster::Conditioning');
    });
    var out = Object.keys(P);
    if (loaded && out.some(function (x) { return x.indexOf('Move Better::') !== 0; })) out = out.filter(function (x) { return x.indexOf('Move Better::') !== 0; });
    return out;
  }
  function inSec(e, c) { return e.category === c || (e.extra_sections || []).indexOf(c) > -1; }
  function findCat(x) { x = String(x || '').trim().toLowerCase(); return CATS.find(function (k) { return k.toLowerCase() === x; }) || CAT_ALIAS[x] || null; }
  function libMatches(e, f, qy) { return (!f || (f === '__unsorted' ? !placesOf(e).length : f === '__drafts' ? e.hidden : f === '__resorted' ? !!qsLoad()[e.id] : f === '__pub' ? !e.hidden : GOAL_NAMES.indexOf(f) > -1 ? inGoal(e, f) : inSec(e, f))) && (!qy || (e.name + ' ' + (e.equipment || '') + ' ' + (e.cues || '')).toLowerCase().indexOf(qy) > -1); }
  function coachLibrary() {
    var D = S.data, lib = D.library || [], f = S.libCat || '', qy = (S.libQ || '').toLowerCase();
    var list = lib.filter(function (e) { return libMatches(e, f, qy); });
    var withVid = lib.filter(function (e) { return e.video_url; }).length;
    var lv = S.libView || 'ex', segs = [['ex', 'Exercises'], ['tpl', 'Templates'], ['meals', 'Meals'], ['habits', 'Habits'], ['foods', 'Foods']];
    return '<div class="row"><div><p class="label">' + (lv === 'ex' ? lib.length + ' exercises · ' + withVid + ' with video' : 'Library') + '</p><h2>' + { ex: 'Exercises', tpl: 'Templates', meals: 'Meal guide', habits: 'Daily habits', foods: 'Food list' }[lv] + '</h2></div>' + (lv === 'ex' ? '<button class="btn mini" data-act="newlib">+ New</button>' : '') + '</div>' +
      '<div class="seg five" role="group">' + segs.map(function (x) { return '<button aria-pressed="' + (lv === x[0] ? 'true' : 'false') + '" data-act="libview" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (lv === 'tpl' ? templatesList() : lv === 'meals' ? mealGuideEditor() : lv === 'habits' ? habitsEditor() : lv === 'foods' ? coachFoods() :
      '<input id="libq" class="libsearch" type="search" placeholder="Search exercises" value="' + esc(S.libQ || '') + '" aria-label="Search exercises">' +
      (function () {
        var nU = lib.filter(function (e) { return !placesOf(e).length; }).length, nD = lib.filter(function (e) { return e.hidden; }).length;
        var ready = lib.filter(function (e) { return e.hidden && placesOf(e).length; }).length;
        return (nD ? '<div class="card"><p class="label">Review queue</p><p class="small" style="margin:4px 0 10px">' + nD + ' draft' + (nD === 1 ? '' : 's') + ' hidden from members' + (nU ? ', ' + nU + ' still unsorted' : '') + '. Tap one, watch the video, pick its section and save.</p>' +
          '<button class="btn block" data-act="qsstart">Quick sort (' + nD + ' to review)</button>' +
          (ready ? '<button class="btn ghost block" data-act="pubdrafts" style="margin-top:8px">Publish ' + ready + ' sorted draft' + (ready === 1 ? '' : 's') + ' without reviewing</button>' : '') + '</div>' : '') +
          '<div class="cats">' + (nU ? '<button class="chip' + (f === '__unsorted' ? ' on' : '') + '" data-act="libcat" data-v="__unsorted" style="border-color:var(--rust);color:var(--rust)">Unsorted ' + nU + '</button>' : '') +
          (nD ? '<button class="chip' + (f === '__drafts' ? ' on' : '') + '" data-act="libcat" data-v="__drafts">Drafts ' + nD + '</button>' : '') + '</div>';
      })() + (function () {
        var done = qsLoad(), nR = lib.filter(function (e) { return done[e.id]; }).length, nP = lib.filter(function (e) { return !e.hidden; }).length;
        return (nP || nR) ? '<div class="cats">' + (nP ? '<button class="chip' + (f === '__pub' ? ' on' : '') + '" data-act="libcat" data-v="__pub">Published ' + nP + '</button>' : '') + (nR ? '<button class="chip' + (f === '__resorted' ? ' on' : '') + '" data-act="libcat" data-v="__resorted">Re-sorted today ' + nR + '</button>' : '') + '</div>' : '';
      })() +
      '<div class="cats"><button class="chip' + (!f ? ' on' : '') + '" data-act="libcat" data-v="">All</button>' + GOAL_NAMES.map(function (c) { var n = lib.filter(function (e) { return inGoal(e, c); }).length; return n ? '<button class="chip' + (f === c ? ' on' : '') + '" data-act="libcat" data-v="' + esc(c) + '">' + esc(c) + ' ' + n + '</button>' : ''; }).join('') + '</div>' +
      '<div class="list">' + (list.length ? list.map(function (e) { return '<button class="li tap" data-act="editlib" data-id="' + e.id + '"><span><b>' + esc(e.name) + '</b>' + (e.hidden ? ' <span class="chip">Draft</span>' : '') +  (placesOf(e).length ? '' : ' <span class="chip" style="color:var(--rust);border-color:var(--rust)">No goal</span>') + '<br><span class="small muted">' + esc(e.category) + (e.equipment ? ' · ' + esc(e.equipment) : '') + ' · ' + (e.default_sets || '') + ' × ' + esc(e.default_reps || '') + '</span></span>' + (e.video_url ? '<span class="chip ok">Video</span>' : '<span class="chip">No video</span>') + '</button>'; }).join('') : '<p class="muted small" style="padding:12px 0">' + (lib.length ? 'No exercises match.' : 'Your library is empty. Run the library setup code in Supabase, or add exercises with + New.') + '</p>') + '</div>' +
      '<button class="btn ghost block" data-act="libimport">Import from spreadsheet</button>' +
      '<button class="btn block" data-act="cvfix">Fix covers</button><p class="small muted" style="margin:-4px 0 6px">Go through every exercise picture fast and fix the ones that look off.</p>' +
      '<button class="btn block" data-act="rsopen">Sort by row</button><p class="small muted" style="margin:-4px 0 6px">Pick a row, then tap every exercise that belongs in it.</p>' +
      '<button class="btn ghost block" data-act="qsall">' + (function () { var L = S.data.library || [], n = L.filter(function (x) { return !placesOf(x).length; }).length; return n ? 'Continue sorting · ' + n + ' left' : 'All sorted ✓'; })() + '</button>' +
      '<button class="btn ghost block" data-go="learnedit">Edit Learn articles</button>' +
      '<button class="btn block" data-act="asmember">View as a Library member</button><button class="btn ghost block" data-act="aselite">View as an Elite Complex member</button>');
  }
  function libForm() {
    var e = (S.data.library || []).find(function (x) { return x.id === S.libEditId; }) || {};
    return (e.video_url ? videoEmbed(e.video_url) : '') + '<div><p class="label">' + (e.id ? 'Edit exercise' : 'New exercise') + (e.id && CATS.indexOf(e.category) < 0 ? ' · <span style="color:var(--rust)">Unsorted: pick a section</span>' : '') + '</p><h2>' + esc(e.name || 'New exercise') + '</h2></div><div class="form">' +
      '<div class="fld"><label for="lb_name">Name *</label><input id="lb_name" value="' + esc(e.name || '') + '"></div>' +
      (function () { if (S.lfFor !== (e.id || 'new')) { S.lfFor = e.id || 'new'; S.lfSel = e.id ? placesOf(e).slice() : []; S.lfLvl = e.level || (e.id ? guessLevel(e) : 'Foundation'); S.lfThumb = e.thumb || ''; S.lfCrop = e.crop || ''; } return goalPick('lfSel') + lvlPick('lfLvl') + coverPick('lfThumb', e) + cropPick('lfCrop'); })() +
      '<div class="fld"><label for="lb_eq">Equipment</label><input id="lb_eq" value="' + esc(e.equipment || '') + '" placeholder="Kettlebell"></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px"><div class="fld"><label for="lb_sets">Sets</label><input id="lb_sets" placeholder="3 or 1-3" value="' + esc(e.default_sets || 3) + '"></div><div class="fld"><label for="lb_reps">Reps</label><input id="lb_reps" value="' + esc(e.default_reps || '') + '" placeholder="10"></div><div class="fld"><label for="lb_load">Load</label><input id="lb_load" value="' + esc(e.default_load || '') + '" placeholder="16 kg"></div></div>' +
      '<div class="fld"><label for="lb_cues">Coaching cues</label><textarea id="lb_cues" rows="3">' + esc(e.cues || '') + '</textarea></div>' +
      '<div class="fld"><label for="lb_vid">Demo video link</label><input id="lb_vid" value="' + esc(e.video_url || '') + '" placeholder="YouTube (unlisted), Google Drive or Bunny link"></div>' +
      '<label class="tick"><input type="checkbox" id="lb_hidden"' + (e.hidden ? ' checked' : '') + '> <span><b>Draft</b>: hide from members until it\'s ready</span></label>' +

      '<button class="btn block" data-act="savelib" data-id="' + (e.id || '') + '">Save exercise</button>' +
      (e.id ? '<button class="x" style="width:auto;padding:0 10px;justify-self:start" data-act="dellib" data-id="' + e.id + '">Delete from library</button>' : '') + '</div>';
  }
  var QS_PRESETS = [['3', '10'], ['3', '8 each'], ['3', '12'], ['4', '6'], ['3', '30s'], ['2', '60s'], ['1', '30-60s'], ['3', '20 yd']];
  function qsLoad() { try { return JSON.parse(localStorage.getItem('pr_resort_done') || '{}') || {}; } catch (x) { return {}; } }
  function qsStore() { try { localStorage.setItem('pr_resort_done', JSON.stringify(S.qsDone || {})); } catch (x) {} }
  function qsHist() { try { return JSON.parse(localStorage.getItem('pr_resort_hist') || '[]') || []; } catch (x) { return []; } }
  function qsHistAdd(id) { var h = qsHist().filter(function (x) { return x !== id; }); h.push(id); try { localStorage.setItem('pr_resort_hist', JSON.stringify(h.slice(-500))); } catch (x) {} }
  function qsQueue() {
    var lib = S.data.library || [];
    if (S.qsAll) return lib.slice().sort(function (a, b) { return (a.hidden ? 1 : 0) - (b.hidden ? 1 : 0) || String(a.category).localeCompare(String(b.category)) || a.name.localeCompare(b.name); }).filter(function (e) { return !placesOf(e).length && !(S.qsSkip || {})[e.id]; });
    var un = lib.filter(function (e) { return e.hidden && !placesOf(e).length; }), dr = lib.filter(function (e) { return e.hidden && placesOf(e).length; });
    return un.concat(dr).filter(function (e) { return !(S.qsSkip || {})[e.id]; });
  }
  function secPick(key) {
    var sel = S[key] || [];
    var btn = function (c) { var i = sel.indexOf(c); return '<button type="button" class="qsec' + (i === 0 ? ' on' : i > 0 ? ' on2' : '') + '" data-act="secpick" data-k="' + key + '" data-v="' + esc(c) + '">' + (i === 0 ? '★ ' : '') + esc(c) + '</button>'; };
    return '<div class="fld"><label>Sections <span class="muted small" style="font-weight:400">(tap all that fit, ★ = main home)</span></label>' + GROUPS.map(function (g) {
        var cs = CATS.filter(function (c) { return SEC_GROUP[c] === g[0]; }); if (!cs.length) return '';
        return '<p class="qsgl">' + esc(g[0]) + '</p><div class="qsecs">' + cs.map(btn).join('') + '</div>';
      }).join('') + (function () { var rest = CATS.filter(function (c) { return GROUPS.every(function (g) { return SEC_GROUP[c] !== g[0]; }); }); return rest.length ? '<div class="qsecs" style="margin-top:8px">' + rest.map(btn).join('') + '</div>' : ''; })() + '</div>';
  }
  function goalPick(key) {
    var sel = S[key] || [];
    return '<div class="fld"><label>Goals <span class="muted small" style="font-weight:400">(tap every row it truly belongs in. ★ Start here = a top pick)</span></label>' + GOALS.map(function (g) {
      return '<p class="qsgl">' + esc(g.name) + '</p><div class="qsecs">' + g.rows.map(function (r) { var v = g.name + '::' + r, on = sel.indexOf(v) > -1; return '<button type="button" class="qsec' + (on ? ' on' : '') + '" data-act="gpick" data-k="' + key + '" data-v="' + esc(v) + '">' + (r === 'Start here' ? '★ ' : '') + esc(r) + '</button>'; }).join('') + '</div>';
    }).join('') + '</div>';
  }
  function lvlPick(key) {
    var cur = S[key];
    return '<div class="fld"><label>Level</label><div class="qsecs">' + LEVELS.map(function (l) { return '<button type="button" class="qsec' + (cur === l ? ' on' : '') + '" data-act="lpick" data-k="' + key + '" data-v="' + l + '">' + l + '</button>'; }).join('') + '</div></div>';
  }
  function famField(id, val0) {
    var fams = []; (S.data.library || []).forEach(function (e) { if (e.family && fams.indexOf(e.family) < 0) fams.push(e.family); }); fams.sort();
    return '<div class="fld"><label for="' + id + '">Family <span class="muted small" style="font-weight:400">(groups variations into one card; leave blank if it stands alone)</span></label><input id="' + id + '" list="famlist" value="' + esc(val0 || '') + '" placeholder="e.g. Lunge holds"><datalist id="famlist">' + fams.map(function (f) { return '<option value="' + esc(f) + '">'; }).join('') + '</datalist></div>';
  }
  function initSel(e) { return (CATS.indexOf(e.category) > -1 ? [e.category] : []).concat((e.extra_sections || []).filter(function (z) { return CATS.indexOf(z) > -1 && z !== e.category; })); }
  function cvOk() { try { return JSON.parse(localStorage.getItem('pr_cover_ok') || '{}') || {}; } catch (x) { return {}; } }
  function cvList() {
    var lib = S.data.library || [], ok = cvOk(), g = S.cvG || '', f = S.cvF || 'todo';
    return lib.filter(function (e) { return ytId(e.video_url) && (!g || inGoal(e, g)) && (f === 'all' || !ok[e.id]); }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  }
  function coverFix() {
    var lib = S.data.library || [], ok = cvOk(), list = cvList(), e = S.cvId && lib.find(function (x) { return x.id === S.cvId; });
    var chip = function (act, v, label, on) { return '<button class="chip' + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + esc(v) + '" style="cursor:pointer">' + esc(label) + '</button>'; };
    if (e) {
      var id = ytId(e.video_url), b = 'https://i.ytimg.com/vi/' + id + '/', cur = String(e.thumb || ''), ids = S.cvList || [], i = ids.indexOf(e.id);
      var frames = [['', 'Auto'], ['1', 'Early'], ['2', 'Middle'], ['3', 'Late']].map(function (o) {
        var ch = o[0] ? [b + 'sd' + o[0] + '.jpg', b + 'hq' + o[0] + '.jpg'] : [b + 'oar2.jpg', b + 'hqdefault.jpg'];
        return '<button type="button" class="cp' + (cur === o[0] ? ' on' : '') + '" data-act="cvframe" data-v="' + o[0] + '"><span><img class="' + cropCls(e.crop) + '" src="' + esc(ch[0]) + '" data-chain="' + esc(ch[1]) + '" alt="" onload="prImg(this)" onerror="prImgErr(this)"></span><i>' + o[1] + '</i></button>';
      }).join('');
      return '<div><p class="label">Fix covers' + (i > -1 ? ' · ' + (i + 1) + ' of ' + ids.length : '') + '</p><h2>' + esc(e.name) + '</h2><p class="small muted">Every tap saves right away. This is exactly how the card looks.</p></div>' +
        '<div class="cvbig"><span class="fthumb">' + thumbImg(e, true) + '</span></div>' +
        '<div class="fld"><label>Cover picture</label><div class="covpick">' + frames + '</div></div>' +
        cropRows(e.crop || '', 'cvcrop') +
        '<div class="row" style="gap:10px;margin-top:16px"><button class="btn ghost" data-act="cvprev"' + (i > 0 ? '' : ' disabled') + '>← Previous</button><button class="btn" data-act="cvgood" style="flex:1">Looks good · Next →</button></div>' +
        '<button class="btn ghost block" data-act="cvgrid" style="margin-top:10px">Back to all covers</button>';
    }
    var nTodo = lib.filter(function (x) { return ytId(x.video_url) && !ok[x.id]; }).length;
    return '<div><p class="label">Fix covers</p><h2>Tap any card that looks off</h2><p class="small muted">Cards show exactly how members see them. Fix the bad ones; tap “Looks good” to move through fast. Checked ones drop off the “To check” list.</p></div>' +
      '<div class="cats wrap">' + chip('cvfil', 'todo', 'To check ' + nTodo, (S.cvF || 'todo') === 'todo') + chip('cvfil', 'all', 'All', S.cvF === 'all') + '</div>' +
      '<div class="cats wrap">' + chip('cvgoal', '', 'Every goal', !S.cvG) + GOALS.map(function (x) { return chip('cvgoal', x.name, x.name, S.cvG === x.name); }).join('') + '</div>' +
      (list.length ? '<button class="btn block" data-act="cvopen" data-id="' + list[0].id + '">Start with the first one →</button>' : '') +
      '<div class="rsgrid">' + (list.length ? list.map(function (x) {
        return '<button class="rstile" data-act="cvopen" data-id="' + x.id + '"><span class="fthumb">' + thumbImg(x) + '</span><b>' + esc(x.name) + '</b></button>';
      }).join('') : '<p class="small muted">All checked. Nice.</p>') + '</div>';
  }
  async function cvSave(id, patch) {
    var e = (S.data.library || []).find(function (x) { return x.id === id; }); if (!e) return;
    var old = {}; Object.keys(patch).forEach(function (k) { old[k] = e[k]; e[k] = patch[k]; }); draw();
    var rr = await sb.from('exercise_library').update(patch).eq('id', id);
    if (rr.error) { Object.keys(old).forEach(function (k) { e[k] = old[k]; }); draw(); toast(/crop/.test(rr.error.message || '') ? 'Run the latest SQL file in Supabase first (it adds the crop setting).' : 'Did not save. Check your connection and tap again.'); }
  }
  function rowSort() {
    var lib = S.data.library || [], g = GOALS.find(function (x) { return x.name === S.rsG; }) || GOALS[0];
    var r = g.rows.indexOf(S.rsR) > -1 ? S.rsR : g.rows[0], key = g.name + '::' + r, f = S.rsF || 'all', qy = (S.rsQ || '').trim().toLowerCase();
    S.rsG = g.name; S.rsR = r;
    var list = lib.filter(function (e) { return (f === 'all' || (f === 'none' ? !placesOf(e).length : placesOf(e).indexOf(key) > -1)) && (!qy || (e.name + ' ' + (e.equipment || '')).toLowerCase().indexOf(qy) > -1); }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var nIn = lib.filter(function (e) { return placesOf(e).indexOf(key) > -1; }).length, nNone = lib.filter(function (e) { return !placesOf(e).length; }).length;
    var chip = function (act, v, label, on) { return '<button class="chip' + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + esc(v) + '" style="cursor:pointer">' + esc(label) + '</button>'; };
    return '<div><p class="label">Sort by row</p><h2>' + esc(g.name) + ' › ' + (r === 'Start here' ? '★ ' : '') + esc(r) + '</h2><p class="small muted">Tap every exercise that belongs in this row. Taps save right away. An exercise can be in as many rows as you want.</p></div>' +
      '<div class="cats wrap">' + GOALS.map(function (x) { return chip('rsgoal', x.name, x.name, x.name === g.name); }).join('') + '</div>' +
      '<div class="cats wrap">' + g.rows.map(function (x) { var n = lib.filter(function (e) { return placesOf(e).indexOf(g.name + '::' + x) > -1; }).length; return chip('rsrow', x, (x === 'Start here' ? '★ ' : '') + x + ' ' + n, x === r); }).join('') + '</div>' +
      '<div class="cats wrap">' + chip('rsfil', 'all', 'All ' + lib.length, f === 'all') + chip('rsfil', 'none', 'Not in any row ' + nNone, f === 'none') + chip('rsfil', 'in', 'In this row ' + nIn, f === 'in') + '</div>' +
      '<input id="rsq" class="libsearch" type="search" placeholder="Search" value="' + esc(S.rsQ || '') + '" aria-label="Search exercises">' +
      '<div class="rsgrid">' + (list.length ? list.map(function (e) {
        var th = ytThumb(e.video_url), on = placesOf(e).indexOf(key) > -1;
        return '<button class="rstile' + (on ? ' on' : '') + '" data-act="rstog" data-id="' + e.id + '" aria-pressed="' + on + '"><span class="rsimg">' + thumbImg(e) + '</span><b>' + esc(e.name) + '</b>' + (e.hidden ? '<span class="small muted">Draft</span>' : '') + '</button>';
      }).join('') : '<p class="small muted">Nothing here.</p>') + '</div>' +
      '<button class="btn ghost block" data-act="rswipe" style="margin-top:24px;color:var(--rust);border-color:var(--rust)">Clear every exercise out of every row</button>';
  }
  function quickSort() {
    var q0 = qsQueue(), e = q0[0], total = (S.data.library || []).length, left = q0.length, hist = qsHist();
    if (S.qsBackId) { var be = (S.data.library || []).find(function (x) { return x.id === S.qsBackId; }); if (be) e = be; else S.qsBackId = null; }
    var hi = S.qsBackId ? hist.indexOf(S.qsBackId) : hist.length;
    var nav = '<div class="row" style="gap:8px;margin:0 0 10px">' + (hi > 0 ? '<button class="btn ghost mini" data-act="qsprev">← Previous</button>' : '<span></span>') +
      (S.qsBackId ? '<span class="small muted">Going back · ' + (hist.length - hi) + ' behind</span><button class="btn ghost mini" data-act="qsnext">Next →</button>' : '') + '</div>';
    if (!e && hist.length) return nav + '<div class="empty" style="margin-top:20px"><h3>' + (S.qsAll ? 'All ' + total + ' re-sorted' : 'All caught up') + '</h3><p>Tap Previous to go back and fix any you already did.</p>' + (S.qsAll ? '' : '') + '</div>';
    if (!e && S.qsAll) return '<div class="empty" style="margin-top:20px"><h3>All ' + total + ' re-sorted</h3><p>Every exercise is in at least one row. To fix one, use Previous or tap it in the Library list.</p><button class="btn ghost" data-act="qsrestart">Start over from the top</button></div>';
    if (!e) return '<div class="empty" style="margin-top:20px"><h3>All caught up</h3><p>Every exercise has been reviewed and published.' + (Object.keys(S.qsSkip || {}).length ? ' You skipped ' + Object.keys(S.qsSkip).length + '; they\'re still drafts.' : '') + '</p><button class="btn ghost" data-act="qsreset">Go through skipped ones</button></div>';
    if (!S.qsSel || S.qsFor !== e.id) { S.qsFor = e.id; S.qsSel = placesOf(e).slice(); S.qsLvl = e.level || guessLevel(e); S.qsThumb = e.thumb || ''; S.qsCrop = e.crop || ''; }
    return nav + videoEmbed(e.video_url) +
      '<div class="row"><p class="label">' + (S.qsBackId ? 'Editing one you already did' : S.qsAll ? left + ' left · ' + (S.data.library || []).filter(function (x) { return placesOf(x).length; }).length + ' done' + (Object.keys(S.qsSkip || {}).length ? ' · ' + Object.keys(S.qsSkip).length + ' skipped' : '') : left + ' left to review · ' + (total - left) + ' done') + '</p><button class="chip" data-act="qsskip" data-id="' + esc(e.id) + '">Skip</button></div>' +
      '<div class="form">' +
      '<div class="fld"><label for="qs_name">Name</label><input id="qs_name" value="' + esc(e.name) + '"></div>' +
      goalPick('qsSel') + lvlPick('qsLvl') + coverPick('qsThumb', e) + cropPick('qsCrop') +
      '<div class="fld"><label for="qs_eq">Equipment</label><input id="qs_eq" value="' + esc(e.equipment || '') + '" placeholder="None, Kettlebell…"></div>' +
      '<div class="fld"><label>Sets × reps</label><div class="qsecs">' + QS_PRESETS.map(function (p) { return '<button type="button" class="qsec small" data-act="qspre" data-s="' + p[0] + '" data-r="' + esc(p[1]) + '">' + p[0] + ' × ' + esc(p[1]) + '</button>'; }).join('') + '</div></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px"><div class="fld"><label for="qs_sets">Sets</label><input id="qs_sets" placeholder="3 or 1-3" value="' + esc(e.default_sets || 3) + '"></div><div class="fld"><label for="qs_reps">Reps</label><input id="qs_reps" value="' + esc(e.default_reps || '') + '"></div><div class="fld"><label for="qs_load">Load</label><input id="qs_load" value="' + esc(e.default_load || '') + '" placeholder="Bodyweight"></div></div>' +
      '<div class="fld"><label for="qs_cues">Cue</label><textarea id="qs_cues" rows="3" placeholder="One short, loose cue">' + esc(e.cues || '') + '</textarea></div>' +
      '<button class="btn block" data-act="qssave" data-id="' + esc(e.id) + '">Save &amp; next</button>' +
      '<p class="small muted" style="text-align:center;margin:0">Saving publishes it to members. Skip keeps it as a draft.</p></div>';
  }
  function sectionEditor() {
    var D = S.data, secs = D.sections, lib = D.library || [];
    if (!secs) return '<div><p class="label">Library</p><h2>Sections</h2></div><div class="empty"><p>Run the latest Supabase setup SQL first. Then come back here to rename, reorder, hide and add sections.</p></div>';
    return '<div><p class="label">Member app</p><h2>Sections</h2><p class="muted small">Rename, reorder, hide or add sections. Changes show up for members right away. Hidden sections and empty sections don\'t show to members.</p></div>' +
      '<div class="list">' + secs.map(function (x, i) {
        var n = lib.filter(function (e) { return inSec(e, x.name); }).length;
        if (S.secEdit === x.name) return '<div class="card"><div class="fld"><label for="se_name">Section name</label><input id="se_name" value="' + esc(x.name) + '"></div><div class="fld"><label for="se_blurb">Description</label><textarea id="se_blurb" rows="2">' + esc(x.blurb || '') + '</textarea></div>' +
          (function () { var vids = lib.filter(function (e) { return inSec(e, x.name) && ytThumb(e.video_url) && !e.hidden; }); var cur = S.secCov;
            return '<div class="fld"><label>Cover video <span class="muted small" style="font-weight:400">(tap one, it plays on the section card)</span></label><div class="covgrid">' +
              '<button type="button" class="cov' + (!cur ? ' on' : '') + '" data-act="secov" data-v=""><span class="covauto">Auto</span></button>' +
              vids.map(function (e) { return '<button type="button" class="cov' + (String(cur) === String(e.id) ? ' on' : '') + '" data-act="secov" data-v="' + esc(e.id) + '" title="' + esc(e.name) + '"><img src="' + esc(ytThumb(e.video_url)) + '" alt="" loading="lazy"><i>' + esc(e.name) + '</i></button>'; }).join('') +
              '</div>' + (vids.length ? '' : '<p class="small muted" style="margin:6px 0 0">Publish some exercises with videos in this section first.</p>') + '</div>'; })() +
          '<div class="fld"><label for="se_grp">Category</label><select id="se_grp">' + GROUPS.map(function (g) { return '<option' + (x.grp === g[0] ? ' selected' : '') + '>' + esc(g[0]) + '</option>'; }).join('') + '</select></div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn ghost" data-act="secx">Cancel</button><button class="btn" data-act="secsave" data-v="' + esc(x.name) + '">Save</button></div>' +
          (n ? '<p class="small muted" style="margin:8px 0 0">To delete this section, move or delete its ' + n + ' exercise' + (n === 1 ? '' : 's') + ' first.</p>' : '<button class="linkbtn" data-act="secdel" data-v="' + esc(x.name) + '">Delete section</button>') + '</div>';
        return '<div class="li"><span><b>' + esc(x.name) + '</b>' + (x.hidden ? ' <span class="chip">Hidden</span>' : '') + '<br><span class="small muted">' + esc(x.grp || 'No category') + ' · ' + n + ' exercise' + (n === 1 ? '' : 's') + '</span></span>' +
          '<span style="display:flex;gap:4px;flex-shrink:0"><button class="chip" data-act="secmove" data-v="' + esc(x.name) + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="Move up">↑</button><button class="chip" data-act="secmove" data-v="' + esc(x.name) + '" data-d="1"' + (i === secs.length - 1 ? ' disabled' : '') + ' aria-label="Move down">↓</button>' +
          '<button class="chip" data-act="sechide" data-v="' + esc(x.name) + '">' + (x.hidden ? 'Show' : 'Hide') + '</button><button class="chip" data-act="secopen" data-v="' + esc(x.name) + '">Edit</button></span></div>';
      }).join('') + '</div>' +
      '<div class="card"><p class="label">Add a section</p><div class="fld"><label for="se_new">Name</label><input id="se_new" placeholder="e.g. Grip Strength"></div><div class="fld"><label for="se_newb">Description</label><input id="se_newb" placeholder="One short line for members"></div><div class="fld"><label for="se_newg">Category</label><select id="se_newg">' + GROUPS.map(function (g) { return '<option>' + esc(g[0]) + '</option>'; }).join('') + '</select></div><button class="btn block" data-act="secadd">Add section</button></div>';
  }
  function importScreen() {
    return '<div><p class="label">Bulk add</p><h2>Import exercises</h2><p class="muted small">In Google Sheets or Excel, select your rows (with or without the header row), copy, and paste below. Columns in this order:</p></div>' +
      '<div class="card small"><b>Name · Section · Equipment · Sets · Reps · Load · Cues · Video link · Focus</b><span class="muted">Section can be blank (it goes to Unsorted) or one of: ' + esc(CATS.join(', ')) + '. Old names like Legs or Chest still work. Focus is optional (Chest, Glutes…). Empty cells are fine.</span></div>' +
      '<div class="fld"><label for="imp">Paste rows</label><textarea id="imp" rows="10" placeholder="Goblet squat	Legs	Kettlebell	3	10	16 kg	Heels down, chest tall	https://youtu.be/..."></textarea></div>' +
      '<label class="tick"><input type="checkbox" id="impupd"> <span><b>Update existing exercises</b>: rows whose video link is already in your library fill in their name, section, cues, sets and reps instead of being skipped. Blank cells don\'t erase anything.</span></label>' +
      '<label class="tick"><input type="checkbox" id="impdraft" checked> <span><b>Import as drafts</b>: members won\'t see them until you review and publish. Rows with no section go to Unsorted.</span></label>' +
      '<p class="err" id="imperr" hidden></p><button class="btn block" data-act="doimport">Import</button>';
  }
  function templatesList() {
    var D = S.data, t = D.templates || [];
    return programsList() + '<div class="row" style="margin-top:12px"><div><p class="label">Workouts</p><p class="muted small" style="margin:0">Single workouts. Programs are built from these.</p></div><button class="btn mini" data-act="newtpl">+ New</button></div>' +
      (t.length ? '<div class="list">' + t.map(function (x) { var ex = D.tplEx[x.id] || []; return '<button class="li tap" data-act="edittpl" data-id="' + x.id + '"><span><b>' + esc(x.name) + '</b><br><span class="small muted">' + ex.length + ' exercises' + (x.focus ? ' · ' + esc(x.focus) : '') + '</span></span><span class="chip' + (x.in_person ? ' solid' : '') + '">' + (x.in_person ? 'In person' : 'Own') + '</span></button>'; }).join('') + '</div>' : '<div class="empty">No templates yet. Build one here, or open any client workout and tap "Save as template".</div>');
  }

  /* ---------- program templates: build once, assign to many ---------- */
  function programsList() {
    var P = S.data.progTpl || [];
    return '<div class="row"><div><p class="label">Programs</p><p class="muted small" style="margin:0">A full week of workouts. Assign one to as many clients as you want in one tap.</p></div><button class="btn mini" data-act="newpt">+ New</button></div>' +
      (P.length ? '<div class="list">' + P.map(function (x) { var n = (x.days || []).length; return '<div class="li"><button class="tap" style="all:unset;cursor:pointer;flex:1;min-width:0" data-act="editpt" data-id="' + x.id + '"><b>' + esc(x.name) + '</b><br><span class="small muted">' + n + ' workout' + (n === 1 ? '' : 's') + ' a week · ' + (x.weeks || 4) + ' weeks</span></button><button class="btn mini" data-act="assignpt" data-id="' + x.id + '">Assign</button></div>'; }).join('') + '</div>'
        : '<div class="empty">No programs yet. Tap + New, or open a client\'s Training tab and tap "Save this program as a template."</div>');
  }
  function ptRow(day) {
    day = day || {}; var T = S.data.templates || [];
    return '<div class="ptrow" data-pt><input data-pd aria-label="Day" value="' + esc(day.day_label || '') + '" placeholder="Mon"><select data-pw aria-label="Workout">' + T.map(function (t) { return '<option value="' + t.id + '"' + (t.id === day.template_id ? ' selected' : '') + '>' + esc(t.name) + '</option>'; }).join('') + '</select><button class="x" data-act="rmptrow" aria-label="Remove day">×</button></div>';
  }
  function ptEditor() {
    var x = (S.data.progTpl || []).find(function (y) { return y.id === S.ptId; }) || { days: [] };
    if (!(S.data.templates || []).length) return '<div class="empty">Save some workout templates first. A program is a week of them.</div>';
    return '<div><p class="label">' + (x.id ? 'Edit program' : 'New program') + '</p><h2>' + esc(x.name || 'New program') + '</h2></div>' +
      '<div class="ed" id="ptcard"><div class="fld"><label for="pt_name">Program name *</label><input id="pt_name" value="' + esc(x.name || '') + '" placeholder="Ground Up · Phase 1"></div>' +
      '<div style="display:grid;grid-template-columns:1fr 90px;gap:8px"><div class="fld"><label for="pt_desc">Notes (optional)</label><input id="pt_desc" value="' + esc(x.description || '') + '" placeholder="e.g. Beginners, 3 days a week"></div><div class="fld"><label for="pt_weeks">Weeks</label><input id="pt_weeks" inputmode="numeric" value="' + esc(x.weeks || 4) + '"></div></div>' +
      '<p class="label">Workouts each week</p><div id="ptrows" style="display:grid;gap:6px">' + ((x.days && x.days.length) ? x.days.map(ptRow).join('') : ptRow({ day_label: 'Mon' })) + '</div>' +
      '<button class="btn ghost mini" data-act="addptrow">+ Add a day</button>' +
      '<button class="btn block" data-act="savept" data-id="' + (x.id || '') + '">Save program</button>' +
      (x.id ? '<button class="x" style="width:auto;padding:0 10px;justify-self:start" data-act="delpt" data-id="' + x.id + '">Delete program</button>' : '') + '</div>';
  }
  function assignScreen() {
    var x = (S.data.progTpl || []).find(function (y) { return y.id === S.ptId; }); if (!x) return '';
    var C = S.data.clients.filter(function (c) { return c.status === 'Active'; }), cur = S.curProgs || {};
    return '<div><p class="label">Assign program</p><h2>' + esc(x.name) + '</h2><p class="muted small">Each client you pick gets their own copy, so you can still tweak anyone\'s afterward. Their current program is archived, not deleted.</p></div>' +
      (C.length ? '<div class="row"><button class="btn ghost mini" data-act="selall">Select all</button><button class="btn ghost mini" data-act="selnone">Clear</button></div>' +
        '<div class="list" id="assignlist">' + C.map(function (c) { return '<label class="li opt" style="gap:12px"><input type="checkbox" data-cid="' + c.id + '"><span style="flex:1;min-width:0"><b>' + esc(c.full_name) + '</b><br><span class="small muted">' + (cur[c.id] ? 'Now: ' + esc(cur[c.id]) : 'No program yet') + '</span></span></label>'; }).join('') + '</div>' +
        '<button class="btn block" data-act="doassign">Assign to selected clients</button>' : '<div class="empty">No active clients yet.</div>');
  }
  /* Copy a program template to many clients with 4 database calls total. */
  async function assignProgram(pt, clientIds) {
    var T = {}; (S.data.templates || []).forEach(function (t) { T[t.id] = t; });
    var days = (pt.days || []).filter(function (d) { return T[d.template_id]; });
    if (!days.length) throw new Error('This program has no workouts. Edit it and add some days.');
    await q(sb.from('programs').update({ active: false }).in('client_id', clientIds).eq('active', true));
    var progs = await q(sb.from('programs').insert(clientIds.map(function (cid) { return { client_id: cid, name: pt.name, weeks: pt.weeks || 4, current_week: 1, active: true }; })).select());
    var wrows = [];
    progs.forEach(function (p) { days.forEach(function (d, i) { var t = T[d.template_id]; wrows.push({ program_id: p.id, client_id: p.client_id, position: i, day_label: d.day_label || null, title: t.name, focus: t.focus, minutes: t.minutes, in_person: t.in_person }); }); });
    var ws = await q(sb.from('workouts').insert(wrows).select());
    var erows = [];
    ws.forEach(function (w) {
      var d = days[w.position]; (S.data.tplEx[d.template_id] || []).forEach(function (e, i) {
        erows.push({ workout_id: w.id, client_id: w.client_id, library_id: e.library_id || null, position: i, name: e.name, sets: e.sets, reps: e.reps, load: e.load, detail: e.detail, video_url: e.video_url });
      });
    });
    if (erows.length) await q(sb.from('exercises').insert(erows).select());
    return progs.length;
  }

  function templateEditor() {
    var D = S.data, t = (D.templates || []).find(function (x) { return x.id === S.tplId; }) || {}, ex = t.id ? (D.tplEx[t.id] || []) : [];
    return '<div><p class="label">' + (t.id ? 'Edit template' : 'New template') + '</p><h2>' + esc(t.name || 'New template') + '</h2></div>' +
      '<div class="ed" id="tplcard"><div class="fld"><label for="tp_name">Template name *</label><input id="tp_name" value="' + esc(t.name || '') + '" placeholder="Feet + Hinge A"></div>' +
      '<div style="display:grid;grid-template-columns:1fr 70px;gap:8px"><input id="tp_focus" aria-label="Focus" value="' + esc(t.focus || '') + '" placeholder="Focus, e.g. Lower body"><input id="tp_min" aria-label="Minutes" inputmode="numeric" value="' + esc(t.minutes || '') + '" placeholder="Min"></div>' +
      '<label class="opt"><input type="checkbox" id="tp_ip"' + (t.in_person !== false ? ' checked' : '') + '><span>In-person session</span></label>' +
      '<div class="exrow tag"><span>Exercise</span><span>Sets</span><span>Reps</span><span class="ld">Load</span><span></span></div>' +
      ex.map(function (e) { return exRow(e); }).join('') + '<div data-newex></div>' +
      '<div class="row" style="flex-wrap:wrap"><button class="btn mini" data-act="pick">+ From library</button><button class="btn ghost mini" data-act="addexrow">+ Blank</button><button class="btn mini gold" data-act="savetplform" data-id="' + (t.id || '') + '">Save template</button></div>' +
      (t.id ? '<button class="x" style="width:auto;padding:0 10px;justify-self:start" data-act="deltpl" data-id="' + t.id + '">Delete template</button>' : '') + '</div>';
  }
  function setsNum(v) { var m = String(v || '').match(/\d+/g); return m ? +m[m.length - 1] : 3; }
  function libRowToEx(e) { return { name: e.name, sets: setsNum(e.default_sets), reps: e.default_reps || '', load: e.default_load || '', detail: e.cues || '', video_url: e.video_url || '', library_id: e.id }; }
  function openPicker(container, onDone) {
    var lib = S.data.library || [], sel = {}, cat = '', qy = '';
    var ov = document.createElement('div'); ov.className = 'picker'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Pick exercises');
    function render() {
      var list = lib.filter(function (e) { return libMatches(e, cat, qy); }), n = Object.keys(sel).length;
      ov.innerHTML = '<div class="pk"><div class="row"><h3>' + (onDone ? 'Pick 3–6 exercises' : 'Add from library') + '</h3><button class="x" data-pk="close" aria-label="Close">×</button></div>' +
        '<input type="search" data-pk="q" placeholder="Search" value="' + esc(qy) + '" aria-label="Search">' +
        '<div class="cats"><button class="chip' + (!cat ? ' on' : '') + '" data-pk="cat" data-v="">All</button>' + GOAL_NAMES.map(function (c) { return lib.some(function (e) { return inGoal(e, c); }) ? '<button class="chip' + (cat === c ? ' on' : '') + '" data-pk="cat" data-v="' + esc(c) + '">' + esc(c) + '</button>' : ''; }).join('') + '</div>' +
        '<div class="pklist">' + (list.length ? list.map(function (e) { return '<label class="pkrow"><input type="checkbox" data-pk="sel" value="' + e.id + '"' + (sel[e.id] ? ' checked' : '') + '><span><b>' + esc(e.name) + '</b><br><span class="small muted">' + esc(e.category) + ' · ' + (e.default_sets || '') + ' × ' + esc(e.default_reps || '') + (e.default_load ? ' · ' + esc(e.default_load) : '') + (e.video_url ? ' · video' : '') + '</span></span></label>'; }).join('') : '<p class="muted small">No exercises match. Add them in the Library tab.</p>') + '</div>' +
        '<button class="btn block" data-pk="add"' + (n ? '' : ' disabled') + '>' + (onDone ? 'Create workout' + (n ? ' (' + n + ')' : '') : 'Add ' + (n || '') + ' exercise' + (n === 1 ? '' : 's')) + '</button></div>';
    }
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pk]'); if (!b) { if (e.target === ov) ov.remove(); return; }
      var k = b.dataset.pk;
      if (k === 'close') ov.remove();
      else if (k === 'cat') { cat = b.dataset.v; render(); }
      else if (k === 'add' && onDone) { var picked = Object.keys(sel).map(function (id) { return lib.find(function (x) { return x.id === id; }); }).filter(Boolean); ov.remove(); onDone(picked); }
      else if (k === 'add') { Object.keys(sel).forEach(function (id) { var le = lib.find(function (x) { return x.id === id; }); if (le) container.insertAdjacentHTML('beforeend', exRow(libRowToEx(le))); }); ov.remove(); toastLite('Added. Adjust sets and reps, then tap Save.'); }
    });
    ov.addEventListener('change', function (e) { if (e.target.dataset.pk === 'sel') { if (e.target.checked) sel[e.target.value] = 1; else delete sel[e.target.value]; render(); } });
    ov.addEventListener('input', function (e) { if (e.target.dataset.pk === 'q') { qy = e.target.value.toLowerCase(); var pos = e.target.selectionStart; render(); var i = ov.querySelector('[data-pk="q"]'); i.focus(); i.setSelectionRange(pos, pos); } });
    render(); document.body.appendChild(ov);
  }
  /* A toast that doesn't re-render the screen, so unsaved edits in open forms are kept. */
  function toastLite(t) { document.querySelectorAll('body > .toast').forEach(function (x) { x.remove(); }); var el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = t; document.body.appendChild(el); setTimeout(function () { el.remove(); }, 2200); }
  function parseMeals(text) {
    return String(text || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
      var i = l.indexOf(':'), meal = i > 0 && i < 20 ? l.slice(0, i).trim() : '', rest = i > 0 && i < 20 ? l.slice(i + 1) : l;
      var j = rest.indexOf('|'), idea = (j > -1 ? rest.slice(0, j) : rest).trim(), tip = j > -1 ? rest.slice(j + 1).trim() : '';
      return { meal: meal || 'Meal', idea: idea, tip: tip };
    }).filter(function (m) { return m.idea; });
  }
  function readExRows(card) {
    var out = [], pos = 0;
    card.querySelectorAll('.exgroup').forEach(function (gp) {
      if (gp.dataset.remove === '1') return;
      var ef = {}; gp.querySelectorAll('[data-e]').forEach(function (i) { ef[i.dataset.e] = i.value.trim(); });
      if (!ef.name) return;
      out.push({ name: ef.name, sets: +ef.sets || 1, reps: ef.reps || null, load: ef.load || null, detail: ef.detail || null, video_url: ef.video_url || null, library_id: gp.dataset.lib || null, position: pos++ });
    });
    return out;
  }

  /* ---------- shell ---------- */
  /* In-app messaging is off until the App Store app can send notifications. Set CHAT_ON = true to bring it back. */
  var CHAT_ON = false;
  var CLIENT_TABS = CHAT_ON ? [['today', 'Today', 'today'], ['train', 'Train', 'train'], ['library', 'Library', 'lib'], ['food', 'Food', 'food'], ['chat', 'Chat', 'chat'], ['me', 'Me', 'me']] : [['today', 'Today', 'today'], ['train', 'Train', 'train'], ['library', 'Library', 'lib'], ['food', 'Food', 'food'], ['me', 'Me', 'me']];
  var MEMBER_TABS = [['library', 'Library', 'lib'], ['learn', 'Learn', 'learn'], ['saved', 'Saved', 'heart'], ['me', 'Account', 'me']];
  var COACH_TABS = CHAT_ON ? [['today', 'Today', 'today'], ['clients', 'Clients', 'clients'], ['library', 'Library', 'train'], ['schedule', 'Schedule', 'cal'], ['inbox', 'Inbox', 'chat']] : [['today', 'Today', 'today'], ['clients', 'Clients', 'clients'], ['library', 'Library', 'train'], ['schedule', 'Schedule', 'cal']];
  function loginScreen() {
    return '<div class="login">' + MARK + '<div><p class="label">Primal Roots</p><h2>Sign in</h2><p class="muted">Enter your email and we\'ll send you a sign-in code. No password needed.</p></div>' +
      (S.linkSent ? '<div class="card"><p class="ok">Check your email.</p><p>We sent a sign-in email to <b>' + esc(S.linkSent) + '</b>. Enter the code from it below' + (IS_NATIVE ? '' : ', or tap the link in it on this device') + '. Check spam if you don\'t see it.</p>' +
        '<form class="form" id="codeform"><div class="fld"><label for="otp">Code</label><input id="otp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="10" required placeholder="123456" style="font-size:22px;letter-spacing:.2em"></div><p class="err" id="cerr" hidden></p><button class="btn block" type="submit">Sign in</button></form>' +
        '<button class="btn ghost" data-act="resetlogin">Use a different email</button></div>'
        : '<form class="form" id="loginform"><div class="fld"><label for="em">Email</label><input id="em" type="email" autocomplete="email" required placeholder="you@example.com"></div><p class="err" id="lerr" hidden></p><button class="btn block" type="submit">Send sign-in code</button></form>' +
        (S.pwMode ? '<form class="form" id="pwform"><div class="fld"><label for="pem">Email</label><input id="pem" type="email" autocomplete="email" required></div><div class="fld"><label for="ppw">Password</label><input id="ppw" type="password" autocomplete="current-password" required></div><p class="err" id="perr" hidden></p><button class="btn ghost block" type="submit">Sign in with password</button></form>'
          : '<p class="small" style="text-align:center;margin:0"><button class="linkbtn" data-act="pwmode">Sign in with a password instead</button></p>')) +
      (IS_NATIVE ? '<p class="muted small">Sign in with the email you used to join. Questions? Email ' + COACH.support + '.</p></div>' : '<p class="muted small">Not a member yet? <a href="' + MEMBER.joinUrl + '">Join the Primal Roots library</a> or <a href="/book.html">book a free intro session</a>. Questions? Email ' + COACH.email + '.</p></div>');
  }
  function title() {
    if (S.role !== 'coach' || S.asMember) { if (S.sub === 'ex') return 'Exercise'; if (S.sub === 'art') return 'Learn'; if (S.sub === 'fam') return 'Exercise'; if (S.asMember || !S.data.client) return (S.access || S.asMember) ? (S.sub === 'equiz' || S.sub === 'eplan' ? 'Your plan' : { plan: 'Today', food: 'Food', library: 'Library', learn: 'Learn', saved: 'Saved', me: 'Account' }[S.tab] || 'Primal Roots') : 'Primal Roots'; if (S.sub === 'workout') return 'Workout'; if (S.sub === 'checkin') return 'Check-in'; if (S.sub === 'addfood') return 'Food log';
      return { today: 'Primal Roots', train: 'Train', library: 'Library', food: 'Food', chat: COACH.name, me: 'My plan' }[S.tab]; }
    if (S.sub === 'client') return 'Client'; if (S.sub === 'addclient') return 'Add client'; if (S.sub === 'libedit') return 'Exercise'; if (S.sub === 'libimport') return 'Import'; if (S.sub === 'secedit') return 'Sections'; if (S.sub === 'qsort') return 'Quick sort'; if (S.sub === 'rsort') return 'Sort by row'; if (S.sub === 'covers') return 'Fix covers'; if (S.sub === 'learnedit' || S.sub === 'artedit') return 'Learn'; if (S.sub === 'tpledit') return 'Template'; if (S.sub === 'ptedit') return 'Program'; if (S.sub === 'assign') return 'Assign'; if (S.sub === 'foodedit') return 'Food'; if (S.sub === 'foodimport') return 'Import';
    if (S.tab === 'inbox' && S.chatWith) { var c = cById(S.chatWith); return c ? c.full_name : 'Chat'; }
    return { today: 'Primal Roots', clients: 'Clients', library: 'Library', schedule: 'Schedule', inbox: 'Inbox' }[S.tab];
  }
  /* ===================== Elite Complex: quiz-built programs, daily plan, food habits, morning notifications ===================== */
  var EZ = {
    goal: [['fat', 'Lose fat'], ['muscle', 'Build muscle'], ['move', 'Move better and feel pain-free'], ['athlete', 'Athletic performance (speed, jumping, power)'], ['healthy', 'Just get healthier and moving']],
    start: [['never', 'Never really trained'], ['sports', 'Played sports growing up, haven\'t trained in a while'], ['onoff', 'Train on and off'], ['regular', 'Train regularly (1+ year)'], ['advanced', 'Advanced lifter or athlete']],
    adds: [['athletic', 'Athleticism'], ['mobility', 'Mobility'], ['conditioning', 'Conditioning'], ['muscle', 'More muscle']],
    days: [['2', '2 days'], ['3', '3 days'], ['4', '4 days'], ['5', '5 days']],
    equip: [['bw', 'Bodyweight only'], ['kit', 'Kettlebells & bands'], ['gym', 'Full gym (cables, plates, med balls)']],
    pain: [['feet', 'Feet & ankles'], ['knees', 'Knees'], ['hips', 'Hips'], ['lowback', 'Low back'], ['upper', 'Upper back & neck'], ['shoulders', 'Shoulders'], ['wrists', 'Wrists & elbows']]
  };
  /* [key, question, true when a "yes" is the problem] */
  var EZ_CHECKS = [
    ['floor', 'Can you get down to the floor and back up, and do 10 bodyweight squats, without much trouble?', false],
    ['pushup', 'Can you do 5 push-ups?', false],
    ['knees', 'Do your knees cave in when you squat?', true],
    ['feetout', 'Do your feet point out when you walk?', true],
    ['flat', 'Are your arches flat or collapsed?', true],
    ['glutes', 'Do you feel your glutes working when you walk, run or jump?', false],
    ['toes', 'Can you touch your toes with straight legs?', false],
    ['overhead', 'Can you raise both arms straight overhead without arching your low back?', false],
    ['balance', 'Can you stand on one foot for 30 seconds on each side?', false],
    ['squat', 'Can you sit in a deep squat for 30 seconds?', false],
    ['land', 'Can you jump and land softly without pain?', false]
  ];
  var ER = { push: 'Build Muscle::Push', pull: 'Build Muscle::Pull', legs: 'Build Muscle::Legs & Glutes', plyo: 'Jump Higher::Plyos & Jumps', pb: 'Jump Higher::Power Builders', feet: 'Move Better::Feet & Foot-to-Glute', hips: 'Move Better::Hips & Low Back', flow: 'Move Better::Flow, Spine & Shoulders', mbs: 'Move Better::Start here', xu: 'Power::Explosive Upper', xl: 'Power::Explosive Lower', ts: 'Power::Throws & Slams', core: 'Power::Core & Rotation', lm: 'Power::Landmine', sprint: 'Get Faster::Sprint Drills', foot: 'Get Faster::Footwork & Agility', cond: 'Get Faster::Conditioning', gff: 'Get Faster::Foundation', gm: 'Get Moving::' };
  var HINGE = /back extension|sldl|swing|hip thrust|hamstring|\bql\b/i;
  /* Each named day: slots of [rows, how many, optional name filter] */
  var EDAYS = {
    'Push Day': { em: '💪', slots: [[[ER.push], 3], [[ER.xu], 1], [[ER.core], 1]] },
    'Pull Day': { em: '💪', slots: [[[ER.pull], 3], [[ER.legs, ER.hips], 1, HINGE], [[ER.core], 1]] },
    'Upper Strength': { em: '💪', slots: [[[ER.push], 2], [[ER.pull], 2], [[ER.core], 1]] },
    'Athletic Leg Day': { em: '🦵', slots: [[[ER.legs], 2], [[ER.plyo], 1], [[ER.foot], 1], [[ER.feet], 1]] },
    'Explosive Upper': { em: '⚡', slots: [[[ER.xu], 3], [[ER.ts], 1], [[ER.core], 1]] },
    'Explosive Lower': { em: '⚡', slots: [[[ER.xl], 2], [[ER.plyo, ER.pb], 2], [[ER.feet], 1]] },
    'Speed & Conditioning': { em: '🏃', slots: [[[ER.sprint, ER.foot], 2], [[ER.cond], 1], [[ER.gff], 1], [[ER.core], 1]] },
    'Full Body Strength': { em: '🏋️', slots: [[[ER.push], 1], [[ER.pull], 1], [[ER.legs], 1], [[ER.hips], 1], [[ER.core], 1]] },
    'Conditioning': { em: '🔥', slots: [[[ER.cond, ER.foot, ER.ts], 4]] },
    'Strength + Flow': { em: '🌀', slots: [[[ER.push], 1], [[ER.legs], 1], [[ER.feet, ER.hips, ER.flow], 3]] },
    'Mobility & Flow': { em: '🌀', slots: [[[ER.feet], 2], [[ER.hips], 2], [[ER.flow], 2]] },
    'Rotation & Core': { em: '🌪️', slots: [[[ER.core], 4], [[ER.lm], 1]] },
    'Get Moving': { em: '🚶', slots: [[[ER.gm, ER.mbs], 5]] }
  };
  var ESPLIT = {
    fat: { 2: ['Get Moving', 'Full Body Strength'], 3: ['Get Moving', 'Full Body Strength', 'Conditioning'], 4: ['Push Day', 'Athletic Leg Day', 'Get Moving', 'Pull Day'], 5: ['Push Day', 'Athletic Leg Day', 'Get Moving', 'Pull Day', 'Conditioning'] },
    muscle: { 2: ['Upper Strength', 'Athletic Leg Day'], 3: ['Push Day', 'Pull Day', 'Athletic Leg Day'], 4: ['Push Day', 'Pull Day', 'Athletic Leg Day', 'Upper Strength'], 5: ['Push Day', 'Pull Day', 'Athletic Leg Day', 'Upper Strength', 'Athletic Leg Day'] },
    move: { 2: ['Mobility & Flow', 'Strength + Flow'], 3: ['Mobility & Flow', 'Strength + Flow', 'Mobility & Flow'], 4: ['Mobility & Flow', 'Strength + Flow', 'Mobility & Flow', 'Rotation & Core'], 5: ['Mobility & Flow', 'Strength + Flow', 'Get Moving', 'Mobility & Flow', 'Rotation & Core'] },
    athlete: { 2: ['Explosive Lower', 'Explosive Upper'], 3: ['Explosive Lower', 'Explosive Upper', 'Speed & Conditioning'], 4: ['Explosive Lower', 'Explosive Upper', 'Speed & Conditioning', 'Athletic Leg Day'], 5: ['Explosive Lower', 'Explosive Upper', 'Speed & Conditioning', 'Athletic Leg Day', 'Rotation & Core'] },
    healthy: { 2: ['Mobility & Flow', 'Full Body Strength'], 3: ['Get Moving', 'Full Body Strength', 'Mobility & Flow'], 4: ['Get Moving', 'Push Day', 'Athletic Leg Day', 'Pull Day'], 5: ['Get Moving', 'Push Day', 'Athletic Leg Day', 'Pull Day', 'Mobility & Flow'] }
  };
  var EWEEK = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5] };
  var EDOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  /* Movement-check and pain fixes: which rows (and which moves first) to pull a warm-up move from */
  var EFIX = {
    knees: { rows: [ER.feet, ER.hips], rx: /banded hip drive|side lunge|iso lunge/i },
    feetout: { rows: [ER.hips], rx: /frog hip rotation|90 degree hip/i },
    flat: { rows: [ER.feet], rx: /towel curl|marble|slant board hold|heel raise/i },
    glutes: { rows: [ER.feet, ER.hips], rx: /banded iso lunge|slant board lunge|hip drive/i },
    toes: { rows: [ER.hips, ER.feet], rx: /back extension iso|sldl iso/i },
    overhead: { rows: [ER.flow] },
    balance: { rows: [ER.feet, ER.hips], rx: /samurai|single leg banded hold|single leg seiza/i },
    squat: { rows: [ER.hips], rx: /deep squat|frog squat/i },
    p_feet: { rows: [ER.feet] },
    p_knees: { rows: [ER.feet], rx: /iso|hold/i },
    p_hips: { rows: [ER.hips] },
    p_lowback: { rows: [ER.hips, ER.feet], rx: /hip drive|iso lunge|back extension iso|seiza/i },
    p_upper: { rows: [ER.flow] },
    p_shoulders: { rows: [ER.flow] },
    p_wrists: { rows: [ER.flow] }
  };
  var EGOAL_WHY = { fat: 'lose fat', muscle: 'build muscle', move: 'move better and feel pain-free', athlete: 'get more athletic', healthy: 'get healthier and moving' };
  var ESTART_WHY = { never: 'you\'re starting from the ground up', sports: 'you have an athletic background to build on', onoff: 'you\'ve trained on and off', regular: 'you train regularly', advanced: 'you\'re an advanced lifter or athlete' };

  function eHash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function eRand(seed) { var a = eHash(seed); return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function eShuffle(arr, seed) { var a = arr.slice(), r = eRand(seed); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function eEq(e) { var t = String(e.equipment || ''); if (/cable|landmine|barbell|roman|nordic|pull ?up|dip bar|box|\bmats?\b|squat bar|trx|ring/i.test(t)) return 2; if (/\bkb\b|kettlebell|band|med ball|stability|bench|slant|plate|tennis|weight/i.test(t)) return 1; return 0; }
  function eLv(e) { var i = ['Foundation', 'Build', 'Advanced'].indexOf(e.level); return i < 0 ? 0 : i; }
  function eIn(e, rows) { var p = placesOf(e); return rows.some(function (r) { return p.some(function (x) { return r.slice(-2) === '::' ? x.indexOf(r) === 0 : x === r; }); }); }
  function eDate(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function eAddDays(s, n) { var d = eDate(s); d.setDate(d.getDate() + n); return ymd(d); }
  function eDaysBetween(a, b) { return Math.round((eDate(b) - eDate(a)) / 864e5); }
  function eAns() { var p = S.data.eplan; return (p && p.answers) || null; }
  function eFlags(a) {
    var f = {}, c = a.checks || {};
    EZ_CHECKS.forEach(function (q) { var v = c[q[0]]; if (!v) return; if (q[2] ? (v === 'yes' || v === 'some') : (v === 'no' || v === 'some')) f[q[0]] = v; });
    (a.pain || []).forEach(function (p) { f['p_' + p] = 'yes'; });
    return f;
  }
  function eCtx(a) {
    var p = S.data.eplan || {}, f = eFlags(a), lv = { never: [0, 0], sports: [0, 1], onoff: [0, 1], regular: [1, 2], advanced: [1, 2] }[a.start] || [0, 1];
    var lo = lv[0], hi = lv[1], sh = p.level_shift || 0;
    if (a.start === 'never' && eDaysBetween(p.start_date || TODAY, TODAY) >= 56) hi = Math.max(hi, 1);
    lo = Math.max(0, Math.min(2, lo + sh)); hi = Math.max(lo, Math.min(2, hi + sh));
    if (f.floor === 'no') { lo = 0; hi = 0; }
    return {
      lo: lo, hi: hi, eq: { bw: 0, kit: 1, gym: 2 }[a.equip] === undefined ? 2 : { bw: 0, kit: 1, gym: 2 }[a.equip], flags: f,
      noJump: f.floor === 'no' || f.land || f.p_knees, noPlyoPush: f.pushup || f.p_shoulders || f.p_wrists, noFloor: f.floor === 'no'
    };
  }
  function eOk(e, c, lo, hi) {
    if (e.hidden || SEC_HIDDEN[e.category] || eEq(e) > c.eq) return false;
    var l = eLv(e); if (l < lo || l > hi) return false;
    var n = e.name || '';
    if (c.noJump && (eIn(e, [ER.plyo, ER.pb]) || /jump|hop|depth drop|bound|skip/i.test(n)) && !/hold|stick/i.test(n)) return false;
    if (c.noPlyoPush && /plyo/i.test(n)) return false;
    if (c.noFloor && /roll|bear|crawl|plank|samurai|seiza|floor|kneeling|frog/i.test(n)) return false;
    return true;
  }
  /* Pick n moves from rows, widening the level only if the row has nothing at their level. Safety and equipment never widen. */
  function ePick(rows, n, rx, c, seed, used, lvOverride) {
    var lib = S.data.library || [], tries = lvOverride ? [lvOverride] : [[c.lo, c.hi], [0, c.hi], [0, Math.min(2, c.hi + 1)]], out = [];
    for (var t = 0; t < tries.length && out.length < n; t++) {
      var pool = lib.filter(function (e) { return !used[e.id] && eIn(e, rows) && eOk(e, c, tries[t][0], tries[t][1]); });
      if (rx) { var pref = pool.filter(function (e) { return rx.test(e.name || ''); }); if (pref.length) pool = pref.concat(eShuffle(pool.filter(function (e) { return pref.indexOf(e) < 0; }), seed + 'x')); }
      var picks = rx ? pool : eShuffle(pool, seed);
      if (rx && picks.length) { var head = eShuffle(picks.filter(function (e) { return rx.test(e.name || ''); }), seed); picks = head.concat(picks.filter(function (e) { return head.indexOf(e) < 0; })); }
      for (var i = 0; i < picks.length && out.length < n; i++) { out.push(picks[i]); used[picks[i].id] = 1; }
    }
    return out;
  }
  function eSplit(a) {
    var days = +a.days || 3, sp = ((ESPLIT[a.goal] || ESPLIT.healthy)[days] || ESPLIT.healthy[3]).slice(), adds = a.adds || [];
    function swapLast(cands, to) { for (var i = sp.length - 1; i > 0; i--) if (cands.indexOf(sp[i]) > -1) { sp[i] = to; return true; } return false; }
    if (days >= 3) {
      if (adds.indexOf('athletic') > -1 && !sp.some(function (d) { return /Explosive/.test(d); })) swapLast(['Upper Strength', 'Full Body Strength', 'Strength + Flow', 'Rotation & Core', 'Pull Day', 'Mobility & Flow', 'Get Moving'], 'Explosive Upper');
      if (adds.indexOf('mobility') > -1 && sp.indexOf('Mobility & Flow') < 0) swapLast(['Upper Strength', 'Full Body Strength', 'Rotation & Core', 'Conditioning', 'Speed & Conditioning', 'Pull Day'], 'Mobility & Flow');
      if (adds.indexOf('muscle') > -1) { var need = ['Push Day', 'Athletic Leg Day', 'Pull Day'].filter(function (d) { return sp.indexOf(d) < 0; })[0] || 'Full Body Strength'; swapLast(['Conditioning', 'Mobility & Flow', 'Get Moving', 'Rotation & Core', 'Speed & Conditioning'], need); }
    }
    var fl = (a.checks || {}).floor;
    if ((fl === 'no' || fl === 'some') && sp.indexOf('Get Moving') < 0) sp[sp.length > 1 ? 1 : 0] = 'Get Moving';
    var sw = (S.data.eplan && S.data.eplan.swaps) || {};
    Object.keys(sw).forEach(function (i) { if (sp[i] !== undefined && EDAYS[sw[i]]) sp[i] = sw[i]; });
    return sp;
  }
  function eRx(x) { var ds = String(x || '').match(/\d+/g); return ds ? ds : null; }
  /* Build one workout. k = which workout in their sequence (0, 1, 2...). */
  function eWorkout(k, restDay) {
    var a = eAns(); if (!a) return null;
    var p = S.data.eplan, c = eCtx(a), sp = eSplit(a), name = restDay ? 'Rest day' : sp[k % sp.length];
    var cycle = Math.floor(Math.max(0, eDaysBetween(p.start_date || TODAY, TODAY)) / 28), occ = Math.floor(k / sp.length);
    var seed = (S.session ? S.session.user.id : 'x') + '|' + cycle + '|' + name + '|' + (restDay ? TODAY : (k % sp.length)), used = {}, warm = [], main = [], fin = [];
    var feetStaple = (S.data.library || []).filter(function (e) { return /towel curl|marble (walk|swing)/i.test(e.name || '') && eOk(e, c, 0, 2); });
    if (feetStaple.length) { var fs = feetStaple[(k + cycle) % feetStaple.length]; warm.push(fs); used[fs.id] = 1; }
    if (restDay) {
      warm = warm.concat(ePick([ER.flow, ER.mbs, ER.gm], 2, null, c, seed + 'r1', used, [0, 0]));
      warm = warm.concat(ePick([ER.feet, ER.hips], 2, /iso|hold|seiza|samurai/i, c, seed + 'r2', used, [0, 0]));
      return { name: name, em: '🌿', warm: warm, main: [], fin: [], rest: true };
    }
    warm = warm.concat(ePick([ER.gm, ER.flow], 1, null, c, seed + 'w', used, [0, 0]));
    var fk = Object.keys(c.flags).filter(function (x) { return EFIX[x]; });
    fk = eShuffle(fk, seed + 'f' + k);
    fk.slice(0, 3).forEach(function (x, i) { warm = warm.concat(ePick(EFIX[x].rows, 1, EFIX[x].rx || null, c, seed + 'fx' + i, used, [0, Math.min(1, c.hi)])); });
    var adds = a.adds || [];
    if ((+a.days || 3) === 2 && adds.indexOf('mobility') > -1) warm = warm.concat(ePick([ER.feet, ER.hips, ER.flow], 2, null, c, seed + 'm2', used, [0, 0]));
    (EDAYS[name] || EDAYS['Full Body Strength']).slots.forEach(function (s, i) { main = main.concat(ePick(s[0], s[1], s[2] || null, c, seed + 's' + i + '|' + occ, used)); });
    if ((+a.days || 3) === 2 && adds.indexOf('athletic') > -1) main = main.concat(ePick([ER.xu, ER.xl, ER.plyo], 1, null, c, seed + 'ath', used));
    if (adds.indexOf('conditioning') > -1 && (k % sp.length === 0 || k % sp.length === 2)) fin = fin.concat(ePick([ER.cond, ER.foot, ER.ts], 1, null, c, seed + 'cond', used));
    if (!warm.concat(main, fin).some(function (e) { return /iso|hold/i.test(e.name || ''); })) fin = fin.concat(ePick([ER.feet, ER.hips, ER.legs, ER.mbs], 1, /iso|hold/i, c, seed + 'iso', used, [0, Math.max(1, c.hi)]).filter(function (e) { return /iso|hold/i.test(e.name || ''); }));
    return { name: name, em: (EDAYS[name] || {}).em || '💪', warm: warm, main: main, fin: fin };
  }
  function eLogs(day) { return (S.data.mlogs || {})[day] || {}; }
  function eDoneOn(day) { var l = eLogs(day); return Object.keys(l).some(function (k) { return k.indexOf('w:') === 0; }); }
  /* What a given date holds: which workout (rolling missed ones forward) or a rest day. */
  function eDay(day) {
    var a = eAns(), p = S.data.eplan; if (!a || !p) return null;
    var start = p.start_date || TODAY, wk = EWEEK[+a.days] || EWEEK[3];
    if (day < start) return { rest: true, before: true };
    var k = 0, d = start, missed = false;
    while (d < day) {
      var sched = wk.indexOf(eDate(d).getDay()) > -1, done = eDoneOn(d);
      if (done) { k++; missed = false; } else if (sched || missed) { missed = true; }
      d = eAddDays(d, 1);
    }
    var todaySched = wk.indexOf(eDate(day).getDay()) > -1;
    if (eDoneOn(day)) return { k: k, done: true, rolled: false };
    if (todaySched || (missed && day <= TODAY) || (day === start && k === 0)) return { k: k, rolled: missed, rest: false };
    return { k: k, rest: true };
  }
  function eWeekStrip() {
    var t = eDate(TODAY), mon = new Date(t); mon.setDate(t.getDate() - ((t.getDay() + 6) % 7));
    var a = eAns(), wk = EWEEK[+a.days] || EWEEK[3], sp = eSplit(a), kNext = null, out = '';
    for (var i = 0; i < 7; i++) {
      var d = new Date(mon); d.setDate(mon.getDate() + i); var s = ymd(d), info, label, cls = '';
      if (s < TODAY) { info = eDay(s); label = info.before ? '' : info.done ? '✓' : (wk.indexOf(d.getDay()) > -1 ? 'Missed' : 'Rest'); cls = info.done ? ' done' : ''; }
      else if (s === TODAY) { info = eDay(s); label = info.rest ? 'Rest' : sp[info.k % sp.length]; cls = ' today'; kNext = info.rest || info.done ? info.k + (info.done ? 1 : 0) : info.k + 1; }
      else { if (wk.indexOf(d.getDay()) > -1) { label = sp[kNext % sp.length]; kNext++; } else label = 'Rest'; }
      out += '<div class="ewd' + cls + '"><b>' + EDOW[d.getDay()] + '</b><span>' + esc(label || '') + '</span></div>';
    }
    return '<div class="eweek">' + out + '</div>';
  }
  function eRow(e, day, role) {
    var on = !!eLogs(day)['x:' + e.id];
    return '<div class="erow' + (on ? ' on' : '') + '"><button class="echk" data-act="ecx" data-id="' + esc(e.id) + '" aria-label="' + (on ? 'Done' : 'Mark done') + '">' + (on ? '✓' : '') + '</button>' +
      '<button class="li tap mrow" data-act="openex" data-id="' + esc(e.id) + '"><span class="mthumb">' + thumbImg(e) + '</span><span class="mrtxt"><b>' + esc(e.name) + '</b><br><span class="small muted">' +
      esc([e.default_sets ? e.default_sets + ' × ' + (e.default_reps || '') : '', role].filter(Boolean).join(' · ')) + '</span></span></button></div>';
  }
  function eMinutes(w) { return 5 + w.warm.length * 2 + w.main.length * 6 + w.fin.length * 4; }
  function elitePlan() {
    var a = eAns();
    if (!a) return '<div class="mhero"><p class="label">Elite Complex</p><h2>Let\'s build your plan</h2><p class="muted">Answer a few quick questions (about 2 minutes) and the app builds your week: your training days, your exercises, and what to work on first.</p></div>' +
      '<button class="btn block" data-act="equiz">Start the quiz</button>';
    var p = S.data.eplan, info = eDay(TODAY), w = info.rest && !info.done ? eWorkout(info.k, true) : eWorkout(info.k, false);
    var weekN = Math.floor(Math.max(0, eDaysBetween(p.start_date, TODAY)) % 28 / 7) + 1, chk = '';
    var since = eDaysBetween(p.last_check || p.start_date, TODAY);
    if (since >= 14) chk = '<div class="card"><p class="label">2-week check</p><p style="margin:0 0 10px">How has your plan felt?</p><div class="cats wrap"><button class="cat" data-act="elevel" data-v="1">Too easy</button><button class="cat" data-act="elevel" data-v="0">About right</button><button class="cat" data-act="elevel" data-v="-1">Too hard</button></div></div>';
    var head = info.done ? '<div class="mhero"><p class="label">Today · done ✓</p><h2>' + esc(eSplit(a)[info.k % eSplit(a).length]) + '</h2><p class="muted">Nice work. Hit your food habits and rest up.</p></div>'
      : w.rest ? '<div class="mhero"><p class="label">Today</p><h2>Rest day 🌿</h2><p class="muted">Optional 10-minute flow below, then hit your food habits.</p></div>'
      : '<div class="mhero"><p class="label">Today' + (info.rolled ? ' · moved from your last missed day' : '') + '</p><h2>' + esc(w.name) + ' ' + w.em + '</h2><p class="muted">' + (w.warm.length + w.main.length + w.fin.length) + ' exercises · about ' + eMinutes(w) + ' min · Week ' + weekN + ' of 4: ' + (weekN <= 2 ? 'use the low end of each range' : 'push to the high end of each range') + '</p></div>';
    var list = '';
    if (!info.done) {
      if (w.warm.length) list += '<p class="label" style="margin-top:14px">' + (w.rest ? 'Optional flow' : 'Warm-up') + '</p><div class="list">' + w.warm.map(function (e) { return eRow(e, TODAY, ''); }).join('') + '</div>';
      if (w.main.length) list += '<p class="label" style="margin-top:14px">Workout</p><div class="list">' + w.main.map(function (e) { return eRow(e, TODAY, ''); }).join('') + '</div>';
      if (w.fin.length) list += '<p class="label" style="margin-top:14px">Finisher</p><div class="list">' + w.fin.map(function (e) { return eRow(e, TODAY, ''); }).join('') + '</div>';
      if (!w.rest) list += '<button class="btn block" data-act="edone" data-v="' + esc(w.name) + '" style="margin-top:16px">Finish workout ✓</button>';
    }
    return head + chk + eWeekStrip() + list +
      '<div class="row" style="gap:10px;margin-top:16px"><button class="btn ghost" data-act="eplanview" style="flex:1">Your plan</button><button class="btn ghost" data-act="equiz" style="flex:1">Retake quiz</button></div>';
  }
  function eReason(a) {
    var f = eFlags(a), bits = [];
    if (f.floor) bits.push('Get Moving days to build up your base');
    if (f.knees || f.glutes || f.p_knees) bits.push('foot-to-glute and hip work in your warm-ups');
    if (f.flat || f.p_feet) bits.push('foot strength every session');
    if (f.feetout || f.squat || f.p_hips || f.p_lowback) bits.push('hip and low back work');
    if (f.overhead || f.p_shoulders || f.p_upper) bits.push('shoulder and spine flow');
    if (eCtx(a).noJump) bits.push('no high-impact jumps until you\'re ready');
    return 'Because you want to ' + (EGOAL_WHY[a.goal] || 'get stronger') + ' and ' + (ESTART_WHY[a.start] || 'you\'re ready to start') + ', you train ' + a.days + ' days a week' + (bits.length ? ', with ' + bits.join(', ') : '') + '.';
  }
  function elitePlanView() {
    var a = eAns(); if (!a) return elitePlan();
    var sp = eSplit(a), wk = EWEEK[+a.days] || EWEEK[3], sel = S.eSwapI;
    return '<div><p class="label">Your plan</p><h2>Your week</h2><p class="muted">' + esc(eReason(a)) + '</p></div>' +
      '<div class="list">' + sp.map(function (d, i) {
        return '<div class="li"><span><b>Day ' + (i + 1) + ' · ' + esc(d) + '</b></span><button class="chip" data-act="eswapi" data-v="' + i + '" style="cursor:pointer">Swap</button></div>' +
          (sel === i ? '<div class="cats wrap" style="padding:8px 0">' + Object.keys(EDAYS).filter(function (x) { return x !== d; }).map(function (x) { return '<button class="cat" data-act="eswap" data-i="' + i + '" data-v="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div>' : '');
      }).join('') + '</div>' +
      '<p class="small muted">Your training days: ' + wk.map(function (x) { return EDOW[x]; }).join(', ') + '. Days 1 to ' + sp.length + ' repeat in order. Other days are rest days with an optional 10-minute flow. Missed workouts move to the next day. Every 4 weeks you get fresh exercises.</p>' +
      (Object.keys((S.data.eplan || {}).swaps || {}).length ? '<button class="btn ghost block" data-act="eswapreset">Undo my swaps</button>' : '') +
      '<div class="card"><p class="label">Morning plan time</p><div class="row" style="gap:10px"><input id="eqtime2" type="time" value="' + esc((S.data.eplan || {}).notify_time || '07:00') + '"><button class="btn" data-act="etime">Save</button></div></div>';
  }
  function eChips(name, opts, multi, cur) {
    return '<div class="cats wrap">' + opts.map(function (o) {
      var on = multi ? (cur || []).indexOf(o[0]) > -1 : String(cur) === String(o[0]);
      return '<button type="button" class="cat' + (on ? ' on' : '') + '" data-act="eqset" data-k="' + name + '" data-v="' + esc(o[0]) + '"' + (multi ? ' data-multi="1"' : '') + '>' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }
  function eliteQuiz() {
    var a = S.eq = S.eq || JSON.parse(JSON.stringify(eAns() || { adds: [], pain: [], checks: {}, equip: 'gym', days: '3', time: '07:00' }));
    a.checks = a.checks || {};
    var q = function (n, t, body, help) { return '<div class="card"><p class="label">' + n + '</p><h3 style="margin:2px 0 8px">' + t + '</h3>' + (help ? '<p class="small muted" style="margin:0 0 8px">' + help + '</p>' : '') + body + '</div>'; };
    return '<div><p class="label">Elite Complex</p><h2>Build your plan</h2><p class="muted">Answer honestly. There are no wrong answers, just your starting point.</p></div>' +
      q('1 of 8', 'What\'s your main goal?', eChips('goal', EZ.goal, false, a.goal)) +
      q('2 of 8', 'Where are you starting from?', eChips('start', EZ.start, false, a.start)) +
      q('3 of 8', 'Want to add anything?', eChips('adds', EZ.adds, true, a.adds), 'Pick any, or none.') +
      q('4 of 8', 'Quick movement check', EZ_CHECKS.map(function (c) {
        return '<div style="margin:0 0 12px"><p style="margin:0 0 6px">' + esc(c[1]) + '</p><div class="cats wrap">' + [['yes', 'Yes'], ['some', 'Somewhat'], ['no', c[2] ? 'No' : 'Not yet']].map(function (o) {
          return '<button type="button" class="cat' + (a.checks[c[0]] === o[0] ? ' on' : '') + '" data-act="eqchk" data-k="' + c[0] + '" data-v="' + o[0] + '">' + o[1] + '</button>';
        }).join('') + '</div></div>';
      }).join(''), 'This tells the app what to work on first.') +
      q('5 of 8', 'How many days a week can you train?', eChips('days', EZ.days, false, a.days)) +
      q('6 of 8', 'What equipment do you have?', eChips('equip', EZ.equip, false, a.equip)) +
      q('7 of 8', 'Any pain or stiff areas?', eChips('pain', EZ.pain, true, a.pain), 'Pick any, or none. Your warm-ups will target them.') +
      q('8 of 8', 'What time should your plan show up each morning?', '<input id="eqtime" type="time" value="' + esc(a.time || '07:00') + '">') +
      '<button class="btn block" data-act="eqsave">Build my plan</button><p class="small muted" style="text-align:center">General fitness guidance, not medical advice. If you have an injury or health condition, check with your doctor first.</p>';
  }
  function eliteFood() {
    var H = (S.data.ehabits || []).filter(function (h) { return !h.hidden; }), L = eLogs(TODAY), n = H.filter(function (h) { return L['h:' + h.id]; }).length;
    var arts = (S.data.learn || []).filter(function (x) { return x.section === 'food' && !x.hidden; });
    return '<div class="mhero"><p class="label">Food</p><h2>Training is half. Food is the other half.</h2><p class="muted">Check off today\'s habits. ' + n + ' of ' + H.length + ' done.</p></div>' +
      '<div class="list">' + H.map(function (h) {
        var on = !!L['h:' + h.id];
        return '<div class="erow' + (on ? ' on' : '') + '"><button class="echk" data-act="ehab" data-id="' + h.id + '">' + (on ? '✓' : '') + '</button><div class="li" style="flex:1"><span><b>' + esc(h.label) + '</b>' + (h.detail ? '<br><span class="small muted">' + esc(h.detail) + '</span>' : '') + '</span></div></div>';
      }).join('') + '</div>' +
      (arts.length ? '<p class="label" style="margin-top:18px">Food guides</p><div class="arts">' + arts.map(function (x, i) {
        return '<button class="art" data-act="openart" data-id="' + esc(x.id) + '"><span class="artn">' + String(i + 1).padStart(2, '0') + '</span><span class="artt"><b>' + esc(x.title) + '</b>' + (x.blurb ? '<span>' + esc(x.blurb) + '</span>' : '') + '</span><span class="arta" aria-hidden="true">→</span></button>';
      }).join('') + '</div>' : '') +
      '<p class="small muted">General guidance, not medical advice. If you have a health condition, work with your doctor alongside these habits.</p>';
  }
  async function loadElite() {
    var D = S.data;
    try { S.tier = await q(sb.rpc('my_tier')); } catch (e) { S.tier = S.access ? 'library' : 'none'; }
    if (S.tier !== 'elite') return;
    var uid = S.session.user.id;
    try { D.eplan = await q(sb.from('member_plans').select('*').eq('user_id', uid).maybeSingle()); } catch (e) { D.eplan = null; }
    try { D.ehabits = await q(sb.from('elite_habits').select('*').order('sort')); } catch (e) { D.ehabits = []; }
    D.mlogs = {};
    try { (await q(sb.from('member_logs').select('day,item').eq('user_id', uid).gte('day', eAddDays(TODAY, -120)))).forEach(function (r) { (D.mlogs[r.day] = D.mlogs[r.day] || {})[r.item] = 1; }); } catch (e) { console.warn(e); }
    eNotify();
  }
  function isElite() { return S.tier === 'elite' && !(S.role === 'coach' && !S.asElite); }
  async function eLog(item, on) {
    var D = S.data, uid = S.session.user.id; (D.mlogs[TODAY] = D.mlogs[TODAY] || {});
    if (on) D.mlogs[TODAY][item] = 1; else delete D.mlogs[TODAY][item];
    draw();
    try {
      if (on) await q(sb.from('member_logs').upsert({ user_id: uid, day: TODAY, item: item }));
      else await q(sb.from('member_logs').delete().eq('user_id', uid).eq('day', TODAY).eq('item', item));
    } catch (e) { console.warn(e); toastLite('Didn\'t save. Check your connection.'); }
  }
  async function eSavePlan(patch) {
    var uid = S.session.user.id, row = Object.assign({ user_id: uid }, S.data.eplan || {}, patch, { updated_at: new Date().toISOString() });
    S.data.eplan = row; draw();
    try { await q(sb.from('member_plans').upsert(row)); } catch (e) { console.warn(e); toastLite('Didn\'t save. Check your connection.'); }
    eNotify();
  }
  /* Morning plan + evening habit reminders, scheduled on the phone for the next 14 days. */
  async function eNotify(askPermission) {
    var LN = IS_NATIVE && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
    if (!LN || !eAns()) return;
    try {
      var perm = await LN.checkPermissions();
      if (perm.display !== 'granted') { if (!askPermission) return; perm = await LN.requestPermissions(); if (perm.display !== 'granted') return; }
      var pend = await LN.getPending(); if (pend.notifications && pend.notifications.length) await LN.cancel({ notifications: pend.notifications.filter(function (n) { return n.id >= 7000 && n.id < 7100; }).map(function (n) { return { id: n.id }; }) });
      var a = eAns(), sp = eSplit(a), wk = EWEEK[+a.days] || EWEEK[3], t = String((S.data.eplan || {}).notify_time || a.time || '07:00').split(':'), list = [], info = eDay(TODAY), k = info.done ? info.k + 1 : info.k;
      var H = (S.data.ehabits || []).filter(function (h) { return !h.hidden; }), habitsDone = H.length && H.every(function (h) { return eLogs(TODAY)['h:' + h.id]; });
      for (var i = 0; i < 14; i++) {
        var day = eAddDays(TODAY, i), d = eDate(day), train, label, rolled = false;
        if (i === 0) { train = !info.rest && !info.done; rolled = !!info.rolled; } else train = wk.indexOf(d.getDay()) > -1;
        label = train ? sp[k % sp.length] : null;
        var w = train ? eWorkout(k, false) : null;
        if (train) k++;
        var at = new Date(d); at.setHours(+t[0] || 7, +t[1] || 0, 0, 0);
        if (at > new Date()) list.push({ id: 7000 + i, title: train ? 'Today is ' + label + ' ' + ((EDAYS[label] || {}).em || '') : 'Rest day 🌿', body: train ? (rolled ? 'Moved from your missed day. ' : '') + (w ? (w.warm.length + w.main.length + w.fin.length) + ' exercises · about ' + eMinutes(w) + ' min' : 'Open the app for today\'s workout') : '10-minute flow if you want it, and hit your food habits.', schedule: { at: at, allowWhileIdle: true } });
        var ev = new Date(d); ev.setHours(19, 0, 0, 0);
        if (ev > new Date() && !(i === 0 && habitsDone)) list.push({ id: 7050 + i, title: 'Food habits 🥩', body: 'Mark off today\'s eating habits.', schedule: { at: ev, allowWhileIdle: true } });
      }
      if (list.length) await LN.schedule({ notifications: list });
    } catch (e) { console.warn('notifications', e); }
  }
  async function eliteAct(d, t) {
    var D = S.data;
    switch (d.act) {
      case 'equiz': S.eq = null; S.sub = 'equiz'; window.scrollTo(0, 0); draw(); return true;
      case 'eqset': { var a = S.eq; if (d.multi) { var arr = a[d.k] = a[d.k] || []; var ix = arr.indexOf(d.v); if (ix > -1) arr.splice(ix, 1); else arr.push(d.v); } else a[d.k] = d.v; var y = window.scrollY; draw(); window.scrollTo(0, y); return true; }
      case 'eqchk': { S.eq.checks[d.k] = d.v; var y2 = window.scrollY; draw(); window.scrollTo(0, y2); return true; }
      case 'eqsave': {
        var a2 = S.eq, tm = document.getElementById('eqtime'); a2.time = tm && tm.value || '07:00';
        var miss = !a2.goal ? 'your main goal' : !a2.start ? 'where you\'re starting from' : !a2.days ? 'how many days' : !a2.equip ? 'your equipment' : EZ_CHECKS.filter(function (c) { return !a2.checks[c[0]]; }).length ? 'every movement check question' : '';
        if (miss) { toastLite('Please answer ' + miss + '.'); return true; }
        S.sub = null; S.tab = 'plan'; S.eSwapI = null;
        await eSavePlan({ answers: a2, swaps: {}, start_date: TODAY, level_shift: 0, last_check: TODAY, notify_time: a2.time });
        window.scrollTo(0, 0); toastLite('Your plan is ready.'); eNotify(true); return true;
      }
      case 'ecx': { var k1 = 'x:' + d.id; await eLog(k1, !eLogs(TODAY)[k1]); return true; }
      case 'ehab': { var k2 = 'h:' + d.id; await eLog(k2, !eLogs(TODAY)[k2]); eNotify(); return true; }
      case 'edone': { await eLog('w:' + d.v, true); toastLite('Workout done. Nice work.'); eNotify(); return true; }
      case 'eplanview': S.sub = 'eplan'; S.eSwapI = null; window.scrollTo(0, 0); draw(); return true;
      case 'eswapi': S.eSwapI = S.eSwapI === +d.v ? null : +d.v; draw(); return true;
      case 'eswap': { var sw = Object.assign({}, (D.eplan && D.eplan.swaps) || {}); sw[d.i] = d.v; S.eSwapI = null; await eSavePlan({ swaps: sw }); return true; }
      case 'eswapreset': await eSavePlan({ swaps: {} }); return true;
      case 'etime': { var t2 = document.getElementById('eqtime2'); await eSavePlan({ notify_time: t2 && t2.value || '07:00' }); toastLite('Saved.'); return true; }
      case 'elevel': { var v = +d.v, cur = (D.eplan && D.eplan.level_shift) || 0; await eSavePlan({ level_shift: Math.max(-2, Math.min(2, cur + v)), last_check: TODAY }); toastLite(v > 0 ? 'Leveled up. Tougher moves start now.' : v < 0 ? 'Dialed back. Easier versions start now.' : 'Great, keep going.'); return true; }
      case 'aselite': S.asMember = true; S.asElite = true; S.tier = 'elite'; S.tab = 'plan'; S.sub = null; await loadElite(); window.scrollTo(0, 0); draw(); return true;
    }
    return false;
  }
  var ELITE_TABS = [['plan', 'Plan', 'train'], ['library', 'Library', 'lib'], ['food', 'Food', 'food'], ['learn', 'Learn', 'learn'], ['me', 'Account', 'me']];
  /* Remember where you were (page + each sideways row) when you go deeper, and put you back there on Back. */
  function scrSave() { var h = [].map.call(document.querySelectorAll('.hscroll'), function (x) { return x.scrollLeft; }); (S.scr = S.scr || []).push({ y: window.scrollY, h: h }); if (S.scr.length > 20) S.scr.shift(); }
  function scrBack() {
    var p = (S.scr || []).pop(); draw(); if (!p) { window.scrollTo(0, 0); return; }
    var go = function () { window.scrollTo(0, p.y); [].forEach.call(document.querySelectorAll('.hscroll'), function (x, i) { if (p.h[i]) x.scrollLeft = p.h[i]; }); };
    go(); requestAnimationFrame(go); setTimeout(go, 120);
  }
  function draw() {
    if (S.loading) { root.innerHTML = '<div class="loading">Loading…</div>'; return; }
    if (!S.session) { root.innerHTML = loginScreen() + toastHtml(); return; }
    var isCoach = S.role === 'coach' && !S.asMember, body;
    var member = !isCoach && (S.asMember || !S.data.client);
    if (member) body = (S.asMember ? '<div class="card" style="background:var(--ink);color:#fff;border-color:var(--ink)"><div class="row"><p class="small" style="margin:0">' + (S.asElite ? 'Elite preview: this is what Elite Complex members see (your own plan, for testing).' : 'Member preview: this is what Library members see.') + '</p><button class="chip" data-act="exitmember" style="cursor:pointer;background:#fff">Exit</button></div></div>' : '') + (!S.access && !S.asMember ? paywall() : S.sub === 'ex' ? exDetail(S.subId) : S.sub === 'fam' ? famView(S.subId) : S.sub === 'art' ? artView(S.subId) : S.sub === 'equiz' && isElite() ? eliteQuiz() : S.sub === 'eplan' && isElite() ? elitePlanView() : (({ library: memberLibrary, learn: learnList, saved: savedView, me: memberMe, plan: isElite() ? elitePlan : memberLibrary, food: isElite() ? eliteFood : memberLibrary })[S.tab] || memberLibrary)());
    else if (!isCoach) body = S.sub === 'ex' ? exDetail(S.subId) : S.sub === 'fam' ? famView(S.subId) : S.sub === 'workout' ? workoutDetail(S.subId) : S.sub === 'checkin' ? checkinScreen() : S.sub === 'addfood' ? addFood() :
      ({ today: clientToday, train: clientTrain, library: memberLibrary, food: function () { return hasFood() ? clientFood() : clientToday(); }, chat: function () { return chatView(S.data.messages, false, S.data.client.id); }, me: clientMe })[S.tab]();
    else body = S.sub === 'client' ? coachClient() : S.sub === 'addclient' ? '<div><p class="label">New client</p><h2>Add client</h2></div>' + clientForm(null) :
      S.sub === 'ptedit' ? ptEditor() : S.sub === 'assign' ? assignScreen() : S.sub === 'libedit' ? libForm() : S.sub === 'libimport' ? importScreen() : S.sub === 'secedit' ? sectionEditor() : S.sub === 'qsort' ? quickSort() : S.sub === 'rsort' ? rowSort() : S.sub === 'covers' ? coverFix() : S.sub === 'learnedit' ? learnEditor() : S.sub === 'artedit' ? artForm() : S.sub === 'foodedit' ? foodForm() : S.sub === 'foodimport' ? foodImportScreen() : S.sub === 'tpledit' ? templateEditor() :
      ({ today: coachToday, clients: coachClients, library: coachLibrary, schedule: coachSchedule, inbox: coachInbox })[S.tab]();
    var back = !!S.sub || (isCoach && S.tab === 'inbox' && S.chatWith) || (!isCoach && S.tab === 'library' && !S.mQ && (S.mGoal || S.mRow));
    var tabs = isCoach ? COACH_TABS : member ? (isElite() ? ELITE_TABS : MEMBER_TABS) : (hasFood() ? CLIENT_TABS : CLIENT_TABS.filter(function (t) { return t[0] !== 'food'; })), showTabs = isCoach || S.data.client || (member && (S.access || S.asMember));
    root.innerHTML = '<header class="top">' + (back ? '<button class="back" data-act="back">← Back</button>' : MARK) + '<h1>' + esc(title()) + '</h1></header>' +
      '<main class="screen">' + body + '</main>' +
      (showTabs ? '<nav class="tabs' + (tabs.length === 4 ? ' four' : tabs.length === 3 ? ' three' : tabs.length === 6 ? ' six' : '') + '" aria-label="Main">' + tabs.map(function (t) {
        var dot = isCoach ? (t[0] === 'inbox' && Object.keys(S.data.unread || {}).some(function (k) { return S.data.unread[k]; })) : (t[0] === 'chat' && S.data.unread > 0);
        return '<button class="tab" data-tab="' + t[0] + '"' + (S.tab === t[0] ? ' aria-current="page"' : '') + '>' + ICON[t[2]] + t[1] + (dot ? '<i class="dot"></i>' : '') + '</button>';
      }).join('') + '</nav>' : '') + toastHtml();
    document.body.classList.toggle('mtheme', !!(member && (S.access || S.asMember)));
    mountCovers();
    if (root.querySelector('.chat')) window.scrollTo(0, document.body.scrollHeight);
  }
  function toastHtml() { return S.toast ? '<div class="toast" role="status">' + esc(S.toast) + '</div>' : ''; }

  /* ---------- actions ---------- */
  async function markRead(cid, sender) {
    try { await q(sb.from('messages').update({ read_at: new Date().toISOString() }).eq('client_id', cid).eq('sender', sender).is('read_at', null)); } catch (e) { console.warn(e); }
  }
  root.addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = e.target;
    if (f.id === 'loginform') {
      var em = val('em'), err = document.getElementById('lerr'), btn = f.querySelector('button');
      btn.disabled = true; btn.textContent = 'Sending…';
      try { await sendLink(em); S.linkSent = em; draw(); }
      catch (x) { err.textContent = x.message || 'Could not send the code. Check the email and try again.'; err.hidden = false; btn.disabled = false; btn.textContent = 'Send sign-in code'; }
      return;
    }
    if (f.id === 'pwform') {
      var perr = document.getElementById('perr'), pbtn = f.querySelector('button'); pbtn.disabled = true;
      var pr = await sb.auth.signInWithPassword({ email: val('pem'), password: document.getElementById('ppw').value });
      if (pr.error) { perr.textContent = 'Email or password is wrong.'; perr.hidden = false; pbtn.disabled = false; }
      return;
    }
    if (f.id === 'codeform') {
      var code = val('otp').replace(/\D/g, ''), cerr = document.getElementById('cerr'), cbtn = f.querySelector('button');
      cbtn.disabled = true; cbtn.textContent = 'Checking…';
      try { var vr = await sb.auth.verifyOtp({ email: S.linkSent, token: code, type: 'email' }); if (vr.error) throw vr.error; }
      catch (x) { cerr.textContent = 'That code didn\'t work. Check it, or send a new one.'; cerr.hidden = false; cbtn.disabled = false; cbtn.textContent = 'Sign in'; }
      return;
    }
    if (f.dataset.send != null) {
      var inp = document.getElementById('msgin'), body = inp.value.trim(); if (!body) return;
      var cid = f.dataset.send, isCoach = S.role === 'coach';
      inp.value = '';
      try {
        var row = await q(sb.from('messages').insert({ client_id: cid, sender: isCoach ? 'coach' : 'client', body: body }).select().single());
        var list = isCoach ? (S.data.threads[cid] = S.data.threads[cid] || []) : S.data.messages;
        if (!list.some(function (x) { return x.id === row.id; })) list.push(row);
        draw(); var ni = document.getElementById('msgin'); if (ni) ni.focus();
      } catch (x) { inp.value = body; fail(x); }
    }
  });
  root.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'mq') { S.mQ = t.value; var mp = t.selectionStart; draw(); var mi = document.getElementById('mq'); if (mi) { mi.focus(); mi.setSelectionRange(mp, mp); } return; }
    if (t.id === 'rsq') { S.rsQ = t.value; var rp = t.selectionStart; draw(); var ri = document.getElementById('rsq'); if (ri) { ri.focus(); ri.setSelectionRange(rp, rp); } return; }
    if (t.id === 'libq') { S.libQ = t.value; var pos = t.selectionStart; draw(); var li = document.getElementById('libq'); if (li) { li.focus(); li.setSelectionRange(pos, pos); } return; }
    if (t.id === 'foodq') { S.foodQ = t.value; var fp = t.selectionStart; draw(); var fi = document.getElementById('foodq'); if (fi) { fi.focus(); fi.setSelectionRange(fp, fp); } return; }
    if (t.dataset.dl) { S.drafts = S.drafts || {}; (S.drafts[t.dataset.dl] = S.drafts[t.dataset.dl] || {})[t.dataset.f] = t.value; }
  });
  root.addEventListener('change', async function (e) {
    var t = e.target;
    if (t.dataset.sstatus) {
      try { await q(sb.from('sessions').update({ status: t.value }).eq('id', t.dataset.sstatus)); var s = S.data.sessions.find(function (x) { return x.id === t.dataset.sstatus; }); if (s) s.status = t.value; var s2 = S.data.detail && S.data.detail.sessions.find(function (x) { return x.id === t.dataset.sstatus; }); if (s2) s2.status = t.value; toast('Session updated.'); }
      catch (x) { fail(x); }
    }
  });
  root.addEventListener('click', async function (e) {
    var t = e.target.closest('button,a'); if (!t) return;
    var d = t.dataset, D = S.data;
    if (t.tagName === 'A') return;
    try {
      if (d.tab) { S.scr = []; if (d.tab === 'library' && S.tab === 'library') { S.mGoal = null; S.mRow = null; } S.tab = d.tab; S.sub = null; S.chatWith = null; window.scrollTo(0, 0);
        if (S.role !== 'coach' && d.tab === 'chat' && D.unread) { D.unread = 0; markRead(D.client.id, 'coach'); }
        return draw(); }
      if (d.go) { S.sub = d.go; S.subId = d.id; if (d.go === 'checkin') { var tc = D.todayCheckin; S.ck = tc ? { weight: tc.weight, sleep: tc.sleep, energy: tc.energy, soreness: tc.soreness, stress: tc.stress, note: tc.note } : {}; } window.scrollTo(0, 0); return draw(); }
      if (d.client) { S.sub = 'client'; S.ctab = 'overview'; D.detail = null; draw(); await loadDetail(d.client); window.scrollTo(0, 0); return draw(); }
      if (d.ct) { S.ctab = d.ct; return draw(); }
      if (d.act && /^e[a-z]|^aselite$/.test(d.act) && await eliteAct(d, t)) return;
      switch (d.act) {
        case 'back': if (S.sub === 'artedit') S.sub = 'learnedit'; else if (S.sub === 'ex' && S.famBack) { S.sub = 'fam'; S.subId = S.famBack; S.famBack = null; } else if (S.sub) S.sub = null; else if (S.mRow) S.mRow = null; else if (S.mGoal) S.mGoal = null; else S.chatWith = null; return scrBack();
        case 'signout': await sb.auth.signOut(); S.session = null; S.linkSent = null; return draw();
        case 'resetlogin': S.linkSent = null; return draw();
        case 'pwmode': S.pwMode = true; return draw();
        /* member library */
        case 'msec': S.mSec = d.v || null; S.mFocus = null; window.scrollTo(0, 0); return draw();
        case 'mgoal': if (!d.v) { S.mGoal = null; S.mRow = null; return scrBack(); } scrSave(); S.mGoal = d.v; S.mRow = null; window.scrollTo(0, 0); return draw();
        case 'mrowall': if (d.v) { scrSave(); S.mRow = d.v; window.scrollTo(0, 0); return draw(); } S.mRow = null; return scrBack();
        case 'mfam': scrSave(); S.sub = 'fam'; S.subId = d.id; window.scrollTo(0, 0); return draw();
        case 'mfocus': S.mFocus = d.v || null; return draw();
        case 'openart': scrSave(); S.sub = 'art'; S.subId = d.id; window.scrollTo(0, 0); return draw();
        case 'artnew': S.sub = 'artedit'; S.subId = null; window.scrollTo(0, 0); return draw();
        case 'artedit': S.sub = 'artedit'; S.subId = d.id; window.scrollTo(0, 0); return draw();
        case 'artmove': {
          var la = D.learn, a0 = la.findIndex(function (x) { return String(x.id) === String(d.id); }), a1 = a0 + (+d.d);
          if (a0 < 0 || a1 < 0 || a1 >= la.length) return;
          var at = la[a0]; la[a0] = la[a1]; la[a1] = at; la.forEach(function (x, k) { x.sort = k + 1; });
          await Promise.all([la[a0], la[a1]].map(function (x) { return q(sb.from('learn_articles').update({ sort: x.sort }).eq('id', x.id)); }));
          return draw();
        }
        case 'artsave': {
          var ar = { title: val('ar_t').trim(), blurb: val('ar_b').trim() || null, video_url: val('ar_v').trim() || null, body: document.getElementById('ar_body').value, hidden: document.getElementById('ar_h').checked };
          if (!ar.title) return toast('Give the article a title.');
          if (d.id) await q(sb.from('learn_articles').update(ar).eq('id', d.id));
          else { ar.sort = (D.learn || []).reduce(function (m, x) { return Math.max(m, x.sort || 0); }, 0) + 1; await q(sb.from('learn_articles').insert(ar)); }
          await loadLearn(); S.sub = 'learnedit'; window.scrollTo(0, 0); return toast('Article saved.');
        }
        case 'artdel': {
          if (t.dataset.confirm !== '1') { t.dataset.confirm = '1'; t.textContent = 'Tap again to delete'; return; }
          await q(sb.from('learn_articles').delete().eq('id', d.id)); await loadLearn(); S.sub = 'learnedit'; return toast('Article deleted.');
        }
        case 'openex': scrSave(); S.famBack = S.sub === 'fam' ? S.subId : null; S.sub = 'ex'; S.subId = d.id; window.scrollTo(0, 0); return draw();
        case 'fav': {
          D.favs = D.favs || {};
          if (D.favs[d.id]) { delete D.favs[d.id]; draw(); await q(sb.from('favorites').delete().eq('user_id', S.session.user.id).eq('exercise_id', d.id)); }
          else { D.favs[d.id] = 1; draw(); await q(sb.from('favorites').insert({ user_id: S.session.user.id, exercise_id: d.id })); }
          return;
        }
        case 'recheck': return start();
        case 'qsall': S.sub = 'qsort'; S.qsAll = true; S.qsBackId = null; S.qsDone = qsLoad(); S.qsSkip = {}; S.qsSel = null; S.qsFor = null; window.scrollTo(0, 0); return draw();
        case 'qsrestart': S.qsDone = {}; S.qsSkip = {}; qsStore(); S.qsSel = null; S.qsFor = null; window.scrollTo(0, 0); return draw();
        case 'qsstart': S.sub = 'qsort'; S.qsAll = false; S.qsBackId = null; S.qsSel = null; S.qsFor = null; window.scrollTo(0, 0); return draw();
        case 'qsreset': S.qsSkip = {}; S.qsCat = null; return draw();
        case 'qsprev': { var ph = qsHist(), pi0 = S.qsBackId ? ph.indexOf(S.qsBackId) : ph.length; if (pi0 < 1) return; S.qsBackId = ph[pi0 - 1]; S.qsSel = null; S.qsFor = null; window.scrollTo(0, 0); return draw(); }
        case 'qsnext': { var nh = qsHist(), ni = nh.indexOf(S.qsBackId) + 1; S.qsBackId = ni > 0 && ni < nh.length ? nh[ni] : null; S.qsSel = null; S.qsFor = null; window.scrollTo(0, 0); return draw(); }
        case 'qsskip': if (S.qsBackId) { var sh = qsHist(), si = sh.indexOf(S.qsBackId) + 1; S.qsBackId = si > 0 && si < sh.length ? sh[si] : null; S.qsSel = null; S.qsFor = null; window.scrollTo(0, 0); return draw(); } S.qsSkip = S.qsSkip || {}; S.qsSkip[d.id] = 1; S.qsSel = null; S.qsFor = null; window.scrollTo(0, 0); return draw();
        case 'rsopen': S.sub = 'rsort'; window.scrollTo(0, 0); return draw();
        case 'cvfix': S.sub = 'covers'; S.cvId = null; window.scrollTo(0, 0); return draw();
        case 'cvfil': S.cvF = d.v; return draw();
        case 'cvgoal': S.cvG = d.v; return draw();
        case 'cvgrid': S.cvId = null; window.scrollTo(0, 0); return draw();
        case 'cvopen': S.cvList = cvList().map(function (x) { return x.id; }); S.cvId = d.id; window.scrollTo(0, 0); return draw();
        case 'cvframe': return cvSave(S.cvId, { thumb: d.v || null });
        case 'cvcrop': { var ce = (D.library || []).find(function (x) { return x.id === S.cvId; }); if (!ce) return; return cvSave(S.cvId, { crop: cropSet(ce.crop, d.axis, d.v || '') || null }); }
        case 'cvgood': case 'cvprev': {
          var ids = S.cvList || [], ci3 = ids.indexOf(S.cvId);
          if (d.act === 'cvgood') { var okm = cvOk(); okm[S.cvId] = 1; try { localStorage.setItem('pr_cover_ok', JSON.stringify(okm)); } catch (x) {} }
          var nx = d.act === 'cvgood' ? ids[ci3 + 1] : ids[ci3 - 1];
          S.cvId = nx || null; if (!nx && d.act === 'cvgood') toast('That was the last one.'); window.scrollTo(0, 0); return draw();
        }
        case 'rsgoal': S.rsG = d.v; S.rsR = null; window.scrollTo(0, 0); return draw();
        case 'rsrow': S.rsR = d.v; return draw();
        case 'rsfil': S.rsF = d.v; return draw();
        case 'rstog': {
          var rk = S.rsG + '::' + S.rsR, re0 = (D.library || []).find(function (x) { return x.id === d.id; }); if (!re0) return;
          var pl = placesOf(re0).slice(), pi = pl.indexOf(rk);
          if (pi > -1) pl.splice(pi, 1); else pl.push(rk);
          t.classList.toggle('on', pi < 0); t.setAttribute('aria-pressed', pi < 0);
          re0.places = pl;
          var rr = await sb.from('exercise_library').update({ places: pl }).eq('id', d.id);
          if (rr.error) { re0.places = pl.indexOf(rk) > -1 ? pl.filter(function (x) { return x !== rk; }) : pl.concat([rk]); t.classList.toggle('on'); return toast('Did not save. Check your connection and tap again.'); }
          return;
        }
        case 'rswipe': {
          if (!confirm('Take every exercise out of every row? Their cues, sets and videos stay. You then sort them again from scratch.')) return;
          t.disabled = true; t.textContent = 'Clearing…';
          var rw = await sb.from('exercise_library').update({ places: [] }).not('id', 'is', null);
          if (rw.error) { t.disabled = false; t.textContent = 'Clear every exercise out of every row'; return toast('Could not clear: ' + rw.error.message); }
          (D.library || []).forEach(function (x) { x.places = []; }); S.rsF = 'all'; toastLite('Cleared. Start tapping.'); return draw();
        }
        case 'autogoals': {
          var todo = (D.library || []).filter(function (e) { return !placesOf(e).length; });
          if (!todo.length) return toast('Every exercise already has a goal.');
          t.disabled = true;
          var counts = {}; todo.forEach(function (e) { var f = guessFamily(e.name); if (f) counts[f] = (counts[f] || 0) + 1; });
          (D.library || []).forEach(function (e) { if (e.family) counts[e.family] = (counts[e.family] || 0) + 2; });
          for (var ai = 0; ai < todo.length; ai += 10) {
            t.textContent = 'Filling ' + Math.min(ai + 10, todo.length) + ' of ' + todo.length + '…';
            var chunk = todo.slice(ai, ai + 10);
            var got = await Promise.all(chunk.map(function (e) { var f = guessFamily(e.name); return q(sb.from('exercise_library').update({ places: guessPlaces(e), level: e.level || guessLevel(e), family: null }).eq('id', e.id).select().single()); }));
            got.forEach(function (g) { D.library = D.library.map(function (x) { return x.id === g.id ? g : x; }); });
          }
          return toast('Done. Now run Re-sort all exercises to check the guesses.');
        }
        case 'gpick': {
          var gk = d.k; S[gk] = S[gk] || []; var gi = S[gk].indexOf(d.v);
          if (gi > -1) S[gk].splice(gi, 1); else S[gk].push(d.v);
          t.classList.toggle('on', gi < 0); return;
        }
        case 'lpick': {
          S[d.k] = d.v; document.querySelectorAll('.qsec[data-act="lpick"][data-k="' + d.k + '"]').forEach(function (b) { b.classList.toggle('on', b.dataset.v === d.v); }); return;
        }
        case 'secpick': {
          var sk = d.k; S[sk] = S[sk] || []; var qi = S[sk].indexOf(d.v);
          if (qi > -1) S[sk].splice(qi, 1); else S[sk].push(d.v);
          document.querySelectorAll('.qsec[data-act="secpick"][data-k="' + sk + '"]').forEach(function (b) { var j = S[sk].indexOf(b.dataset.v); b.classList.toggle('on', j === 0); b.classList.toggle('on2', j > 0); b.textContent = (j === 0 ? '★ ' : '') + b.dataset.v; });
          return;
        }
        case 'qspre': { var se = document.getElementById('qs_sets'), re = document.getElementById('qs_reps'); if (se) se.value = d.s; if (re) re.value = d.r; return; }
        case 'croppick': { S[d.k] = cropSet(S[d.k], d.axis, d.v || ''); var crs = t.parentNode.querySelectorAll('.crp'); for (var cr = 0; cr < crs.length; cr++) crs[cr].classList.toggle('on', crs[cr] === t); var cpi = document.querySelectorAll('.cp img'); for (var ci2 = 0; ci2 < cpi.length; ci2++) { var tl = cpi[ci2].classList.contains('tall'); cpi[ci2].className = cropCls(S[d.k]) + (tl ? ' tall' : ''); } return; }
        case 'thumbpick': { S[d.k] = d.v || ''; var cps = t.parentNode.querySelectorAll('.cp'); for (var ci = 0; ci < cps.length; ci++) cps[ci].classList.toggle('on', cps[ci] === t); return; }
        case 'qssave': {
          var qe = (D.library || []).find(function (x) { return String(x.id) === String(d.id); }) || {};
          var qsel = (S.qsSel || []).slice();
          if (!qsel.length) return toastLite('Tap at least one goal row.');
          var qrow = { name: val('qs_name') || qe.name, places: qsel, level: S.qsLvl || 'Build', family: null, category: qsel[0].split('::')[0], equipment: document.getElementById('qs_eq') ? (val('qs_eq') || null) : (qe.equipment || null), default_sets: val('qs_sets') || '3', default_reps: val('qs_reps') || null, default_load: val('qs_load') || null, cues: val('qs_cues') || null, hidden: false };
          if (document.getElementById('qs_focus') && (val('qs_focus') || qe.focus)) qrow.focus = val('qs_focus') || null;
          if ((S.qsThumb || '') !== (qe.thumb || '')) qrow.thumb = S.qsThumb || null; if ((S.qsCrop || '') !== (qe.crop || '')) qrow.crop = S.qsCrop || null;
          t.disabled = true; t.textContent = 'Saving…';
          var qsv = await q(sb.from('exercise_library').update(qrow).eq('id', d.id).select().single());
          D.library = D.library.map(function (x) { return x.id === qsv.id ? qsv : x; });
          S.qsDone = S.qsDone || {}; S.qsDone[qsv.id] = 1; if (S.qsAll) qsStore();
          if (S.qsBackId) { var hh = qsHist(), hn = hh.indexOf(S.qsBackId) + 1; S.qsBackId = hn > 0 && hn < hh.length ? hh[hn] : null; } else qsHistAdd(qsv.id);
          S.qsSel = null; S.qsFor = null; S.qsLvl = null; window.scrollTo(0, 0); draw(); return toastLite('Saved and published.');
        }
        case 'pubdrafts': {
          var ids = (D.library || []).filter(function (e) { return e.hidden && placesOf(e).length; }).map(function (e) { return e.id; });
          if (!ids.length) return;
          t.disabled = true; t.textContent = 'Publishing…';
          await q(sb.from('exercise_library').update({ hidden: false }).in('id', ids));
          D.library.forEach(function (e) { if (ids.indexOf(e.id) > -1) e.hidden = false; });
          if (S.libCat === '__drafts') S.libCat = '';
          return toast('Published ' + ids.length + ' exercises to members.');
        }
        case 'togformer': S.showFormer = !S.showFormer; return draw();
        case 'secopen': S.secEdit = d.v; S.secCov = ((D.sections || []).find(function (x) { return x.name === d.v; }) || {}).cover_id || ''; return draw();
        case 'secov': S.secCov = d.v; document.querySelectorAll('.cov').forEach(function (b) { b.classList.toggle('on', b.dataset.v === d.v); }); return;
        case 'secx': S.secEdit = null; return draw();
        case 'secmove': {
          var ss = D.sections, i0 = ss.findIndex(function (x) { return x.name === d.v; }), i1 = i0 + (+d.d);
          if (i0 < 0 || i1 < 0 || i1 >= ss.length) return;
          var tmp = ss[i0]; ss[i0] = ss[i1]; ss[i1] = tmp;
          ss.forEach(function (x, k) { x.sort = k + 1; });
          await Promise.all([ss[i0], ss[i1]].map(function (x) { return q(sb.from('library_sections').update({ sort: x.sort }).eq('name', x.name)); }));
          await loadSections(); return draw();
        }
        case 'sechide': {
          var sh = D.sections.find(function (x) { return x.name === d.v; });
          await q(sb.from('library_sections').update({ hidden: !sh.hidden }).eq('name', d.v));
          await loadSections(); return toast(sh.hidden ? 'Section hidden from members.' : 'Section visible to members.');
        }
        case 'secsave': {
          var nn = val('se_name').trim(), nb = val('se_blurb').trim(), old = d.v;
          if (!nn) return toast('Give the section a name.');
          if (nn !== old && D.sections.some(function (x) { return x.name.toLowerCase() === nn.toLowerCase(); })) return toast('There is already a section with that name.');
          var supd = { name: nn, blurb: nb || null }; if (document.getElementById('se_grp')) supd.grp = val('se_grp');
          supd.cover_id = S.secCov || null;
          await q(sb.from('library_sections').update(supd).eq('name', old));
          if (nn !== old) {
            await q(sb.from('exercise_library').update({ category: nn }).eq('category', old)); (D.library || []).forEach(function (e) { if (e.category === old) e.category = nn; });
            var withX = (D.library || []).filter(function (e) { return (e.extra_sections || []).indexOf(old) > -1; });
            await Promise.all(withX.map(function (e) { var nx = e.extra_sections.map(function (z) { return z === old ? nn : z; }); e.extra_sections = nx; return q(sb.from('exercise_library').update({ extra_sections: nx }).eq('id', e.id)); }));
          }
          S.secEdit = null; await loadSections(); return toast('Section saved.');
        }
        case 'secdel': {
          await q(sb.from('library_sections').delete().eq('name', d.v));
          S.secEdit = null; await loadSections(); return toast('Section deleted.');
        }
        case 'secadd': {
          var an = val('se_new').trim(), ab = val('se_newb').trim();
          if (!an) return toast('Give the section a name.');
          if (D.sections.some(function (x) { return x.name.toLowerCase() === an.toLowerCase(); })) return toast('That section already exists.');
          var mx = D.sections.reduce(function (m, x) { return Math.max(m, x.sort || 0); }, 0);
          await q(sb.from('library_sections').insert({ name: an, blurb: ab || null, sort: mx + 1, grp: val('se_newg') || null }));
          await loadSections(); return toast('Section added.');
        }
        case 'delclient': S.confirmDelClient = d.id; return draw();
        case 'delclientno': S.confirmDelClient = null; return draw();
        case 'delclientyes': {
          t.disabled = true; t.textContent = 'Deleting…';
          try { await q(sb.rpc('delete_client', { cid: String(d.id) })); }
          catch (x) { t.disabled = false; t.textContent = 'Delete forever'; return toast(/delete_client|function/i.test(x.message || '') ? 'Run the latest Supabase setup SQL first, then try again.' : 'Could not delete: ' + (x.message || 'error')); }
          D.clients = D.clients.filter(function (c) { return String(c.id) !== String(d.id); });
          S.confirmDelClient = null; S.sub = null; S.tab = 'clients'; S.data.detail = null;
          return toast('Client deleted.');
        }
        case 'asmember': S.asMember = true; S.tab = 'library'; S.sub = null; S.mSec = null; S.mQ = ''; S.data.favs = S.data.favs || {}; window.scrollTo(0, 0); return draw();
        case 'exitmember': S.asMember = false; S.asElite = false; S.tab = 'library'; S.sub = null; window.scrollTo(0, 0); return draw();
        case 'delacct': S.confirmDel = true; return draw();
        case 'delcancel': S.confirmDel = false; return draw();
        case 'delconfirm': {
          t.disabled = true; t.textContent = 'Deleting…';
          await q(sb.rpc('delete_my_account'));
          await sb.auth.signOut(); S.session = null; S.linkSent = null; S.confirmDel = false; S.data = {};
          return toast('Your account was deleted.');
        }
        /* client */
        case 'set': {
          var k = d.ex + '_' + d.n, cur = D.logs[k], dr = (S.drafts || {})[k] || {};
          var ex = Object.keys(D.exercises).reduce(function (a, w) { return a || D.exercises[w].find(function (x) { return x.id === d.ex; }); }, null) || {};
          var row = { exercise_id: d.ex, client_id: D.client.id, set_number: +d.n, logged_on: TODAY, done: !(cur && cur.done),
            load: dr.load != null ? dr.load : cur && cur.load != null ? cur.load : ex.load, reps: dr.reps != null ? dr.reps : cur && cur.reps != null ? cur.reps : ex.reps };
          D.logs[k] = row; draw();
          await q(sb.from('set_logs').upsert(row, { onConflict: 'exercise_id,set_number,logged_on' }));
          return;
        }
        case 'complete': {
          var note = val('wnote');
          var c = await q(sb.from('workout_completions').insert({ workout_id: d.id, client_id: D.client.id, note: note || null }).select().single());
          D.completions.push(c); S.sub = null; S.tab = 'train'; window.scrollTo(0, 0); return toast('Workout saved. ' + COACH.name + ' can see it.');
        }
        case 'ck': S.ck = S.ck || {}; S.ck[d.k] = +d.v; S.ck.weight = val('ckw') || S.ck.weight; S.ck.note = val('ckn') || S.ck.note; return draw();
        case 'saveck': {
          var w = parseFloat(val('ckw'));
          var row2 = { client_id: D.client.id, day: TODAY, weight: isNaN(w) ? null : w, sleep: S.ck.sleep || null, energy: S.ck.energy || null, soreness: S.ck.soreness || null, stress: S.ck.stress || null, note: val('ckn') || null };
          var saved = await q(sb.from('checkins').upsert(row2, { onConflict: 'client_id,day' }).select().single());
          D.checkins = D.checkins.filter(function (x) { return x.day !== TODAY; }).concat([saved]); D.todayCheckin = saved;
          S.sub = null; return toast('Check-in saved.');
        }
        case 'water': {
          D.water = Math.max(0, Math.min(16, D.water + (+d.d))); draw();
          await q(sb.from('water_logs').upsert({ client_id: D.client.id, day: TODAY, glasses: D.water }, { onConflict: 'client_id,day' }));
          return;
        }
        case 'savefood': {
          var what = val('fd'); if (!what) return toast('Add what you ate first.');
          var fr = await q(sb.from('food_logs').insert({ client_id: D.client.id, meal: val('fw'), description: what }).select().single());
          D.food.push(fr); S.sub = null; return toast('Meal logged.');
        }
        /* coach */
        case 'saveclient': {
          var data = readClientForm();
          if (!data.full_name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return toast('Name and a valid email are required.');
          if (d.id) {
            var up = await q(sb.from('clients').update(data).eq('id', d.id).select().single());
            D.clients = D.clients.map(function (c) { return c.id === up.id ? up : c; }); if (D.detail) D.detail.client = up; S.ctab = 'overview'; toast('Saved.');
          } else {
            var ins = await q(sb.from('clients').insert(data).select().single());
            D.clients.push(ins); D.clients.sort(function (a, b) { return a.full_name.localeCompare(b.full_name); });
            S.sub = 'client'; S.ctab = 'overview'; await loadDetail(ins.id); toast('Client added. Tell them to sign in at primalroots.fit/app.');
          }
          return draw();
        }
        case 'addnote': {
          var nb = val('nt_body'); if (!nb) return toast('Type a note first.');
          var n = await q(sb.from('coach_notes').insert({ client_id: D.detail.client.id, category: val('nt_cat'), body: nb }).select().single());
          D.detail.notes.unshift(n); toast('Note saved.'); return draw();
        }
        case 'openchat': {
          S.tab = 'inbox'; S.sub = null; S.chatWith = d.id; D.unread[d.id] = 0; markRead(d.id, 'client'); window.scrollTo(0, 0); return draw();
        }
        case 'addsession': case 'schedadd': {
          var at = val(d.act === 'addsession' ? 'ss_at' : 'sc_at'); if (!at) return toast('Pick a date and time.');
          var cid2 = d.act === 'addsession' ? D.detail.client.id : val('sc_client');
          var srow = await q(sb.from('sessions').insert({ client_id: cid2, starts_at: new Date(at).toISOString(), status: d.act === 'addsession' ? val('ss_status') : 'Scheduled' }).select().single());
          D.sessions.push(srow); if (D.detail && D.detail.client.id === cid2) D.detail.sessions.unshift(srow);
          toast('Session added.'); return draw();
        }
        case 'addpayment': {
          var mo = val('pm_month'); if (!mo) return toast('Pick a month.');
          var prow = await q(sb.from('payments').insert({ client_id: D.detail.client.id, month: mo + '-01', amount_due: +val('pm_due') || 0, amount_paid: +val('pm_paid') || 0, paid_on: val('pm_date') || null, method: val('pm_method') || null, notes: val('pm_note') || null }).select().single());
          D.detail.payments.unshift(prow); if (prow.month === MONTH) D.payments.push(prow); toast('Payment saved.'); return draw();
        }
        case 'adddoc': {
          var drow = await q(sb.from('documents').insert({ client_id: D.detail.client.id, name: val('dc_name'), url: val('dc_url') || null, signed_on: val('dc_date') || null }).select().single());
          D.detail.documents.unshift(drow); toast('Document added.'); return draw();
        }
        case 'savenutrition': {
          var lines = val('nu_g').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
          var sd = ''.split('\n').map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) { var i = s.indexOf(':'); return i > 0 ? { meal: s.slice(0, i).trim(), food: s.slice(i + 1).trim() } : { meal: '', food: s }; });
          var nrow = await q(sb.from('nutrition_plans').upsert({ client_id: D.detail.client.id, title: 'Personal notes', summary: val('nu_sum') || null, guidelines: lines, sample_day: [], updated_at: new Date().toISOString() }, { onConflict: 'client_id' }).select().single());
          D.detail.nutrition = nrow; return toast('Notes saved.');
        }
        case 'createprogram': {
          var pr = await q(sb.from('programs').insert({ client_id: D.detail.client.id, name: val('pg_name') || 'Program', weeks: +val('pg_weeks') || 4, current_week: 1, active: true }).select().single());
          D.detail.program = pr; D.detail.workouts = []; toast('Program created. Add workouts below.'); return draw();
        }
        case 'saveprogram': {
          var pu = await q(sb.from('programs').update({ name: val('pg_name'), current_week: +val('pg_cur') || 1, weeks: +val('pg_weeks') || 4 }).eq('id', D.detail.program.id).select().single());
          D.detail.program = pu; return toast('Program saved.');
        }
        case 'addworkout': {
          var wr = await q(sb.from('workouts').insert({ program_id: D.detail.program.id, client_id: D.detail.client.id, position: D.detail.workouts.length, title: 'New workout', in_person: false }).select().single());
          D.detail.workouts.push(wr); D.detail.exercises[wr.id] = []; return draw();
        }
        case 'addexrow': { var box = t.closest('.ed').querySelector('[data-newex]'); box.insertAdjacentHTML('beforeend', exRow(null)); return; }
        case 'rmex': { var g = t.closest('.exgroup'); if (g.dataset.eid) { g.hidden = true; g.dataset.remove = '1'; } else g.remove(); return; }
        case 'delworkout': {
          if (t.dataset.confirm !== '1') { t.dataset.confirm = '1'; t.textContent = 'Tap again to delete'; return; }
          await q(sb.from('workouts').delete().eq('id', d.id));
          D.detail.workouts = D.detail.workouts.filter(function (w) { return w.id !== d.id; }); toast('Workout deleted.'); return draw();
        }
        case 'libview': S.libView = d.v; S.guideDraft = null; return draw();
        case 'mealday': S.mealDay = +d.v; return draw();
        case 'addday': case 'rmday': {
          var form = document.getElementById('guideform'), cur = [];
          form.querySelectorAll('[data-day]').forEach(function (el) { cur.push({ el: el, name: el.querySelector('[data-dn]').value, text: el.querySelector('[data-dm]').value }); });
          if (d.act === 'rmday') { var me = t.closest('[data-day]'); cur = cur.filter(function (x) { return x.el !== me; }); }
          var keepIntro = val('mg_intro'), keepG = val('mg_g');
          S.guideDraft = cur.map(function (x) { return { name: x.name, meals: parseMeals(x.text) }; });
          if (d.act === 'addday') S.guideDraft.push({ name: 'Day ' + (S.guideDraft.length + 1), meals: [{ meal: 'Breakfast', idea: '', tip: '' }, { meal: 'Lunch', idea: '', tip: '' }, { meal: 'Dinner', idea: '', tip: '' }] });
          S.data.guide = Object.assign({}, S.data.guide || {}, { intro: keepIntro, guidelines: keepG.split('\n').map(function (z) { return z.trim(); }).filter(Boolean) });
          return draw();
        }
        case 'saveguide': {
          var gform = document.getElementById('guideform'), gdays = [];
          gform.querySelectorAll('[data-day]').forEach(function (el) { var nm = el.querySelector('[data-dn]').value.trim(), ml = parseMeals(el.querySelector('[data-dm]').value); if (ml.length) gdays.push({ name: nm || 'Day ' + (gdays.length + 1), meals: ml }); });
          var grow = { id: 1, intro: val('mg_intro') || null, guidelines: val('mg_g').split('\n').map(function (z) { return z.trim(); }).filter(Boolean), days: gdays, updated_at: new Date().toISOString() };
          D.guide = await q(sb.from('meal_guide').upsert(grow, { onConflict: 'id' }).select().single());
          S.guideDraft = null; return toast('Meal guide saved. All clients see it now.');
        }
        case 'libcat': S.libCat = d.v; return draw();
        case 'foodview': S.foodView = d.v; window.scrollTo(0, 0); return draw();
        case 'foodf': S.foodF = d.v; return draw();
        case 'habit': {
          var hl = D.habitLogs.find(function (l) { return l.habit_id === d.id && l.day === TODAY; }), hdone = !(hl && hl.done);
          var hrow = await q(sb.from('habit_logs').upsert({ client_id: D.client.id, habit_id: d.id, day: TODAY, done: hdone }, { onConflict: 'client_id,habit_id,day' }).select().single());
          D.habitLogs = D.habitLogs.filter(function (l) { return !(l.habit_id === d.id && l.day === TODAY); }).concat([hrow]);
          return draw();
        }
        case 'addhabit': document.getElementById('habrows').insertAdjacentHTML('beforeend', habitRow(null)); return;
        case 'rmhabit': { var hb = t.closest('[data-hab]'); if (hb.dataset.hid) { hb.hidden = true; hb.dataset.remove = '1'; } else hb.remove(); return; }
        case 'savehabits': {
          var hpos = 0, hjobs = [];
          document.querySelectorAll('#habrows [data-hab]').forEach(function (el) {
            var hid = el.dataset.hid;
            if (el.dataset.remove === '1') { if (hid) hjobs.push(q(sb.from('habits').delete().eq('id', hid))); return; }
            var hr = { name: el.querySelector('[data-hn]').value.trim(), description: el.querySelector('[data-hd]').value.trim() || null, active: el.querySelector('[data-ha]').checked, position: hpos };
            if (!hr.name) return; hpos++;
            hjobs.push(hid ? q(sb.from('habits').update(hr).eq('id', hid)) : q(sb.from('habits').insert(hr)));
          });
          await Promise.all(hjobs);
          D.habits = await q(sb.from('habits').select('*').order('position'));
          return toast('Habits saved. Clients see them now.');
        }
        case 'newfood': S.sub = 'foodedit'; S.foodId = null; window.scrollTo(0, 0); return draw();
        case 'editfood': S.sub = 'foodedit'; S.foodId = d.id; window.scrollTo(0, 0); return draw();
        case 'foodimport': S.sub = 'foodimport'; window.scrollTo(0, 0); return draw();
        case 'savefooditem': {
          var fr = { name: val('fd_name'), verdict: val('fd_v') || 'yes', category: val('fd_cat'), store: val('fd_store') || null, swap: val('fd_swap') || null, note: val('fd_note') || null };
          if (!fr.name || !fr.category) return toastLite('Add a name and a category.');
          var fsaved = d.id ? await q(sb.from('food_items').update(fr).eq('id', d.id).select().single()) : await q(sb.from('food_items').insert(fr).select().single());
          D.foods = (D.foods || []).filter(function (x) { return x.id !== fsaved.id; }).concat([fsaved]).sort(function (a, b) { return a.category.localeCompare(b.category) || a.name.localeCompare(b.name); });
          S.sub = null; S.tab = 'library'; S.libView = 'foods'; return toast('Saved.');
        }
        case 'delfood': {
          if (t.dataset.confirm !== '1') { t.dataset.confirm = '1'; t.textContent = 'Tap again to delete'; return; }
          await q(sb.from('food_items').delete().eq('id', d.id)); D.foods = D.foods.filter(function (x) { return x.id !== d.id; }); S.sub = null; return toast('Deleted.');
        }
        case 'dofoodimport': {
          var fraw = document.getElementById('fimp').value, frows = [], fbad = [];
          fraw.split(/\r?\n/).forEach(function (line, i) {
            if (!line.trim()) return;
            var c = line.indexOf('\t') > -1 ? line.split('\t') : line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(function (x) { return x.replace(/^"|"$/g, ''); });
            c = c.map(function (x) { return (x || '').trim(); });
            if (/^name$/i.test(c[0])) return;
            var v = /^(y|yes|buy|good|ok)/i.test(c[1] || '') ? 'yes' : /^(n|no|avoid|bad|skip)/i.test(c[1] || '') ? 'no' : null;
            if (!c[0] || !v || !c[2]) { fbad.push(i + 1); return; }
            frows.push({ name: c[0], verdict: v, category: c[2], store: c[3] || null, swap: c[4] || null, note: c[5] || null });
          });
          var fe = document.getElementById('fimperr');
          if (!frows.length) { fe.textContent = 'Nothing to import. Each row needs a name, Buy or Avoid, and a category.'; fe.hidden = false; return; }
          var fins = await q(sb.from('food_items').insert(frows).select());
          D.foods = (D.foods || []).concat(fins).sort(function (a, b) { return a.category.localeCompare(b.category) || a.name.localeCompare(b.name); });
          S.sub = null; S.tab = 'library'; S.libView = 'foods'; return toast('Imported ' + fins.length + ' items' + (fbad.length ? '. Skipped rows ' + fbad.join(', ') + ' (missing name, Buy/Avoid or category).' : '.'));
        }
        case 'newlib': S.sub = 'libedit'; S.libEditId = null; S.lfFor = null; window.scrollTo(0, 0); return draw();
        case 'editlib': S.sub = 'libedit'; S.libEditId = d.id; S.lfFor = null; window.scrollTo(0, 0); return draw();
        case 'libimport': S.sub = 'libimport'; window.scrollTo(0, 0); return draw();
        case 'savelib': {
          if (!(S.lfSel || []).length) return toast('Tap at least one goal row.');
          var lrow = { name: val('lb_name'), places: S.lfSel.slice(), level: S.lfLvl || 'Build', family: null, category: S.lfSel[0].split('::')[0], equipment: val('lb_eq') || null, default_sets: val('lb_sets') || '3', default_reps: val('lb_reps') || null, default_load: val('lb_load') || null, cues: val('lb_cues') || null, video_url: val('lb_vid') || null };
          var hEl = document.getElementById('lb_hidden'), fEl = document.getElementById('lb_feat'), prevE = (D.library || []).find(function (x) { return x.id === d.id; }) || {};
          if (hEl && (hEl.checked || prevE.hidden)) lrow.hidden = hEl.checked;
          if ((S.lfThumb || '') !== (prevE.thumb || '')) lrow.thumb = S.lfThumb || null; if ((S.lfCrop || '') !== (prevE.crop || '')) lrow.crop = S.lfCrop || null;
          if (fEl && (fEl.checked || prevE.featured)) lrow.featured = fEl.checked;

          if (!lrow.name) return toast('Give the exercise a name.');
          var lsaved = d.id ? await q(sb.from('exercise_library').update(lrow).eq('id', d.id).select().single()) : await q(sb.from('exercise_library').insert(lrow).select().single());
          D.library = (D.library || []).filter(function (x) { return x.id !== lsaved.id; }).concat([lsaved]).sort(function (a, b) { return a.category.localeCompare(b.category) || a.name.localeCompare(b.name); });
          S.sub = null; S.tab = 'library'; return toast('Exercise saved.');
        }
        case 'dellib': {
          if (t.dataset.confirm !== '1') { t.dataset.confirm = '1'; t.textContent = 'Tap again to delete'; return; }
          await q(sb.from('exercise_library').delete().eq('id', d.id)); D.library = D.library.filter(function (x) { return x.id !== d.id; }); S.sub = null; return toast('Deleted. Client workouts keep their copy.');
        }
        case 'doimport': {
          var raw = document.getElementById('imp').value, rows = [], bad = [], dup = 0, asDraft = (document.getElementById('impdraft') || {}).checked, upd = (document.getElementById('impupd') || {}).checked, updates = [];
          raw.split(/\r?\n/).forEach(function (line, i) {
            if (!line.trim()) return;
            var c = line.indexOf('\t') > -1 ? line.split('\t') : line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(function (x) { return x.replace(/^"|"$/g, ''); });
            c = c.map(function (x) { return (x || '').trim(); });
            if (/^name$/i.test(c[0])) return;
            var cat = findCat(c[1]) || 'Unsorted';
            if (!c[0]) { bad.push(i + 1); return; }
            var exist = c[7] ? (D.library || []).find(function (x) { return x.video_url === c[7]; }) : null;
            if (exist && upd) {
              var ch = {}; if (c[0] && c[0] !== exist.name) ch.name = c[0]; var fc = findCat(c[1]); if (fc) ch.category = fc;
              if (c[2]) ch.equipment = c[2]; if (c[3]) ch.default_sets = String(c[3]).trim(); if (c[4]) ch.default_reps = c[4]; if (c[5]) ch.default_load = c[5]; if (c[6]) ch.cues = c[6]; if (c[8]) ch.focus = c[8];
              if (Object.keys(ch).length) updates.push([exist.id, ch]); return;
            }
            if (exist || (c[7] && rows.some(function (x) { return x.video_url === c[7]; }))) { dup++; return; }
            var r1 = { name: c[0], category: cat, equipment: c[2] || null, default_sets: String(c[3] || '3').trim(), default_reps: c[4] || null, default_load: c[5] || null, cues: c[6] || null, video_url: c[7] || null };
            var fo = c[8] || OLD_FOCUS[(c[1] || '').trim().toLowerCase()]; if (fo) r1.focus = fo;
            if (asDraft || cat === 'Unsorted') r1.hidden = true;
            rows.push(r1);
          });
          var ie = document.getElementById('imperr');
          if (updates.length) {
            t.disabled = true; t.textContent = 'Updating ' + updates.length + '…';
            for (var ui = 0; ui < updates.length; ui += 10) {
              var chunk = updates.slice(ui, ui + 10);
              var got = await Promise.all(chunk.map(function (u) { return q(sb.from('exercise_library').update(u[1]).eq('id', u[0]).select().single()); }));
              got.forEach(function (g) { D.library = D.library.map(function (x) { return x.id === g.id ? g : x; }); });
            }
            if (!rows.length) { S.sub = null; S.tab = 'library'; return toast('Updated ' + updates.length + ' exercises.'); }
          }
          if (!rows.length) { ie.textContent = dup ? 'Those videos are already in your library.' : 'Nothing to import. Check that each row has a name.'; ie.hidden = false; return; }
          var ins2 = await q(sb.from('exercise_library').insert(rows).select());
          D.library = (D.library || []).concat(ins2).sort(function (a, b) { return a.category.localeCompare(b.category) || a.name.localeCompare(b.name); });
          var nUn = rows.filter(function (x) { return x.category === 'Unsorted'; }).length;
          S.sub = null; S.tab = 'library'; S.libCat = nUn ? '__unsorted' : (asDraft ? '__drafts' : ''); return toast((updates.length ? 'Updated ' + updates.length + ', imported ' : 'Imported ') + ins2.length + ' exercises' + (asDraft ? ' as drafts' : '') + (nUn ? ', ' + nUn + ' unsorted' : '') + (dup ? '. Skipped ' + dup + ' already in your library' : '') + (bad.length ? '. Skipped rows ' + bad.join(', ') + ' (no name)' : '') + '.');
        }
        case 'pick': { var cont = t.closest('.ed').querySelector('[data-newex]'); if (!(D.library || []).length) return toastLite('Your library is empty. Add exercises in the Library tab first.'); openPicker(cont); return; }
        case 'quickwo': {
          if (!(D.library || []).length) return toastLite('Your library is empty. Add exercises in the Library tab first.');
          openPicker(null, async function (picked) {
            try {
              if (!picked.length) return;
              if (!D.detail.program) { D.detail.program = await q(sb.from('programs').insert({ client_id: D.detail.client.id, name: 'Your plan', weeks: 4, current_week: 1, active: true }).select().single()); D.detail.workouts = []; D.detail.exercises = {}; }
              var n = D.detail.workouts.length, letter = String.fromCharCode(65 + (n % 26));
              var qw = await q(sb.from('workouts').insert({ program_id: D.detail.program.id, client_id: D.detail.client.id, position: n, title: 'Workout ' + letter, focus: picked.map(function (e) { return e.category; }).filter(function (c, i, a) { return a.indexOf(c) === i; }).slice(0, 2).join(' + '), in_person: false }).select().single());
              D.detail.workouts.push(qw);
              D.detail.exercises[qw.id] = await q(sb.from('exercises').insert(picked.map(function (e, i) { return Object.assign(libRowToEx(e), { workout_id: qw.id, client_id: D.detail.client.id, position: i }); })).select());
              toast('Workout ' + letter + ' is ready for ' + first(D.detail.client.full_name) + '.');
            } catch (x) { fail(x); }
          });
          return;
        }
        case 'newpt': S.sub = 'ptedit'; S.ptId = null; window.scrollTo(0, 0); return draw();
        case 'editpt': S.sub = 'ptedit'; S.ptId = d.id; window.scrollTo(0, 0); return draw();
        case 'addptrow': document.getElementById('ptrows').insertAdjacentHTML('beforeend', ptRow(null)); return;
        case 'rmptrow': t.closest('[data-pt]').remove(); return;
        case 'savept': {
          var pname = val('pt_name'); if (!pname) return toastLite('Name the program first.');
          var pdays = []; document.querySelectorAll('#ptrows [data-pt]').forEach(function (el) { pdays.push({ day_label: el.querySelector('[data-pd]').value.trim(), template_id: el.querySelector('[data-pw]').value }); });
          if (!pdays.length) return toastLite('Add at least one workout.');
          var prow = { name: pname, description: val('pt_desc') || null, weeks: +val('pt_weeks') || 4, days: pdays };
          var psaved = d.id ? await q(sb.from('program_templates').update(prow).eq('id', d.id).select().single()) : await q(sb.from('program_templates').insert(prow).select().single());
          D.progTpl = (D.progTpl || []).filter(function (x) { return x.id !== psaved.id; }).concat([psaved]).sort(function (a, b) { return a.name.localeCompare(b.name); });
          S.sub = null; S.tab = 'library'; S.libView = 'tpl'; return toast('Program saved. Tap Assign to give it to clients.');
        }
        case 'delpt': {
          if (t.dataset.confirm !== '1') { t.dataset.confirm = '1'; t.textContent = 'Tap again to delete'; return; }
          await q(sb.from('program_templates').delete().eq('id', d.id)); D.progTpl = D.progTpl.filter(function (x) { return x.id !== d.id; }); S.sub = null; return toast('Program deleted. Clients keep their copies.');
        }
        case 'assignpt': {
          S.ptId = d.id; S.curProgs = {};
          var cps = await q(sb.from('programs').select('client_id,name').eq('active', true));
          cps.forEach(function (x) { S.curProgs[x.client_id] = x.name; });
          S.sub = 'assign'; window.scrollTo(0, 0); return draw();
        }
        case 'selall': case 'selnone': document.querySelectorAll('#assignlist [data-cid]').forEach(function (c) { c.checked = d.act === 'selall'; }); return;
        case 'doassign': {
          var ids = []; document.querySelectorAll('#assignlist [data-cid]').forEach(function (c) { if (c.checked) ids.push(c.dataset.cid); });
          if (!ids.length) return toastLite('Pick at least one client.');
          var apt = D.progTpl.find(function (x) { return x.id === S.ptId; });
          t.disabled = true; t.textContent = 'Assigning…';
          var n = await assignProgram(apt, ids);
          S.sub = null; S.tab = 'library'; S.libView = 'tpl'; return toast('Assigned "' + apt.name + '" to ' + n + ' client' + (n === 1 ? '' : 's') + '.');
        }
        case 'assignone': {
          var opt = D.progTpl.find(function (x) { return x.id === val('pt_pick'); });
          if (D.detail.program && t.dataset.confirm !== '1') { t.dataset.confirm = '1'; t.textContent = 'Tap again to replace current program'; return; }
          await assignProgram(opt, [D.detail.client.id]);
          await loadDetail(D.detail.client.id); return toast('Assigned "' + opt.name + '".');
        }
        case 'saveasprog': {
          var P0 = D.detail.program, W0 = D.detail.workouts;
          var nts = await q(sb.from('workout_templates').insert(W0.map(function (w, i) { return { name: P0.name + ' · ' + (w.day_label || 'Day ' + (i + 1)) + ' · ' + w.title, focus: w.focus, minutes: w.minutes, in_person: w.in_person }; })).select());
          var tex = [];
          nts.forEach(function (tt, i) { (D.detail.exercises[W0[i].id] || []).forEach(function (e, j) { tex.push({ template_id: tt.id, library_id: e.library_id || null, position: j, name: e.name, sets: e.sets, reps: e.reps, load: e.load, detail: e.detail, video_url: e.video_url }); }); });
          var tins = tex.length ? await q(sb.from('template_exercises').insert(tex).select()) : [];
          nts.forEach(function (tt) { D.tplEx[tt.id] = tins.filter(function (e) { return e.template_id === tt.id; }); });
          D.templates = (D.templates || []).concat(nts).sort(function (a, b) { return a.name.localeCompare(b.name); });
          var np = await q(sb.from('program_templates').insert({ name: P0.name, weeks: P0.weeks || 4, days: nts.map(function (tt, i) { return { day_label: W0[i].day_label || '', template_id: tt.id }; }) }).select().single());
          D.progTpl = (D.progTpl || []).concat([np]).sort(function (a, b) { return a.name.localeCompare(b.name); });
          return toast('Saved "' + P0.name + '" as a program. Assign it from Library → Templates.');
        }
        case 'newtpl': S.sub = 'tpledit'; S.tplId = null; window.scrollTo(0, 0); return draw();
        case 'edittpl': S.sub = 'tpledit'; S.tplId = d.id; window.scrollTo(0, 0); return draw();
        case 'savetplform': {
          var tname = val('tp_name'); if (!tname) return toastLite('Name the template first.');
          var trow = { name: tname, focus: val('tp_focus') || null, minutes: +val('tp_min') || null, in_person: checked('tp_ip') };
          var texs0 = readExRows(document.getElementById('tplcard'));
          var tsaved = d.id ? await q(sb.from('workout_templates').update(trow).eq('id', d.id).select().single()) : await q(sb.from('workout_templates').insert(trow).select().single());
          var texs = texs0.map(function (r) { return Object.assign(r, { template_id: tsaved.id }); });
          await q(sb.from('template_exercises').delete().eq('template_id', tsaved.id));
          D.tplEx[tsaved.id] = texs.length ? await q(sb.from('template_exercises').insert(texs).select()) : [];
          D.templates = (D.templates || []).filter(function (x) { return x.id !== tsaved.id; }).concat([tsaved]).sort(function (a, b) { return a.name.localeCompare(b.name); });
          S.sub = null; S.tab = 'library'; S.libView = 'tpl'; return toast('Template saved.');
        }
        case 'deltpl': {
          if (t.dataset.confirm !== '1') { t.dataset.confirm = '1'; t.textContent = 'Tap again to delete'; return; }
          await q(sb.from('workout_templates').delete().eq('id', d.id)); D.templates = D.templates.filter(function (x) { return x.id !== d.id; }); S.sub = null; return toast('Template deleted.');
        }
        case 'savetpl': {
          var wk = D.detail.workouts.find(function (w) { return w.id === d.id; }), wex = D.detail.exercises[d.id] || [];
          if (!wex.length) return toastLite('Save the workout with exercises first.');
          var nt = await q(sb.from('workout_templates').insert({ name: wk.title, focus: wk.focus, minutes: wk.minutes, in_person: wk.in_person }).select().single());
          D.tplEx[nt.id] = await q(sb.from('template_exercises').insert(wex.map(function (e, i) { return { template_id: nt.id, library_id: e.library_id || null, position: i, name: e.name, sets: e.sets, reps: e.reps, load: e.load, detail: e.detail, video_url: e.video_url }; })).select());
          D.templates = (D.templates || []).concat([nt]).sort(function (a, b) { return a.name.localeCompare(b.name); });
          return toast('Saved "' + wk.title + '" as a template.');
        }
        case 'applytpl': {
          var tid = val('tpl_pick'), tp = D.templates.find(function (x) { return x.id === tid; }), tex = D.tplEx[tid] || [];
          var nw = await q(sb.from('workouts').insert({ program_id: D.detail.program.id, client_id: D.detail.client.id, position: D.detail.workouts.length, title: tp.name, focus: tp.focus, minutes: tp.minutes, in_person: tp.in_person }).select().single());
          D.detail.workouts.push(nw);
          D.detail.exercises[nw.id] = tex.length ? await q(sb.from('exercises').insert(tex.map(function (e, i) { return { workout_id: nw.id, client_id: D.detail.client.id, library_id: e.library_id, position: i, name: e.name, sets: e.sets, reps: e.reps, load: e.load, detail: e.detail, video_url: e.video_url }; })).select()) : [];
          toast('Added "' + tp.name + '". Adjust it for this client if needed.'); return draw();
        }
        case 'saveworkout': {
          var card = t.closest('.ed'), wf = {};
          card.querySelectorAll('[data-w]').forEach(function (i) { wf[i.dataset.w] = i.type === 'checkbox' ? i.checked : i.value.trim(); });
          wf.minutes = wf.minutes ? +wf.minutes : null; if (!wf.title) wf.title = 'Workout';
          var wu = await q(sb.from('workouts').update(wf).eq('id', d.id).select().single());
          var pos = 0, ops = [];
          card.querySelectorAll('.exgroup').forEach(function (gp) {
            var ef = {}; gp.querySelectorAll('[data-e]').forEach(function (i) { ef[i.dataset.e] = i.value.trim(); });
            if (gp.dataset.remove === '1') { ops.push(q(sb.from('exercises').delete().eq('id', gp.dataset.eid))); return; }
            if (!ef.name) return;
            var rowx = { name: ef.name, sets: +ef.sets || 1, reps: ef.reps || null, load: ef.load || null, detail: ef.detail || null, video_url: ef.video_url || null, library_id: gp.dataset.lib || null, position: pos++ };
            if (gp.dataset.eid) ops.push(q(sb.from('exercises').update(rowx).eq('id', gp.dataset.eid)));
            else ops.push(q(sb.from('exercises').insert(Object.assign(rowx, { workout_id: d.id, client_id: D.detail.client.id }))));
          });
          await Promise.all(ops);
          D.detail.workouts = D.detail.workouts.map(function (w) { return w.id === wu.id ? wu : w; });
          D.detail.exercises[d.id] = await q(sb.from('exercises').select('*').eq('workout_id', d.id).order('position'));
          toast('Workout saved.'); return draw();
        }
      }
    } catch (x) { fail(x); }
  });

  boot().catch(function (e) { S.loading = false; fail(e); draw(); });
})();
