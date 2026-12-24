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
    pending: null,
    analyzeScope: 'all',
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
    } else if (name === 'insights') {
      title = '<div class="topbar-title">التحليل<small>' + esc(data.friend ? data.friend.name : '') + '</small></div>';
      action = '<a class="icon-btn" href="#/friend/' + esc(data.friend ? data.friend.id : '') + '/log" aria-label="السجل">' + icon('book') + '</a>';
    } else if (name === 'review') {
      title = '<div class="topbar-title">مراجعة الاستخراج</div>';
    } else if (name === 'relationship') {
      title = '<div class="topbar-title">أسلوب التواصل<small>' + esc(data.friend ? data.friend.name : '') + '</small></div>';
    } else if (name === 'visual') {
      title = '<div class="topbar-title">العرض البصري<small>' + esc(data.friend ? data.friend.name : '') + '</small></div>';
    } else if (name === 'style') {
      title = '<div class="topbar-title">ملف أسلوبي</div>';
    } else if (name === 'reply') {
      title = '<div class="topbar-title">مساعد الرد</div>';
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
    { p: /^\/friend\/([^\/]+)\/insights$/, name: 'insights' },
    { p: /^\/review$/, name: 'review' },
    { p: /^\/friend\/([^\/]+)\/style$/, name: 'relationship' },
    { p: /^\/friend\/([^\/]+)\/visual$/, name: 'visual' },
    { p: /^\/style$/, name: 'style' },
    { p: /^\/reply$/, name: 'reply' },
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

    if (route.name === 'friend' || route.name === 'log' || route.name === 'insights' || route.name === 'relationship' || route.name === 'visual') {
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
      case 'insights': html = data.friend ? viewInsights(data.friend) : notFoundHTML('الصديق مش موجود'); break;
      case 'review': html = viewReview(); break;
      case 'relationship': html = data.friend ? viewRelationship(data.friend) : notFoundHTML('الصديق مش موجود'); break;
      case 'visual': html = data.friend ? viewVisual(data.friend) : notFoundHTML('الصديق مش موجود'); break;
      case 'style': html = viewStyle(); break;
      case 'reply': html = viewReply(); break;
      case 'add': html = viewAdd(); break;
      case 'settings': html = viewSettings(); break;
      default: html = notFoundHTML('الصفحة مش موجودة');
    }

    document.getElementById('topbar').innerHTML = topbarHTML(route.name, data);
    var main = document.getElementById('main');
    main.innerHTML = html;
    var tabFor = (route.name === 'friend' || route.name === 'log' || route.name === 'friendNew' || route.name === 'insights' || route.name === 'relationship' || route.name === 'visual') ? 'friends' : route.name === 'style' ? 'settings' : route.name;
    document.getElementById('tabs').innerHTML = tabsHTML(tabFor);

    var qm = currentQuery().m;
    if (route.name === 'log' && qm) {
      var target = main.querySelector('[data-msg="' + qm.replace(/"/g, '') + '"]');
      if (target) {
        target.classList.add('is-target');
        setTimeout(function () { target.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60);
      }
    }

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
      '<div class="stat"><b>' + st.incoming + '</b><span>واردة</span></div>' +
      '<div class="stat"><b>' + st.outgoing + '</b><span>صادرة</span></div>' +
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
          '<div class="row-sub" dir="auto">' + esc(m.text.slice(0, 90)) + '</div></div>' +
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

    html += rhythmHTML(f);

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

    html += '<section class="block"><div class="block-head"><h2>الملخصات والمواضيع</h2>' +
      (f.analysis ? '<a class="link" href="#/friend/' + esc(f.id) + '/insights">افتح التحليل</a>' : '') + '</div>';
    if (f.analysis) {
      html += '<div class="card"><p class="small">' + esc((f.analysis.summary || '').slice(0, 220)) + (f.analysis.summary && f.analysis.summary.length > 220 ? '…' : '') + '</p>' +
        '<div class="chips mt-8">' + (f.analysis.topics || []).slice(0, 5).map(function (t) { return '<span class="tag">' + esc(t.label) + '</span>'; }).join('') + '</div>' +
        '<p class="hint mt-8">آخر تحديث ' + esc(relTime(f.analysis.generatedAt)) + ' · ' + (f.analysis.messageCount || 0) + ' رسالة</p>' +
        '<a class="btn btn-ghost btn-block mt-8" href="#/friend/' + esc(f.id) + '/insights">الملخص والمواضيع والأسئلة</a></div>';
    } else {
      html += '<div class="card"><p class="small">التحليل بيتولد من رسائل الصديق دي، وبيربط كل استنتاج بالرسالة اللي جاية منه.</p>' +
        '<div id="ai-status" class="mt-8"></div>' +
        (st.count ? '<div class="stack mt-14">' +
          '<button class="btn btn-primary btn-block" data-act="analyze" data-id="' + esc(f.id) + '" data-scope="all">حلّل ' + (st.count > 40 ? 'آخر ٤٠ رسالة' : 'كل الرسائل (' + st.count + ')') + '</button>' +
          (st.count > 10 ? '<button class="btn btn-ghost btn-block" data-act="analyze" data-id="' + esc(f.id) + '" data-scope="recent">حلّل آخر ١٠ رسائل</button>' : '') +
          '</div>' : '<p class="hint mt-8">ضيف رسائل الأول.</p>') +
        '</div>';
    }
    html += '</section>';

    html += '<section class="block"><div class="block-head"><h2>إدارة الملف</h2></div>' +
      '<button class="set-item danger" data-act="delete-friend" data-id="' + esc(f.id) + '">' +
      icon('trash') + '<div class="row-main"><div class="row-title">احذف الصديق</div>' +
      '<div class="row-sub">هيتحذف الملف وكل رسائله وملاحظاته. مفيش رجوع إلا من نسخة احتياطية.</div></div></button></section>';

    return html;
  }

  function rhythmHTML(f) {
    var msgs = S.messagesFor(f.id, { order: 'asc' });
    var now = new Date();
    var keys = [], labels = [];
    var shortNames = ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'];
    for (var i = 5; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      keys.push(d.getFullYear() + '-' + pad2(d.getMonth() + 1));
      labels.push(shortNames[d.getMonth()]);
    }
    var buckets = keys.map(function (k) { return { k: k, in: 0, out: 0 }; });
    var total = 0;
    msgs.forEach(function (m) {
      for (var j = 0; j < buckets.length; j++) {
        if (buckets[j].k === m.date.slice(0, 7)) {
          if (m.dir === 'in') buckets[j].in++; else buckets[j].out++;
          total++;
          break;
        }
      }
    });
    var max = 1;
    buckets.forEach(function (b) { if (b.in + b.out > max) max = b.in + b.out; });
    var bars = buckets.map(function (b, idx) {
      var h = Math.round(((b.in + b.out) / max) * 46);
      var hin = (b.in + b.out) ? Math.round((b.in / (b.in + b.out)) * h) : 0;
      var hout = h - hin;
      return '<div class="rh-col" title="' + esc(b.k) + ': ' + b.in + ' واردة، ' + b.out + ' صادرة">' +
        '<div class="rh-bar">' +
        (hout > 0 ? '<span class="rh-out" style="height:' + hout + 'px"></span>' : '') +
        (hin > 0 ? '<span class="rh-in" style="height:' + hin + 'px"></span>' : '') +
        (h === 0 ? '<span class="rh-zero"></span>' : '') +
        '</div>' +
        '<span class="rh-label">' + esc(labels[idx]) + '</span>' +
        '</div>';
    }).join('');
    return '<section class="block"><div class="block-head"><h2>إيقاع المراسلات</h2><span class="count">آخر ٦ شهور · ' + total + ' رسالة</span></div>' +
      '<div class="card"><div class="rhythm">' + bars + '</div>' +
      '<div class="rh-key"><span><i class="dot dot-in"></i>واردة</span><span><i class="dot dot-out"></i>صادرة</span></div></div></section>';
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
      (m.dir === 'in' ? '<a class="icon-btn" href="#/reply?m=' + esc(m.id) + '" aria-label="اقترح ردًا">' + icon('mail') + '</a>' : '') +
      '<button class="icon-btn" data-act="summarize-message" data-id="' + esc(m.id) + '" aria-label="لخّص الرسالة">' + icon('sparkle') + '</button>' +
      '<button class="icon-btn" data-act="edit-message" data-id="' + esc(m.id) + '" aria-label="تعديل الرسالة">' + icon('edit') + '</button>' +
      '<button class="icon-btn danger" data-act="delete-message" data-id="' + esc(m.id) + '" aria-label="حذف الرسالة">' + icon('trash') + '</button>' +
      '</div></div>' +
      '<div class="msg-body' + (long ? ' is-clamped' : '') + '" dir="auto">' + esc(m.text) + '</div>' +
      (long ? '<button class="link msg-more" data-act="expand" data-id="' + esc(m.id) + '">اقرأ الباقي</button>' : '') +
      (m.summary ? '<div class="msg-summary" dir="auto"><span class="ai-tag">ملخص آلي</span>' + esc(m.summary.text) +
        '<button class="link small" data-act="clear-msg-summary" data-id="' + esc(m.id) + '">امسح</button></div>' : '') +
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

    var html = '<div class="seg seg-3 mt-8">' +
      '<label class="seg-item"><input type="radio" name="addmode" value="message" data-act="add-mode"' + (ui.addMode === 'message' ? ' checked' : '') + '><span>رسالة</span></label>' +
      '<label class="seg-item"><input type="radio" name="addmode" value="media" data-act="add-mode"' + (ui.addMode === 'media' ? ' checked' : '') + '><span>صورة/ملف</span></label>' +
      '<label class="seg-item"><input type="radio" name="addmode" value="note" data-act="add-mode"' + (ui.addMode === 'note' ? ' checked' : '') + '><span>ملاحظة</span></label>' +
      '</div>';

    if (ui.addMode === 'media') {
      html += '<div class="card mt-14">' +
        '<p class="small">ارفع لقطة شاشة للرسالة أو ملف PDF أو ملف نصي، والتطبيق يستخرج النص. مفيش حاجة بتتحفظ غير بعد ما تراجعها وتوافق.</p>' +
        '<label class="btn btn-primary btn-block mt-14" style="cursor:pointer">اختر صورة أو ملف' +
        '<input type="file" id="media-file" accept="image/*,application/pdf,.txt,text/plain" class="sr-only" onchange="window.__pickMedia && window.__pickMedia(this)"></label>' +
        '<p class="hint mt-8">الصورة بتتصغّر قبل الإرسال. الملف النصي بيتقرأ على جهازك من غير أي إرسال.</p>' +
        '<div id="ai-status" class="mt-8"></div>' +
        '</div>';
      return html;
    }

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
      '<textarea id="af-text" name="text" rows="9" dir="auto" required placeholder="الصق نص الرسالة هنا…"></textarea>' +
      '<div class="hint" id="af-count">0 حرف</div></div>' +
      '<div id="dup-warning"></div>' +
      '<button class="btn btn-primary btn-block" type="submit">احفظ الرسالة</button>' +
      '<p class="hint center">عندك رسالة في صورة؟ استخدم تبويب «صورة/ملف» فوق.</p>' +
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

  /* ---------- الذكاء الاصطناعي: حالة وموافقة ---------- */

  function setBusy(on, msg) {
    var el = document.getElementById('ai-status');
    if (el) {
      el.innerHTML = on ? '<div class="ai-busy"><span class="spinner" aria-hidden="true"></span><span>' + esc(msg || 'شغال…') + '</span></div>' : '';
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-act="analyze"],[data-act="summarize-message"],[data-act="test-ai"],[data-act="build-style"],[data-act="analyze-relationship"],[data-act="suggest-reply"],[data-act="gen-illustration"]'), function (b) {
      b.disabled = !!on;
    });
  }

  function openConsentSheet(cfg, onOk) {
    var providerName = cfg.provider === 'gemini' ? 'Google Gemini' : 'المزود اللي اخترته';
    openSheet({
      html: '<h2>قبل ما نبعت لمزود الذكاء الاصطناعي</h2>' +
        '<p class="sheet-desc">عشان نعمل الاستخراج والملخصات، هنبعت النص (أو صورة الرسالة) لـ' + esc(providerName) + ' بمفتاحك إنت.</p>' +
        '<div class="card legal"><p>اللي بيتبعت بالظبط:</p>' +
        '<p>ملخص المحادثة: آخر ٤٠ رسالة. اقتراح الرد: آخر ٢٠ رسالة. ملف الأسلوب: آخر ٣٠ رسالة صادرة منك. استخراج النص: الصورة أو الملف اللي اخترته بس.</p>' +
        '<p>اللي مش بيتبعت: مفيش أي حاجة تانية من بياناتك، ومفيش أي حاجة بتتبعت غير لما تضغط بنفسك.</p>' +
        '<p>المفتاح محفوظ على جهازك بس.</p></div>' +
        '<div class="sheet-actions">' +
        '<button class="btn btn-primary btn-block" data-act="accept-consent">موافق، كمّل</button>' +
        '<button class="btn btn-ghost btn-block" data-act="close-sheet">إلغاء</button></div>'
    });
    pendingConfirm = function () {
      S.setAISettings({ consent: true });
      closeSheet();
      onOk();
    };
  }

  function ensureAI(onReady) {
    var cfg = AI.config(S.aiSettings());
    if (!cfg.key) {
      var st0 = document.getElementById('ai-status');
      if (st0) st0.innerHTML = '<p class="hint">محتاج مفتاح ذكاء اصطناعي الأول.</p>';
      openSheet({
        html: '<h2>محتاج مفتاح الذكاء الاصطناعي</h2>' +
          '<p class="sheet-desc">الاستخراج والملخصات بيشتغلوا بمفتاحك إنت. تقدر تجيب مفتاح مجاني من Google AI Studio وتحطه في الإعدادات.</p>' +
          '<div class="sheet-actions"><button class="btn btn-primary btn-block" data-act="go-settings">افتح الإعدادات</button>' +
          '<button class="btn btn-ghost btn-block" data-act="close-sheet">بعدين</button></div>'
      });
      return null;
    }
    if (!cfg.consent) {
      openConsentSheet(cfg, function () { onReady(AI.config(S.aiSettings())); });
      return null;
    }
    if (onReady) onReady(cfg);
    return cfg;
  }

  /* ---------- استخراج من صورة أو ملف ---------- */

  function openReview(data) {
    ui.pending = data;
    go('#/review');
  }

  window.__pickMedia = function (input) {
    try {
      var f = input && input.files && input.files[0];
      if (!f) { toast('مفيش ملف اتقرأ. جرّب تاني.', 'error'); return; }
      var el = document.getElementById('ai-status');
      if (el) el.innerHTML = '<div class="ai-busy"><span class="spinner"></span><span>بجهّز الملف…</span></div>';
      handleMediaFile(f);
    } catch (e) {
      toast('حصلت مشكلة: ' + (e.message || ''), 'error');
    }
  };

  function handleMediaFile(file) {
    var name = (file && file.name) || '';
    var type = (file && file.type) || '';

    if (/^text\/plain$/i.test(type) || /\.txt$/i.test(name)) {
      var reader = new FileReader();
      reader.onload = function () {
        openReview({ text: String(reader.result || ''), source: 'file', sourceLabel: 'ملف نصي', date: null, direction: null, topics: [], confidence: null });
      };
      reader.onerror = function () { toast('الملف مش مقروء', 'error'); };
      reader.readAsText(file);
      return;
    }

    var isPdf = /pdf/i.test(type) || /\.pdf$/i.test(name);
    var isImage = /^image\//i.test(type);
    if (!isPdf && !isImage) { toast('النوع ده مش مدعوم. صورة أو PDF أو ملف نصي.', 'error'); return; }

    ensureAI(function (cfg) {
      setBusy(true, isPdf ? 'بقرأ ملف الـPDF…' : 'بستخرج النص من الصورة…');
      var task;
      if (isPdf) {
        if (file.size > 12 * 1024 * 1024) { setBusy(false); toast('ملف الـPDF كبير. جرّب ملف أصغر.', 'error'); return; }
        task = new Promise(function (resolve, reject) {
          var r = new FileReader();
          r.onload = function () { resolve(String(r.result)); };
          r.onerror = function () { reject(new Error('الملف مش مقروء')); };
          r.readAsDataURL(file);
        }).then(function (dataUrl) { return AI.extractPdf(cfg, dataUrl); });
      } else {
        task = compressImage(file, 1400).then(function (dataUrl) {
          return AI.extractImage(cfg, dataUrl).then(function (res) {
            res.imageDataUrl = dataUrl;
            return res;
          });
        });
      }
      task.then(function (res) {
        setBusy(false);
        if (!res || !res.text) {
          toast('مقدرتش أطلع نص واضح. جرّب صورة أوضح أو الصق النص يدويًا.', 'error');
          return;
        }
        openReview({
          text: res.text,
          source: isPdf ? 'pdf' : 'image',
          sourceLabel: isPdf ? 'ملف PDF' : 'لقطة شاشة',
          date: res.date,
          direction: res.direction,
          topics: res.topics || [],
          confidence: res.confidence,
          imageDataUrl: res.imageDataUrl || null
        });
      }).catch(function (err) {
        setBusy(false);
        toast(err.message || 'فشل الاستخراج', 'error');
      });
    });
  }

  function viewReview() {
    var p = ui.pending;
    if (!p) return notFoundHTML('مفيش استخراج للمراجعة');
    var conf = p.confidence != null ? Math.round(p.confidence * 100) : null;
    return '<div class="warn-card mt-8"><b>استخراج آلي — راجعه قبل الحفظ</b>' +
      'ده نص استخرجه الذكاء الاصطناعي من ' + esc(p.sourceLabel) + '. صحّح أي حاجة غلط، وحدد الصديق والاتجاه والتاريخ بنفسك لو مش واضحين. مفيش حاجة بتتحفظ غير لما تضغط «احفظ».' +
      (conf != null ? ' <span class="small">(ثقة الاستخراج ' + conf + '%)</span>' : '') + '</div>' +
      '<form class="form mt-14" data-form="save-extraction">' +
      friendSelectHTML('rv-friend', p.friendId || ui.addFriendId) +
      '<div class="field"><span class="field-label">الاتجاه</span><div class="seg">' +
      '<label class="seg-item"><input type="radio" name="dir" value="in"' + (p.direction === 'out' ? '' : ' checked') + '><span>واردة</span></label>' +
      '<label class="seg-item"><input type="radio" name="dir" value="out"' + (p.direction === 'out' ? ' checked' : '') + '><span>صادرة</span></label></div>' +
      (p.direction ? '' : '<p class="hint">الاتجاه مش ظاهر بوضوح — اختره إنت.</p>') + '</div>' +
      '<div class="field-row">' +
      '<div class="field"><label for="rv-date">التاريخ' + (p.date ? '' : ' (مش ظاهر)') + '</label>' +
      '<input id="rv-date" name="date" type="date" value="' + esc(p.date || '') + '" required></div>' +
      '<div class="field"><label for="rv-time">الوقت (اختياري)</label><input id="rv-time" name="time" type="time"></div></div>' +
      '<div class="field"><label for="rv-text">النص</label>' +
      '<textarea id="rv-text" name="text" rows="12" dir="auto" required>' + esc(p.text) + '</textarea></div>' +
      (p.topics && p.topics.length ? '<p class="hint">مواضيع مقترحة: ' + esc(p.topics.join('، ')) + '</p>' : '') +
      (p.imageDataUrl ? '<label class="check"><input type="checkbox" name="keepImage"> احتفظ بالصورة الأصلية على الجهاز</label>' : '') +
      '<div id="dup-warning"></div>' +
      '<div class="stack"><button class="btn btn-primary btn-block" type="submit">احفظ الرسالة</button>' +
      '<button class="btn btn-ghost btn-block" type="button" data-act="discard-extraction">ألغي</button></div>' +
      '</form>';
  }

  /* ---------- التحليل ---------- */

  function srcLink(friendId, id) {
    if (!id) return '';
    var m = S.getMessage(id);
    if (!m) return '';
    var fid = friendId || m.friendId;
    return '<a class="link small" href="#/friend/' + esc(fid) + '/log?m=' + esc(id) + '">المصدر · ' + esc(fmtDate(m.date)) + '</a>';
  }

  function traitCard(friendId, t, kind) {
    var conf = t.confidence === 'high' ? 'قوي' : t.confidence === 'low' ? 'محدود' : 'متوسط';
    return '<div class="trait"><div class="trait-head"><b dir="auto">' + esc(t.label) + '</b>' +
      (kind === 'rel' ? '<span class="conf conf-' + esc(t.confidence || 'medium') + '">' + conf + '</span>' : '') + '</div>' +
      (t.detail ? '<p class="small" dir="auto">' + esc(t.detail) + '</p>' : '') +
      (t.evidenceIds && t.evidenceIds.length ? '<div class="trait-src">' + t.evidenceIds.slice(0, 3).map(function (id) { return srcLink(friendId, id); }).join(' ') + '</div>' : '') +
      '</div>';
  }

  function viewInsights(f) {
    var a = f.analysis;
    var st = S.friendStats(f.id);
    if (!a) {
      return '<div class="empty-card mt-8"><div class="empty-art">' + icon('sparkle') + '</div>' +
        '<h2>لسه مفيش تحليل</h2>' +
        '<p>التحليل بيتولد من الرسائل اللي إنت أضفتها، وبيربط كل استنتاج بالرسالة اللي جاية منه.</p>' +
        '<div id="ai-status" class="mt-14"></div>' +
        (st.count ? '<div class="empty-actions">' +
          '<button class="btn btn-primary btn-block" data-act="analyze" data-id="' + esc(f.id) + '" data-scope="all">حلّل ' + (st.count > 40 ? 'آخر ٤٠ رسالة' : 'كل الرسائل (' + st.count + ')') + '</button>' +
          (st.count > 10 ? '<button class="btn btn-ghost btn-block" data-act="analyze" data-id="' + esc(f.id) + '" data-scope="recent">آخر ١٠ رسائل بس</button>' : '') +
          '</div>' : '<p class="small muted mt-14">ضيف رسائل الأول.</p>') + '</div>';
    }

    var html = '<div id="ai-status"></div>';
    html += '<div class="card mt-8">' +
      '<div class="block-head"><h2>ملخص العلاقة</h2><span class="count">' + (a.messageCount || 0) + ' رسالة</span></div>' +
      '<p dir="auto">' + esc(a.summary || '') + '</p>' +
      '<p class="hint mt-8">آخر تحديث ' + esc(relTime(a.generatedAt)) + ' · ' + esc(a.model || '') + '</p>' +
      '<div class="chips mt-14">' +
      '<button class="chip" data-act="edit-analysis-summary" data-id="' + esc(f.id) + '">عدّل الملخص</button>' +
      '<button class="chip" data-act="analyze" data-id="' + esc(f.id) + '" data-scope="all">حدّث</button>' +
      '<button class="chip" data-act="clear-analysis" data-id="' + esc(f.id) + '">امسح التحليل</button>' +
      '</div></div>';

    if (a.topics.length) {
      html += '<section class="block"><div class="block-head"><h2>المواضيع</h2><span class="count">' + a.topics.length + '</span></div><div class="list">';
      a.topics.forEach(function (t) {
        html += '<div class="card"><b dir="auto">' + esc(t.label) + '</b>' +
          (t.note ? '<p class="small mt-8" dir="auto">' + esc(t.note) + '</p>' : '') +
          '<div class="trait-src">' + t.messageIds.slice(0, 3).map(function (id) { return srcLink(f.id, id); }).join(' ') + '</div></div>';
      });
      html += '</div></section>';
    }

    if (a.questions.length) {
      html += '<section class="block"><div class="block-head"><h2>أسئلة مفتوحة</h2><span class="count">' + a.questions.filter(function (q) { return !q.answered; }).length + '</span></div><div class="list">';
      a.questions.forEach(function (q, i) {
        html += '<div class="card' + (q.answered ? ' is-done' : '') + '">' +
          '<div class="row" style="background:none;border:0;padding:0;cursor:default">' +
          '<div class="row-main"><div class="small" dir="auto" style="font-weight:600">' + esc(q.text) + '</div>' +
          '<div class="trait-src">' + srcLink(f.id, q.messageId) + '</div></div>' +
          '<button class="icon-btn" data-act="toggle-question" data-id="' + esc(f.id) + '" data-index="' + i + '" data-answered="' + (q.answered ? '1' : '0') + '" aria-label="' + (q.answered ? 'رجّعها مفتوحة' : 'علّمها اتجاوبت') + '">' +
          (q.answered ? '↺' : '✓') + '</button></div></div>';
      });
      html += '</div></section>';
    }

    if (a.plans.length) {
      html += '<section class="block"><div class="block-head"><h2>خطط ووعود</h2><span class="count">' + a.plans.length + '</span></div><div class="list">';
      a.plans.forEach(function (p) {
        html += '<div class="card"><div class="small" dir="auto" style="font-weight:600">' + esc(p.text) + '</div>' +
          (p.status ? '<div class="hint mt-8">' + esc(p.status) + '</div>' : '') +
          '<div class="trait-src">' + srcLink(f.id, p.messageId) + '</div></div>';
      });
      html += '</div></section>';
    }

    if (a.highlights.length) {
      html += '<section class="block"><div class="block-head"><h2>أبرز اللحظات</h2></div><div class="timeline">';
      a.highlights.forEach(function (h) {
        html += '<div class="tl-item"><span class="tl-dot"></span><div class="tl-body"><p class="small" dir="auto">' + esc(h.text) + '</p>' +
          '<div class="trait-src">' + srcLink(f.id, h.messageId) + '</div></div></div>';
      });
      html += '</div></section>';
    }

    html += '<div class="card mt-20"><p class="small muted">التحليل ده قراءة احتمالية مبنية على الرسائل اللي إنت أضفتها. مش تشخيص ولا حكم على أي حد، والاستنتاجات اللي ملهاش مصادر كفاية بتتعلّم هنا كـ«محدود».</p></div>';
    html += '<div class="stack mt-14">' +
      '<a class="btn btn-ghost btn-block" href="#/friend/' + esc(f.id) + '/style">أسلوب التواصل بينكم</a>' +
      '<a class="btn btn-ghost btn-block" href="#/friend/' + esc(f.id) + '/visual">العرض البصري</a></div>';
    return html;
  }

  /* ---------- ملف الأسلوب ---------- */

  function viewStyle() {
    var st = S.getStyle();
    var samples = S.styleSamples();
    var allOut = S.getState().messages.filter(function (m) { return m.dir === 'out'; }).length;
    var html = '<div id="ai-status"></div>';

    html += '<div class="card mt-8"><p class="small">ملف أسلوبك بيتبني من الرسائل <b>الصادرة منك إنت</b> بس. رسائل الصديق مش بتستخدم في تقليد أسلوبه.</p>' +
      '<p class="hint mt-8">رسائل صادرة: ' + allOut + ' · داخلة في التحليل: ' + samples.length + '</p></div>';

    if (!st) {
      html += '<div class="empty-card mt-14"><div class="empty-art">' + icon('edit') + '</div>' +
        '<h2>لسه مفيش ملف أسلوب</h2><p>لما يبقى عندك رسائل صادرة منك، التطبيق يقرأها ويطلع وصف لأسلوبك: رسمي ولا بسيط، طويل ولا قصير، دعابة، أسئلة.</p>' +
        (samples.length ? '<div class="empty-actions"><button class="btn btn-primary btn-block" data-act="build-style">ابنِ ملف أسلوبي</button></div>' : '<p class="small muted mt-14">ضيف رسائل صادرة الأول.</p>') +
        '</div>';
      return html;
    }

    html += '<div class="card mt-14"><div class="block-head"><h2>وصف أسلوبك</h2>' +
      '<span class="count">' + (st.disabled ? 'معطّل' : 'مفعّل') + '</span></div>' +
      '<p>' + esc(st.summary || '') + '</p>' +
      '<p class="hint mt-8">آخر تحديث ' + esc(relTime(st.generatedAt)) + ' · ' + (st.sampleCount || 0) + ' رسالة</p>' +
      '<div class="chips mt-14">' +
      '<button class="chip" data-act="build-style">حدّث</button>' +
      '<button class="chip" data-act="toggle-style" data-disabled="' + (st.disabled ? '0' : '1') + '">' + (st.disabled ? 'فعّل الملف' : 'عطّل الملف') + '</button>' +
      '<button class="chip" data-act="clear-style">امسح الملف</button>' +
      '</div></div>';

    if (st.traits && st.traits.length) {
      html += '<section class="block"><div class="block-head"><h2>خصائص</h2></div><div class="list">';
      st.traits.forEach(function (t) {
        html += '<div class="card"><b>' + esc(t.label) + '</b>' +
          (t.detail ? '<p class="small mt-8">' + esc(t.detail) + '</p>' : '') +
          '<div class="trait-src">' + (t.evidenceIds || []).slice(0, 3).map(function (id) { return srcLink('', id); }).join(' ') + '</div></div>';
      });
      html += '</div></section>';
    }

    var outMsgs = S.getState().messages.filter(function (m) { return m.dir === 'out'; });
    if (outMsgs.length) {
      var ex = {};
      (st.excluded || []).forEach(function (id) { ex[id] = true; });
      html += '<section class="block"><div class="block-head"><h2>أمثلة مستخدمة</h2><span class="count">' + outMsgs.length + '</span></div>' +
        '<p class="hint">شيل علامة أي رسالة عايز تستبعدها من تعلم الأسلوب.</p><div class="list mt-8">';
      outMsgs.slice().reverse().slice(0, 30).forEach(function (m) {
        var f = S.getFriend(m.friendId);
        html += '<label class="sample"><input type="checkbox" data-act="style-sample" data-id="' + esc(m.id) + '"' + (ex[m.id] ? '' : ' checked') + '>' +
          '<span class="sample-body"><span class="small" dir="auto">' + esc(m.text.slice(0, 120)) + '</span>' +
          '<span class="hint">' + esc((f ? f.name : '') + ' · ' + fmtDate(m.date)) + '</span></span></label>';
      });
      html += '</div></section>';
    }

    html += '<div class="card mt-20"><p class="small muted">الأسلوب وصف ظاهري للنص. مش تحليل نفسي، ومش بيتبعت لأي حد.</p></div>';
    return html;
  }

  /* ---------- مساعد الرد ---------- */

  function viewReply() {
    var q = currentQuery();
    var m = S.getMessage(q.m || '');
    if (!m) return notFoundHTML('الرسالة مش موجودة');
    var f = S.getFriend(m.friendId);
    var r = ui.reply || {};
    var style = S.getStyle();
    var tones = [['warm', 'ودود'], ['calm', 'هادئ'], ['playful', 'مرح'], ['short', 'مختصر']];

    var html = '<div class="card mt-8"><div class="block-head"><h2>الرسالة الواردة</h2>' +
      '<a class="link" href="#/friend/' + esc(m.friendId) + '/log?m=' + esc(m.id) + '">افتح في السجل</a></div>' +
      '<p class="small msg-quote" dir="auto">' + esc(m.text) + '</p>' +
      '<p class="hint mt-8">' + esc((f ? f.name : '') + ' · ' + fmtDate(m.date)) + '</p></div>';

    html += '<div class="card mt-14">' +
      '<div class="field"><span class="field-label">النبرة</span><div class="chips">' +
      tones.map(function (t) {
        return '<button class="chip" data-act="reply-tone" data-value="' + t[0] + '" aria-pressed="' + ((r.tone || 'warm') === t[0]) + '">' + t[1] + '</button>';
      }).join('') + '</div></div>' +
      '<div class="field mt-14"><label for="reply-length">الطول</label><select id="reply-length">' +
      '<option value="short"' + (r.length === 'short' ? ' selected' : '') + '>قصير</option>' +
      '<option value="medium"' + (!r.length || r.length === 'medium' ? ' selected' : '') + '>متوسط</option>' +
      '<option value="long"' + (r.length === 'long' ? ' selected' : '') + '>أطول</option>' +
      '</select></div>' +
      '<p class="hint mt-8">' + (style && !style.disabled ? 'هيستخدم ملف أسلوبك.' : 'مفيش ملف أسلوب مفعّل — هيستخدم أسلوب عام.') + '</p>' +
      '<div id="ai-status" class="mt-8"></div>' +
      '<div class="stack mt-14"><button class="btn btn-primary btn-block" data-act="suggest-reply" data-id="' + esc(m.id) + '">' +
      (r.text ? 'اقترح بديل' : 'اقترح ردًا') + '</button></div></div>';

    if (r.text) {
      html += '<div class="card mt-14"><div class="block-head"><h2>الرد المقترح</h2><span class="count">قابل للتعديل</span></div>' +
        '<textarea id="reply-text" rows="8" dir="auto">' + esc(r.text) + '</textarea>' +
        '<div class="chips mt-14">' +
        '<button class="chip" data-act="copy-reply">انسخ</button>' +
        '<button class="chip" data-act="suggest-reply" data-id="' + esc(m.id) + '">بديل</button>' +
        '<a class="chip" href="#/friend/' + esc(m.friendId) + '/log">رجوع للسجل</a>' +
        '</div>' +
        '<p class="hint mt-14">التطبيق مش بيبعت حاجة لـSlowly. راجع الرد وانسخه بنفسك.</p></div>';
    }
    return html;
  }

  /* ---------- أسلوب التواصل والديناميكية ---------- */

  function viewRelationship(f) {
    var rel = f.relationship;
    var st = S.friendStats(f.id);
    if (!rel) {
      return '<div class="empty-card mt-8"><div class="empty-art">' + icon('people') + '</div>' +
        '<h2>لسه مفيش قراءة للأسلوب</h2>' +
        '<p>هنقرأ الرسائل ونوصف أسلوب كل طرف والتفاعل بينكم، وكل ملاحظة مربوطة برسائلها، ومستوى الثقة بيتحدد بعدد الرسائل الداعمة.</p>' +
        '<div id="ai-status" class="mt-14"></div>' +
        (st.count >= 2 ? '<div class="empty-actions"><button class="btn btn-primary btn-block" data-act="analyze-relationship" data-id="' + esc(f.id) + '">حلّل أسلوب التواصل</button></div>'
          : '<p class="small muted mt-14">محتاج رسالتين على الأقل.</p>') + '</div>';
    }
    var html = '<div id="ai-status"></div>';
    html += '<p class="hint mt-8">آخر تحديث ' + esc(relTime(rel.generatedAt)) + ' · ' + (rel.messageCount || 0) + ' رسالة</p>';
    function section(title, list) {
      if (!list || !list.length) return '';
      var out = '<section class="block"><div class="block-head"><h2>' + title + '</h2></div><div class="list">';
      list.forEach(function (t) { out += traitCard(f.id, t, 'rel'); });
      return out + '</div></section>';
    }
    html += section('أسلوبك إنت', rel.me);
    html += section('أسلوب ' + esc(f.name), rel.them);
    html += section('التفاعل بينكم', rel.dynamics);
    html += '<div class="card mt-20"><p class="small muted">دي قراءة من الرسائل بس. علامة «قوي/متوسط/محدود» بتعتمد على عدد الرسائل الداعمة، ومفيش هنا أي تشخيص نفسي ولا حكم على أي حد.</p></div>';
    html += '<div class="chips mt-14">' +
      '<button class="chip" data-act="analyze-relationship" data-id="' + esc(f.id) + '">حدّث التحليل</button>' +
      '<a class="chip" href="#/friend/' + esc(f.id) + '/visual">العرض البصري</a></div>';
    return html;
  }

  /* ---------- العرض البصري ---------- */

  function viewVisual(f) {
    var a = f.analysis;
    var rel = f.relationship;
    var html = '';

    if (!a) {
      html += '<div class="empty-card mt-8"><h2>محتاج تحليل الأول</h2>' +
        '<p>الخط الزمني وخريطة المواضيع بيتبنوا من تحليل المحادثة.</p>' +
        '<div class="empty-actions"><a class="btn btn-primary btn-block" href="#/friend/' + esc(f.id) + '/insights">افتح التحليل</a></div></div>';
      return html;
    }

    html += '<section class="block"><div class="block-head"><h2>الخط الزمني</h2><span class="count">' + a.highlights.length + '</span></div>';
    if (a.highlights.length) {
      html += '<div class="timeline">';
      a.highlights.forEach(function (h) {
        var m = h.messageId ? S.getMessage(h.messageId) : null;
        html += '<div class="tl-item"><span class="tl-dot"></span><div class="tl-body">' +
          '<div class="tl-date">' + esc(m ? fmtDate(m.date) : '') + '</div>' +
          '<p class="small" dir="auto">' + esc(h.text) + '</p>' +
          (m ? '<a class="link small" href="#/friend/' + esc(f.id) + '/log?m=' + esc(m.id) + '">افتح الرسالة</a>' : '') +
          '</div></div>';
      });
      html += '</div>';
    } else {
      html += '<p class="small muted">مفيش لحظات مسجلة في التحليل.</p>';
    }
    html += '</section>';

    if (a.topics.length) {
      html += '<section class="block"><div class="block-head"><h2>خريطة المواضيع</h2></div>' + topicMapHTML(f.id, a.topics) + '</section>';
      html += '<section class="block"><div class="block-head"><h2>بطاقات المواضيع</h2></div><div class="list">';
      a.topics.forEach(function (t) {
        html += '<div class="card"><b dir="auto">' + esc(t.label) + '</b>' +
          (t.note ? '<p class="small mt-8" dir="auto">' + esc(t.note) + '</p>' : '') +
          '<div class="trait-src">' + t.messageIds.slice(0, 3).map(function (id) { return srcLink(f.id, id); }).join(' ') + '</div></div>';
      });
      html += '</div></section>';
    }

    html += '<section class="block"><div class="block-head"><h2>رسومات توضيحية</h2><span class="count">اختيارية</span></div>' +
      '<div class="card"><p class="small">لو فيه موضوع أو حيوان أو مكان موصوف في الرسائل وعايز رسمة توضيحية، اكتب الوصف هنا. الرسمة مولدة ومش صورة حقيقية.</p>' +
      '<div class="field mt-14"><label for="ill-prompt">الوصف</label><textarea id="ill-prompt" rows="3" placeholder="مثال: قطة بيضاء عليها بقع رمادية، قاعدة على شيلف خشب."></textarea></div>' +
      '<div class="field mt-14"><label for="ill-label">اسم يظهر فوق الرسمة (اختياري)</label><input id="ill-label" type="text" placeholder="زعتر"></div>' +
      '<div id="ai-status" class="mt-8"></div>' +
      '<button class="btn btn-soft btn-block mt-14" data-act="gen-illustration" data-id="' + esc(f.id) + '">ولّد رسمة توضيحية</button>' +
      '<p class="hint mt-8">الرسم بيستخدم مزود Gemini بموديل صور، وممكن ميكونش متاح على المفتاح المجاني.</p></div>';

    if (f.illustrations && f.illustrations.length) {
      html += '<div class="list mt-14">';
      f.illustrations.forEach(function (img) {
        html += '<div class="card"><div class="ill-wrap"><img src="' + esc(img.dataUrl) + '" alt="رسمة توضيحية مولدة">' +
          (img.label ? '<span class="ill-label">' + esc(img.label) + '</span>' : '') + '</div>' +
          '<p class="hint mt-8">رسمة توضيحية مولدة · ' + esc(img.prompt.slice(0, 90)) + '</p>' +
          '<div class="chips mt-8"><button class="chip" data-act="del-illustration" data-id="' + esc(f.id) + '" data-img="' + esc(img.id) + '">امسح الرسمة</button></div></div>';
      });
      html += '</div>';
    }
    html += '</section>';

    if (!rel) {
      html += '<a class="btn btn-ghost btn-block mt-14" href="#/friend/' + esc(f.id) + '/style">حلّل أسلوب التواصل</a>';
    }
    return html;
  }

  function topicMapHTML(friendId, topics) {
    var n = Math.min(topics.length, 8);
    var size = 320, cx = size / 2, cy = size / 2, radius = 108;
    var nodes = [];
    for (var i = 0; i < n; i++) {
      var ang = (Math.PI * 2 * i) / n - Math.PI / 2;
      nodes.push({
        t: topics[i],
        x: cx + radius * Math.cos(ang),
        y: cy + radius * Math.sin(ang)
      });
    }
    var edges = '';
    for (var a = 0; a < nodes.length; a++) {
      for (var b = a + 1; b < nodes.length; b++) {
        var shared = nodes[a].t.messageIds.some(function (id) { return nodes[b].t.messageIds.indexOf(id) >= 0; });
        if (shared) {
          edges += '<line x1="' + nodes[a].x.toFixed(1) + '" y1="' + nodes[a].y.toFixed(1) + '" x2="' + nodes[b].x.toFixed(1) + '" y2="' + nodes[b].y.toFixed(1) + '" stroke="var(--line-strong)" stroke-width="1.5"/>';
        }
      }
    }
    var circles = nodes.map(function (nd) {
      var w = Math.min(96, 14 + nd.t.label.length * 7);
      return '<g><circle cx="' + nd.x.toFixed(1) + '" cy="' + nd.y.toFixed(1) + '" r="' + (w / 2).toFixed(1) + '" fill="var(--green-soft)" stroke="var(--green)" stroke-width="1"/>' +
        '<text x="' + nd.x.toFixed(1) + '" y="' + (nd.y + 4).toFixed(1) + '" text-anchor="middle" font-size="10" fill="var(--ink)">' + esc(nd.t.label.slice(0, 14)) + '</text></g>';
    }).join('');
    return '<div class="card map-card"><svg viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="خريطة مواضيع المحادثة">' + edges + circles + '</svg>' +
      '<p class="hint center">الخطوط بين المواضيع معناها إنهم اتذكروا في نفس الرسالة.</p></div>';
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

    var ai = S.aiSettings();
    html += '<div class="set-group"><h2>الذكاء الاصطناعي</h2>' +
      '<div class="card">' +
      '<div class="field"><label for="ai-provider">المزود</label><select id="ai-provider">' +
      '<option value="gemini"' + (ai.provider === 'gemini' ? ' selected' : '') + '>Google Gemini (مفتاح مجاني من AI Studio)</option>' +
      '<option value="openai"' + (ai.provider === 'openai' ? ' selected' : '') + '>OpenAI-compatible (OpenRouter / Groq / غيرهم)</option>' +
      '</select></div>' +
      '<div class="field mt-14"><label for="ai-model">الموديل</label><input id="ai-model" type="text" value="' + esc(ai.model || '') + '" placeholder="gemini-3.5-flash"></div>' +
      (ai.provider === 'openai' ? '<div class="field mt-14"><label for="ai-base">عنوان الخدمة</label><input id="ai-base" type="url" value="' + esc(ai.baseUrl || '') + '" placeholder="https://openrouter.ai/api/v1"></div>' : '') +
      '<div class="field mt-14"><label for="ai-key">المفتاح</label><input id="ai-key" type="password" autocomplete="off" value="' + (ai.key ? '••••••••' : '') + '" placeholder="الصق المفتاح هنا"></div>' +
      '<label class="check mt-8"><input type="checkbox" id="ai-remember"' + (ai.remember !== false ? ' checked' : '') + '> احفظ المفتاح على الجهاز</label>' +
      '<div class="stack mt-14">' +
      '<button class="btn btn-soft btn-block" data-act="save-ai">احفظ إعدادات الذكاء الاصطناعي</button>' +
      '<button class="btn btn-ghost btn-block" data-act="test-ai">اختبر الاتصال</button>' +
      (ai.key ? '<button class="btn btn-ghost btn-block" data-act="clear-ai">امسح المفتاح</button>' : '') +
      '</div>' +
      '<div id="ai-status" class="mt-8"></div>' +
      '<p class="hint mt-14">المفتاح بيتحفظ في متصفحك بس، ومش بيطلع في نسخة البيانات ولا في الكود المنشور.</p>' +
      '<p class="hint">لما تضغط استخراج أو تحليل، النص (أو الصورة) بيتبعت لمزود الخدمة اللي اخترته. مفيش حاجة بتتبعت غير لما تضغط بنفسك.</p>' +
      '<p class="hint">التحليلات احتمالية ومبنية على الرسائل اللي إنت أضفتها بس.</p>' +
      '</div></div>';

    html += '<div class="set-group"><h2>أسلوبي</h2>' +
      '<button class="set-item" data-act="go-style">' + icon('edit') +
      '<div class="row-main"><div class="row-title">ملف أسلوبي</div>' +
      '<div class="row-sub">بيتبني من الرسائل الصادرة منك بس، وتقدر تعدله أو تعطله.</div></div>' +
      '<span class="chev">' + icon('chev') + '</span></button></div>';

    html += '<div class="set-group"><h2>الخصوصية</h2><div class="card legal">' +
      '<p><b>مفيش اتصال بـSlowly.</b> التطبيق مش بيسأل عن كلمة سر ولا رمز جلسة، ومش بيقرأ حسابك ولا بيبعت رسائل.</p>' +
      '<p><b>كل حاجة على جهازك.</b> البيانات متخزنة في المتصفح ده بس، ومش مرفوعة على أي سيرفر.</p>' +
      '<p><b>مفيش تشفير.</b> التخزين المحلي في المتصفح مش مشفّر. أي حد يفتح الجهاز ويستخدم المتصفح ده يقدر يشوف البيانات.</p>' +
      '<p><b>النسخة الاحتياطية مسؤوليتك.</b> لو مسحت بيانات المتصفح أو غيّرت الجهاز، البيانات تروح. نزّل نسخة من وقت للتاني.</p>' +
      '</div></div>';

    html += '<div class="set-group"><h2>عن التطبيق</h2><div class="card legal">' +
      '<p>«بين السطور»: ملفات الأصدقاء، إضافة الرسائل بالاتجاه والتاريخ، السجل والبحث، استخراج النص من الصور والملفات بمراجعة إلزامية، الملخصات والمواضيع والأسئلة والخطط، ملف أسلوبك، اقتراح الردود، تحليل أسلوب الطرفين، والعرض البصري.</p>' +
      '<p class="small muted">الإصدار 0.4 · المراحل ١ إلى ٤</p>' +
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
        '<div class="field"><label for="em-text">النص</label><textarea id="em-text" name="text" rows="8" dir="auto" required>' + esc(m.text) + '</textarea></div>' +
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
        '<div class="field"><textarea name="text" rows="4" dir="auto" required placeholder="مثال: قال إنه بدأ يتعلم التصوير.">' + esc(note ? note.text : '') + '</textarea></div>' +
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
        '<div dir="auto">' + esc(m.text.slice(0, 160)) + '</div>' +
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


  /* ---------- إجراءات المراحل ٢-٤ ---------- */

  function withAI(run) {
    var cfg = AI.config(S.aiSettings());
    if (!cfg.key) {
      openSheet({
        html: '<h2>محتاج مفتاح الذكاء الاصطناعي</h2>' +
          '<p class="sheet-desc">الاستخراج والملخصات بيشتغلوا بمفتاحك إنت. تقدر تجيب مفتاح مجاني من Google AI Studio وتحطه في الإعدادات.</p>' +
          '<div class="sheet-actions"><button class="btn btn-primary btn-block" data-act="go-settings">افتح الإعدادات</button>' +
          '<button class="btn btn-ghost btn-block" data-act="close-sheet">بعدين</button></div>'
      });
      return;
    }
    if (!cfg.consent) {
      openConsentSheet(cfg, function () { run(AI.config(S.aiSettings())); });
      return;
    }
    run(cfg);
  }

  function runAnalysis(friendId, scope) {
    var f = S.getFriend(friendId);
    if (!f) return;
    var all = S.messagesFor(friendId, { order: 'asc' });
    if (!all.length) { toast('مفيش رسائل لتحليلها', 'error'); return; }
    var msgs = scope === 'recent' ? all.slice(-10) : all.slice(-40);
    withAI(function (cfg) {
      setBusy(true, 'بحلّل ' + msgs.length + ' رسالة…');
      AI.analyzeConversation(cfg, f, msgs).then(function (res) {
        S.saveAnalysis(f.id, Object.assign({}, res, {
          generatedAt: new Date().toISOString(), model: cfg.model, scope: scope, messageCount: msgs.length
        }));
        setBusy(false);
        toast('خلص التحليل');
        render();
      }).catch(function (e) { setBusy(false); toast(e.message, 'error'); });
    });
  }

  function runRelationship(friendId) {
    var f = S.getFriend(friendId);
    if (!f) return;
    var msgs = S.messagesFor(friendId, { order: 'asc' });
    if (msgs.length < 2) { toast('محتاج رسالتين على الأقل', 'error'); return; }
    withAI(function (cfg) {
      setBusy(true, 'بقرأ أسلوب الطرفين…');
      AI.analyzeRelationship(cfg, f, msgs).then(function (res) {
        S.saveRelationship(f.id, Object.assign({}, res, {
          generatedAt: new Date().toISOString(), model: cfg.model, messageCount: msgs.length
        }));
        setBusy(false);
        toast('خلص التحليل');
        render();
      }).catch(function (e) { setBusy(false); toast(e.message, 'error'); });
    });
  }

  function runStyle() {
    var samples = S.styleSamples();
    if (samples.length < 1) { toast('مفيش رسائل صادرة منك', 'error'); return; }
    withAI(function (cfg) {
      setBusy(true, 'بقرأ أسلوبك من ' + samples.length + ' رسالة…');
      AI.analyzeStyle(cfg, samples.slice(-30)).then(function (res) {
        var prev = S.getStyle();
        S.saveStyle({
          summary: res.summary,
          traits: res.traits,
          generatedAt: new Date().toISOString(),
          model: cfg.model,
          sampleCount: samples.slice(-30).length,
          disabled: prev ? prev.disabled : false,
          excluded: prev ? prev.excluded : []
        });
        setBusy(false);
        toast('اتعمل ملف الأسلوب');
        render();
      }).catch(function (e) { setBusy(false); toast(e.message, 'error'); });
    });
  }

  function runMessageSummary(messageId) {
    var m = S.getMessage(messageId);
    if (!m) return;
    var f = S.getFriend(m.friendId);
    withAI(function (cfg) {
      setBusy(true, 'بلخّص الرسالة…');
      AI.summarizeMessage(cfg, m, f ? f.name : '').then(function (res) {
        S.saveMessageSummary(m.id, res.summary, cfg.model);
        setBusy(false);
        toast('اتعمل الملخص');
        render();
      }).catch(function (e) { setBusy(false); toast(e.message, 'error'); });
    });
  }

  function runReply(messageId) {
    var m = S.getMessage(messageId);
    if (!m) return;
    var f = S.getFriend(m.friendId);
    var ctx = S.messagesFor(m.friendId, { order: 'asc' }).filter(function (x) {
      return S.compareMessages(x, m) < 0;
    }).slice(-20).map(function (x) {
      return (x.dir === 'in' ? 'الصديق' : 'المستخدم') + ': ' + x.text.slice(0, 300);
    }).join('\n');
    ui.reply = ui.reply || {};
    withAI(function (cfg) {
      setBusy(true, 'بكتب الرد…');
      AI.suggestReply(cfg, {
        incoming: m.text,
        context: ctx,
        style: S.getStyle(),
        tone: ui.reply.tone || 'warm',
        length: ui.reply.length || 'medium'
      }).then(function (res) {
        ui.reply.text = res.reply;
        ui.reply.messageId = m.id;
        setBusy(false);
        render();
      }).catch(function (e) { setBusy(false); toast(e.message, 'error'); });
    });
  }

  function runIllustration(friendId) {
    var promptEl = document.getElementById('ill-prompt');
    var labelEl = document.getElementById('ill-label');
    var prompt = promptEl ? promptEl.value.trim() : '';
    var label = labelEl ? labelEl.value.trim() : '';
    if (!prompt) { toast('اكتب وصف الرسمة الأول', 'error'); return; }
    var f = S.getFriend(friendId);
    withAI(function (cfg) {
      setBusy(true, 'برسم… ده ممكن ياخد نص دقيقة');
      AI.generateIllustration(cfg, prompt, label).then(function (res) {
        S.addIllustration(friendId, {
          id: S.uid('img'), prompt: prompt, label: label, dataUrl: res.dataUrl, createdAt: new Date().toISOString()
        });
        setBusy(false);
        toast('اتعملت الرسمة');
        render();
      }).catch(function (e) { setBusy(false); toast(e.message, 'error'); });
    });
  }

  function readReplyText() {
    var el = document.getElementById('reply-text');
    return el ? el.value : (ui.reply ? ui.reply.text : '');
  }

  actions['go-settings'] = function () { closeSheet(); go('#/settings'); };
  actions['go-style'] = function () { go('#/style'); };
  actions['accept-consent'] = function () { var fn = pendingConfirm; if (fn) fn(); };

  actions['analyze'] = function (t) { runAnalysis(t.dataset.id, t.dataset.scope || 'all'); };
  actions['summarize-message'] = function (t) { runMessageSummary(t.dataset.id); };
  actions['clear-msg-summary'] = function (t) { S.clearMessageSummary(t.dataset.id); toast('اتمسح الملخص'); render(); };
  actions['analyze-relationship'] = function (t) { runRelationship(t.dataset.id); };
  actions['build-style'] = function () { runStyle(); };
  actions['suggest-reply'] = function (t) { runReply(t.dataset.id); };
  actions['gen-illustration'] = function (t) { runIllustration(t.dataset.id); };

  actions['reply-tone'] = function (t) {
    ui.reply = ui.reply || {};
    ui.reply.tone = t.dataset.value;
    render();
  };

  actions['copy-reply'] = function () {
    copyText(readReplyText()).then(function (ok) {
      toast(ok ? 'اتنسخ الرد' : 'النسخ مش متاح، حدد النص وانسخه بإيدك', ok ? '' : 'error');
    });
  };

  actions['toggle-style'] = function (t) {
    var st = S.getStyle();
    if (!st) return;
    S.saveStyle(Object.assign({}, st, { disabled: t.dataset.disabled === '1' }));
    toast(t.dataset.disabled === '1' ? 'الملف اتعطّل' : 'الملف اتفعّل');
    render();
  };

  actions['clear-style'] = function () {
    confirmSheet({
      title: 'امسح ملف الأسلوب؟', desc: 'هيتحذف الوصف والخصائص. الرسائل نفسها مش هتتأثر.',
      confirm: 'امسح', danger: true,
      onConfirm: function () { S.clearStyle(); closeSheet(); toast('اتمسح'); render(); }
    });
  };

  actions['clear-analysis'] = function (t) {
    var id = t.dataset.id;
    confirmSheet({
      title: 'امسح التحليل؟', desc: 'هيتحذف الملخص والمواضيع والأسئلة المربوطة بالصديق. الرسائل مش هتتأثر.',
      confirm: 'امسح', danger: true,
      onConfirm: function () { S.clearAnalysis(id); closeSheet(); toast('اتمسح التحليل'); render(); }
    });
  };

  actions['toggle-question'] = function (t) {
    S.setQuestionAnswered(t.dataset.id, Number(t.dataset.index), t.dataset.answered !== '1');
    render();
  };

  actions['edit-analysis-summary'] = function (t) {
    var f = S.getFriend(t.dataset.id);
    if (!f || !f.analysis) return;
    openSheet({
      html: '<h2>تعديل الملخص</h2><p class="sheet-desc">التعديل بيحل محل نص المزود.</p>' +
        '<form data-form="save-analysis-summary" data-id="' + esc(f.id) + '" class="form">' +
        '<div class="field"><textarea name="summary" rows="8" required>' + esc(f.analysis.summary || '') + '</textarea></div>' +
        '<div class="sheet-actions"><button class="btn btn-primary btn-block" type="submit">احفظ</button>' +
        '<button class="btn btn-ghost btn-block" type="button" data-act="close-sheet">إلغاء</button></div></form>'
    });
  };

  actions['discard-extraction'] = function () {
    ui.pending = null;
    go('#/add');
    ui.addMode = 'media';
    render();
  };

  actions['del-illustration'] = function (t) {
    S.removeIllustration(t.dataset.id, t.dataset.img);
    toast('اتمسحت الرسمة');
    render();
  };

  actions['save-ai'] = function () {
    var provider = (document.getElementById('ai-provider') || {}).value || 'gemini';
    var model = ((document.getElementById('ai-model') || {}).value || '').trim() || AI.defaults[provider];
    var baseUrl = ((document.getElementById('ai-base') || {}).value || '').trim();
    var keyEl = document.getElementById('ai-key');
    var keyVal = keyEl ? keyEl.value.trim() : '';
    var remember = !!(document.getElementById('ai-remember') || {}).checked;
    var current = S.aiSettings();
    if (keyVal && keyVal.indexOf('•') === 0) keyVal = current.key;
    S.setAISettings({ provider: provider, model: model, baseUrl: baseUrl, key: keyVal, remember: remember });
    toast(keyVal ? 'اتحفظت الإعدادات' : 'اتحفظت الإعدادات، بس مفيش مفتاح');
    render();
  };

  actions['clear-ai'] = function () {
    confirmSheet({
      title: 'امسح المفتاح؟', desc: 'هيتحذف من الجهاز. تقدر تحطه تاني في أي وقت.',
      confirm: 'امسح', danger: true,
      onConfirm: function () {
        S.setAISettings({ key: '', consent: false });
        closeSheet();
        toast('اتمسح المفتاح');
        render();
      }
    });
  };

  actions['test-ai'] = function () {
    var cfg = AI.config(S.aiSettings());
    if (!cfg.key) { toast('مفيش مفتاح محفوظ', 'error'); return; }
    setBusy(true, 'بختبر الاتصال…');
    AI.test(cfg).then(function (msg) {
      setBusy(false);
      toast(msg);
    }).catch(function (e) {
      setBusy(false);
      toast(e.message, 'error');
    });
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


  forms['save-extraction'] = function (form, data) {
    var p = ui.pending || {};
    var friendId = data.get('friendId');
    if (!friendId) throw new Error('اختر الصديق الأول.');
    var text = String(data.get('text') || '').trim();
    if (!text) throw new Error('النص فاضي.');
    var dup = S.findSimilar(friendId, data.get('dir'), text);
    if (dup && !form.dataset.force) { showDuplicate(dup); return; }
    var msg = S.addMessage({
      friendId: friendId,
      dir: data.get('dir'),
      date: data.get('date'),
      time: data.get('time'),
      text: text,
      source: p.source || 'image'
    });
    if (data.get('keepImage') && p.imageDataUrl) {
      var m = S.getMessage(msg.id);
      m.image = p.imageDataUrl;
    }
    ui.pending = null;
    ui.addMode = 'message';
    toast('اتحفظت الرسالة بعد المراجعة');
    go('#/friend/' + msg.friendId + '/log?m=' + msg.id);
    render();
  };

  forms['save-analysis-summary'] = function (form, data) {
    var f = S.getFriend(form.dataset.id);
    if (!f || !f.analysis) return;
    S.saveAnalysis(f.id, Object.assign({}, f.analysis, { summary: String(data.get('summary') || ''), edited: true }));
    closeSheet();
    toast('اتحفظ الملخص');
    render();
  };

  function showDuplicate(dup) {
    var box = document.getElementById('dup-warning');
    if (!box) return;
    var dirNote = dup.otherDirection
      ? 'نفس النص موجود مسجّل باتجاه تاني (' + (dup.message.dir === 'in' ? 'واردة' : 'صادرة') + ') بتاريخ ' + esc(fmtDate(dup.message.date)) + '.'
      : 'في رسالة ' + (dup.message.dir === 'in' ? 'واردة' : 'صادرة') + ' بنفس المعنى بتاريخ ' + esc(fmtDate(dup.message.date)) + '.';
    box.innerHTML = '<div class="warn-card"><b>الرسالة دي ممكن تكون مضافة قبل كده</b>' +
      dirNote +
      '<div class="quote" dir="auto">' + esc(dup.message.text.slice(0, 220)) + '</div>' +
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
    if (t.id === 'media-file' && t.files && t.files[0]) {
      var file = t.files[0];
      t.value = '';
      handleMediaFile(file);
      return;
    }
    if (t.dataset && t.dataset.act === 'style-sample') {
      S.toggleStyleSample(t.dataset.id, !t.checked);
      var stt = S.getStyle();
      if (stt) toast('اتحددت أمثلة الأسلوب (' + S.styleSamples().length + ' داخلة)');
      return;
    }
    if (t.id === 'reply-length') {
      ui.reply = ui.reply || {};
      ui.reply.length = t.value;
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
      navigator.serviceWorker.register('sw.js?v=10').catch(function () { /* يشتغل بدون أوفلاين */ });
    });
  }
})();
