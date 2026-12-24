/* بين السطور — طبقة الذكاء الاصطناعي.
   المفتاح بييجي من إعدادات المستخدم على جهازه، ومش موجود في الكود.
   كل الطلبات بتروح لمزود الخدمة اللي المستخدم اختاره، وبس لما يضغط هو. */
(function (root) {
  'use strict';

  var TIMEOUT = 90000;

  var DEFAULT_MODELS = {
    gemini: 'gemini-3.5-flash-lite',
    openai: 'gpt-4o-mini'
  };

  function err(msg) { var e = new Error(msg); return e; }

  function fetchJSON(url, opts, ms) {
    return new Promise(function (resolve, reject) {
      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms || TIMEOUT);
      var o = {};
      Object.keys(opts || {}).forEach(function (k) { o[k] = opts[k]; });
      if (ctrl) o.signal = ctrl.signal;
      fetch(url, o).then(function (res) {
        if ((res.status === 429 || res.status >= 500) && !opts.__retried) {
          clearTimeout(timer);
          return new Promise(function (r) { setTimeout(r, 1800); })
            .then(function () {
              var o2 = {}; Object.keys(o).forEach(function (k) { o2[k] = o[k]; });
              o2.__retried = true;
              return fetchJSON(url, o2, ms);
            })
            .then(resolve, reject);
        }
        return res.text().then(function (txt) {
          clearTimeout(timer);
          var data = null;
          try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
          if (!res.ok) {
            var msg = data && data.error && (data.error.message || data.error.status);
            if (res.status === 401 || res.status === 403) msg = 'المفتاح مرفوض أو مش مسموح له بالخدمة.';
            else if (res.status === 429) msg = 'خلصت الحصة المجانية أو في حد أقصى للطلبات دلوقتي. جرّب بعد شوية.';
            else if (res.status === 404) msg = 'الموديل ده مش متاح على مفتاحك أو اتقفل. جرّب موديل تاني من الإعدادات.';
            else if (res.status >= 500) msg = 'المزود مشغول دلوقتي. جرّب تاني بعد شوية.';
            reject(err(msg || ('فشل الاتصال بالمزود (' + res.status + ')')));
            return;
          }
          resolve(data);
        });
      }).catch(function (e) {
        clearTimeout(timer);
        if (e && e.name === 'AbortError') reject(err('الطلب خد وقت أطول من المسموح. جرّب تاني.'));
        else reject(err('مش قادر أوصل لمزود الذكاء الاصطناعي. اتأكد من الإنترنت ومن إن المفتاح شغال.'));
      });
    });
  }

  function parseJSON(text) {
    if (!text) throw err('رد فاضي من المزود.');
    var t = String(text).trim();
    t = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
    var s = t.indexOf('{'), e = t.lastIndexOf('}');
    if (s >= 0 && e > s) t = t.slice(s, e + 1);
    try { return JSON.parse(t); }
    catch (x) { throw err('رد المزود مش JSON مفهوم. جرّب تاني.'); }
  }

  function config(settingsAI) {
    var ai = settingsAI || {};
    var provider = ai.provider === 'openai' ? 'openai' : 'gemini';
    return {
      provider: provider,
      model: String(ai.model || DEFAULT_MODELS[provider] || '').trim(),
      key: String(ai.key || '').trim(),
      baseUrl: String(ai.baseUrl || '').trim(),
      consent: !!ai.consent
    };
  }

  function geminiCall(cfg, parts, opts) {
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(cfg.model) + ':generateContent?key=' + encodeURIComponent(cfg.key);
    var body = {
      contents: [{ role: 'user', parts: parts }],
      generationConfig: {
        temperature: (opts && opts.temperature != null) ? opts.temperature : 0.25,
        maxOutputTokens: (opts && opts.maxTokens) || 4096,
        responseMimeType: 'application/json'
      }
    };
    return fetchJSON(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }, opts && opts.timeout).then(function (data) {
      var cand = data && data.candidates && data.candidates[0];
      var out = cand && cand.content && cand.content.parts
        ? cand.content.parts.map(function (p) { return p.text || ''; }).join('')
        : '';
      if (!out) {
        var reason = data && data.promptFeedback && data.promptFeedback.blockReason;
        throw err(reason ? 'المزود رفض الطلب (' + reason + ').' : 'رد فاضي من المزود.');
      }
      return out;
    });
  }

  function openaiCall(cfg, messages, opts) {
    var base = (cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    var body = {
      model: cfg.model,
      messages: messages,
      temperature: (opts && opts.temperature != null) ? opts.temperature : 0.25,
      max_tokens: (opts && opts.maxTokens) || 2048,
      response_format: { type: 'json_object' }
    };
    return fetchJSON(base + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + cfg.key
      },
      body: JSON.stringify(body)
    }, opts && opts.timeout).then(function (data) {
      var out = data && data.choices && data.choices[0] && data.choices[0].message
        ? data.choices[0].message.content : '';
      if (!out) throw err('رد فاضي من المزود.');
      return out;
    });
  }

  /* رسالة واحدة: نص + صورة اختيارية */
  function ask(cfg, prompt, image, opts) {
    if (!cfg.key) throw err('مفيش مفتاح محفوظ. ضيفه من الإعدادات.');
    if (cfg.provider === 'gemini') {
      var parts = [{ text: prompt }];
      if (image) parts.push({ inline_data: { mime_type: image.mime, data: image.data } });
      return geminiCall(cfg, parts, opts);
    }
    var content = [{ type: 'text', text: prompt }];
    if (image) content.push({ type: 'image_url', image_url: { url: 'data:' + image.mime + ';base64,' + image.data } });
    return openaiCall(cfg, [{ role: 'user', content: content }], opts);
  }

  var EXTRACT_PROMPT =
    'أنت تستخرج نص رسالة من صورة (لقطة شاشة أو صفحة) لمراسلات بين شخصين.\n' +
    'أعد JSON فقط بالمفاتيح دي:\n' +
    '{"text": "النص الحرفي", "date": "YYYY-MM-DD أو null", "direction": "in" أو "out" أو null, "topics": ["..."], "confidence": 0.0-1.0, "notes": "ملاحظة قصيرة"}\n' +
    'قواعد صارمة:\n' +
    '- text: النص الحرفي للرسالة زي ما هو، من غير تصحيح ولا إضافة ولا تلخيص. لو فيه أكثر من رسالة في الصورة، انسخ أطول/أهم رسالة فقط.\n' +
    '- date: لو فيه تاريخ ظاهر في الصورة، حوّله لـYYYY-MM-DD. لو مش ظاهر بوضوح سيب null. ممنوع تخمين التاريخ.\n' +
    '- direction: "in" لو الرسالة واردة من الطرف التاني، "out" لو مكتوبة من صاحب الجهاز. لو مش واضح سيب null.\n' +
    '- topics: كلمات قصيرة للمواضيع المذكورة فعلًا.\n' +
    '- confidence: ثقتك في استخراج النص من 0 لـ1.\n' +
    '- ممنوع تخترع أي محتوى مش ظاهر في الصورة.';

  function validDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var p = s.split('-').map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return (d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2]) ? s : null;
  }

  function normalizeExtraction(obj) {
    obj = obj || {};
    var dir = obj.direction === 'in' || obj.direction === 'out' ? obj.direction : null;
    var date = validDate(obj.date);
    var conf = Number(obj.confidence);
    return {
      text: String(obj.text || '').trim(),
      date: date,
      direction: dir,
      topics: (Array.isArray(obj.topics) ? obj.topics : []).map(function (t) { return String(t).slice(0, 60); }).slice(0, 8),
      confidence: isNaN(conf) ? null : Math.max(0, Math.min(1, conf)),
      notes: String(obj.notes || '').slice(0, 300)
    };
  }

  function extractImage(cfg, dataUrl) {
    var m = /^data:([^;]+);base64,(.*)$/.exec(dataUrl || '');
    if (!m) return Promise.reject(err('الصورة مش مقروءة.'));
    return ask(cfg, EXTRACT_PROMPT, { mime: m[1], data: m[2] }, { maxTokens: 5000 })
      .then(function (txt) { return normalizeExtraction(parseJSON(txt)); });
  }

  function extractPdf(cfg, dataUrl) {
    if (cfg.provider !== 'gemini') {
      return Promise.reject(err('قراءة PDF محتاجة مزود Gemini. غيّر المزود من الإعدادات أو الصق النص يدويًا.'));
    }
    var m = /^data:([^;]+);base64,(.*)$/.exec(dataUrl || '');
    if (!m) return Promise.reject(err('الملف مش مقروء.'));
    return ask(cfg, EXTRACT_PROMPT, { mime: 'application/pdf', data: m[2] }, { maxTokens: 8000, timeout: 120000 })
      .then(function (txt) { return normalizeExtraction(parseJSON(txt)); });
  }

  function summarizeMessage(cfg, msg, friendName) {
    var prompt = 'لخّص الرسالة دي في جملة أو جملتين بالعربي، من غير تأويل ولا إضافة معلومات مش موجودة.\n' +
      'المرسل: ' + (msg.dir === 'in' ? 'الصديق' : 'المستخدم') + (friendName ? ' (' + friendName + ')' : '') + '\n' +
      'التاريخ: ' + msg.date + '\n' +
      'النص:\n"""\n' + msg.text.slice(0, 6000) + '\n"""\n' +
      'أعد JSON فقط: {"summary": "..."}';
    return ask(cfg, prompt, null, { maxTokens: 2000 }).then(function (txt) {
      var obj = parseJSON(txt);
      var s = String(obj.summary || '').trim();
      if (!s) throw err('الملخص رجع فاضي. جرّب تاني.');
      return { summary: s };
    });
  }

  function analyzeConversation(cfg, friend, messages) {
    var lines = messages.map(function (m, i) {
      return '[' + (i + 1) + '] id=' + m.id + ' | ' + (m.dir === 'in' ? 'من الصديق' : 'من المستخدم') + ' | ' + m.date +
        '\n' + m.text.slice(0, 2500);
    }).join('\n\n');

    var prompt =
      'أنت تحلل محادثة مراسلات بطيئة بين المستخدم وصديق اسمه ' + (friend.name || 'صديق') + '.\n' +
      'المطلوب JSON فقط بالشكل:\n' +
      '{"summary":"ملخص 4-6 جمل بالعربي","topics":[{"label":"...","messageIds":["id"],"note":"..."}],' +
      '"questions":[{"text":"...","messageId":"id","answered":false}],' +
      '"plans":[{"text":"...","messageId":"id","status":"مذكور"}],' +
      '"highlights":[{"text":"...","messageId":"id"}]}\n' +
      'قواعد:\n' +
      '- استخدم بس معرفات الرسائل الموجودة في النص (id=...). ممنوع تخترع معرف.\n' +
      '- summary: يعتمد على الرسائل فقط. مفيش تفسير نفسي، مفيش تشخيص، مفيش حكم على شخصية أي طرف، ومفيش ادعاء معرفة نوايا أو مشاعر خفية.\n' +
      '- topics: 3-8 مواضيع متكررة أو مهمة، كل واحد مربوط برسالة أو أكتر.\n' +
      '- questions: أسئلة طرحها طرف ولسه مفيش رد واضح عليها.\n' +
      '- plans: خطط أو وعود أو مواعيد اتذكرت، وحدد إن كانت اتنفذت لو الرسائل بتقول كده.\n' +
      '- highlights: 3-8 لحظات مهمة بترتيب زمني.\n' +
      '- كل حاجة بالعربي، مختصرة وواضحة.\n\n' +
      'الرسائل (' + messages.length + '):\n' + lines;

    return ask(cfg, prompt, null, { maxTokens: 8000, timeout: 120000 }).then(function (txt) {
      var obj = parseJSON(txt);
      var valid = {};
      messages.forEach(function (m) { valid[m.id] = true; });
      function pick(id) { return id && valid[String(id)] ? String(id) : null; }
      return {
        summary: String(obj.summary || '').slice(0, 8000),
        topics: (Array.isArray(obj.topics) ? obj.topics : []).map(function (t) {
          return { label: String((t && t.label) || '').slice(0, 80), note: String((t && t.note) || '').slice(0, 300), messageIds: (Array.isArray(t && t.messageIds) ? t.messageIds : []).map(pick).filter(Boolean).slice(0, 12) };
        }).filter(function (t) { return t.label; }).slice(0, 10),
        questions: (Array.isArray(obj.questions) ? obj.questions : []).map(function (q) {
          return { text: String((q && q.text) || '').slice(0, 300), messageId: pick(q && q.messageId), answered: !!(q && q.answered) };
        }).filter(function (q) { return q.text; }).slice(0, 12),
        plans: (Array.isArray(obj.plans) ? obj.plans : []).map(function (p) {
          return { text: String((p && p.text) || '').slice(0, 300), messageId: pick(p && p.messageId), status: String((p && p.status) || '').slice(0, 40) };
        }).filter(function (p) { return p.text; }).slice(0, 12),
        highlights: (Array.isArray(obj.highlights) ? obj.highlights : []).map(function (h) {
          return { text: String((h && h.text) || '').slice(0, 300), messageId: pick(h && h.messageId) };
        }).filter(function (h) { return h.text; }).slice(0, 10)
      };
    });
  }

  function test(cfg) {
    return ask(cfg, 'أعد JSON فقط: {"ok": true, "note": "تم الاتصال"}', null, { maxTokens: 600, temperature: 0 })
      .then(function (txt) {
        var obj = parseJSON(txt);
        return obj && obj.ok ? 'الاتصال شغال والمفتاح مقبول.' : 'الاتصال شغال.';
      });
  }

  function traitList(obj, key, valid) {
    var arr = Array.isArray(obj && obj[key]) ? obj[key] : [];
    return arr.slice(0, 10).map(function (t) {
      if (!t || !t.label) return null;
      return {
        label: String(t.label).slice(0, 120),
        detail: String(t.detail || '').slice(0, 400),
        evidenceIds: (Array.isArray(t.evidenceIds) ? t.evidenceIds : []).map(function (id) {
          id = String(id);
          return valid[id] ? id : null;
        }).filter(Boolean).slice(0, 8),
        confidence: t.confidence === 'high' || t.confidence === 'low' ? t.confidence : 'medium'
      };
    }).filter(Boolean);
  }

  function analyzeStyle(cfg, samples) {
    var lines = samples.map(function (m) {
      return 'id=' + m.id + ' | ' + m.date + '\n' + m.text.slice(0, 1200);
    }).join('\n\n');
    var prompt =
      'أنت تحلل أسلوب كتابة المستخدم من رسائله الصادرة هو فقط (مش رسائل الطرف التاني).\n' +
      'المطلوب JSON فقط:\n{"summary":"وصف 3-5 جمل لأسلوبه","traits":[{"label":"...","detail":"...","evidenceIds":["id"]}]}\n' +
      'قواعد:\n' +
      '- traits: من 4 لـ8 خصائص زي: درجة الرسمية، طول الردود، طريقة التحية والختام، مستوى الدعابة، استخدام الأسئلة، الإيموجي، الاعترافات الشخصية، الميل للتفاصيل.\n' +
      '- كل خاصية لازم تكون مربوطة برسالة أو أكتر من الرسائل المعطاة (استخدم الـid زي ما هو).\n' +
      '- اوصف الأسلوب الظاهر في النص فقط. مفيش تفسير نفسي ولا أحكام على الشخصية.\n\n' +
      'الرسائل الصادرة (' + samples.length + '):\n' + lines;
    return ask(cfg, prompt, null, { maxTokens: 5000, timeout: 120000 }).then(function (txt) {
      var obj = parseJSON(txt);
      var valid = {};
      samples.forEach(function (m) { valid[m.id] = true; });
      return {
        summary: String(obj.summary || '').slice(0, 4000),
        traits: traitList(obj, 'traits', valid).map(function (t) { delete t.confidence; return t; })
      };
    });
  }

  function analyzeRelationship(cfg, friend, messages) {
    var lines = messages.map(function (m) {
      return 'id=' + m.id + ' | ' + (m.dir === 'in' ? 'الصديق' : 'المستخدم') + ' | ' + m.date + '\n' + m.text.slice(0, 1500);
    }).join('\n\n');
    var prompt =
      'أنت تقرأ أسلوب التواصل بين المستخدم وصديقه ' + (friend.name || '') + ' من الرسائل دي بس.\n' +
      'المطلوب JSON فقط:\n{"me":[{"label":"...","detail":"...","evidenceIds":["id"],"confidence":"high|medium|low"}],' +
      '"them":[{"label":"...","detail":"...","evidenceIds":["id"],"confidence":"high|medium|low"}],' +
      '"dynamics":[{"label":"...","detail":"...","evidenceIds":["id"],"confidence":"high|medium|low"}]}\n' +
      'قواعد:\n' +
      '- me: أسلوب المستخدم. them: أسلوب الصديق. dynamics: التفاعل بينهم (مين بيبدأ المواضيع، تبادل الأسئلة، الطول، الدعابة، تطور النمط مع الوقت لو الرسائل بتسمح).\n' +
      '- من 3 لـ6 عناصر في كل قسم. كل عنصر مربوط برسائل مصدرها موجود في القائمة.\n' +
      '- confidence: high لو فيه 3 رسائل داعمة أو أكتر، medium لو 2، low لو 1 أو لو البيانات قليلة.\n' +
      '- ممنوع أي تشخيص نفسي، وممنوع الجزم بنوايا أو مشاعر خفية، وممنوع أحكام قاطعة على شخصية أي طرف.\n' +
      '- كل حاجة بالعربي ومختصرة.\n\n' +
      'الرسائل (' + messages.length + '):\n' + lines;
    return ask(cfg, prompt, null, { maxTokens: 8000, timeout: 120000 }).then(function (txt) {
      var obj = parseJSON(txt);
      var valid = {};
      messages.forEach(function (m) { valid[m.id] = true; });
      return {
        me: traitList(obj, 'me', valid),
        them: traitList(obj, 'them', valid),
        dynamics: traitList(obj, 'dynamics', valid)
      };
    });
  }

  var TONES = {
    warm: 'ودود ودافئ من غير مبالغة',
    calm: 'هادئ ومتوازن',
    playful: 'مرح وخفيف',
    short: 'مختصر جدًا'
  };

  function suggestReply(cfg, opts) {
    var tone = TONES[opts.tone] || TONES.warm;
    var length = opts.length === 'short' ? 'قصير (سطرين بالكتير)' : opts.length === 'long' ? 'أطول قليلًا (٤-٦ أسطر)' : 'متوسط (٢-٤ أسطر)';
    var style = '';
    if (opts.style && !opts.style.disabled) {
      style = '\nأسلوب المستخدم (اتبني عليه):\n' + (opts.style.summary || '') + '\n' +
        (opts.style.traits || []).map(function (t) { return '- ' + t.label + ': ' + t.detail; }).join('\n');
    }
    var prompt =
      'اكتب رد على رسالة وصلت للمستخدم في مراسلات بطيئة مع صديق.\n' +
      'الرسالة الواردة:\n"""\n' + String(opts.incoming).slice(0, 4000) + '\n"""\n' +
      (opts.context ? '\nآخر رسائل قبلها (للسياق):\n' + opts.context + '\n' : '') +
      style +
      '\nالمطلوب: رد ' + length + '، نبرته ' + tone + '، بالعربي (أو بنفس لغة الرسالة لو كانت إنجليزي).\n' +
      'قواعد صارمة: ممنوع تخترع تفاصيل أو أحداث أو وعود مش موجودة في السياق. لو الرد محتاج معلومة مش موجودة، اسأل سؤال بدل ما تخترع. متوعدش بحاجة مش مذكورة.\n' +
      'أعد JSON فقط: {"reply":"..."}';
    return ask(cfg, prompt, null, { maxTokens: 2000 }).then(function (txt) {
      var obj = parseJSON(txt);
      var r = String(obj.reply || '').trim();
      if (!r) throw err('الرد رجع فاضي. جرّب تاني.');
      return { reply: r };
    });
  }

  var IMAGE_MODELS = ['gemini-3.1-flash-image', 'gemini-3-pro-image', 'gemini-2.5-flash-image'];

  function generateIllustration(cfg, prompt, label, attempt) {
    if (!cfg.key) return Promise.reject(err('مفيش مفتاح محفوظ.'));
    attempt = attempt || 0;
    var model = cfg.imageModel || IMAGE_MODELS[attempt] || IMAGE_MODELS[IMAGE_MODELS.length - 1];
    var full = 'رسم توضيحي بسيط بألوان دافئة، بأسلوب رسم يدوي هادئ، من غير أي كتابة أو حروف داخل الصورة. الموضوع: ' + prompt;
    if (cfg.provider === 'gemini') {
      var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(cfg.key);
      var body = {
        contents: [{ role: 'user', parts: [{ text: full }] }],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }
      };
      return fetchJSON(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 120000)
        .then(function (data) {
          var cand = data && data.candidates && data.candidates[0];
          var parts = (cand && cand.content && cand.content.parts) || [];
          for (var i = 0; i < parts.length; i++) {
            var inline = parts[i].inlineData || parts[i].inline_data;
            if (inline && inline.data) {
              return { dataUrl: 'data:' + (inline.mimeType || inline.mime_type || 'image/png') + ';base64,' + inline.data, label: label || '' };
            }
          }
          throw err('الموديل رد من غير صورة. يمكن الموديل ده مش متاح على مفتاحك.');
        }).catch(function (e) {
          if (!cfg.imageModel && attempt < IMAGE_MODELS.length - 1 && /متاح|404|not found|not available/i.test(e.message || '')) {
            return generateIllustration(cfg, prompt, label, attempt + 1);
          }
          throw e;
        });
    }
    return Promise.reject(err('توليد الرسومات محتاج مزود Gemini بموديل صور.'));
  }

  root.AI = {
    config: config,
    extractImage: extractImage,
    extractPdf: extractPdf,
    summarizeMessage: summarizeMessage,
    analyzeConversation: analyzeConversation,
    analyzeStyle: analyzeStyle,
    analyzeRelationship: analyzeRelationship,
    suggestReply: suggestReply,
    generateIllustration: generateIllustration,
    tones: TONES,
    test: test,
    defaults: DEFAULT_MODELS
  };
})(typeof window !== 'undefined' ? window : globalThis);
