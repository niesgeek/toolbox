/* Daily box (part 2): bloodtype, kinship, names, meeting, lunar, weeknum,
   duration, moonphase, suncalc, tzlist, alarm, groupgen. Own implementation. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};
  var B = window.BOX_TOOLS;

  /* ---------- shared helpers ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return (d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3]) ? d : null;
  }
  function fmtDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  var WEEK_CN = ['日', '一', '二', '三', '四', '五', '六'];
  function rnd() { var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; }
  function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function pct(x) { return (Math.round(x * 1000) / 10).toString().replace(/\.0$/, '') + '%'; }
  function pane(T, label, children) {
    return T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: label })].concat(children));
  }
  function toolbar(T, items) { return T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, items)]); }

  /* timezone helpers (Intl based) */
  function tzParts(tz, date) {
    var p = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'short'
    }).formatToParts(date), o = {};
    p.forEach(function (x) { o[x.type] = x.value; });
    return o;
  }
  function tzOffsetMin(tz, date) {
    var p = tzParts(tz, date);
    var asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    return Math.round((asUTC - Math.floor(date.getTime() / 1000) * 1000) / 60000);
  }
  function fmtOffset(min) {
    var s = min < 0 ? '-' : '+', a = Math.abs(min);
    return 'UTC' + s + pad(Math.floor(a / 60)) + ':' + pad(a % 60);
  }
  var CITIES = [
    ['北京', 'Asia/Shanghai'], ['上海', 'Asia/Shanghai'], ['香港', 'Asia/Hong_Kong'],
    ['台北', 'Asia/Taipei'], ['新加坡', 'Asia/Singapore'], ['东京', 'Asia/Tokyo'],
    ['首尔', 'Asia/Seoul'], ['曼谷', 'Asia/Bangkok'], ['新德里', 'Asia/Kolkata'],
    ['迪拜', 'Asia/Dubai'], ['莫斯科', 'Europe/Moscow'], ['柏林', 'Europe/Berlin'],
    ['巴黎', 'Europe/Paris'], ['伦敦', 'Europe/London'], ['纽约', 'America/New_York'],
    ['芝加哥', 'America/Chicago'], ['丹佛', 'America/Denver'], ['洛杉矶', 'America/Los_Angeles'],
    ['多伦多', 'America/Toronto'], ['圣保罗', 'America/Sao_Paulo'], ['悉尼', 'Australia/Sydney'],
    ['奥克兰', 'Pacific/Auckland']
  ];

  /* ================= 血型遗传 ================= */
  B['bloodtype'] = function (root, T) {
    var types = ['A', 'B', 'AB', 'O'];
    var dad = T.select(types, 'A'), mom = T.select(types, 'B');
    var dadRh = T.select([['+', 'Rh 阳性 (+)'], ['-', 'Rh 阴性 (−)']], '+');
    var momRh = T.select([['+', 'Rh 阳性 (+)'], ['-', 'Rh 阴性 (−)']], '+');
    var out = T.h('div', { class: 'stack' });
    var copyText = '';

    // allele pass probabilities assuming AA/AO (resp. BB/BO) equally likely
    function alleles(t) {
      if (t === 'A') return { A: 0.75, O: 0.25 };
      if (t === 'B') return { B: 0.75, O: 0.25 };
      if (t === 'AB') return { A: 0.5, B: 0.5 };
      return { O: 1 };
    }
    function childType(a, b) {
      var s = [a, b].sort().join('');
      return s === 'AA' || s === 'AO' ? 'A' : s === 'BB' || s === 'BO' ? 'B' : s === 'AB' ? 'AB' : 'O';
    }
    function run() {
      var pa = alleles(dad.value), pb = alleles(mom.value), prob = { A: 0, B: 0, AB: 0, O: 0 };
      Object.keys(pa).forEach(function (a) {
        Object.keys(pb).forEach(function (b) { prob[childType(a, b)] += pa[a] * pb[b]; });
      });
      // Rh: '+' may be DD or Dd (assume equally likely -> pass d with p=0.25), '-' is dd
      var dDad = dadRh.value === '-' ? 1 : 0.25, dMom = momRh.value === '-' ? 1 : 0.25;
      var rhNeg = dDad * dMom, rhPos = 1 - rhNeg;
      var rows = types.map(function (t) {
        return [t + ' 型', prob[t] > 0 ? pct(prob[t]) : '不可能',
          prob[t] > 0 ? '其中 Rh+ ' + pct(prob[t] * rhPos) + '，Rh− ' + pct(prob[t] * rhNeg) : '—'];
      });
      var possible = types.filter(function (t) { return prob[t] > 0; });
      var note = '';
      if (momRh.value === '-' && dadRh.value === '+')
        note = '注意：母亲 Rh 阴性、父亲 Rh 阳性时，若胎儿为 Rh 阳性，孕期需关注 Rh 血型不合（溶血）风险，请遵医嘱做抗体筛查，必要时注射抗 D 免疫球蛋白。';
      copyText = '父亲 ' + dad.value + ' 型 Rh' + dadRh.value + '，母亲 ' + mom.value + ' 型 Rh' + momRh.value +
        '\n孩子可能血型：' + possible.map(function (t) { return t + ' 型 ' + pct(prob[t]); }).join('，') +
        '\nRh 阳性 ' + pct(rhPos) + '，Rh 阴性 ' + pct(rhNeg);
      out.innerHTML = '';
      out.appendChild(T.statGrid(possible.map(function (t) { return [t + ' 型 ' + pct(prob[t]), '孩子 ABO 血型概率']; })
        .concat([[pct(rhPos), 'Rh 阳性概率'], [pct(rhNeg), 'Rh 阴性概率']])));
      var tb = T.h('tbody');
      rows.forEach(function (r) {
        tb.appendChild(T.h('tr', {}, [T.h('th', { text: r[0] }), T.h('td', { text: r[1] }), T.h('td', { text: r[2] })]));
      });
      out.appendChild(T.h('table', { class: 'kv' }, tb));
      if (note) out.appendChild(T.h('div', { class: 'error', text: note }));
      out.appendChild(T.h('p', { class: 'hint', text: '概率按简化模型估算：A 型按 AA/AO 各半、B 型按 BB/BO 各半、Rh 阳性按 DD/Dd 各半。实际概率取决于父母真实基因型；极少数孟买型、顺式 AB 等特殊血型不在此模型内。结果仅供参考，不能替代医学检测。' }));
    }
    T.onInput([dad, mom, dadRh, momRh], run);
    root.appendChild(toolbar(T, [T.copyBtn(function () { return copyText; })]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '父亲血型', [T.field('ABO 血型', dad), T.field('Rh 血型', dadRh)]),
      pane(T, '母亲血型', [T.field('ABO 血型', mom), T.field('Rh 血型', momRh)])
    ]));
    root.appendChild(out);
    run();
  };

  /* ================= 亲戚称呼 ================= */
  B['kinship'] = function (root, T) {
    var REL = {
      f: '爸爸', m: '妈妈', EB: '哥哥', YB: '弟弟', ES: '姐姐', YS: '妹妹',
      H: '丈夫', W: '妻子', S: '儿子', D: '女儿'
    };
    var DICT = {
      'f': '爸爸（父亲）', 'm': '妈妈（母亲）', 'EB': '哥哥', 'YB': '弟弟', 'ES': '姐姐', 'YS': '妹妹',
      'H': '丈夫（老公）', 'W': '妻子（老婆）', 'S': '儿子', 'D': '女儿',
      'f f': '爷爷（祖父）', 'f m': '奶奶（祖母）', 'm f': '外公（外祖父）', 'm m': '外婆（外祖母）',
      'f EB': '伯父（大伯）', 'f YB': '叔叔', 'f ES': '姑姑（姑妈）', 'f YS': '姑姑（小姑）',
      'm EB': '舅舅（大舅）', 'm YB': '舅舅（小舅）', 'm ES': '姨妈（大姨）', 'm YS': '姨妈（小姨）',
      'EB W': '嫂子', 'YB W': '弟媳', 'ES H': '姐夫', 'YS H': '妹夫',
      'S W': '儿媳妇', 'D H': '女婿', 'S S': '孙子', 'S D': '孙女', 'D S': '外孙', 'D D': '外孙女',
      'H f': '公公', 'H m': '婆婆', 'W f': '岳父（老丈人）', 'W m': '岳母（丈母娘）',
      'H EB': '大伯子', 'H YB': '小叔子', 'H ES': '大姑子', 'H YS': '小姑子',
      'W EB': '大舅子', 'W YB': '小舅子', 'W ES': '大姨子', 'W YS': '小姨子',
      'H W': '自己', 'W H': '自己',
      'EB S': '侄子', 'EB D': '侄女', 'YB S': '侄子', 'YB D': '侄女',
      'ES S': '外甥', 'ES D': '外甥女', 'YS S': '外甥', 'YS D': '外甥女',
      'f S': '哥哥、弟弟或自己（同父兄弟）', 'f D': '姐姐、妹妹或自己（同父姐妹）',
      'm S': '哥哥、弟弟或自己（同母兄弟）', 'm D': '姐姐、妹妹或自己（同母姐妹）',
      'S f': '自己或丈夫', 'S m': '自己或妻子', 'D f': '自己或丈夫', 'D m': '自己或妻子',
      'EB EB': '哥哥', 'YB YB': '弟弟', 'ES ES': '姐姐', 'YS YS': '妹妹',
      'EB YB': '哥哥、弟弟或自己', 'YB EB': '哥哥、弟弟或自己',
      'ES YS': '姐姐、妹妹或自己', 'YS ES': '姐姐、妹妹或自己',
      'f f f': '曾祖父（太爷爷）', 'f f m': '曾祖母（太奶奶）',
      'm m f': '外曾祖父', 'm m m': '外曾祖母', 'f m f': '曾外祖父', 'f m m': '曾外祖母',
      'm f f': '外曾祖父', 'm f m': '外曾祖母',
      'S S S': '曾孙', 'S S D': '曾孙女', 'D D S': '外曾孙', 'D D D': '外曾孙女',
      'f EB W': '伯母', 'f YB W': '婶婶', 'f ES H': '姑父', 'f YS H': '姑父',
      'm EB W': '舅妈', 'm YB W': '舅妈', 'm ES H': '姨父', 'm YS H': '姨父',
      'EB W f': '亲家公（嫂子的父亲）', 'S W f': '亲家公', 'S W m': '亲家母',
      'D H f': '亲家公', 'D H m': '亲家母'
    };
    // cousins: 父亲的兄弟的孩子=堂，姑/舅/姨的孩子=表
    ['EB', 'YB'].forEach(function (u) {
      DICT['f ' + u + ' S'] = '堂哥或堂弟'; DICT['f ' + u + ' D'] = '堂姐或堂妹';
    });
    [['f', 'ES'], ['f', 'YS'], ['m', 'EB'], ['m', 'YB'], ['m', 'ES'], ['m', 'YS']].forEach(function (p) {
      DICT[p[0] + ' ' + p[1] + ' S'] = '表哥或表弟'; DICT[p[0] + ' ' + p[1] + ' D'] = '表姐或表妹';
    });
    var WORD = {
      '爸爸': 'f', '父亲': 'f', '爹': 'f', '妈妈': 'm', '母亲': 'm', '娘': 'm',
      '哥哥': 'EB', '哥': 'EB', '弟弟': 'YB', '弟': 'YB', '姐姐': 'ES', '姐': 'ES', '妹妹': 'YS', '妹': 'YS',
      '丈夫': 'H', '老公': 'H', '妻子': 'W', '老婆': 'W', '儿子': 'S', '女儿': 'D'
    };
    var chain = [];
    var chainEl = T.h('div', { class: 'row wrap' });
    var result = T.resultBox('点下方按钮逐步添加关系，这里会给出称呼');
    var err = T.errorBox();
    var copyText = '';

    function generation() {
      var g = 0;
      chain.forEach(function (c) { if (c === 'f' || c === 'm') g++; if (c === 'S' || c === 'D') g--; });
      return g;
    }
    function render() {
      chainEl.innerHTML = '';
      if (!chain.length) chainEl.appendChild(T.h('span', { class: 'hint', text: '我 的 …（从「我」出发，依次点选关系）' }));
      chainEl.appendChild(T.h('span', { class: 'chip', text: '我' }));
      chain.forEach(function (c) {
        chainEl.appendChild(T.h('span', { class: 'hint', text: '的' }));
        chainEl.appendChild(T.h('span', { class: 'chip', text: REL[c] }));
      });
      err.clear();
      if (!chain.length) { result.clear(); copyText = ''; return; }
      var desc = '我的' + chain.map(function (c) { return REL[c]; }).join('的');
      var hit = DICT[chain.join(' ')];
      if (hit) {
        copyText = desc + ' = ' + hit;
        result.setHTML('<div class="big-display" style="font-size:40px">' + T.esc(hit) + '</div>' +
          '<p class="hint" style="text-align:center">' + T.esc(desc) + '</p>');
      } else {
        var g = generation();
        var generic = g >= 2 ? '长辈（祖辈）' : g === 1 ? '长辈（父辈）' : g === 0 ? '同辈亲戚' :
          g === -1 ? '晚辈（子辈）' : '晚辈（孙辈）';
        copyText = desc + '：' + generic + '（无固定常用称呼）';
        result.setHTML('<div class="big-display" style="font-size:32px">' + T.esc(generic) + '</div>' +
          '<p class="hint" style="text-align:center">' + T.esc(desc) +
          '——这条关系链没有统一的日常称呼，各地叫法不同，建议按辈分称呼（如' +
          (g > 0 ? '爷爷/奶奶/叔叔/阿姨' : g < 0 ? '直呼其名' : '哥哥/姐姐/弟弟/妹妹') + '），或直接说明关系。</p>');
      }
    }
    var btnRow = T.h('div', { class: 'row wrap' });
    Object.keys(REL).forEach(function (k) {
      btnRow.appendChild(T.btn(REL[k], 'btn-ghost', function () {
        if (chain.length >= 6) { T.toast('关系链最多 6 步'); return; }
        chain.push(k); render();
      }));
    });
    var textIn = T.input('text', '或直接输入：爸爸的姐姐', '');
    function parseText() {
      var parts = textIn.value.trim().replace(/^我的?/, '').split('的').map(function (s) { return s.trim(); }).filter(Boolean);
      if (!parts.length) { err.show('请输入关系链，例如：妈妈的哥哥的女儿'); return; }
      var next = [];
      for (var i = 0; i < parts.length; i++) {
        if (!WORD[parts[i]]) { err.show('识别不了「' + parts[i] + '」，可用词：爸爸/妈妈/哥哥/弟弟/姐姐/妹妹/丈夫/妻子/儿子/女儿'); return; }
        next.push(WORD[parts[i]]);
      }
      chain = next.slice(0, 6); render();
    }
    root.appendChild(toolbar(T, [
      T.btn('撤销一步', 'btn-ghost btn-sm', function () { chain.pop(); render(); }),
      T.btn('清空', 'btn-ghost btn-sm', function () { chain = []; render(); }),
      T.copyBtn(function () { return copyText; })
    ]));
    root.appendChild(T.h('div', { class: 'stack' }, [
      chainEl, btnRow,
      T.h('div', { class: 'row wrap' }, [textIn, T.btn('解析', 'btn-primary', parseText)]),
      err.el, result.el,
      T.h('p', { class: 'hint', text: '以北方常用称呼为准；堂/表、伯/叔等需结合年龄大小区分，工具会给出两种可能。各地叫法（如外公/姥爷）可能不同。' })
    ]));
    chain = ['f', 'ES']; render();
  };

  /* ================= 起名 ================= */
  B['names'] = function (root, T) {
    var POOLS = {
      '诗意': '清风明月云水山岚江枫渔火星河长安故里南栀北岛听雪观澜望舒扶苏青衫白衣墨染竹影梅香兰心菊韵松涛鹤鸣雁归燕回柳絮桃花杏雨梨云棠溪芷若蘅芜杜若辛夷木槿扶桑若木瑶台琼枝玉树临风听雨看山临渊羡鱼归雁南飞',
      '大气': '天宇浩然子昂凌云鹏程万里长空大海山河锦绣乾坤朗日清风明月星辰大海宏图伟业建国建军国强志强志明文武双全德才兼备光明磊落坦荡君子浩气长存一诺千金鹏飞九天龙腾虎跃英姿飒爽气宇轩昂',
      '清新': '小满小溪小雨小雪小晴小暖小安小乐小禾小麦小豆小橘小桃小梨小杏小枣小葵小荷小莲小菊小梅小兰小竹小松小柏小枫小桐小樟小榆小槐小柳小杨小杉小桦小楠小檀小棠小芙小蓉小薇小蕊小蕾小芽小苗',
      '古风': '长卿子衿青衣白泽玄机无尘忘机听风观月临渊慕云扶摇九思怀瑾握瑜清晏昭明景行行止高山仰止景行行止温其如玉如切如磋如琢如磨君子之交淡如水'
    };
    var EN_M = 'James Liam Noah Oliver Elijah Lucas Mason Logan Ethan Alexander Henry Owen Caleb Isaac Ryan Luke Adam Aaron Nathan Samuel David Joseph Daniel Matthew Andrew Joshua Christopher Nicholas Jonathan Brandon Justin Kevin Brian Eric Jason Jeffrey Ryan Jacob Gary Nicholas Eric Stephen Jonathan Larry Justin Scott Frank Brandon Benjamin Samuel Gregory Alexander Patrick Frank Raymond Jack Dennis Jerry Tyler Aaron Jose Adam Nathan Henry Douglas Zachary Kyle Noah Ethan Jeremy Harold Keith Christian Keith Roger Arthur Austin Sean Gerald Carl Harold Jordan Bryan Billy Bruce Gabriel Logan Alan Juan Wayne Ralph Roy Eugene Randy Vincent Russell Elijah Louis Bobby Philip Johnny Bradley'.split(' ');
    var EN_F = 'Mary Patricia Jennifer Linda Elizabeth Barbara Susan Jessica Sarah Karen Nancy Lisa Betty Margaret Sandra Ashley Kimberly Emily Michelle Amanda Melissa Deborah Stephanie Rebecca Laura Sharon Cynthia Kathleen Amy Angela Shirley Anna Brenda Pamela Emma Nicole Helen Samantha Katherine Christine Debra Rachel Carolyn Janet Ruth Maria Olivia Heather Diane Julie Joyce Virginia Victoria Kelly Lauren Christina Joan Evelyn Judith Andrea Hannah Megan Cheryl Jacqueline Martha Madison Teresa Gloria Sara Janice Grace Julia Judy Theresa Rose Beverly Denise Marilyn Amber Danielle Abigail Brittany Diana Natalie Sophia Alexis Lori Kayla'.split(' ');
    var NET_A = '夜行者 拾光者 追风少年 听雨人 观星者 逐梦人 归人 旅人 侠客 剑客 刀客 浪人 隐士 高人 散人 闲人 懒人 怪人 奇人 达人 猎人 渔夫 樵夫 农夫 工匠 画师 乐师 棋手 诗仙 酒仙 茶客 食客 看客 过客 归客 游子 浪子 赤子 君子 佳人 美人 伊人 故人 新人 旧人'.split(' ');
    var NET_B = '不眠 亦眠 长安 故里 江南 塞北 天涯 海角 山外 山前 楼下 桥边 河畔 湖畔 林间 云端 星下 月下 风中 雨中 雪中 雾里 梦里 心里 眼里 掌心 眉间 发梢 衣角 袖口 窗前 门外 路口 巷尾 街角 城南 城北'.split(' ');

    var mode = T.seg([['cn', '中文名'], ['en', '英文名'], ['net', '网名']], 'cn', function () { sync(); run(); });
    var surname = T.input('text', '姓氏，如：林', '林');
    var style = T.seg(Object.keys(POOLS).map(function (k) { return [k, k]; }), '诗意', function () { run(); });
    var gender = T.seg([['any', '不限'], ['m', '男'], ['f', '女']], 'any', function () { run(); });
    var count = T.select([['12', '12 个'], ['24', '24 个'], ['48', '48 个']], '24');
    var lenSel = T.seg([['2', '双字名'], ['1', '单字名'], ['mix', '混合']], '2', function () { run(); });
    var cnFields = T.h('div', { class: 'stack' }, [
      T.field('姓氏', surname), T.field('风格', style), T.field('名字字数', lenSel)
    ]);
    var out = T.h('div', { class: 'row wrap' });
    var names = [];

    function genCN() {
      var pool = POOLS[style.get()].split('');
      var sur = surname.value.trim().slice(0, 2);
      var seen = {}, list = [], guard = 0;
      while (list.length < +count.value && guard++ < 3000) {
        var n = lenSel.get() === 'mix' ? (rnd() < 0.75 ? 2 : 1) : +lenSel.get();
        var given = '';
        for (var i = 0; i < n; i++) given += pick(pool);
        if (n === 2 && given[0] === given[1]) continue;
        if (sur && given.indexOf(sur) >= 0) continue;
        var full = sur + given;
        if (seen[full]) continue;
        seen[full] = 1; list.push(full);
      }
      return list;
    }
    function genEN() {
      var pool = gender.get() === 'm' ? EN_M : gender.get() === 'f' ? EN_F : EN_M.concat(EN_F);
      var sur = surname.value.trim();
      return shuffle(pool).slice(0, +count.value).map(function (n) {
        return sur && /^[A-Za-z ]+$/.test(sur) ? n + ' ' + sur : n;
      });
    }
    function genNET() {
      var seen = {}, list = [], guard = 0;
      while (list.length < +count.value && guard++ < 3000) {
        var s = rnd() < 0.5 ? pick(NET_A) + pick(NET_B) : pick(NET_B) + pick(NET_A);
        if (rnd() < 0.25) s += pick(['', '。', '·', '_', '丶', '゜']);
        if (seen[s]) continue;
        seen[s] = 1; list.push(s);
      }
      return list;
    }
    function run() {
      names = mode.get() === 'cn' ? genCN() : mode.get() === 'en' ? genEN() : genNET();
      out.innerHTML = '';
      names.forEach(function (n) {
        var chip = T.h('button', { class: 'chip', type: 'button', text: n, title: '点击复制' });
        chip.addEventListener('click', function () { T.copyText(n); });
        out.appendChild(chip);
      });
    }
    function sync() {
      cnFields.style.display = mode.get() === 'cn' ? '' : 'none';
      surname.placeholder = mode.get() === 'en' ? '英文姓氏（可选），如：Smith' : '姓氏，如：林';
    }
    T.onInput([surname, count], run);
    root.appendChild(toolbar(T, [
      mode,
      T.btn('换一批', 'btn-primary', run),
      T.copyBtn(function () { return names.join('\n'); }, '复制全部'),
      T.btn('下载 TXT', 'btn-ghost btn-sm', function () { T.download('names.txt', names.join('\n')); })
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '选项', [cnFields, T.field('性别倾向（英文名）', gender), T.field('生成数量', count)]),
      pane(T, '候选名字（点击单个复制）', [out])
    ]));
    root.appendChild(T.h('p', { class: 'hint', text: '字库为本站自写常用字组合，仅作灵感参考；正式起名请结合生辰、避讳与重名查询。' }));
    sync(); run();
  };

  /* ================= 跨时区会议 ================= */
  B['meeting'] = function (root, T) {
    var dateIn = T.input('date', '', todayStr());
    var dur = T.select([['30', '30 分钟'], ['60', '1 小时'], ['90', '1.5 小时'], ['120', '2 小时']], '60');
    var workStart = T.select([['8', '08:00'], ['9', '09:00'], ['10', '10:00']], '9');
    var workEnd = T.select([['17', '17:00'], ['18', '18:00'], ['19', '19:00'], ['20', '20:00']], '18');
    var picked = { '北京': 1, '伦敦': 1, '纽约': 1 };
    var cityRow = T.h('div', { class: 'row wrap' });
    var out = T.h('div', { class: 'stack' });
    var copyText = '';

    CITIES.forEach(function (c) {
      var chip = T.h('button', { class: 'chip', type: 'button', text: c[0] });
      function paint() { chip.style.opacity = picked[c[0]] ? '1' : '0.45'; chip.style.fontWeight = picked[c[0]] ? '700' : '400'; }
      chip.addEventListener('click', function () { picked[c[0]] = !picked[c[0]]; paint(); run(); });
      paint(); cityRow.appendChild(chip);
    });

    function localHM(tz, date) {
      var p = tzParts(tz, date);
      return { h: +p.hour % 24, m: +p.minute, date: p.year + '-' + p.month + '-' + p.day, wd: p.weekday };
    }
    function run() {
      var d = parseDate(dateIn.value);
      out.innerHTML = '';
      if (!d) { out.appendChild(T.h('div', { class: 'error', text: '请选择有效日期' })); return; }
      var cities = CITIES.filter(function (c) { return picked[c[0]]; });
      if (cities.length < 2) { out.appendChild(T.h('div', { class: 'error', text: '至少选择两个城市' })); return; }
      var durMin = +dur.value, ws = +workStart.value * 60, we = +workEnd.value * 60;
      var base = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
      var slots = [];
      for (var step = 0; step < 48; step++) {
        var start = new Date(base + step * 30 * 60000), end = new Date(start.getTime() + durMin * 60000);
        var okCount = 0, lines = cities.map(function (c) {
          var a = localHM(c[1], start), b = localHM(c[1], end);
          var aMin = a.h * 60 + a.m, bMin = b.h * 60 + b.m + (b.date !== a.date ? 1440 : 0);
          var ok = aMin >= ws && bMin <= we;
          if (ok) okCount++;
          return { city: c[0], tz: c[1], a: a, b: b, ok: ok };
        });
        slots.push({ start: start, ok: okCount, lines: lines });
      }
      var best = Math.max.apply(null, slots.map(function (s) { return s.ok; }));
      var good = slots.filter(function (s) { return s.ok === best; }).slice(0, 8);
      var head = best === cities.length
        ? '找到 ' + slots.filter(function (s) { return s.ok === best; }).length + ' 个所有城市都在工作时间的时段（' + pad(+workStart.value) + ':00–' + pad(+workEnd.value) + ':00），以下为前 ' + good.length + ' 个：'
        : '没有所有城市同时在工作时间的时段；以下时段有 ' + best + '/' + cities.length + ' 个城市在工作时间内：';
      out.appendChild(T.h('p', { class: 'hint', text: head }));
      var tb = T.h('tbody');
      var textLines = [dateIn.value + ' 跨时区会议候选（时长 ' + durMin + ' 分钟）'];
      good.forEach(function (s) {
        var cells = s.lines.map(function (l) {
          return l.city + ' ' + pad(l.a.h) + ':' + pad(l.a.m) + '–' + pad(l.b.h) + ':' + pad(l.b.m) +
            (l.a.date !== dateIn.value ? '（' + l.a.date.slice(5) + '）' : '') + (l.ok ? '' : ' ⚠非工作时间');
        });
        tb.appendChild(T.h('tr', {}, [
          T.h('th', { text: 'UTC ' + pad(s.start.getUTCHours()) + ':' + pad(s.start.getUTCMinutes()) }),
          T.h('td', { text: cells.join('　') })
        ]));
        textLines.push(cells.join('，'));
      });
      copyText = textLines.join('\n');
      out.appendChild(T.h('table', { class: 'kv' }, tb));
      out.appendChild(T.h('p', { class: 'hint', text: '按所选日期当天（UTC 00:00 起 24 小时内）每 30 分钟扫描；时区偏移含夏令时，按浏览器 IANA 时区数据库计算。⚠ 表示该城市不在设定的工作时间内。' }));
    }
    T.onInput([dateIn, dur, workStart, workEnd], run);
    root.appendChild(toolbar(T, [T.copyBtn(function () { return copyText; }, '复制候选时段')]));
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'tool-grid' }, [
        pane(T, '会议设置', [T.field('日期', dateIn), T.field('会议时长', dur)]),
        pane(T, '工作时间（各城市本地）', [T.field('开始', workStart), T.field('结束', workEnd)])
      ]),
      pane(T, '参与城市（点击增减）', [cityRow]),
      out
    ]));
    run();
  };

  /* ================= 农历万年历 ================= */
  var GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
  var ZODIAC = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
  var LMONTH = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '腊月'];
  var LDAY = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
    '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
    '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];
  var lunarFmt = null;
  try {
    lunarFmt = new Intl.DateTimeFormat('en-u-ca-chinese', { year: 'numeric', month: 'numeric', day: 'numeric' });
    lunarFmt.format(new Date());
  } catch (e) { lunarFmt = null; }

  function solarToLunar(date) {
    if (!lunarFmt) return null;
    var p = {}, leap = false;
    lunarFmt.formatToParts(date).forEach(function (x) { p[x.type] = x.value; });
    var mon = String(p.month);
    if (/bis/i.test(mon)) { leap = true; mon = mon.replace(/bis/i, ''); }
    return { year: +p.relatedYear, month: +mon, day: +p.day, leap: leap };
  }
  function lunarToSolar(y, m, d, leap) {
    var cur = new Date(y, 0, 1);
    for (var i = 0; i < 430; i++) {
      var l = solarToLunar(cur);
      if (l && l.year === y && l.month === m && l.day === d && l.leap === !!leap) return new Date(cur);
      cur.setDate(cur.getDate() + 1);
    }
    return null;
  }
  function ganzhiYear(y) { var i = ((y - 4) % 60 + 60) % 60; return GAN[i % 10] + ZHI[i % 12]; }
  function ganzhiDay(date) {
    var anchor = Date.UTC(1949, 9, 1); // 1949-10-01 甲子日
    var diff = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - anchor) / 86400000);
    var i = ((diff % 60) + 60) % 60;
    return { gz: GAN[i % 10] + ZHI[i % 12], branch: i % 12 };
  }
  /* solar longitude approximation -> solar terms (accuracy ~1 day) */
  function sunLongitude(date) {
    var d = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 86400000;
    var L = 280.460 + 0.9856474 * d, g = (357.528 + 0.9856003 * d) * Math.PI / 180;
    var lam = L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g);
    return ((lam % 360) + 360) % 360;
  }
  var TERMS = ['小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
    '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至'];
  function solarTerms(year) {
    // term k (0=小寒) at longitude 285+15k degrees
    var out = [], prev = sunLongitude(new Date(year, 0, 1, 12)), prevDate = new Date(year, 0, 1, 12);
    for (var i = 1; i <= 366; i++) {
      var cur = new Date(year, 0, 1 + i, 12), lam = sunLongitude(cur);
      for (var k = 0; k < 24; k++) {
        var target = (285 + 15 * k) % 360;
        var crossed = prev < target && lam >= target && lam - prev < 180 ||
          (prev > 350 && target < 10 && lam >= target && lam < prev);
        if (crossed && !out[k]) out[k] = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate());
      }
      prev = lam; prevDate = cur;
      if (cur.getFullYear() !== year) break;
    }
    return out;
  }
  var LUNAR_FEST = { '1-1': '春节', '1-15': '元宵节', '2-2': '龙抬头', '5-5': '端午节', '7-7': '七夕',
    '7-15': '中元节', '8-15': '中秋节', '9-9': '重阳节', '12-8': '腊八节', '12-23': '小年（北方）', '12-24': '小年（南方）' };
  var SOLAR_FEST = { '1-1': '元旦', '2-14': '情人节', '3-8': '妇女节', '3-12': '植树节', '5-1': '劳动节',
    '5-4': '青年节', '6-1': '儿童节', '7-1': '建党节', '8-1': '建军节', '9-10': '教师节', '10-1': '国庆节', '12-25': '圣诞节' };
  var JIANCHU = ['建', '除', '满', '平', '定', '执', '破', '危', '成', '收', '开', '闭'];
  var JIANCHU_YI = {
    '建': '出行、赴任、求财', '除': '扫舍、求医、治病', '满': '祈福、祭祀、开市', '平': '修造、动土、安床',
    '定': '嫁娶、纳采、安葬', '执': '捕捉、狩猎、立约', '破': '求医、破屋、坏垣', '危': '安床、祭祀、祈福',
    '成': '嫁娶、开市、出行', '收': '纳财、收账、嫁娶', '开': '开市、出行、求学', '闭': '安葬、筑堤、补垣'
  };

  B['lunar'] = function (root, T) {
    if (!lunarFmt) {
      root.appendChild(T.h('div', { class: 'error', text: '当前浏览器不支持 Intl 中国农历日历（zh-u-ca-chinese），无法换算。请换用较新版 Chrome / Edge / Safari。' }));
      return;
    }
    var solarIn = T.input('date', '', todayStr());
    var ly = T.input('number', '农历年', String(new Date().getFullYear()));
    var lm = T.select(LMONTH.map(function (n, i) { return [String(i + 1), n]; }), '1');
    var ld = T.select(LDAY.map(function (n, i) { return [String(i + 1), n]; }), '1');
    var leapCk = T.checkbox('闰月', false);
    var out = T.h('div', { class: 'stack' });
    var err = T.errorBox();
    var copyText = '';

    function show(date) {
      var l = solarToLunar(date);
      var gz = ganzhiYear(l.year), zod = ZODIAC[((l.year - 4) % 12 + 12) % 12];
      var lunarStr = (l.leap ? '闰' : '') + LMONTH[l.month - 1] + LDAY[l.day - 1];
      var fests = [];
      if (!l.leap && LUNAR_FEST[l.month + '-' + l.day]) fests.push(LUNAR_FEST[l.month + '-' + l.day]);
      var tomorrow = new Date(date); tomorrow.setDate(tomorrow.getDate() + 1);
      var lt = solarToLunar(tomorrow);
      if (lt.month === 1 && lt.day === 1 && !lt.leap) fests.push('除夕');
      var sf = SOLAR_FEST[(date.getMonth() + 1) + '-' + date.getDate()];
      if (sf) fests.push(sf);
      var terms = solarTerms(date.getFullYear());
      var termToday = '', nextTerm = null;
      terms.forEach(function (td, k) {
        if (!td) return;
        if (fmtDate(td) === fmtDate(date)) termToday = TERMS[k];
        if (td > date && (!nextTerm || td < nextTerm.date)) nextTerm = { name: TERMS[k], date: td };
      });
      if (termToday) fests.push(termToday + '（节气）');
      // 建除十二神：月支按节气月（立春寅月起），日支按干支日
      var jieIdx = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 0]; // 立春..小寒 in TERMS
      var monthBranch = 0; // 子月 default (大雪后)
      var order = [[22, 0], [0, 1], [2, 2], [4, 3], [6, 4], [8, 5], [10, 6], [12, 7], [14, 8], [16, 9], [18, 10], [20, 11]];
      order.forEach(function (o) { if (terms[o[0]] && date >= terms[o[0]]) monthBranch = o[1]; });
      var gd = ganzhiDay(date);
      var jc = JIANCHU[((gd.branch - monthBranch) % 12 + 12) % 12];
      var rows = [
        ['公历', fmtDate(date) + ' 星期' + WEEK_CN[date.getDay()]],
        ['农历', l.year + '年' + lunarStr],
        ['干支 / 生肖', gz + '年 · 属' + zod + '　日干支 ' + gd.gz],
        ['节日 / 节气', fests.length ? fests.join('、') : '—'],
        ['下一节气', nextTerm ? nextTerm.name + '（约 ' + fmtDate(nextTerm.date) + '）' : '—'],
        ['建除十二神', jc + '日 · 宜：' + JIANCHU_YI[jc] + '（传统说法，仅供参考）']
      ];
      copyText = rows.map(function (r) { return r[0] + '：' + r[1]; }).join('\n');
      out.innerHTML = '';
      out.appendChild(T.h('div', { class: 'big-display', style: 'font-size:44px', text: lunarStr }));
      out.appendChild(T.kvTable(rows));
      var termLine = terms.map(function (td, k) { return td ? TERMS[k] + ' ' + (td.getMonth() + 1) + '/' + td.getDate() : ''; })
        .filter(Boolean).join('　');
      out.appendChild(T.h('p', { class: 'hint', text: date.getFullYear() + ' 年二十四节气（天文近似算法，±1 天）：' + termLine }));
    }
    function fromSolar() {
      err.clear();
      var d = parseDate(solarIn.value);
      if (!d) { err.show('请选择有效公历日期'); return; }
      if (d.getFullYear() < 1900 || d.getFullYear() > 2099) { err.show('支持范围 1900–2099 年'); return; }
      var l = solarToLunar(d);
      ly.value = l.year; lm.value = String(l.month); ld.value = String(l.day); leapCk.box.checked = l.leap;
      show(d);
    }
    function fromLunar() {
      err.clear();
      var y = parseInt(ly.value, 10);
      if (!(y >= 1900 && y <= 2099)) { err.show('农历年份需在 1900–2099 之间'); return; }
      var d = lunarToSolar(y, +lm.value, +ld.value, leapCk.box.checked);
      if (!d) { err.show('该农历日期不存在（该年可能没有这个闰月，或该月只有廿九天）'); return; }
      solarIn.value = fmtDate(d);
      show(d);
    }
    T.onInput([solarIn], fromSolar);
    root.appendChild(toolbar(T, [
      T.btn('回到今天', 'btn-ghost btn-sm', function () { solarIn.value = todayStr(); fromSolar(); }),
      T.copyBtn(function () { return copyText; })
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '公历 → 农历', [T.field('公历日期', solarIn)]),
      pane(T, '农历 → 公历', [
        T.field('农历年', ly),
        T.h('div', { class: 'row wrap' }, [lm, ld, leapCk]),
        T.btn('换算为公历', 'btn-primary', fromLunar)
      ])
    ]));
    root.appendChild(err.el);
    root.appendChild(out);
    root.appendChild(T.h('p', { class: 'hint', text: '农历换算基于浏览器内置 Intl 中国农历日历数据；节气为太阳黄经近似算法，日期可能差 1 天；宜忌为建除十二神的传统说法，仅供娱乐参考。' }));
    fromSolar();
  };

  /* ================= 周数 / 年进度 ================= */
  B['weeknum'] = function (root, T) {
    var dateIn = T.input('date', '', todayStr());
    var yearIn = T.input('number', '年份', String(new Date().getFullYear()));
    var weekIn = T.input('number', '第几周', '1');
    var out = T.h('div', { class: 'stack' });
    var weekOut = T.resultBox('输入年份与周数查看该周日期范围');
    var copyText = '';

    function isoWeek(d) {
      var date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
      var day = date.getUTCDay() || 7;
      date.setUTCDate(date.getUTCDate() + 4 - day);
      var yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
      return { year: date.getUTCFullYear(), week: Math.ceil(((date - yearStart) / 86400000 + 1) / 7) };
    }
    function weeksInYear(y) { return isoWeek(new Date(y, 11, 28)).week; }
    function mondayOf(y, w) {
      var jan4 = new Date(Date.UTC(y, 0, 4));
      var day = jan4.getUTCDay() || 7;
      var mon = new Date(jan4); mon.setUTCDate(jan4.getUTCDate() - (day - 1) + (w - 1) * 7);
      return new Date(mon.getUTCFullYear(), mon.getUTCMonth(), mon.getUTCDate());
    }
    function progress(label, ratio, detail) {
      var bar = T.h('div', { class: 'progress' }, T.h('i', { style: 'width:' + Math.min(100, Math.max(0, ratio * 100)).toFixed(1) + '%' }));
      return T.h('div', { class: 'stack' }, [
        T.h('div', { class: 'row wrap' }, [
          T.h('strong', { text: label }),
          T.h('span', { class: 'hint', text: (ratio * 100).toFixed(1) + '% · ' + detail })
        ]), bar
      ]);
    }
    function run() {
      var d = parseDate(dateIn.value);
      out.innerHTML = '';
      if (!d) { out.appendChild(T.h('div', { class: 'error', text: '请选择有效日期' })); return; }
      var y = d.getFullYear(), iw = isoWeek(d);
      var doy = Math.round((Date.UTC(y, d.getMonth(), d.getDate()) - Date.UTC(y, 0, 1)) / 86400000) + 1;
      var leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
      var yearDays = leap ? 366 : 365;
      var quarter = Math.floor(d.getMonth() / 3) + 1;
      var mon = mondayOf(iw.year, iw.week), sun = new Date(mon); sun.setDate(sun.getDate() + 6);
      var now = new Date();
      var isToday = fmtDate(d) === todayStr();
      var dayFrac = isToday ? (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()) / 86400 : 0;
      var monthDays = new Date(y, d.getMonth() + 1, 0).getDate();
      var dowMon = (d.getDay() + 6) % 7; // Mon=0
      out.appendChild(T.statGrid([
        ['第 ' + iw.week + ' 周', iw.year + ' 年 ISO 周（共 ' + weeksInYear(iw.year) + ' 周）'],
        ['第 ' + doy + ' 天', y + ' 年内天数（全年 ' + yearDays + ' 天）'],
        ['Q' + quarter, '季度'],
        ['星期' + WEEK_CN[d.getDay()], fmtDate(d)]
      ]));
      out.appendChild(T.kvTable([
        ['所在周范围', fmtDate(mon) + '（周一）— ' + fmtDate(sun) + '（周日）'],
        ['距元旦', (doy - 1) + ' 天'],
        ['距年底', (yearDays - doy) + ' 天（含当天剩 ' + (yearDays - doy + 1) + ' 天）']
      ]));
      out.appendChild(progress(y + ' 年进度', (doy - 1 + dayFrac) / yearDays, '已过 ' + (doy - 1) + ' 天'));
      out.appendChild(progress((d.getMonth() + 1) + ' 月进度', (d.getDate() - 1 + dayFrac) / monthDays,
        '本月 ' + monthDays + ' 天，已过 ' + (d.getDate() - 1) + ' 天'));
      out.appendChild(progress('本周进度', (dowMon + dayFrac) / 7, '周一为一周开始'));
      copyText = fmtDate(d) + '：' + iw.year + ' 年第 ' + iw.week + ' 周（' + fmtDate(mon) + ' — ' + fmtDate(sun) +
        '），年内第 ' + doy + ' 天，Q' + quarter + '，星期' + WEEK_CN[d.getDay()];
    }
    function runWeek() {
      var y = parseInt(yearIn.value, 10), w = parseInt(weekIn.value, 10);
      if (!(y >= 1900 && y <= 2100)) { weekOut.set('年份需在 1900–2100 之间'); return; }
      var total = weeksInYear(y);
      if (!(w >= 1 && w <= total)) { weekOut.set(y + ' 年共 ' + total + ' 个 ISO 周，周数需在 1–' + total + ' 之间'); return; }
      var mon = mondayOf(y, w), sun = new Date(mon); sun.setDate(sun.getDate() + 6);
      weekOut.set(y + ' 年第 ' + w + ' 周：' + fmtDate(mon) + '（周一）— ' + fmtDate(sun) + '（周日）');
    }
    T.onInput([dateIn], run);
    T.onInput([yearIn, weekIn], runWeek);
    root.appendChild(toolbar(T, [
      T.btn('回到今天', 'btn-ghost btn-sm', function () { dateIn.value = todayStr(); run(); }),
      T.copyBtn(function () { return copyText; })
    ]));
    root.appendChild(T.h('div', { class: 'stack' }, [
      pane(T, '日期查询', [T.field('日期', dateIn)]),
      out,
      pane(T, '按周反查', [
        T.h('div', { class: 'row wrap' }, [T.field('年份', yearIn), T.field('ISO 周数', weekIn)]),
        weekOut.el
      ])
    ]));
    run(); runWeek();
  };

  /* ================= 时长换算 ================= */
  B['duration'] = function (root, T) {
    var UNITS = [
      ['皮秒', 1e-12], ['纳秒', 1e-9], ['微秒', 1e-6], ['毫秒', 1e-3], ['秒', 1],
      ['分钟', 60], ['小时', 3600], ['天', 86400], ['周', 604800],
      ['月（平均）', 2629746], ['年（平均）', 31557600], ['世纪', 3155760000]
    ];
    var valIn = T.input('number', '数值', '90');
    var unitSel = T.select(UNITS.map(function (u, i) { return [String(i), u[0]]; }), '5');
    var convOut = T.h('div', { class: 'stack' });
    var aH = T.input('number', '时', '1'), aM = T.input('number', '分', '30'), aS = T.input('number', '秒', '0');
    var bH = T.input('number', '时', '0'), bM = T.input('number', '分', '45'), bS = T.input('number', '秒', '30');
    var op = T.seg([['add', 'A + B'], ['sub', 'A − B'], ['cmp', '比较']], 'add', function () { runCalc(); });
    var factor = T.input('number', '倍数', '2');
    var calcOut = T.resultBox('计算结果');
    var copyText = '';

    function human(sec) {
      var neg = sec < 0; sec = Math.abs(sec);
      if (sec < 1) return (neg ? '-' : '') + (sec * 1000).toFixed(3).replace(/\.?0+$/, '') + ' 毫秒';
      var parts = [], units = [['年', 31557600], ['天', 86400], ['小时', 3600], ['分钟', 60], ['秒', 1]];
      units.forEach(function (u) {
        var v = Math.floor(sec / u[1]);
        if (v > 0) { parts.push(v + ' ' + u[0]); sec -= v * u[1]; }
      });
      if (sec > 0.0005 && parts.length < 3) parts.push(sec.toFixed(3).replace(/\.?0+$/, '') + ' 秒');
      return (neg ? '负 ' : '') + (parts.join(' ') || '0 秒');
    }
    function fmtNum(x) {
      if (x === 0) return '0';
      if (Math.abs(x) >= 1e15 || Math.abs(x) < 1e-6) return x.toExponential(6).replace(/\.?0+e/, 'e');
      return String(Math.round(x * 1e9) / 1e9);
    }
    function runConv() {
      var v = parseFloat(valIn.value);
      convOut.innerHTML = '';
      if (!isFinite(v)) { convOut.appendChild(T.h('div', { class: 'error', text: '请输入有效数值' })); return; }
      var sec = v * UNITS[+unitSel.value][1];
      convOut.appendChild(T.h('div', { class: 'big-display', style: 'font-size:34px', text: human(sec) }));
      convOut.appendChild(T.kvTable(UNITS.map(function (u) { return [u[0], fmtNum(sec / u[1])]; })));
      copyText = v + ' ' + UNITS[+unitSel.value][0] + ' = ' + human(sec) + '（' + fmtNum(sec) + ' 秒）';
    }
    function hms(h, m, s) { return (parseFloat(h.value) || 0) * 3600 + (parseFloat(m.value) || 0) * 60 + (parseFloat(s.value) || 0); }
    function runCalc() {
      var a = hms(aH, aM, aS), b = hms(bH, bM, bS), f = parseFloat(factor.value);
      var lines = [];
      if (op.get() === 'add') lines.push('A + B = ' + human(a + b) + '（' + fmtNum(a + b) + ' 秒）');
      else if (op.get() === 'sub') lines.push('A − B = ' + human(a - b) + '（' + fmtNum(a - b) + ' 秒）');
      else lines.push(a === b ? 'A 与 B 相等' : a > b ? 'A 比 B 长 ' + human(a - b) : 'B 比 A 长 ' + human(b - a));
      if (isFinite(f)) lines.push('A × ' + f + ' = ' + human(a * f) + '；B × ' + f + ' = ' + human(b * f));
      calcOut.set(lines.join('\n'));
    }
    T.onInput([valIn, unitSel], runConv);
    T.onInput([aH, aM, aS, bH, bM, bS, factor], runCalc);
    root.appendChild(toolbar(T, [T.copyBtn(function () { return copyText; })]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '单位换算（12 种）', [
        T.h('div', { class: 'row wrap' }, [T.field('数值', valIn), T.field('单位', unitSel)]),
        convOut
      ]),
      pane(T, '两段时长加减 / 比较 / 倍乘', [
        T.field('时长 A（时 / 分 / 秒）', T.h('div', { class: 'row wrap' }, [aH, aM, aS])),
        T.field('时长 B（时 / 分 / 秒）', T.h('div', { class: 'row wrap' }, [bH, bM, bS])),
        T.field('运算', op),
        T.field('倍乘系数', factor),
        calcOut.el
      ])
    ]));
    root.appendChild(T.h('p', { class: 'hint', text: '月按平均月 30.44 天、年按儒略年 365.25 天换算。' }));
    runConv(); runCalc();
  };

  /* ================= 月相 ================= */
  B['moonphase'] = function (root, T) {
    var SYNODIC = 29.530588853;
    var KNOWN_NEW = Date.UTC(2000, 0, 6, 18, 14); // known new moon
    var dateIn = T.input('date', '', todayStr());
    var canvas = T.h('canvas', { class: 'tool-canvas', width: '260', height: '260' });
    var out = T.h('div', { class: 'stack' });
    var copyText = '';

    function moonInfo(date) {
      var age = ((date.getTime() - KNOWN_NEW) / 86400000) % SYNODIC;
      if (age < 0) age += SYNODIC;
      var illum = (1 - Math.cos(2 * Math.PI * age / SYNODIC)) / 2;
      var names = ['新月（朔）', '娥眉月', '上弦月', '盈凸月', '满月（望）', '亏凸月', '下弦月', '残月'];
      var idx = Math.floor(((age / SYNODIC) * 8 + 0.5)) % 8;
      return { age: age, illum: illum, name: names[idx], waxing: age < SYNODIC / 2 };
    }
    function draw(info) {
      var ctx = canvas.getContext('2d'), W = 260, cx = W / 2, cy = W / 2, r = 105;
      ctx.clearRect(0, 0, W, W);
      ctx.fillStyle = '#10131c'; ctx.fillRect(0, 0, W, W);
      // stars (deterministic)
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      for (var i = 0; i < 60; i++) {
        var x = (i * 67.3) % W, y = (i * 41.7) % W;
        if (Math.hypot(x - cx, y - cy) > r + 8) ctx.fillRect(x, y, 2, 2);
      }
      // dark disc
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#2b3040'; ctx.fill();
      // lit part: limb semicircle + terminator half-ellipse
      var k = Math.cos(2 * Math.PI * info.age / SYNODIC); // 1=new, -1=full
      ctx.beginPath();
      if (info.waxing) {
        ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false); // right limb
        ctx.ellipse(cx, cy, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0);
      } else {
        ctx.arc(cx, cy, r, Math.PI / 2, Math.PI * 1.5, false); // left limb
        ctx.ellipse(cx, cy, Math.abs(k) * r, r, 0, -Math.PI / 2, Math.PI / 2, k > 0);
      }
      ctx.closePath();
      ctx.fillStyle = '#f4ecd8'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.stroke();
    }
    function run() {
      var d = parseDate(dateIn.value);
      out.innerHTML = '';
      if (!d) { out.appendChild(T.h('div', { class: 'error', text: '请选择有效日期' })); return; }
      var noon = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 21, 0); // evening view
      var info = moonInfo(noon);
      draw(info);
      var nextNew = new Date(noon.getTime() + (SYNODIC - info.age) * 86400000);
      var toFull = info.age < SYNODIC / 2 ? SYNODIC / 2 - info.age : SYNODIC * 1.5 - info.age;
      var nextFull = new Date(noon.getTime() + toFull * 86400000);
      out.appendChild(T.statGrid([
        [info.name, '月相'],
        [info.age.toFixed(1) + ' 天', '月龄'],
        [pct(info.illum), '照亮比例']
      ]));
      out.appendChild(T.kvTable([
        ['日期', fmtDate(d) + ' 星期' + WEEK_CN[d.getDay()] + '（按当晚 21:00 计算）'],
        ['下一次满月', '约 ' + fmtDate(nextFull)],
        ['下一次新月', '约 ' + fmtDate(nextNew)]
      ]));
      copyText = fmtDate(d) + ' 月相：' + info.name + '，月龄 ' + info.age.toFixed(1) + ' 天，照亮 ' + pct(info.illum);
    }
    T.onInput([dateIn], run);
    root.appendChild(toolbar(T, [
      T.btn('回到今天', 'btn-ghost btn-sm', function () { dateIn.value = todayStr(); run(); }),
      T.btn('下载月亮图', 'btn-ghost btn-sm', function () {
        canvas.toBlob(function (b) { if (b) T.download('moon-' + dateIn.value + '.png', b); });
      }),
      T.copyBtn(function () { return copyText; })
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '当晚月亮（北半球视角）', [canvas]),
      pane(T, '月相数据', [T.field('日期', dateIn), out])
    ]));
    root.appendChild(T.h('p', { class: 'hint', text: '按平均朔望月 29.5306 天与已知新月时刻推算，月龄误差通常在 ±0.5 天内；实际月相时刻以天文年历为准。' }));
    run();
  };

  /* ================= 日出日落 ================= */
  B['suncalc'] = function (root, T) {
    var PRESETS = [
      ['北京', 39.9042, 116.4074, 'Asia/Shanghai'], ['上海', 31.2304, 121.4737, 'Asia/Shanghai'],
      ['广州', 23.1291, 113.2644, 'Asia/Shanghai'], ['深圳', 22.5431, 114.0579, 'Asia/Shanghai'],
      ['成都', 30.5728, 104.0668, 'Asia/Shanghai'], ['哈尔滨', 45.8038, 126.5350, 'Asia/Shanghai'],
      ['乌鲁木齐', 43.8256, 87.6168, 'Asia/Shanghai'], ['拉萨', 29.6520, 91.1721, 'Asia/Shanghai'],
      ['香港', 22.3193, 114.1694, 'Asia/Hong_Kong'], ['台北', 25.0330, 121.5654, 'Asia/Taipei'],
      ['东京', 35.6762, 139.6503, 'Asia/Tokyo'], ['伦敦', 51.5074, -0.1278, 'Europe/London'],
      ['纽约', 40.7128, -74.0060, 'America/New_York'], ['洛杉矶', 34.0522, -118.2437, 'America/Los_Angeles'],
      ['悉尼', -33.8688, 151.2093, 'Australia/Sydney']
    ];
    var citySel = T.select(PRESETS.map(function (p, i) { return [String(i), p[0]]; }).concat([['custom', '自定义坐标']]), '0');
    var latIn = T.input('number', '纬度 -90~90', '39.9042');
    var lngIn = T.input('number', '经度 -180~180', '116.4074');
    var tzSel = T.select([['Asia/Shanghai', 'Asia/Shanghai（UTC+8）'], ['Asia/Hong_Kong', 'Asia/Hong_Kong'],
      ['Asia/Taipei', 'Asia/Taipei'], ['Asia/Tokyo', 'Asia/Tokyo'], ['Europe/London', 'Europe/London'],
      ['Europe/Berlin', 'Europe/Berlin'], ['America/New_York', 'America/New_York'],
      ['America/Los_Angeles', 'America/Los_Angeles'], ['Australia/Sydney', 'Australia/Sydney'],
      ['UTC', 'UTC']], 'Asia/Shanghai');
    var dateIn = T.input('date', '', todayStr());
    var out = T.h('div', { class: 'stack' });
    var copyText = '';

    /* NOAA solar approximation; returns UTC minutes for a zenith angle */
    function sunTimes(date, lat, lng) {
      var start = Date.UTC(date.getFullYear(), 0, 0);
      var doy = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86400000);
      var gamma = 2 * Math.PI / 365 * (doy - 1 + 0.5);
      var eqtime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) -
        0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
      var decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) -
        0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) -
        0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
      var latR = lat * Math.PI / 180;
      function ha(zenithDeg) {
        var cosH = Math.cos(zenithDeg * Math.PI / 180) / (Math.cos(latR) * Math.cos(decl)) -
          Math.tan(latR) * Math.tan(decl);
        if (cosH > 1) return null;      // sun never reaches
        if (cosH < -1) return 'always'; // sun always above
        return Math.acos(cosH) * 180 / Math.PI;
      }
      function pair(zenith) {
        var h = ha(zenith);
        if (h === null || h === 'always') return h;
        return { rise: 720 - 4 * (lng + h) - eqtime, set: 720 - 4 * (lng - h) - eqtime };
      }
      var noon = 720 - 4 * lng - eqtime;
      // max solar altitude at noon
      var maxAlt = 90 - Math.abs(lat - decl * 180 / Math.PI);
      return { noon: noon, decl: decl * 180 / Math.PI, maxAlt: maxAlt,
        sun: pair(90.833), civil: pair(96), nautical: pair(102), astro: pair(108), golden: pair(84) };
    }
    function fmtMin(utcMin, offset) {
      if (utcMin == null || !isFinite(utcMin)) return '—';
      var m = ((Math.round(utcMin + offset) % 1440) + 1440) % 1440;
      return pad(Math.floor(m / 60)) + ':' + pad(m % 60);
    }
    function run() {
      var d = parseDate(dateIn.value);
      var lat = parseFloat(latIn.value), lng = parseFloat(lngIn.value);
      out.innerHTML = '';
      if (!d) { out.appendChild(T.h('div', { class: 'error', text: '请选择有效日期' })); return; }
      if (!(lat >= -90 && lat <= 90) || !(lng >= -180 && lng <= 180)) {
        out.appendChild(T.h('div', { class: 'error', text: '纬度需在 −90~90、经度需在 −180~180 之间' })); return;
      }
      var offset = tzOffsetMin(tzSel.value, new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12)));
      var s = sunTimes(d, lat, lng);
      var rows = [];
      function addPair(label, p, riseLabel, setLabel) {
        if (p === null) rows.push([label, '太阳整天达不到该高度（极夜或纬度过高）']);
        else if (p === 'always') rows.push([label, '太阳整天高于该高度（极昼）']);
        else rows.push([label, riseLabel + ' ' + fmtMin(p.rise, offset) + '　' + setLabel + ' ' + fmtMin(p.set, offset)]);
      }
      if (s.sun && typeof s.sun === 'object') {
        var dayLen = s.sun.set - s.sun.rise;
        out.appendChild(T.statGrid([
          [fmtMin(s.sun.rise, offset), '日出'],
          [fmtMin(s.sun.set, offset), '日落'],
          [fmtMin(s.noon, offset), '太阳正午'],
          [Math.floor(dayLen / 60) + ' 小时 ' + pad(Math.round(dayLen % 60)) + ' 分', '昼长']
        ]));
      } else {
        out.appendChild(T.h('div', { class: 'error', text: s.sun === 'always' ? '该日为极昼，太阳不落。' : '该日为极夜，太阳不升。' }));
      }
      addPair('民用晨昏蒙影（−6°）', s.civil, '晨光始', '昏影终');
      addPair('航海晨昏蒙影（−12°）', s.nautical, '晨', '昏');
      addPair('天文晨昏蒙影（−18°）', s.astro, '晨', '昏');
      if (s.golden && typeof s.golden === 'object')
        rows.push(['黄金时刻', '清晨至 ' + fmtMin(s.golden.rise, offset) + '　傍晚自 ' + fmtMin(s.golden.set, offset) + ' 起（太阳高度 < 6°）']);
      rows.push(['正午太阳高度角', s.maxAlt.toFixed(1) + '°']);
      rows.push(['太阳赤纬', s.decl.toFixed(2) + '°']);
      rows.push(['时区', tzSel.value + '（' + fmtOffset(offset) + '，含夏令时）']);
      out.appendChild(T.kvTable(rows));
      copyText = fmtDate(d) + ' 纬度 ' + lat + ' 经度 ' + lng + '：' +
        (s.sun && typeof s.sun === 'object'
          ? '日出 ' + fmtMin(s.sun.rise, offset) + '，日落 ' + fmtMin(s.sun.set, offset) + '，正午 ' + fmtMin(s.noon, offset)
          : '极昼/极夜');
    }
    citySel.addEventListener('change', function () {
      if (citySel.value !== 'custom') {
        var p = PRESETS[+citySel.value];
        latIn.value = p[1]; lngIn.value = p[2]; tzSel.value = p[3];
      }
      run();
    });
    T.onInput([latIn, lngIn, dateIn, tzSel], run);
    root.appendChild(toolbar(T, [
      T.btn('使用我的位置', 'btn-ghost btn-sm', function () {
        if (!navigator.geolocation) { T.toast('浏览器不支持定位'); return; }
        navigator.geolocation.getCurrentPosition(function (pos) {
          citySel.value = 'custom';
          latIn.value = pos.coords.latitude.toFixed(4);
          lngIn.value = pos.coords.longitude.toFixed(4);
          tzSel.value = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
          run(); T.toast('已定位');
        }, function () { T.toast('定位失败，请手动输入坐标'); });
      }),
      T.copyBtn(function () { return copyText; })
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '地点与日期', [
        T.field('城市预设', citySel),
        T.h('div', { class: 'row wrap' }, [T.field('纬度', latIn), T.field('经度', lngIn)]),
        T.field('时区', tzSel),
        T.field('日期', dateIn)
      ]),
      pane(T, '计算结果', [out])
    ]));
    root.appendChild(T.h('p', { class: 'hint', text: '采用 NOAA 太阳位置近似算法，日出/日落按太阳上边缘与大气折射修正（天顶角 90.833°），误差通常在 1–2 分钟内；实际可见时间受地形与天气影响。' }));
    run();
  };

  /* ================= 时区列表 ================= */
  B['tzlist'] = function (root, T) {
    var ALIAS = {
      'Asia/Shanghai': '北京 / 上海', 'Asia/Hong_Kong': '香港', 'Asia/Taipei': '台北',
      'Asia/Singapore': '新加坡', 'Asia/Tokyo': '东京', 'Asia/Seoul': '首尔',
      'Asia/Bangkok': '曼谷', 'Asia/Kolkata': '新德里', 'Asia/Dubai': '迪拜',
      'Asia/Karachi': '卡拉奇', 'Asia/Jakarta': '雅加达', 'Asia/Manila': '马尼拉',
      'Asia/Ho_Chi_Minh': '胡志明市', 'Asia/Kuala_Lumpur': '吉隆坡', 'Asia/Almaty': '阿拉木图',
      'Europe/London': '伦敦', 'Europe/Paris': '巴黎', 'Europe/Berlin': '柏林',
      'Europe/Moscow': '莫斯科', 'Europe/Madrid': '马德里', 'Europe/Rome': '罗马',
      'Europe/Amsterdam': '阿姆斯特丹', 'Europe/Zurich': '苏黎世', 'Europe/Istanbul': '伊斯坦布尔',
      'America/New_York': '纽约', 'America/Chicago': '芝加哥', 'America/Denver': '丹佛',
      'America/Los_Angeles': '洛杉矶', 'America/Toronto': '多伦多', 'America/Vancouver': '温哥华',
      'America/Mexico_City': '墨西哥城', 'America/Sao_Paulo': '圣保罗',
      'Australia/Sydney': '悉尼', 'Australia/Perth': '珀斯', 'Pacific/Auckland': '奥克兰',
      'Africa/Cairo': '开罗', 'Africa/Johannesburg': '约翰内斯堡', 'UTC': '协调世界时'
    };
    var all = [];
    try { all = Intl.supportedValuesOf('timeZone'); } catch (e) { all = Object.keys(ALIAS); }
    if (all.indexOf('UTC') < 0) all = ['UTC'].concat(all);
    var COMMON = ['Asia/Shanghai', 'Asia/Hong_Kong', 'Asia/Taipei', 'Asia/Tokyo', 'Asia/Singapore',
      'Europe/London', 'Europe/Paris', 'America/New_York', 'America/Los_Angeles', 'Australia/Sydney', 'UTC'];
    var search = T.input('text', '搜索时区或城市，如：Tokyo / 东京 / America', '');
    var out = T.h('div', { class: 'stack' });
    var timer = null;

    function isDST(tz, now) {
      var y = now.getFullYear();
      var jan = tzOffsetMin(tz, new Date(Date.UTC(y, 0, 15)));
      var jul = tzOffsetMin(tz, new Date(Date.UTC(y, 6, 15)));
      if (jan === jul) return false;
      return tzOffsetMin(tz, now) === Math.max(jan, jul);
    }
    function render() {
      var q = search.value.trim().toLowerCase();
      var list = q
        ? all.filter(function (tz) {
            return tz.toLowerCase().indexOf(q) >= 0 || (ALIAS[tz] && ALIAS[tz].indexOf(search.value.trim()) >= 0);
          }).slice(0, 60)
        : COMMON;
      var now = new Date();
      var localOff = -now.getTimezoneOffset();
      out.innerHTML = '';
      if (!list.length) { out.appendChild(T.h('div', { class: 'error', text: '没有匹配的时区' })); return; }
      var tb = T.h('tbody');
      list.forEach(function (tz) {
        var p = tzParts(tz, now), off = tzOffsetMin(tz, now);
        var diff = (off - localOff) / 60;
        var diffStr = diff === 0 ? '与本地相同' : '比本地' + (diff > 0 ? '快 ' : '慢 ') +
          Math.abs(diff).toString().replace(/\.5$/, '.5') + ' 小时';
        var tr = T.h('tr', {}, [
          T.h('th', { text: (ALIAS[tz] ? ALIAS[tz] + ' · ' : '') + tz }),
          T.h('td', { text: p.year + '-' + p.month + '-' + p.day + ' ' + pad(+p.hour % 24) + ':' + p.minute + ':' + p.second }),
          T.h('td', { text: fmtOffset(off) + ' · ' + diffStr + (isDST(tz, now) ? ' · 夏令时中' : '') })
        ]);
        tr.style.cursor = 'pointer';
        tr.title = '点击复制时区名';
        tr.addEventListener('click', function () { T.copyText(tz); });
        tb.appendChild(tr);
      });
      out.appendChild(T.h('table', { class: 'kv' }, tb));
      out.appendChild(T.h('p', { class: 'hint', text: (q ? '共 ' + list.length + ' 条（最多显示 60 条）' : '常用时区') +
        ' · 每 10 秒刷新 · 点击一行复制 IANA 时区名 · 本地时区 ' +
        (Intl.DateTimeFormat().resolvedOptions().timeZone || '') + '（' + fmtOffset(localOff) + '）' }));
    }
    T.onInput([search], render);
    root.appendChild(T.h('div', { class: 'stack' }, [
      pane(T, '搜索时区（共 ' + all.length + ' 个 IANA 时区）', [search]),
      out
    ]));
    render();
    timer = setInterval(function () { if (document.body.contains(out)) render(); else clearInterval(timer); }, 10000);
  };

  /* ================= 在线闹钟 ================= */
  B['alarm'] = function (root, T) {
    var KEY = 'box_alarms_v1';
    var alarms = T.store.get(KEY, []);
    var timeIn = T.input('time', '', '07:30');
    var labelIn = T.input('text', '标签，如：起床', '');
    var repeat = T.seg([['once', '仅一次'], ['daily', '每天'], ['weekday', '工作日']], 'daily');
    var listEl = T.h('div', { class: 'stack' });
    var clockEl = T.h('div', { class: 'big-display' });
    var nextEl = T.h('p', { class: 'hint', style: 'text-align:center' });
    var audioCtx = null, ringTimer = null, overlay = null, snoozeUntil = null, lastFired = {};

    function save() { T.store.set(KEY, alarms); }
    function beep() {
      try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        var t = audioCtx.currentTime;
        [0, 0.25, 0.5].forEach(function (off) {
          var o = audioCtx.createOscillator(), g = audioCtx.createGain();
          o.type = 'sine'; o.frequency.value = 880;
          g.gain.setValueAtTime(0.0001, t + off);
          g.gain.exponentialRampToValueAtTime(0.35, t + off + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.22);
          o.connect(g); g.connect(audioCtx.destination);
          o.start(t + off); o.stop(t + off + 0.25);
        });
      } catch (e) { /* audio unavailable */ }
    }
    function stopRing() {
      if (ringTimer) { clearInterval(ringTimer); ringTimer = null; }
      if (overlay) { overlay.remove(); overlay = null; }
    }
    function fire(alarm) {
      beep();
      ringTimer = setInterval(beep, 1200);
      overlay = T.h('div', {
        style: 'position:fixed;inset:0;z-index:9999;background:rgba(10,10,12,.92);color:#fff;' +
          'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;padding:24px'
      }, [
        T.h('div', { style: 'font-size:64px;font-weight:700', text: alarm.time }),
        T.h('div', { style: 'font-size:24px', text: alarm.label || '闹钟' }),
        T.h('div', { class: 'row wrap' }, [
          T.btn('稍后 5 分钟', 'btn-ghost', function () {
            snoozeUntil = { at: Date.now() + 5 * 60000, alarm: alarm }; stopRing(); T.toast('5 分钟后再提醒');
          }),
          T.btn('关闭闹钟', 'btn-primary', function () { stopRing(); })
        ])
      ]);
      document.body.appendChild(overlay);
      if (window.Notification && Notification.permission === 'granted') {
        try { new Notification('闹钟 ' + alarm.time, { body: alarm.label || '到时间了' }); } catch (e) {}
      }
      if (alarm.repeat === 'once') { alarm.on = false; save(); render(); }
    }
    function nextFire(alarm, now) {
      if (!alarm.on) return null;
      var p = alarm.time.split(':');
      for (var add = 0; add < 8; add++) {
        var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add, +p[0], +p[1], 0);
        if (d <= now) continue;
        if (alarm.repeat === 'weekday' && (d.getDay() === 0 || d.getDay() === 6)) continue;
        return d;
      }
      return null;
    }
    function render() {
      listEl.innerHTML = '';
      if (!alarms.length) listEl.appendChild(T.h('p', { class: 'hint', text: '还没有闹钟，在上方添加一个。' }));
      alarms.forEach(function (a, i) {
        var ck = T.checkbox('启用', a.on);
        ck.box.addEventListener('change', function () { a.on = ck.box.checked; save(); render(); });
        listEl.appendChild(T.h('div', { class: 'row wrap' }, [
          T.h('strong', { style: 'font-size:22px', text: a.time }),
          T.h('span', { text: a.label || '闹钟' }),
          T.h('span', { class: 'chip', text: a.repeat === 'once' ? '仅一次' : a.repeat === 'daily' ? '每天' : '工作日' }),
          ck,
          T.btn('删除', 'btn-ghost btn-sm', function () { alarms.splice(i, 1); save(); render(); })
        ]));
      });
    }
    function tick() {
      if (!document.body.contains(clockEl)) { stopRing(); return; }
      var now = new Date();
      clockEl.textContent = pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
      var soon = null;
      alarms.forEach(function (a) {
        var n = nextFire(a, now);
        if (n && (!soon || n < soon.at)) soon = { at: n, alarm: a };
        var key = a.time + '|' + fmtDate(now);
        if (a.on && pad(now.getHours()) + ':' + pad(now.getMinutes()) === a.time &&
            now.getSeconds() < 2 && lastFired[key] !== a) {
          if (a.repeat === 'weekday' && (now.getDay() === 0 || now.getDay() === 6)) return;
          lastFired[key] = a; fire(a);
        }
      });
      if (snoozeUntil && Date.now() >= snoozeUntil.at) {
        var s = snoozeUntil; snoozeUntil = null; fire(s.alarm);
      }
      nextEl.textContent = snoozeUntil
        ? '稍后提醒将在 ' + new Date(snoozeUntil.at).toLocaleTimeString() + ' 响铃'
        : soon ? '下一个闹钟：' + soon.alarm.time + (soon.alarm.label ? '（' + soon.alarm.label + '）' : '') +
            '，还有 ' + Math.max(1, Math.round((soon.at - now) / 60000)) + ' 分钟'
          : '没有已启用的闹钟';
      setTimeout(tick, 500);
    }
    root.appendChild(toolbar(T, [
      T.btn('试听铃声', 'btn-ghost btn-sm', beep),
      T.btn('开启浏览器通知', 'btn-ghost btn-sm', function () {
        if (!window.Notification) { T.toast('浏览器不支持通知'); return; }
        Notification.requestPermission().then(function (p) {
          T.toast(p === 'granted' ? '通知已开启' : '通知未授权，将只用页面响铃');
        });
      })
    ]));
    root.appendChild(T.h('div', { class: 'stack' }, [
      clockEl, nextEl,
      pane(T, '添加闹钟', [
        T.h('div', { class: 'row wrap' }, [T.field('时间', timeIn), T.field('标签', labelIn)]),
        T.field('重复', repeat),
        T.btn('添加闹钟', 'btn-primary', function () {
          if (!/^\d{2}:\d{2}$/.test(timeIn.value)) { T.toast('请选择时间'); return; }
          alarms.push({ time: timeIn.value, label: labelIn.value.trim(), repeat: repeat.get(), on: true });
          alarms.sort(function (a, b) { return a.time < b.time ? -1 : 1; });
          labelIn.value = ''; save(); render(); T.toast('闹钟已添加');
        })
      ]),
      pane(T, '我的闹钟（保存在本机浏览器）', [listEl]),
      T.h('p', { class: 'hint', text: '重要：闹钟只在本页面保持打开时有效，关闭标签页或电脑休眠后不会响铃；请勿把重要事项只托付给网页闹钟。' })
    ]));
    render(); tick();
  };

  /* ================= 随机分组 ================= */
  B['groupgen'] = function (root, T) {
    var namesIn = T.textarea('每行一个名字；带权重写成「名字,权重」或「名字 权重」', 10);
    namesIn.value = ['张三,3', '李四,2', '王五,2', '赵六', '钱七', '孙八', '周九', '吴十', '郑一', '冯二', '陈三', '褚四'].join('\n');
    var mode = T.seg([['groups', '按组数'], ['per', '按每组人数']], 'groups', function () { syncLabel(); });
    var numIn = T.input('number', '组数', '3');
    var numLabel = T.h('span', { class: 'field-label', text: '分成几组' });
    var balanceCk = T.checkbox('均衡权重（权重大的优先分到轻组）', true);
    var out = T.h('div', { class: 'stack' });
    var err = T.errorBox();
    var groups = [];

    function syncLabel() { numLabel.textContent = mode.get() === 'groups' ? '分成几组' : '每组人数'; }
    function parse() {
      return namesIn.value.split(/\n/).map(function (line) {
        var s = line.trim(); if (!s) return null;
        var m = /^(.*?)[,，\s]+(\d+(?:\.\d+)?)$/.exec(s);
        if (m && m[1].trim()) return { name: m[1].trim(), weight: parseFloat(m[2]) };
        return { name: s, weight: 1 };
      }).filter(Boolean);
    }
    function run() {
      err.clear();
      var people = parse();
      var n = parseInt(numIn.value, 10);
      if (people.length < 2) { err.show('至少输入 2 个名字（每行一个）'); return; }
      if (!(n >= 1)) { err.show('请输入有效的' + (mode.get() === 'groups' ? '组数' : '每组人数')); return; }
      var gCount = mode.get() === 'groups' ? n : Math.ceil(people.length / n);
      if (gCount > people.length) { err.show('组数不能多于人数（共 ' + people.length + ' 人）'); return; }
      groups = [];
      for (var i = 0; i < gCount; i++) groups.push({ members: [], weight: 0 });
      var order = shuffle(people);
      if (balanceCk.box.checked) {
        order.sort(function (a, b) { return b.weight - a.weight; });
        order.forEach(function (p) {
          var target = groups.reduce(function (min, g) {
            return (g.weight < min.weight || (g.weight === min.weight && g.members.length < min.members.length)) ? g : min;
          }, groups[0]);
          target.members.push(p); target.weight += p.weight;
        });
      } else {
        order.forEach(function (p, i) {
          var g = groups[i % gCount];
          g.members.push(p); g.weight += p.weight;
        });
      }
      groups.forEach(function (g) { g.members = shuffle(g.members); });
      out.innerHTML = '';
      out.appendChild(T.statGrid([
        [String(people.length), '总人数'], [String(gCount), '组数'],
        [groups.map(function (g) { return g.members.length; }).join(' / '), '每组人数']
      ]));
      var grid = T.h('div', { class: 'tool-grid' });
      groups.forEach(function (g, i) {
        grid.appendChild(pane(T, '第 ' + (i + 1) + ' 组（' + g.members.length + ' 人，权重 ' +
          (Math.round(g.weight * 100) / 100) + '）', [
          T.h('div', { class: 'row wrap' }, g.members.map(function (p) {
            return T.h('span', { class: 'chip', text: p.name + (p.weight !== 1 ? ' ×' + p.weight : '') });
          }))
        ]));
      });
      out.appendChild(grid);
    }
    function asText() {
      return groups.map(function (g, i) {
        return '第 ' + (i + 1) + ' 组：' + g.members.map(function (p) { return p.name; }).join('、');
      }).join('\n');
    }
    root.appendChild(toolbar(T, [
      T.btn('重新随机分组', 'btn-primary', run),
      T.copyBtn(asText, '复制结果'),
      T.btn('导出 TXT', 'btn-ghost btn-sm', function () { T.download('groups.txt', asText()); }),
      T.btn('导出 CSV', 'btn-ghost btn-sm', function () {
        var rows = ['组别,姓名,权重'];
        groups.forEach(function (g, i) {
          g.members.forEach(function (p) { rows.push((i + 1) + ',"' + p.name.replace(/"/g, '""') + '",' + p.weight); });
        });
        T.download('groups.csv', '﻿' + rows.join('\n'), 'text/csv;charset=utf-8');
      }),
      T.btn('导出 JSON', 'btn-ghost btn-sm', function () {
        T.download('groups.json', JSON.stringify(groups.map(function (g) {
          return g.members.map(function (p) { return { name: p.name, weight: p.weight }; });
        }), null, 2), 'application/json');
      })
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '名单', [namesIn]),
      pane(T, '分组方式', [
        T.field('方式', mode),
        T.h('label', { class: 'field' }, [numLabel, numIn]),
        balanceCk,
        T.btn('开始分组', 'btn-primary', run)
      ])
    ]));
    root.appendChild(err.el);
    root.appendChild(out);
    run();
  };
})();
