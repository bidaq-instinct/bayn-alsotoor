/* بين السطور — الواجهة والتنقل */
(function () {
  'use strict';

  var S = window.Store;
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  var ui = {
    friendQuery: '',
    friendsSort: 'recent',
    logQuery: '',
    logFilter: 'all',
    logOrder: null,
    homeQuery: '',
    addMode: 'message',
    addFriendId: null,
    lastPath: null
  };

  /* ---------- أدوات ---------- */

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function fmtDate(iso) {
    if (!iso) return '';
    var p = String(iso).split('-');
    if (p.length !== 3) return iso;
    return Number(p[2]) + ' ' + (MONTHS[Number(p[1]) - 1] || '') + ' ' + p[0];
  }

  function fmtMonth(key) {
    var p = String(key).split('-');
    return (MONTHS[Number(p[1]) - 1] || '') + ' ' + p[0];
  }

  function relTime(ts) {
    if (!ts) return '';
    var diff = (Date.now() - new Date(ts).getTime()) / 1000;
    if (isNaN(diff)) return '';
    if (diff < 60) return 'الآن';
    if (diff < 3600) return 'قبل ' + Math.floor(diff / 60) + ' دقيقة';
    if (diff < 86400) return 'قبل ' + Math.floor(diff / 3600) + ' ساعة';
    if (diff < 604800) return 'قبل ' + Math.floor(diff / 86400) + ' يوم';
    return fmtDate(new Date(ts).toISOString().slice(0, 10));
  }

  function initials(name) {
    var s = String(name || '').trim();
    return s ? s.slice(0, 1) : '؟';
  }

  function avatarHTML(friend, cls) {
    var c = 'avatar' + (cls ? ' ' + cls : '');
    if (friend && friend.photo) {
      return '<div class="' + c + '"><img src="' + esc(friend.photo) + '" alt=""></div>';
    }
    return '<div class="' + c + '" aria-hidden="true">' + esc(initials(friend && friend.name)) + '</div>';
  }

  var toastTimer = null;
  function toast(msg, kind) {
    var t = document.getElementById('toast');
    t.textContent = msg;
    t.className = 'toast show' + (kind === 'error' ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = 'toast'; }, 2800);
  }

  function download(filename, text) {
    try {
      var blob = new Blob([text], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
      return true;
    } catch (e) {
      return false;
    }
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  /* ---------- أيقونات ---------- */

  function icon(name, cls) {
    var paths = {
      home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/>',
      people: '<circle cx="9" cy="8" r="3.2"/><path d="M3.2 20c.6-3.4 3-5.2 5.8-5.2s5.2 1.8 5.8 5.2"/><path d="M16 5.4a3 3 0 0 1 0 5.6"/><path d="M17.4 14.6c2 .6 3.3 2.3 3.7 5"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 7.5 19l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3.6 13H3a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 4.7 7.5l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 10 3.6V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.6 1.6 0 0 0 20.4 10H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
      back: '<path d="M15 5l-7 7 7 7"/>',
      search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
      edit: '<path d="M4 20h4l10-10-4-4L4 16v4z"/><path d="M14 6l4 4"/>',
      trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
      chev: '<path d="M9 6l6 6-6 6"/>',
      download: '<path d="M12 4v11"/><path d="M7.5 10.5 12 15l4.5-4.5"/><path d="M4.5 19.5h15"/>',
      upload: '<path d="M12 16V5"/><path d="M7.5 9.5 12 5l4.5 4.5"/><path d="M4.5 19.5h15"/>',
      sparkle: '<path d="M12 3.5l1.7 4.8 4.8 1.7-4.8 1.7L12 16.5l-1.7-4.8L5.5 10l4.8-1.7z"/><path d="M18 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
      book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 1 4 18.5z"/><path d="M8 3v18"/>',
      mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M4 7l8 6 8-6"/>'
    };
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[name] || '') + '</svg>';
  }

  /* ---------- الهيكل ---------- */

  function tabsHTML(active) {
    var items = [
      { k: 'home', href: '#/', label: 'البداية', ic: 'home' },
      { k: 'friends', href: '#/friends', label: 'الأصدقاء', ic: 'people' },
      { k: 'add', href: '#/add', label: 'إضافة', ic: 'plus', add: true },
      { k: 'settings', href: '#/settings', label: 'الإعدادات', ic: 'gear' }
    ];
    return items.map(function (it) {
      var cur = active === it.k ? ' aria-current="page"' : '';
      var cls = 'tab' + (it.add ? ' tab-add' : '');
      var inner = it.add
        ? '<span class="tab-bubble">' + icon(it.ic) + '</span>'
        : icon(it.ic);
      return '<a class="' + cls + '" href="' + it.href + '"' + cur + '>' + inner + '<span>' + it.label + '</span></a>';
    }).join('');
  }

  function topbarHTML(name, data) {
    var back = '';
    var title = '';
    var action = '';

    if (name === 'home') {
      title = '<div class="topbar-title">بين السطور<small>دفترك مع أصدقاء Slowly</small></div>';
      return '<div class="brand-mark">' + icon('mail') + '</div>' + title;
    }
    if (name === 'friends') {
      title = '<div class="topbar-title">الأصدقاء</div>';
      action = '<a class="btn btn-sm btn-primary" href="#/friends/new">' + icon('plus') + 'صديق جديد</a>';
      return '<button class="icon-btn" data-act="back" aria-label="رجوع">' + icon('back') + '</button>' + title + action;
    }
    if (name === 'settings') {
      return '<div class="topbar-title">الإعدادات والخصوصية</div>';
    }
    back = '<button class="icon-btn" data-act="back" aria-label="رجوع">' + icon('back') + '</button>';
    if (name === 'friend') {
      title = '<div class="topbar-title">' + esc(data.friend ? data.friend.name : 'صديق') + '</div>';
      action = '<a class="icon-btn" href="#/friend/' + esc(data.friend ? data.friend.id : '') + '/log" aria-label="السجل">' + icon('book') + '</a>';
    } else if (name === 'log') {
      title = '<div class="topbar-title">السجل<small>' + esc(data.friend ? data.friend.name : '') + '</small></div>';
      action = '<a class="icon-btn" href="#/add?friend=' + esc(data.friend ? data.friend.id : '') + '" aria-label="أضف رسالة">' + icon('plus') + '</a>';
    } else if (name === 'add') {
      title = '<div class="topbar-title">إضافة</div>';
    } else if (name === 'friendNew') {
      title = '<div class="topbar-title">' + (data.friend ? 'تعديل الصديق' : 'صديق جديد') + '</div>';
    }
    return back + title + action;
  }

  /* ---------- التنقل ---------- */

  var ROUTES = [
    { p: /^\/?$/, name: 'home' },
    { p: /^\/friends$/, name: 'friends' },
    { p: /^\/friends\/new$/, name: 'friendNew' },
    { p: /^\/friend\/([^\/]+)$/, name: 'friend' },
    { p: /^\/friend\/([^\/]+)\/log$/, name: 'log' },
    { p: /^\/add$/, name: 'add' },
    { p: /^\/settings$/, name: 'settings' }
  ];

  function currentPath() {
    var h = location.hash.replace(/^#/, '');
    return h || '/';
  }

  function currentQuery() {
    var q = currentPath().split('?')[1] || '';
    var out = {};
    q.split('&').forEach(function (pair) {
      if (!pair) return;
      var kv = pair.split('=');
      out[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
    });
    return out;
  }

  function matchRoute(path) {
    var clean = path.split('?')[0];
    for (var i = 0; i < ROUTES.length; i++) {
      var m = clean.match(ROUTES[i].p);
      if (m) return { name: ROUTES[i].name, params: m.slice(1) };
    }
    return { name: 'notfound', params: [] };
  }

  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  function back() {
    if (history.length > 1) history.back();
    else go('#/');
  }

  function render() {
    S.init();
    var path = currentPath();
    var route = matchRoute(path);
    var data = {};

    if (route.name === 'friend' || route.name === 'log') {
      data.friend = S.getFriend(route.params[0]);
    }
    if (route.name === 'friendNew') data.blank = true;

    var q = currentQuery();
    if (route.name === 'add') ui.addFriendId = q.friend || ui.addFriendId;
    if (route.name === 'friendNew' && q.id) data.friend = S.getFriend(q.id);

    var html;
    switch (route.name) {
      case 'home': html = viewHome(); break;
      case 'friends': html = viewFriends(); break;
      case 'friendNew': html = viewFriendForm(data.friend || null); break;
      case 'friend': html = data.friend ? viewFriend(data.friend) : notFoundHTML('الصديق مش موجود'); break;
      case 'log': html = data.friend ? viewLog(data.friend) : notFoundHTML('الصديق مش موجود'); break;
      case 'add': html = viewAdd(); break;
      case 'settings': html = viewSettings(); break;
      default: html = notFoundHTML('الصفحة مش موجودة');
    }

    document.getElementById('topbar').innerHTML = topbarHTML(route.name, data);
    var main = document.getElementById('main');
    main.innerHTML = html;
    document.getElementById('tabs').innerHTML = tabsHTML(route.name === 'friend' ? 'friends' : route.name === 'log' ? 'friends' : route.name === 'friendNew' ? 'friends' : route.name);

    var changed = ui.lastPath !== path;
    ui.lastPath = path;
    if (changed) window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function notFoundHTML(msg) {
    return '<div class="empty-card mt-20"><h2>' + esc(msg) + '</h2>' +
      '<p>يمكن الرابط قديم أو العنصر اتحذف.</p>' +
      '<div class="empty-actions"><a class="btn btn-primary" href="#/">ارجع للبداية</a></div></div>';
  }

  /* ---------- لوحة البداية ---------- */

  function viewHome() {
    var st = S.stats();
    var state = S.getState();
    var html = '';

    if (!st.friends) {
      return '<section class="hero mt-8"><h1>بين السطور</h1>' +
        '<p>دفتر مراسلاتك مع أصدقاء Slowly. إنت اللي بتضيف الرسائل، والتطبيق يرتّبها ويحفظ تفاصيلها على جهازك وحده.</p></section>' +
        '<div class="empty-card mt-20">' +
        '<div class="empty-art">' + icon('book') + '</div>' +
        '<h2>لسه مفيش حاجة هنا</h2>' +
        '<p>ابدأ بملف صديق، أو جرّب التطبيق على بيانات تجريبية خيالية تشوف الشكل قبل ما تحط رسايلك.</p>' +
        '<div class="empty-actions">' +
        '<a class="btn btn-primary btn-block" href="#/friends/new">أضف أول صديق</a>' +
        '<button class="btn btn-ghost btn-block" data-act="demo">جرّب ببيانات تجريبية</button>' +
        '</div></div>';
    }

    html += '<div class="stats">' +
      '<div class="stat"><b>' + st.friends + '</b><span>صديق</span></div>' +
      '<div class="stat"><b>' + st.messages + '</b><span>رسالة</span></div>' +
      '<div class="stat"><b>' + st.incoming + ' / ' + st.outgoing + '</b><span>واردة / صادرة</span></div>' +
      '</div>';

    if (st.demoFriends) {
      html += '<div class="warn-card mt-14"><b>بيانات تجريبية</b>' +
        'الأصدقاء والرسائل اللي شايفها دلوقتي خيالية، عشان تشوف الشكل. امسحها في أي وقت من الإعدادات.' +
        '<div class="warn-actions"><a class="btn btn-sm btn-ghost" href="#/settings">إدارة البيانات</a></div></div>';
    }

    html += '<div class="search-box">' + icon('search') +
      '<input type="search" id="home-search" placeholder="دوّر في كل الرسائل…" value="' + esc(ui.homeQuery) + '" aria-label="بحث في الرسائل">' +
      '</div><div id="home-results"></div>';

    var latest = S.allMessages({ limit: 5 });
    html += '<section class="block"><div class="block-head"><h2>آخر الرسائل</h2>' +
      '<a class="link" href="#/friends">كل الأصدقاء</a></div><div class="list">';
    if (!latest.length) {
      html += '<div class="card muted small">مفيش رسائل لسه. اضغط «إضافة» تحت وابدأ.</div>';
    } else {
      latest.forEach(function (m) {
        var f = S.getFriend(m.friendId);
        html += '<a class="row" href="#/friend/' + esc(m.friendId) + '/log">' +
          avatarHTML(f) +
          '<div class="row-main"><div class="row-title">' + esc(f ? f.name : '؟') +
          '<span class="badge ' + (m.dir === 'in' ? 'badge-in' : 'badge-out') + '">' + (m.dir === 'in' ? 'واردة' : 'صادرة') + '</span></div>' +
          '<div class="row-sub">' + esc(m.text.slice(0, 90)) + '</div></div>' +
          '<div class="row-side">' + esc(fmtDate(m.date)) + '</div></a>';
      });
    }
    html += '</div></section>';

    var empty = state.friends.filter(function (f) { return S.friendStats(f.id).count === 0; });
    if (empty.length) {
      html += '<section class="block"><div class="block-head"><h2>أصدقاء من غير رسائل</h2></div><div class="list">';
      empty.forEach(function (f) {
        html += '<a class="row" href="#/friend/' + esc(f.id) + '">' + avatarHTML(f) +
          '<div class="row-main"><div class="row-title">' + esc(f.name) + '</div>' +
          '<div class="row-sub">' + esc(f.country || 'ملف جديد') + '</div></div>' +
          '<div class="row-side">' + icon('chev') + '</div></a>';
      });
      html += '</div></section>';
    }

    html += '<p class="small muted center mt-20">آخر تحديث للبيانات ' + esc(relTime(st.lastUpdate)) + '</p>';
    return html;
  }

  /* ---------- قائمة الأصدقاء ---------- */

  function viewFriends() {
    var state = S.getState();
    var q = S.norm(ui.friendQuery);
    var rows = state.friends.map(function (f) {
      return { f: f, st: S.friendStats(f.id) };
    });
    if (q) {
      rows = rows.filter(function (r) {
        var hay = S.norm([r.f.name, r.f.alias, r.f.country, r.f.lang, r.f.interests.join(' ')].join(' '));
        return hay.indexOf(q) >= 0;
      });
    }
    if (ui.friendsSort === 'name') {
      rows.sort(function (a, b) { return a.f.name.localeCompare(b.f.name, 'ar'); });
    } else {
      rows.sort(function (a, b) {
        var ad = a.st.last ? a.st.last.date : '';
        var bd = b.st.last ? b.st.last.date : '';
        if (ad !== bd) return ad < bd ? 1 : -1;
        return a.f.name.localeCompare(b.f.name, 'ar');
      });
    }

    var html = '<div class="search-box">' + icon('search') +
      '<input type="search" id="friend-search" placeholder="ابحث بالاسم أو البلد…" value="' + esc(ui.friendQuery) + '" aria-label="بحث في الأصدقاء">' +
      '</div>';

    html += '<div class="chips mt-14">' +
      '<button class="chip" data-act="sort-friends" data-value="recent" aria-pressed="' + (ui.friendsSort === 'recent') + '">الأحدث</button>' +
      '<button class="chip" data-act="sort-friends" data-value="name" aria-pressed="' + (ui.friendsSort === 'name') + '">بالاسم</button>' +
      '<span class="chip" style="cursor:default;border-style:dashed">' + rows.length + ' من ' + state.friends.length + '</span>' +
      '</div>';

    if (!state.friends.length) {
      html += '<div class="empty-card mt-20"><div class="empty-art">' + icon('people') + '</div>' +
        '<h2>مفيش أصدقاء لسه</h2><p>اعمل ملف لكل صديق بتكتب معاه، وحط فيه اللي تعرفه عنه.</p>' +
        '<div class="empty-actions"><a class="btn btn-primary btn-block" href="#/friends/new">أضف صديق</a></div></div>';
      return html;
    }
    if (!rows.length) {
      html += '<div class="card mt-14 muted small center">مفيش نتائج للبحث ده.</div>';
      return html;
    }

    html += '<div class="list mt-14">';
    rows.forEach(function (r) {
      var f = r.f;
      var meta = [];
      if (f.country) meta.push(f.country);
      meta.push(r.st.count ? r.st.count + ' رسالة' : 'من غير رسائل');
      if (r.st.last) meta.push('آخر رسالة ' + fmtDate(r.st.last.date));
      html += '<a class="row" href="#/friend/' + esc(f.id) + '">' + avatarHTML(f) +
        '<div class="row-main"><div class="row-title">' + esc(f.name) +
        (f.demo ? '<span class="badge badge-muted">تجريبي</span>' : '') + '</div>' +
        '<div class="row-sub">' + esc(meta.join(' · ')) + '</div></div>' +
        '<div class="row-side">' + icon('chev') + '</div></a>';
    });
    html += '</div>';
    return html;
  }

  /* ---------- نموذج الصديق ---------- */

  function viewFriendForm(friend) {
    var isEdit = !!friend;
    var f = friend || { name: '', alias: '', country: '', lang: '', interests: [], photo: null };
    return '<form class="form mt-8" data-form="save-friend" data-id="' + esc(f.id || '') + '">' +
      '<div class="card">' +
      '<div class="field"><label for="nf-name">الاسم أو اللقب</label>' +
      '<input id="nf-name" name="name" type="text" required maxlength="120" value="' + esc(f.name) + '" placeholder="مثال: ميرا"></div>' +
      '<div class="field mt-14"><label for="nf-alias">الاسم اللي بيكتبه في الرسائل (اختياري)</label>' +
      '<input id="nf-alias" name="alias" type="text" maxlength="120" value="' + esc(f.alias) + '" placeholder="Mira"></div>' +
      '<div class="field-row mt-14">' +
      '<div class="field"><label for="nf-country">البلد</label><input id="nf-country" name="country" type="text" maxlength="80" value="' + esc(f.country) + '" placeholder="البرتغال"></div>' +
      '<div class="field"><label for="nf-lang">لغة الرسائل</label><input id="nf-lang" name="lang" type="text" maxlength="80" value="' + esc(f.lang) + '" placeholder="الإنجليزية"></div>' +
      '</div>' +
      '<div class="field mt-14"><label for="nf-interests">اهتمامات (افصل بينها بفاصلة)</label>' +
      '<input id="nf-interests" name="interests" type="text" value="' + esc((f.interests || []).join('، ')) + '" placeholder="القطط، الكتب، السفر"></div>' +
      '</div>' +

      '<div class="card"><div class="field"><label>صورة (اختياري)</label>' +
      '<div style="display:flex;align-items:center;gap:12px">' +
      '<div id="photo-preview">' + avatarHTML(f, 'lg') + '</div>' +
      '<div style="display:grid;gap:6px">' +
      '<label class="btn btn-sm btn-ghost" style="cursor:pointer">اختر صورة<input type="file" id="nf-photo" accept="image/*" class="sr-only"></label>' +
      '<button type="button" class="btn btn-sm btn-ghost" data-act="clear-photo">امسح الصورة</button>' +
      '</div></div><p class="hint">بتتصغّر وتتحفظ على جهازك بس.</p></div></div>' +

      '<div class="stack">' +
      '<button class="btn btn-primary btn-block" type="submit">' + (isEdit ? 'احفظ التعديلات' : 'اعمل الملف') + '</button>' +
      '<a class="btn btn-ghost btn-block" href="' + (isEdit ? '#/friend/' + esc(f.id) : '#/friends') + '">إلغاء</a>' +
      '</div></form>';
  }

  /* ---------- ملف الصديق ---------- */

  function viewFriend(f) {
    var st = S.friendStats(f.id);
    var facts = [];
    if (f.country) facts.push(['البلد', f.country]);
    if (f.lang) facts.push(['لغة الرسائل', f.lang]);
    facts.push(['الرسائل', st.count ? st.count + ' رسالة (' + st.incoming + ' واردة، ' + st.outgoing + ' صادرة)' : 'مفيش رسائل لسه']);
    if (st.first) facts.push(['أول رسالة', fmtDate(st.first.date)]);
    if (st.last) facts.push(['آخر رسالة', fmtDate(st.last.date)]);

    var html = '<div class="profile-head">' + avatarHTML(f, 'lg') +
      '<div style="min-width:0"><h1>' + esc(f.name) + '</h1>' +
      '<div class="profile-meta">' + esc([f.alias, f.country].filter(Boolean).join(' · ') || 'ملف صديق') + '</div></div></div>';

    if (f.demo) {
      html += '<p class="hint mt-8">ده ملف تجريبي خيالي.</p>';
    }

    html += '<div class="profile-actions">' +
      '<a class="btn btn-primary" href="#/add?friend=' + esc(f.id) + '">أضف رسالة</a>' +
      '<a class="btn btn-ghost" href="#/friend/' + esc(f.id) + '/log">السجل (' + st.count + ')</a>' +
      '</div>';

    html += '<section class="block"><div class="block-head"><h2>معلومات</h2>' +
      '<a class="link" href="#/friends/new?id=' + esc(f.id) + '">تعديل</a></div>' +
      '<div class="card"><dl class="kv">' +
      facts.map(function (kv) { return '<div class="kv-row"><dt>' + esc(kv[0]) + '</dt><dd>' + esc(kv[1]) + '</dd></div>'; }).join('') +
      '</dl></div></section>';

    html += '<section class="block"><div class="block-head"><h2>اهتمامات</h2></div>';
    if (f.interests.length) {
      html += '<div class="chips">' + f.interests.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>';
    } else {
      html += '<p class="small muted">مفيش اهتمامات مسجّلة. تقدر تضيفها من «تعديل».</p>';
    }
    html += '</section>';

    html += '<section class="block"><div class="block-head"><h2>ملاحظات</h2>' +
      '<button class="link" data-act="add-note" data-id="' + esc(f.id) + '">+ ملاحظة</button></div>';
    if (f.notes.length) {
      html += '<div class="card">' + f.notes.slice().reverse().map(function (n) {
        return '<div class="note"><div class="note-body">' + esc(n.text) +
          '<div class="note-meta">' + esc(relTime(n.createdAt)) + '</div></div>' +
          '<button class="icon-btn" data-act="edit-note" data-id="' + esc(f.id) + '" data-note="' + esc(n.id) + '" aria-label="تعديل الملاحظة">' + icon('edit') + '</button>' +
          '<button class="icon-btn danger" data-act="delete-note" data-id="' + esc(f.id) + '" data-note="' + esc(n.id) + '" aria-label="حذف الملاحظة">' + icon('trash') + '</button>' +
          '</div>';
      }).join('') + '</div>';
    } else {
      html += '<p class="small muted">مفيش ملاحظات. أي حاجة عايز تفتكرها عنه اكتبها هنا.</p>';
    }
    html += '</section>';

    html += '<section class="block"><div class="block-head"><h2>الملخصات</h2><span class="count">المرحلة الثانية</span></div>' +
      '<div class="card muted small">ملخص الرسائل والموضوعات والأسئلة المفتوحة هيتولد هنا في المرحلة الجاية، وهيكون مبني على الرسائل اللي إنت أضفتها بس.</div></section>';

    html += '<section class="block"><div class="block-head"><h2>إدارة الملف</h2></div>' +
      '<button class="set-item danger" data-act="delete-friend" data-id="' + esc(f.id) + '">' +
      icon('trash') + '<div class="row-main"><div class="row-title">احذف الصديق</div>' +
      '<div class="row-sub">هيتحذف الملف وكل رسائله وملاحظاته. مفيش رجوع إلا من نسخة احتياطية.</div></div></button></section>';

    return html;
  }

  /* ---------- سجل الرسائل ---------- */

  function viewLog(f) {
    var order = ui.logOrder || S.getState().settings.logOrder || 'desc';
    var msgs = S.messagesFor(f.id, { dir: ui.logFilter, query: ui.logQuery, order: order });
    var st = S.friendStats(f.id);

    var html = '<div class="chips">' +
      [['all', 'الكل'], ['in', 'واردة'], ['out', 'صادرة']].map(function (p) {
        return '<button class="chip" data-act="log-filter" data-value="' + p[0] + '" aria-pressed="' + (ui.logFilter === p[0]) + '">' + p[1] + '</button>';
      }).join('') +
      '<button class="chip" data-act="log-order" data-value="' + (order === 'desc' ? 'asc' : 'desc') + '">' +
      (order === 'desc' ? 'الأحدث أولًا ↓' : 'الأقدم أولًا ↑') + '</button>' +
      '</div>';

    html += '<div class="search-box mt-14">' + icon('search') +
      '<input type="search" id="log-search" placeholder="ابحث في رسائل ' + esc(f.name) + '…" value="' + esc(ui.logQuery) + '" aria-label="بحث في رسائل الصديق">' +
      '</div>';

    if (!st.count) {
      html += '<div class="empty-card mt-20"><div class="empty-art">' + icon('mail') + '</div>' +
        '<h2>مفيش رسائل لسه</h2><p>أضف أول رسالة بينك وبين ' + esc(f.name) + '، وحدد إن كانت واردة منه ولا صادرة منك.</p>' +
        '<div class="empty-actions"><a class="btn btn-primary btn-block" href="#/add?friend=' + esc(f.id) + '">أضف رسالة</a></div></div>';
      return html;
    }
    if (!msgs.length) {
      html += '<div class="card mt-14 muted small center">مفيش رسائل مطابقة للبحث أو الفلتر.</div>';
      return html;
    }

    html += '<p class="hint mt-14">' + msgs.length + ' من ' + st.count + ' رسالة</p>';

    var currentMonth = null;
    msgs.forEach(function (m) {
      var key = m.date.slice(0, 7);
      if (key !== currentMonth) {
        currentMonth = key;
        html += '<div class="month-head">' + esc(fmtMonth(key)) + '</div>';
      }
      html += messageHTML(m, f);
    });

    html += '<a class="btn btn-primary btn-block mt-14" href="#/add?friend=' + esc(f.id) + '">أضف رسالة</a>';
    return html;
  }

  function messageHTML(m, f) {
    var long = m.text.length > 700;
    return '<article class="msg msg-' + m.dir + '" data-msg="' + esc(m.id) + '">' +
      '<div class="msg-head">' +
      '<span class="badge ' + (m.dir === 'in' ? 'badge-in' : 'badge-out') + '">' + (m.dir === 'in' ? 'واردة' : 'صادرة') + '</span>' +
      '<time class="msg-date" datetime="' + esc(m.date) + '">' + esc(fmtDate(m.date)) + (m.time ? ' · ' + esc(m.time) : '') + '</time>' +
      '<div class="msg-tools">' +
      '<button class="icon-btn" data-act="edit-message" data-id="' + esc(m.id) + '" aria-label="تعديل الرسالة">' + icon('edit') + '</button>' +
      '<button class="icon-btn danger" data-act="delete-message" data-id="' + esc(m.id) + '" aria-label="حذف الرسالة">' + icon('trash') + '</button>' +
      '</div></div>' +
      '<div class="msg-body' + (long ? ' is-clamped' : '') + '">' + esc(m.text) + '</div>' +
      (long ? '<button class="link msg-more" data-act="expand" data-id="' + esc(m.id) + '">اقرأ الباقي</button>' : '') +
      '</article>';
  }

  /* ---------- إضافة رسالة أو ملاحظة ---------- */

  function viewAdd() {
    var state = S.getState();
    if (!state.friends.length) {
      return '<div class="empty-card mt-20"><div class="empty-art">' + icon('people') + '</div>' +
        '<h2>محتاج صديق الأول</h2><p>كل رسالة لازم تكون مرتبطة بملف صديق. اعمل ملف صغير وارجع هنا.</p>' +
        '<div class="empty-actions"><a class="btn btn-primary btn-block" href="#/friends/new">أضف صديق</a></div></div>';
    }

    var html = '<div class="seg mt-8">' +
      '<label class="seg-item"><input type="radio" name="addmode" value="message" data-act="add-mode"' + (ui.addMode === 'message' ? ' checked' : '') + '><span>رسالة</span></label>' +
      '<label class="seg-item"><input type="radio" name="addmode" value="note" data-act="add-mode"' + (ui.addMode === 'note' ? ' checked' : '') + '><span>ملاحظة عن الصديق</span></label>' +
      '</div>';

    if (ui.addMode === 'note') {
      html += '<form class="form mt-14" data-form="add-note">' +
        friendSelectHTML('nf2-friend', ui.addFriendId) +
        '<div class="field"><label for="nf2-text">الملاحظة</label>' +
        '<textarea id="nf2-text" name="text" rows="4" required placeholder="مثال: قال إنه بدأ يتعلم التصوير."></textarea>' +
        '<p class="hint">الملاحظات بتظهر في ملف الصديق ومش بتتحسب كرسالة.</p></div>' +
        '<button class="btn btn-primary btn-block" type="submit">احفظ الملاحظة</button></form>';
      return html;
    }

    html += '<form class="form mt-14" data-form="add-message">' +
      friendSelectHTML('af-friend', ui.addFriendId) +
      '<div class="field"><span class="field-label">الاتجاه</span>' +
      '<div class="seg">' +
      '<label class="seg-item"><input type="radio" name="dir" value="in" checked><span>واردة من الصديق</span></label>' +
      '<label class="seg-item"><input type="radio" name="dir" value="out"><span>صادرة منّي</span></label>' +
      '</div></div>' +
      '<div class="field-row">' +
      '<div class="field"><label for="af-date">التاريخ</label><input id="af-date" name="date" type="date" value="' + todayISO() + '" required></div>' +
      '<div class="field"><label for="af-time">الوقت (اختياري)</label><input id="af-time" name="time" type="time"></div>' +
      '</div>' +
      '<div class="field"><label for="af-text">نص الرسالة</label>' +
      '<textarea id="af-text" name="text" rows="9" required placeholder="الصق نص الرسالة هنا…"></textarea>' +
      '<div class="hint" id="af-count">0 حرف</div></div>' +
      '<div id="dup-warning"></div>' +
      '<button class="btn btn-primary btn-block" type="submit">احفظ الرسالة</button>' +
      '<p class="hint center">الصور واستخراج النص بيتضافوا في المرحلة الثانية.</p>' +
      '</form>';
    return html;
  }

  function friendSelectHTML(id, selected) {
    var state = S.getState();
    return '<div class="field"><label for="' + id + '">الصديق</label><select id="' + id + '" name="friendId" required>' +
      '<option value="">اختر صديق…</option>' +
      state.friends.map(function (f) {
        return '<option value="' + esc(f.id) + '"' + (f.id === selected ? ' selected' : '') + '>' + esc(f.name) + (f.country ? ' — ' + esc(f.country) : '') + '</option>';
      }).join('') + '</select></div>';
  }

  /* ---------- الإعدادات ---------- */

  function viewSettings() {
    var st = S.stats();
    var bytes = S.exportSize();
    var size = bytes > 1024 ? Math.round(bytes / 1024) + ' كيلوبايت' : bytes + ' بايت';

    var html = '<div class="card mt-8">' +
      '<div class="kv">' +
      '<div class="kv-row"><dt>الأصدقاء</dt><dd>' + st.friends + '</dd></div>' +
      '<div class="kv-row"><dt>الرسائل</dt><dd>' + st.messages + '</dd></div>' +
      '<div class="kv-row"><dt>حجم البيانات</dt><dd>' + esc(size) + '</dd></div>' +
      '<div class="kv-row"><dt>التخزين</dt><dd>' + (S.isPersistent() ? 'على الجهاز' : 'مؤقت (المتصفح مانع الحفظ)') + '</dd></div>' +
      '</div></div>';

    html += '<div class="set-group"><h2>بياناتك</h2>' +
      '<button class="set-item" data-act="export-data">' + icon('download') +
      '<div class="row-main"><div class="row-title">نزّل نسخة احتياطية</div>' +
      '<div class="row-sub">ملف JSON فيه كل الأصدقاء والرسائل والملاحظات.</div></div>' +
      '<span class="chev">' + icon('chev') + '</span></button>' +

      '<button class="set-item" data-act="import-data">' + icon('upload') +
      '<div class="row-main"><div class="row-title">استورد نسخة</div>' +
      '<div class="row-sub">استرجع بيانات من ملف صدّرته قبل كده.</div></div>' +
      '<span class="chev">' + icon('chev') + '</span></button>' +

      '<button class="set-item" data-act="demo">' + icon('sparkle') +
      '<div class="row-main"><div class="row-title">بيانات تجريبية خيالية</div>' +
      '<div class="row-sub">' + (st.demoFriends ? 'البيانات التجريبية محمّلة (' + st.demoFriends + ' أصدقاء).' : 'حمّل ٣ أصدقاء وهميين و١٦ رسالة تشوف الشكل.') + '</div></div>' +
      '<span class="chev">' + icon('chev') + '</span></button>' +

      (st.demoFriends ? '<button class="set-item" data-act="clear-demo">' + icon('trash') +
        '<div class="row-main"><div class="row-title">امسح البيانات التجريبية</div>' +
        '<div class="row-sub">بياناتك الحقيقية مش هتتأثر.</div></div>' +
        '<span class="chev">' + icon('chev') + '</span></button>' : '') +

      '<button class="set-item danger" data-act="delete-all">' + icon('trash') +
      '<div class="row-main"><div class="row-title">امسح كل البيانات</div>' +
      '<div class="row-sub">كل الأصدقاء والرسائل والملاحظات، نهائي.</div></div>' +
      '<span class="chev">' + icon('chev') + '</span></button>' +
      '</div>';

    html += '<div class="set-group"><h2>الذكاء الاصطناعي</h2>' +
      '<div class="card"><p class="small">الملخصات واقتراح الردود هتشتغل في المرحلة الجاية بمفتاح تحطه إنت هنا. المفتاح هيتحفظ على جهازك بس، وهيتحط في الكود المنشور.</p>' +
      '<p class="small muted mt-8">مفيش أي نص بيتبعت لحد دلوقتي.</p></div></div>';

    html += '<div class="set-group"><h2>الخصوصية</h2><div class="card legal">' +
      '<p><b>مفيش اتصال بـSlowly.</b> التطبيق مش بيسأل عن كلمة سر ولا رمز جلسة، ومش بيقرأ حسابك ولا بيبعت رسائل.</p>' +
      '<p><b>كل حاجة على جهازك.</b> البيانات متخزنة في المتصفح ده بس، ومش مرفوعة على أي سيرفر.</p>' +
      '<p><b>مفيش تشفير.</b> التخزين المحلي في المتصفح مش مشفّر. أي حد يفتح الجهاز ويستخدم المتصفح ده يقدر يشوف البيانات.</p>' +
      '<p><b>النسخة الاحتياطية مسؤوليتك.</b> لو مسحت بيانات المتصفح أو غيّرت الجهاز، البيانات تروح. نزّل نسخة من وقت للتاني.</p>' +
      '</div></div>';

    html += '<div class="set-group"><h2>عن التطبيق</h2><div class="card legal">' +
      '<p>«بين السطور» نسخة أولى: ملفات الأصدقاء، إضافة الرسائل بالاتجاه والتاريخ، السجل والبحث، والتصدير والحذف.</p>' +
      '<p class="small muted">الإصدار 0.1 · المرحلة الأولى</p>' +
      '</div></div>';

    return html;
  }

  /* ---------- الأوراق المنبثقة ---------- */

  var pendingConfirm = null;

  function openSheet(opts) {
    var root = document.getElementById('sheet-root');
    var id = 'sheet-title-' + Date.now();
    root.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="' + id + '">' +
      '<div class="sheet-grip"></div>' + opts.html + '</div>';
    var h = root.querySelector('h2');
    if (h) h.id = id;
    root.hidden = false;
    document.body.style.overflow = 'hidden';
    if (opts.focus !== false) {
      setTimeout(function () {
        var first = root.querySelector('input:not([type=hidden]), textarea, select');
        if (first) { try { first.focus(); } catch (e) {} }
      }, 80);
    }
  }

  function closeSheet() {
    var root = document.getElementById('sheet-root');
    root.hidden = true;
    root.innerHTML = '';
    document.body.style.overflow = '';
    pendingConfirm = null;
  }

  function confirmSheet(opts) {
    pendingConfirm = opts.onConfirm;
    openSheet({
      html: '<h2>' + esc(opts.title) + '</h2>' +
        (opts.desc ? '<p class="sheet-desc">' + esc(opts.desc) + '</p>' : '') +
        (opts.body || '') +
        '<div class="sheet-actions">' +
        '<button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + ' btn-block" data-act="confirm-sheet">' + esc(opts.confirm || 'تأكيد') + '</button>' +
        '<button class="btn btn-ghost btn-block" data-act="close-sheet">إلغاء</button>' +
        '</div>'
    });
  }

  function openEditMessage(id) {
    var m = S.getMessage(id);
    if (!m) return;
    openSheet({
      html: '<h2>تعديل الرسالة</h2><p class="sheet-desc">' + esc(fmtDate(m.date)) + '</p>' +
        '<form data-form="edit-message" data-id="' + esc(m.id) + '" class="form">' +
        '<div class="field"><span class="field-label">الاتجاه</span><div class="seg">' +
        '<label class="seg-item"><input type="radio" name="dir" value="in"' + (m.dir === 'in' ? ' checked' : '') + '><span>واردة</span></label>' +
        '<label class="seg-item"><input type="radio" name="dir" value="out"' + (m.dir === 'out' ? ' checked' : '') + '><span>صادرة</span></label>' +
        '</div></div>' +
        '<div class="field"><label for="em-date">التاريخ</label><input id="em-date" name="date" type="date" value="' + esc(m.date) + '" required></div>' +
        '<div class="field"><label for="em-text">النص</label><textarea id="em-text" name="text" rows="8" required>' + esc(m.text) + '</textarea></div>' +
        '<div class="sheet-actions"><button class="btn btn-primary btn-block" type="submit">احفظ التعديل</button>' +
        '<button class="btn btn-ghost btn-block" type="button" data-act="close-sheet">إلغاء</button></div>' +
        '</form>'
    });
  }

  function openNoteSheet(friendId, noteId) {
    var f = S.getFriend(friendId);
    if (!f) return;
    var note = noteId ? f.notes.filter(function (n) { return n.id === noteId; })[0] : null;
    openSheet({
      html: '<h2>' + (note ? 'تعديل ملاحظة' : 'ملاحظة جديدة') + '</h2>' +
        '<p class="sheet-desc">' + esc(f.name) + '</p>' +
        '<form data-form="save-note" data-id="' + esc(friendId) + '" data-note="' + esc(noteId || '') + '" class="form">' +
        '<div class="field"><textarea name="text" rows="4" required placeholder="مثال: قال إنه بدأ يتعلم التصوير.">' + esc(note ? note.text : '') + '</textarea></div>' +
        '<div class="sheet-actions"><button class="btn btn-primary btn-block" type="submit">احفظ</button>' +
        '<button class="btn btn-ghost btn-block" type="button" data-act="close-sheet">إلغاء</button></div></form>'
    });
  }

  function openExportSheet(text) {
    openSheet({
      html: '<h2>نسخة احتياطية</h2>' +
        '<p class="sheet-desc">لو التحميل ماشتغلش، انسخ النص ده واحفظه في ملف.</p>' +
        '<div class="field"><textarea rows="6" readonly>' + esc(text.slice(0, 4000)) + (text.length > 4000 ? '\n… (الملف كامل في النسخة اللي اتنزلت)' : '') + '</textarea></div>' +
        '<div class="sheet-actions">' +
        '<button class="btn btn-primary btn-block" data-act="copy-export">انسخ الـJSON كامل</button>' +
        '<button class="btn btn-ghost btn-block" data-act="close-sheet">تم</button></div>'
    });
  }

  function openDeleteAllSheet() {
    openSheet({
      html: '<h2>امسح كل البيانات</h2>' +
        '<p class="sheet-desc">هيتحذف كل صديق وكل رسالة وكل ملاحظة على الجهاز ده. مفيش رجوع.</p>' +
        '<form data-form="delete-all" class="form">' +
        '<div class="field"><label for="del-confirm">اكتب كلمة «حذف» للتأكيد</label>' +
        '<input id="del-confirm" name="confirm" type="text" autocomplete="off" required></div>' +
        '<div class="sheet-actions"><button class="btn btn-danger btn-block" type="submit">امسح نهائي</button>' +
        '<button class="btn btn-ghost btn-block" type="button" data-act="close-sheet">إلغاء</button></div></form>'
    });
  }

  function openImportSheet(payload) {
    openSheet({
      html: '<h2>استيراد نسخة</h2>' +
        '<p class="sheet-desc">' + esc(payload.summary) + '</p>' +
        '<div class="sheet-actions">' +
        '<button class="btn btn-primary btn-block" data-act="do-import" data-mode="replace">استبدل البيانات الحالية</button>' +
        '<button class="btn btn-ghost btn-block" data-act="do-import" data-mode="merge">ضيفها على الموجود</button>' +
        '<button class="btn btn-ghost btn-block" data-act="close-sheet">إلغاء</button></div>'
    });
    window.__pendingImport = payload.raw;
  }

  /* ---------- نتائج البحث في البداية ---------- */

  function renderHomeResults() {
    var box = document.getElementById('home-results');
    if (!box) return;
    var q = ui.homeQuery.trim();
    if (!q) { box.innerHTML = ''; return; }
    var res = S.allMessages({ query: q, limit: 30 });
    if (!res.length) {
      box.innerHTML = '<div class="card mt-14 muted small center">مفيش رسائل فيها «' + esc(q) + '».</div>';
      return;
    }
    var html = '<div class="card mt-14"><div class="block-head"><h2>نتائج البحث</h2><span class="count">' + res.length + '</span></div>';
    res.forEach(function (m) {
      var f = S.getFriend(m.friendId);
      html += '<a class="note" style="text-decoration:none;color:inherit" href="#/friend/' + esc(m.friendId) + '/log">' +
        '<div class="note-body"><div class="small" style="font-weight:700">' + esc(f ? f.name : '؟') +
        ' <span class="badge ' + (m.dir === 'in' ? 'badge-in' : 'badge-out') + '">' + (m.dir === 'in' ? 'واردة' : 'صادرة') + '</span></div>' +
        '<div>' + esc(m.text.slice(0, 160)) + '</div>' +
        '<div class="note-meta">' + esc(fmtDate(m.date)) + '</div></div></a>';
    });
    html += '</div>';
    box.innerHTML = html;
  }

  /* ---------- صور ---------- */

  var pendingPhoto;

  function compressImage(file, maxSize) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          try {
            var scale = Math.min(1, maxSize / Math.max(img.width, img.height));
            var w = Math.max(1, Math.round(img.width * scale));
            var h = Math.max(1, Math.round(img.height * scale));
            var canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            canvas.getContext('2d').drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', 0.82));
          } catch (e) {
            resolve(reader.result);
          }
        };
        img.onerror = function () { reject(new Error('الصورة مش مقروءة')); };
        img.src = reader.result;
      };
      reader.onerror = function () { reject(new Error('الصورة مش مقروءة')); };
      reader.readAsDataURL(file);
    });
  }

  /* ---------- الإجراءات ---------- */

  var actions = {
    back: back,
    'close-sheet': closeSheet,

    demo: function () {
      var n = S.loadDemo();
      ui.addFriendId = null;
      toast('حمّلنا ' + n.friends + ' أصدقاء تجريبيين');
      go('#/');
      render();
    },

    'clear-demo': function () {
      confirmSheet({
        title: 'امسح البيانات التجريبية؟',
        desc: 'هيتحذف الأصدقاء الوهميين ورسائلهم. بياناتك الحقيقية مش هتتأثر.',
        confirm: 'امسح',
        danger: true,
        onConfirm: function () {
          var n = S.clearDemo();
          closeSheet();
          toast('اتمسح ' + n + ' ملف تجريبي');
          render();
        }
      });
    },

    'sort-friends': function (t) {
      ui.friendsSort = t.dataset.value;
      render();
    },

    'log-filter': function (t) {
      ui.logFilter = t.dataset.value;
      render();
    },

    'log-order': function (t) {
      var v = t.dataset.value;
      ui.logOrder = v;
      S.setSetting('logOrder', v);
      render();
    },

    expand: function (t) {
      var card = t.closest('.msg');
      var body = card.querySelector('.msg-body');
      body.classList.remove('is-clamped');
      t.remove();
    },

    'edit-message': function (t) { openEditMessage(t.dataset.id); },

    'delete-message': function (t) {
      var id = t.dataset.id;
      var m = S.getMessage(id);
      confirmSheet({
        title: 'احذف الرسالة؟',
        desc: m ? m.text.slice(0, 120) : '',
        confirm: 'احذف',
        danger: true,
        onConfirm: function () {
          S.deleteMessage(id);
          closeSheet();
          toast('اتحذفت الرسالة');
          render();
        }
      });
    },

    'add-note': function (t) { openNoteSheet(t.dataset.id, null); },
    'edit-note': function (t) { openNoteSheet(t.dataset.id, t.dataset.note); },

    'delete-note': function (t) {
      var fid = t.dataset.id, nid = t.dataset.note;
      confirmSheet({
        title: 'احذف الملاحظة؟',
        confirm: 'احذف',
        danger: true,
        onConfirm: function () {
          S.deleteNote(fid, nid);
          closeSheet();
          toast('اتحذفت الملاحظة');
          render();
        }
      });
    },

    'delete-friend': function (t) {
      var id = t.dataset.id;
      var f = S.getFriend(id);
      if (!f) return;
      var st = S.friendStats(id);
      confirmSheet({
        title: 'احذف ' + f.name + '؟',
        desc: 'هيتحذف الملف و' + st.count + ' رسالة و' + f.notes.length + ' ملاحظة. مفيش رجوع.',
        confirm: 'احذف نهائي',
        danger: true,
        onConfirm: function () {
          S.deleteFriend(id);
          closeSheet();
          toast('اتحذف الملف');
          go('#/friends');
          render();
        }
      });
    },

    'clear-photo': function () {
      pendingPhoto = null;
      var p = document.getElementById('photo-preview');
      if (p) p.innerHTML = '<div class="avatar lg" aria-hidden="true">؟</div>';
    },

    'confirm-sheet': function () {
      var fn = pendingConfirm;
      if (fn) fn();
    },

    'export-data': function () {
      var text = S.exportData();
      var name = 'bayn-alsotoor-' + todayISO() + '.json';
      var ok = download(name, text);
      if (ok) toast('اتنزلت نسخة احتياطية');
      else openExportSheet(text);
    },

    'copy-export': function () {
      copyText(S.exportData()).then(function (ok) {
        toast(ok ? 'اتنسخ الـJSON' : 'النسخ مش متاح، حدد النص وانسخه بإيدك', ok ? '' : 'error');
      });
    },

    'import-data': function () {
      var input = document.createElement('input');
      input.type = 'file';
      input.accept = 'application/json,.json';
      input.onchange = function () {
        var file = input.files && input.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = JSON.parse(String(reader.result));
            var data = parsed && parsed.data ? parsed.data : parsed;
            var nf = Array.isArray(data.friends) ? data.friends.length : 0;
            var nm = Array.isArray(data.messages) ? data.messages.length : 0;
            if (!nf && !nm) throw new Error('الملف مفيهوش أصدقاء ولا رسائل.');
            openImportSheet({ raw: String(reader.result), summary: 'الملف فيه ' + nf + ' صديق و' + nm + ' رسالة.' });
          } catch (e) {
            toast('الملف مش صالح: ' + e.message, 'error');
          }
        };
        reader.readAsText(file);
      };
      input.click();
    },

    'do-import': function (t) {
      var mode = t.dataset.mode;
      try {
        var res = S.importData(window.__pendingImport, mode);
        window.__pendingImport = null;
        closeSheet();
        toast('اتحمّلت البيانات: ' + res.friends + ' صديق، ' + res.messages + ' رسالة');
        go('#/friends');
        render();
      } catch (e) {
        toast(e.message, 'error');
      }
    },

    'delete-all': openDeleteAllSheet,

    'force-save': function (t) {
      var form = document.querySelector('form[data-form="add-message"]');
      if (!form) return;
      form.dataset.force = '1';
      form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true }));
    }
  };

  /* ---------- معالجات النماذج ---------- */

  var forms = {
    'save-friend': function (form, data) {
      var patch = {
        name: data.get('name'),
        alias: data.get('alias'),
        country: data.get('country'),
        lang: data.get('lang'),
        interests: String(data.get('interests') || '').split(/[،,]/).map(function (s) { return s.trim(); }).filter(Boolean)
      };
      if (pendingPhoto !== undefined) patch.photo = pendingPhoto;
      var id = form.dataset.id;
      var friend;
      if (id) {
        friend = S.updateFriend(id, patch);
        toast('اتحفظت التعديلات');
      } else {
        friend = S.addFriend(patch);
        toast('اتعمل ملف ' + friend.name);
      }
      pendingPhoto = undefined;
      go('#/friend/' + friend.id);
      render();
    },

    'add-message': function (form, data) {
      var friendId = data.get('friendId');
      var dir = data.get('dir');
      var text = String(data.get('text') || '').trim();
      if (!friendId) throw new Error('اختر الصديق الأول.');
      if (!text) throw new Error('اكتب نص الرسالة.');
      var dup = S.findSimilar(friendId, dir, text);
      if (dup && !form.dataset.force) {
        showDuplicate(dup);
        return;
      }
      var msg = S.addMessage({
        friendId: friendId,
        dir: dir,
        date: data.get('date'),
        time: data.get('time'),
        text: text,
        source: 'typed'
      });
      form.dataset.force = '';
      toast('اتحفظت الرسالة');
      go('#/friend/' + msg.friendId + '/log');
      render();
    },

    'add-note': function (form, data) {
      var friendId = data.get('friendId');
      if (!friendId) throw new Error('اختر الصديق الأول.');
      S.addNote(friendId, data.get('text'));
      toast('اتحفظت الملاحظة');
      go('#/friend/' + friendId);
      render();
    },

    'save-note': function (form, data) {
      var fid = form.dataset.id;
      var nid = form.dataset.note;
      if (nid) S.updateNote(fid, nid, data.get('text'));
      else S.addNote(fid, data.get('text'));
      closeSheet();
      toast(nid ? 'اتعدلت الملاحظة' : 'اتحفظت الملاحظة');
      render();
    },

    'edit-message': function (form, data) {
      S.updateMessage(form.dataset.id, {
        dir: data.get('dir'),
        date: data.get('date'),
        text: data.get('text')
      });
      closeSheet();
      toast('اتعدلت الرسالة');
      render();
    },

    'delete-all': function (form, data) {
      var word = String(data.get('confirm') || '').trim();
      if (word !== 'حذف') throw new Error('لازم تكتب كلمة «حذف» بالظبط.');
      S.clearAll();
      closeSheet();
      ui.addFriendId = null;
      toast('اتمسحت كل البيانات');
      go('#/');
      render();
    }
  };

  function showDuplicate(dup) {
    var box = document.getElementById('dup-warning');
    if (!box) return;
    box.innerHTML = '<div class="warn-card"><b>الرسالة دي ممكن تكون مضافة قبل كده</b>' +
      'في رسالة ' + (dup.message.dir === 'in' ? 'واردة' : 'صادرة') + ' بنفس المعنى بتاريخ ' + esc(fmtDate(dup.message.date)) + ':' +
      '<div class="quote">' + esc(dup.message.text.slice(0, 220)) + '</div>' +
      '<div class="warn-actions">' +
      '<button type="button" class="btn btn-sm btn-ghost" data-act="force-save">احفظ على أي حال</button>' +
      '<button type="button" class="btn btn-sm btn-ghost" data-act="close-dup">راجع النص</button>' +
      '</div></div>';
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  actions['close-dup'] = function () {
    var box = document.getElementById('dup-warning');
    if (box) box.innerHTML = '';
  };

  /* ---------- ربط الأحداث ---------- */

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var act = t.dataset.act;
    if (act === 'add-mode') return;
    var fn = actions[act];
    if (!fn) return;
    e.preventDefault();
    try { fn(t, e); } catch (err) { toast(err.message || 'حصلت مشكلة', 'error'); }
  });

  document.addEventListener('submit', function (e) {
    var form = e.target.closest('form[data-form]');
    if (!form) return;
    e.preventDefault();
    var fn = forms[form.dataset.form];
    if (!fn) return;
    try {
      fn(form, new FormData(form));
    } catch (err) {
      toast(err.message || 'حصلت مشكلة', 'error');
    }
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'friend-search') { ui.friendQuery = t.value; render(); var el2 = document.getElementById('friend-search'); if (el2) { el2.focus(); el2.setSelectionRange(el2.value.length, el2.value.length); } return; }
    if (t.id === 'log-search') { ui.logQuery = t.value; render(); var el3 = document.getElementById('log-search'); if (el3) { el3.focus(); el3.setSelectionRange(el3.value.length, el3.value.length); } return; }
    if (t.id === 'home-search') { ui.homeQuery = t.value; renderHomeResults(); return; }
    if (t.id === 'af-text') { var c = document.getElementById('af-count'); if (c) c.textContent = t.value.length + ' حرف'; return; }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset && t.dataset.act === 'add-mode') {
      ui.addMode = t.value;
      render();
      return;
    }
    if (t.id === 'nf-photo' && t.files && t.files[0]) {
      compressImage(t.files[0], 320).then(function (dataUrl) {
        pendingPhoto = dataUrl;
        var p = document.getElementById('photo-preview');
        if (p) p.innerHTML = '<div class="avatar lg"><img src="' + dataUrl + '" alt=""></div>';
        toast('الصورة جاهزة، احفظ الملف');
      }).catch(function () { toast('الصورة مش مقروءة', 'error'); });
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var root = document.getElementById('sheet-root');
      if (root && !root.hidden) closeSheet();
    }
  });

  document.getElementById('sheet-root').addEventListener('click', function (e) {
    if (e.target.id === 'sheet-root') closeSheet();
  });

  window.addEventListener('scroll', function () {
    var bar = document.getElementById('topbar');
    if (bar) bar.classList.toggle('is-scrolled', window.scrollY > 4);
  }, { passive: true });

  window.addEventListener('hashchange', render);

  /* ---------- التشغيل ---------- */

  S.init();
  render();
  if (!S.isPersistent()) {
    toast('المتصفح مش بيسمح بالحفظ، البيانات هتضيع لما تقفل الصفحة', 'error');
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* يشتغل بدون أوفلاين */ });
    });
  }
})();
