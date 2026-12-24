/* بين السطور — طبقة البيانات.
   لا تعرف شيئًا عن الواجهة: تُستدعى من app.js، ويمكن اختبارها في Node. */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'bayn.v1';
  var SCHEMA = 1;

  var backend = null;
  var persistent = false;
  var state = null;
  var listeners = [];

  /* ---------- أدوات صغيرة ---------- */

  function nowISO() { return new Date().toISOString(); }

  function uid(prefix) {
    return (prefix || 'x') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function StoreError(code, message) {
    var e = new Error(message);
    e.code = code;
    return e;
  }

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  function norm(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0626/g, '\u064A')
      .replace(/\u0624/g, '\u0648')
      .replace(/\u0629/g, '\u0647')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  }

  function bigrams(s) {
    var out = {}, i;
    for (i = 0; i < s.length - 1; i++) {
      var g = s.slice(i, i + 2);
      out[g] = (out[g] || 0) + 1;
    }
    return out;
  }

  function similarity(a, b) {
    var na = norm(a), nb = norm(b);
    if (!na || !nb) return 0;
    if (na === nb) return 1;
    var A = na.replace(/ /g, ''), B = nb.replace(/ /g, '');
    if (!A || !B) return 0;
    if (A === B) return 1;
    var ga = bigrams(A), gb = bigrams(B), hit = 0, total = 0, k;
    for (k in ga) total += ga[k];
    for (k in gb) { total += gb[k]; if (ga[k]) hit += 2 * Math.min(ga[k], gb[k]); }
    return total ? hit / total : 0;
  }

  function isISODate(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); }
  function isTime(v) { return v == null || v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v); }

  function compareMessages(a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    var at = a.time || '', bt = b.time || '';
    if (at !== bt) return at < bt ? -1 : 1;
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
    return a.id < b.id ? -1 : 1;
  }

  /* ---------- التخزين ---------- */

  function probeStorage() {
    try {
      var s = root.localStorage;
      if (!s) return null;
      s.setItem('__bayn_probe__', '1');
      s.removeItem('__bayn_probe__');
      return s;
    } catch (e) { return null; }
  }

  function blankState() {
    return {
      schema: SCHEMA,
      createdAt: nowISO(),
      updatedAt: nowISO(),
      friends: [],
      messages: [],
      settings: { logOrder: 'desc', introDismissed: false }
    };
  }

  function sanitizeFriend(f) {
    if (!f || typeof f !== 'object' || !f.id) return null;
    return {
      id: String(f.id),
      name: String(f.name || 'بدون اسم').slice(0, 120),
      alias: String(f.alias || '').slice(0, 120),
      country: String(f.country || '').slice(0, 80),
      lang: String(f.lang || '').slice(0, 80),
      photo: typeof f.photo === 'string' && f.photo.slice(0, 11) === 'data:image/' ? f.photo : null,
      interests: Array.isArray(f.interests) ? f.interests.map(function (x) { return String(x).slice(0, 60); }).slice(0, 30) : [],
      notes: Array.isArray(f.notes) ? f.notes.filter(function (n) { return n && n.id && typeof n.text === 'string'; }).map(function (n) {
        return { id: String(n.id), text: String(n.text).slice(0, 4000), createdAt: n.createdAt || nowISO(), updatedAt: n.updatedAt || n.createdAt || nowISO() };
      }) : [],
      demo: !!f.demo,
      createdAt: f.createdAt || nowISO(),
      updatedAt: f.updatedAt || nowISO()
    };
  }

  function sanitizeMessage(m) {
    if (!m || typeof m !== 'object' || !m.id || !m.friendId) return null;
    if (m.dir !== 'in' && m.dir !== 'out') return null;
    if (!isISODate(m.date)) return null;
    var text = String(m.text == null ? '' : m.text).trim();
    if (!text) return null;
    return {
      id: String(m.id),
      friendId: String(m.friendId),
      dir: m.dir,
      date: m.date,
      time: isTime(m.time) && m.time ? m.time : null,
      text: text.slice(0, 20000),
      source: ['typed', 'image', 'pdf', 'file', 'note'].indexOf(m.source) >= 0 ? m.source : 'typed',
      createdAt: m.createdAt || nowISO(),
      updatedAt: m.updatedAt || nowISO()
    };
  }

  function ensureShape(raw) {
    var s = raw && typeof raw === 'object' ? raw : {};
    var out = blankState();
    out.createdAt = s.createdAt || out.createdAt;
    out.updatedAt = s.updatedAt || out.updatedAt;
    out.settings = Object.assign(out.settings, s.settings && typeof s.settings === 'object' ? s.settings : {});
    var ids = {};
    (Array.isArray(s.friends) ? s.friends : []).forEach(function (f) {
      var clean = sanitizeFriend(f);
      if (clean && !ids[clean.id]) { ids[clean.id] = true; out.friends.push(clean); }
    });
    var mids = {};
    (Array.isArray(s.messages) ? s.messages : []).forEach(function (m) {
      var clean = sanitizeMessage(m);
      if (clean && ids[clean.friendId] && !mids[clean.id]) { mids[clean.id] = true; out.messages.push(clean); }
    });
    return out;
  }

  function commit() {
    state.updatedAt = nowISO();
    if (backend) {
      try {
        backend.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        throw StoreError('quota', 'مساحة التخزين في المتصفح خلصت. صدّر نسخة احتياطية وامسح رسائل قديمة.');
      }
    }
    listeners.forEach(function (fn) { try { fn(state); } catch (e) { /* لا نوقف الحفظ بسبب مستمع */ } });
  }

  /* ---------- التحميل ---------- */

  function init() {
    if (!backend) {
      backend = probeStorage();
      persistent = !!backend;
    }
    if (!state) {
      var raw = null;
      if (backend) {
        try { raw = backend.getItem(STORAGE_KEY); } catch (e) { raw = null; }
      }
      if (raw) {
        try { state = ensureShape(JSON.parse(raw)); }
        catch (e) { state = blankState(); }
      } else {
        state = blankState();
      }
    }
    return state;
  }

  function getState() { init(); return state; }

  function subscribe(fn) {
    listeners.push(fn);
    return function () { listeners = listeners.filter(function (f) { return f !== fn; }); };
  }

  /* ---------- الأصدقاء ---------- */

  function getFriend(id) {
    return getState().friends.filter(function (f) { return f.id === id; })[0] || null;
  }

  function addFriend(data) {
    init();
    data = data || {};
    var name = String(data.name || '').trim();
    if (!name) throw StoreError('name', 'اكتب اسم أو لقب للصديق.');
    if (getState().friends.some(function (f) { return norm(f.name) === norm(name) && !f.demo; })) {
      throw StoreError('dup-friend', 'في صديق بنفس الاسم بالفعل.');
    }
    var friend = sanitizeFriend({
      id: uid('f'),
      name: name,
      alias: data.alias || '',
      country: data.country || '',
      lang: data.lang || '',
      photo: data.photo || null,
      interests: data.interests || [],
      notes: [],
      demo: false,
      createdAt: nowISO(),
      updatedAt: nowISO()
    });
    getState().friends.push(friend);
    commit();
    return friend;
  }

  function updateFriend(id, patch) {
    var f = getFriend(id);
    if (!f) throw StoreError('not-found', 'الصديق مش موجود.');
    if (patch.name != null) {
      var name = String(patch.name).trim();
      if (!name) throw StoreError('name', 'الاسم ما ينفعش يبقى فاضي.');
      f.name = name.slice(0, 120);
    }
    if (patch.alias != null) f.alias = String(patch.alias).slice(0, 120);
    if (patch.country != null) f.country = String(patch.country).slice(0, 80);
    if (patch.lang != null) f.lang = String(patch.lang).slice(0, 80);
    if (patch.photo !== undefined) f.photo = (typeof patch.photo === 'string' && patch.photo.slice(0, 11) === 'data:image/') ? patch.photo : null;
    if (patch.interests != null) {
      f.interests = (Array.isArray(patch.interests) ? patch.interests : [])
        .map(function (x) { return String(x).trim().slice(0, 60); })
        .filter(Boolean).slice(0, 30);
    }
    f.updatedAt = nowISO();
    commit();
    return f;
  }

  function deleteFriend(id) {
    init();
    var f = getFriend(id);
    if (!f) return false;
    state.friends = state.friends.filter(function (x) { return x.id !== id; });
    state.messages = state.messages.filter(function (m) { return m.friendId !== id; });
    commit();
    return true;
  }

  /* ---------- ملاحظات الصديق ---------- */

  function addNote(friendId, text) {
    var f = getFriend(friendId);
    if (!f) throw StoreError('not-found', 'الصديق مش موجود.');
    var t = String(text || '').trim();
    if (!t) throw StoreError('empty', 'اكتب نص الملاحظة الأول.');
    var note = { id: uid('n'), text: t.slice(0, 4000), createdAt: nowISO(), updatedAt: nowISO() };
    f.notes.push(note);
    f.updatedAt = nowISO();
    commit();
    return note;
  }

  function updateNote(friendId, noteId, text) {
    var f = getFriend(friendId);
    if (!f) throw StoreError('not-found', 'الصديق مش موجود.');
    var n = f.notes.filter(function (x) { return x.id === noteId; })[0];
    if (!n) throw StoreError('not-found', 'الملاحظة مش موجودة.');
    var t = String(text || '').trim();
    if (!t) throw StoreError('empty', 'نص الملاحظة ما ينفعش يبقى فاضي.');
    n.text = t.slice(0, 4000);
    n.updatedAt = nowISO();
    f.updatedAt = nowISO();
    commit();
    return n;
  }

  function deleteNote(friendId, noteId) {
    var f = getFriend(friendId);
    if (!f) return false;
    var before = f.notes.length;
    f.notes = f.notes.filter(function (x) { return x.id !== noteId; });
    if (f.notes.length === before) return false;
    f.updatedAt = nowISO();
    commit();
    return true;
  }

  /* ---------- الرسائل ---------- */

  function getMessage(id) {
    return getState().messages.filter(function (m) { return m.id === id; })[0] || null;
  }

  function addMessage(data) {
    init();
    data = data || {};
    var f = getFriend(data.friendId);
    if (!f) throw StoreError('friend', 'اختر الصديق اللي الرسالة مرتبطة بيه.');
    if (data.dir !== 'in' && data.dir !== 'out') throw StoreError('dir', 'حدد اتجاه الرسالة.');
    if (!isISODate(data.date)) throw StoreError('date', 'حدد تاريخ الرسالة.');
    var text = String(data.text || '').trim();
    if (!text) throw StoreError('empty', 'نص الرسالة فاضي.');
    var msg = sanitizeMessage({
      id: uid('m'),
      friendId: f.id,
      dir: data.dir,
      date: data.date,
      time: data.time || null,
      text: text,
      source: data.source || 'typed',
      createdAt: nowISO(),
      updatedAt: nowISO()
    });
    getState().messages.push(msg);
    commit();
    return msg;
  }

  function updateMessage(id, patch) {
    var m = getMessage(id);
    if (!m) throw StoreError('not-found', 'الرسالة مش موجودة.');
    if (patch.dir != null) {
      if (patch.dir !== 'in' && patch.dir !== 'out') throw StoreError('dir', 'اتجاه غير صالح.');
      m.dir = patch.dir;
    }
    if (patch.date != null) {
      if (!isISODate(patch.date)) throw StoreError('date', 'تاريخ غير صالح.');
      m.date = patch.date;
    }
    if (patch.time !== undefined) m.time = (isTime(patch.time) && patch.time) ? patch.time : null;
    if (patch.text != null) {
      var t = String(patch.text).trim();
      if (!t) throw StoreError('empty', 'نص الرسالة ما ينفعش يبقى فاضي.');
      m.text = t.slice(0, 20000);
    }
    m.updatedAt = nowISO();
    commit();
    return m;
  }

  function deleteMessage(id) {
    init();
    var before = state.messages.length;
    state.messages = state.messages.filter(function (m) { return m.id !== id; });
    if (state.messages.length === before) return false;
    commit();
    return true;
  }

  function messagesFor(friendId, opts) {
    opts = opts || {};
    var list = getState().messages.filter(function (m) { return m.friendId === friendId; });
    if (opts.dir && opts.dir !== 'all') list = list.filter(function (m) { return m.dir === opts.dir; });
    if (opts.query) {
      var q = norm(opts.query);
      if (q) list = list.filter(function (m) { return norm(m.text).indexOf(q) >= 0; });
    }
    list.sort(compareMessages);
    if (opts.order === 'desc') list.reverse();
    return list;
  }

  function allMessages(opts) {
    opts = opts || {};
    var list = getState().messages.slice();
    if (opts.dir && opts.dir !== 'all') list = list.filter(function (m) { return m.dir === opts.dir; });
    if (opts.query) {
      var q = norm(opts.query);
      if (q) list = list.filter(function (m) { return norm(m.text).indexOf(q) >= 0; });
    }
    list.sort(compareMessages);
    if (opts.order !== 'asc') list.reverse();
    if (opts.limit) list = list.slice(0, opts.limit);
    return list;
  }

  function searchMessages(query, friendId) {
    var q = norm(query);
    if (!q) return [];
    return allMessages({ query: query }).filter(function (m) {
      return !friendId || m.friendId === friendId;
    });
  }

  function findSimilar(friendId, dir, text) {
    var list = getState().messages.filter(function (m) { return m.friendId === friendId && m.dir === dir; });
    var best = null, bestScore = 0;
    list.forEach(function (m) {
      var s = similarity(m.text, text);
      if (s > bestScore) { bestScore = s; best = m; }
    });
    if (best && (bestScore >= 0.82 || norm(best.text) === norm(text))) {
      return { message: best, score: bestScore };
    }
    return null;
  }

  /* ---------- إحصاءات ---------- */

  function stats() {
    var s = getState();
    var incoming = 0, outgoing = 0, last = null;
    s.messages.forEach(function (m) {
      if (m.dir === 'in') incoming++; else outgoing++;
      if (!last || compareMessages(m, last) > 0) last = m;
    });
    return {
      friends: s.friends.length,
      messages: s.messages.length,
      incoming: incoming,
      outgoing: outgoing,
      lastMessage: last,
      lastUpdate: s.updatedAt,
      demoFriends: s.friends.filter(function (f) { return f.demo; }).length
    };
  }

  function friendStats(friendId) {
    var list = messagesFor(friendId, { order: 'asc' });
    return {
      count: list.length,
      incoming: list.filter(function (m) { return m.dir === 'in'; }).length,
      outgoing: list.filter(function (m) { return m.dir === 'out'; }).length,
      first: list[0] || null,
      last: list[list.length - 1] || null
    };
  }

  /* ---------- تصدير واستيراد ---------- */

  function exportData() {
    var s = getState();
    return JSON.stringify({
      app: 'bayn-alsotoor',
      schema: SCHEMA,
      exportedAt: nowISO(),
      friends: s.friends,
      messages: s.messages,
      settings: s.settings
    }, null, 2);
  }

  function exportSize() {
    try { return new Blob([exportData()]).size; }
    catch (e) { return exportData().length; }
  }

  function importData(payload, mode) {
    var data;
    try { data = typeof payload === 'string' ? JSON.parse(payload) : payload; }
    catch (e) { throw StoreError('parse', 'الملف مش JSON صالح.'); }
    if (!data || typeof data !== 'object') throw StoreError('parse', 'الملف مش فيه بيانات مفهومة.');
    var incoming = ensureShape(data.data && data.data.friends ? data.data : data);
    if (!incoming.friends.length && !incoming.messages.length) {
      throw StoreError('empty', 'الملف مفيهوش أصدقاء ولا رسائل.');
    }
    init();
    if (mode === 'merge') {
      var fids = {}, mids = {};
      state.friends.forEach(function (f) { fids[f.id] = true; });
      state.messages.forEach(function (m) { mids[m.id] = true; });
      incoming.friends.forEach(function (f) { if (!fids[f.id]) { state.friends.push(f); fids[f.id] = true; } });
      incoming.messages.forEach(function (m) { if (!mids[m.id] && fids[m.friendId]) { state.messages.push(m); mids[m.id] = true; } });
    } else {
      state.friends = incoming.friends;
      state.messages = incoming.messages;
    }
    commit();
    return { friends: state.friends.length, messages: state.messages.length };
  }

  function clearAll() {
    state = blankState();
    if (backend) {
      try { backend.removeItem(STORAGE_KEY); } catch (e) { /* تجاهل */ }
    }
    listeners.forEach(function (fn) { try { fn(state); } catch (e) {} });
  }

  /* ---------- بيانات تجريبية خيالية ---------- */

  var DEMO = {
    friends: [
      { id: 'f_demo_mira', name: 'ميرا', alias: 'Mira', country: 'البرتغال', lang: 'الإنجليزية', interests: ['التصوير بالفيلم', 'الخبز في البيت', 'المشي على الشاطئ'], notes: ['بتحب القهوة من غير سكر.'] },
      { id: 'f_demo_johan', name: 'يوهان', alias: 'Johan', country: 'السويد', lang: 'الإنجليزية', interests: ['القطط', 'الشطرنج', 'القهوة المقطرة'], notes: ['عنده قطة اسمها زعتر.'] },
      { id: 'f_demo_salma', name: 'سلمى', alias: 'Salma', country: 'الأردن', lang: 'العربية', interests: ['الروايات', 'التطريز', 'الأفلام القديمة'], notes: ['بتقرأ قبل النوم كل يوم.'] }
    ],
    messages: [
      { id: 'm_demo_01', friendId: 'f_demo_mira', dir: 'in', date: '2026-09-14', text: 'أهلًا! وصلتني رسالتك النهاردة الصبح وقرأتها مرتين. عجبني إنك كتبت عن البحر. أنا ساكنة في مدينة صغيرة على الساحل الشمالي، ومش بعرف أعيش بعيد عن الصوت ده.' },
      { id: 'm_demo_02', friendId: 'f_demo_mira', dir: 'out', date: '2026-09-15', text: 'أنا كمان بحب البحر، بس المرة الوحيدة اللي شفته فيها كانت هادية أوي. عندك مكان مفضل بتروحي فيه؟' },
      { id: 'm_demo_03', friendId: 'f_demo_mira', dir: 'in', date: '2026-10-02', text: 'عندي مكان سرّي: خليج صغير ورا الميناء، الطريق ليه مش ممهد وعشان كده مفيش حد بيروحه. بروح هناك بالكاميرا القديمة بتاعتي وبصوّر نفس الحجر كل شهر.' },
      { id: 'm_demo_04', friendId: 'f_demo_mira', dir: 'out', date: '2026-10-19', text: 'فكرة إنك تصوري نفس الحجر كل شهر عجبتني جدًا. هبعتلك وصف المكان اللي بجلس فيه أنا كمان لما ألاقي وقت.' },
      { id: 'm_demo_05', friendId: 'f_demo_mira', dir: 'in', date: '2026-11-08', text: 'لحد دلوقتي مفيش صورة 😄 بس مش مشكلة. سؤال جد: لو عندك أسبوع أجازة ومكان واحد بس تروحه، هتروح فين؟' },
      { id: 'm_demo_06', friendId: 'f_demo_mira', dir: 'in', date: '2026-12-06', text: 'بدأت أخبز في البيت. أول خبزة طلعت حجرية جدًا لدرجة إن أخويا قال نستخدمها كحجر للباب.' },
      { id: 'm_demo_07', friendId: 'f_demo_mira', dir: 'out', date: '2026-12-19', text: 'الخبز الحجري ده فخر حقيقي. عندنا هنا نوع اسمه عيش بلدي، ولو خبزته غلط بيبقى نفس الحجر بالظبط.' },

      { id: 'm_demo_08', friendId: 'f_demo_johan', dir: 'in', date: '2026-10-05', text: 'I read that you play chess. I have played since I was a child, badly and happily.' },
      { id: 'm_demo_09', friendId: 'f_demo_johan', dir: 'out', date: '2026-10-21', text: 'Badly and happily is the best way to play chess. I lose most games and still enjoy them.' },
      { id: 'm_demo_10', friendId: 'f_demo_johan', dir: 'in', date: '2026-11-11', text: 'My cat Zatar sits on the board while I think. She is white with grey spots on her right ear.' },
      { id: 'm_demo_11', friendId: 'f_demo_johan', dir: 'in', date: '2026-11-27', text: 'I am going to visit my sister in the north for two weeks in January. Do you want me to write from there?' },
      { id: 'm_demo_12', friendId: 'f_demo_johan', dir: 'out', date: '2026-12-14', text: 'Yes, please write from there. I want to know what the light looks like at that time of year.' },

      { id: 'm_demo_13', friendId: 'f_demo_salma', dir: 'in', date: '2026-11-02', text: 'قرأت رواية عن مدينة كلها أمطار، وحسيت إني عايشة فيها أسبوع. بتحب الروايات الطويلة ولا القصيرة؟' },
      { id: 'm_demo_14', friendId: 'f_demo_salma', dir: 'out', date: '2026-11-20', text: 'القصيرة أكتر، لأني بقرأ على فترات وبنسى الأسماء. آخر رواية قصيرة خلصتها كانت عن صياد.' },
      { id: 'm_demo_15', friendId: 'f_demo_salma', dir: 'in', date: '2026-12-11', text: 'أنا كمان بنسى الأسماء! بكتبهم في ورقة صغيرة جوه الكتاب. عندك كتاب بتنصح بيه لحد بيبدأ من جديد؟' },
      { id: 'm_demo_16', friendId: 'f_demo_salma', dir: 'out', date: '2026-12-18', text: 'أنصح بمجموعة قصص قصيرة مش رواية. أي مجموعة قصصها قصيرة، وابدأي بقصة واحدة كل يوم.' }
    ]
  };

  function loadDemo() {
    init();
    clearDemo(true);
    var t = nowISO();
    DEMO.friends.forEach(function (f) {
      var clean = sanitizeFriend(Object.assign({}, f, {
        demo: true,
        createdAt: t,
        updatedAt: t,
        notes: (f.notes || []).map(function (text) { return { id: uid('n'), text: text, createdAt: t, updatedAt: t }; })
      }));
      state.friends.push(clean);
    });
    DEMO.messages.forEach(function (m) {
      state.messages.push(sanitizeMessage(Object.assign({}, m, { source: 'typed', createdAt: t, updatedAt: t })));
    });
    commit();
    return { friends: DEMO.friends.length, messages: DEMO.messages.length };
  }

  function clearDemo(silent) {
    init();
    var demoIds = {};
    state.friends.forEach(function (f) { if (f.demo) demoIds[f.id] = true; });
    if (!Object.keys(demoIds).length) return 0;
    var before = state.friends.length;
    state.friends = state.friends.filter(function (f) { return !demoIds[f.id]; });
    state.messages = state.messages.filter(function (m) { return !demoIds[m.friendId]; });
    if (!silent) commit();
    return before - state.friends.length;
  }

  function setSetting(key, value) {
    init();
    state.settings[key] = value;
    commit();
  }

  /* ---------- الواجهة العامة ---------- */

  var Store = {
    init: init,
    getState: getState,
    subscribe: subscribe,
    isPersistent: function () { init(); return persistent; },
    getFriend: getFriend,
    addFriend: addFriend,
    updateFriend: updateFriend,
    deleteFriend: deleteFriend,
    addNote: addNote,
    updateNote: updateNote,
    deleteNote: deleteNote,
    getMessage: getMessage,
    addMessage: addMessage,
    updateMessage: updateMessage,
    deleteMessage: deleteMessage,
    messagesFor: messagesFor,
    allMessages: allMessages,
    searchMessages: searchMessages,
    findSimilar: findSimilar,
    stats: stats,
    friendStats: friendStats,
    exportData: exportData,
    exportSize: exportSize,
    importData: importData,
    clearAll: clearAll,
    loadDemo: loadDemo,
    clearDemo: clearDemo,
    setSetting: setSetting,
    uid: uid,
    norm: norm,
    similarity: similarity,
    compareMessages: compareMessages,
    /* للاختبار فقط */
    _useStorage: function (s) { backend = s; persistent = !!s; state = null; },
    _reset: function () { state = null; listeners = []; }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Store;
  root.Store = Store;
})(typeof window !== 'undefined' ? window : globalThis);
