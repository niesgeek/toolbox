/* cfi.ccwu.cc — v3.8.0 Chinese Resident ID Validator (toolfk-inspired)
   idcard: validate and parse 18-digit / legacy 15-digit mainland resident ID numbers locally. */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  const PROVINCES = {
    '11': '北京市', '12': '天津市', '13': '河北省', '14': '山西省', '15': '内蒙古自治区',
    '21': '辽宁省', '22': '吉林省', '23': '黑龙江省',
    '31': '上海市', '32': '江苏省', '33': '浙江省', '34': '安徽省', '35': '福建省', '36': '江西省', '37': '山东省',
    '41': '河南省', '42': '湖北省', '43': '湖南省', '44': '广东省', '45': '广西壮族自治区', '46': '海南省',
    '50': '重庆市', '51': '四川省', '52': '贵州省', '53': '云南省', '54': '西藏自治区',
    '61': '陕西省', '62': '甘肃省', '63': '青海省', '64': '宁夏回族自治区', '65': '新疆维吾尔自治区',
    '71': '台湾省', '81': '香港特别行政区', '82': '澳门特别行政区'
  };
  const WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  const CHECK_MAP = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];
  const SAMPLE = '110101199003071233';

  function checkDigit(base17) {
    let sum = 0;
    for (let i = 0; i < 17; i++) sum += Number(base17[i]) * WEIGHTS[i];
    return CHECK_MAP[sum % 11];
  }

  function parseBirth(y, m, d) {
    if (y < 1900 || y > 2100) return null;
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    const today = new Date();
    const nowUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    if (dt.getTime() > nowUtc) return null;
    let age = today.getFullYear() - y;
    const md = (today.getMonth() + 1) * 100 + today.getDate();
    if (md < m * 100 + d) age -= 1;
    return { y, m, d, iso: y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'), age };
  }

  function validate(raw) {
    const s = String(raw || '').trim().replace(/\s+/g, '').toUpperCase();
    if (!s) return { empty: true, errors: [] };
    const errors = [];
    let version = 18, base17 = '', checkProvided = '', code18 = '';

    if (/^\d{15}$/.test(s)) {
      version = 15;
      const yy = Number(s.slice(6, 8));
      const y = 1900 + yy;
      const m = Number(s.slice(8, 10)), d = Number(s.slice(10, 12));
      const seq = s.slice(12, 15);
      base17 = s.slice(0, 6) + '19' + s.slice(6, 12) + seq;
      checkProvided = '';
      code18 = base17 + checkDigit(base17);
    } else if (/^\d{17}[\dX]$/.test(s)) {
      version = 18; base17 = s.slice(0, 17); checkProvided = s[17]; code18 = s;
    } else {
      if (s.length === 18) errors.push('前 17 位必须全部是数字，最后一位只能是数字或字母 X。');
      else errors.push('号码长度应为 18 位（或旧版 15 位），当前为 ' + s.length + ' 位。');
      return { ok: false, raw: s, errors };
    }

    const area = code18.slice(0, 6);
    const provinceCode = area.slice(0, 2);
    const province = PROVINCES[provinceCode] || '';
    if (!province) errors.push('前 2 位省级行政区划代码「' + provinceCode + '」不存在。');
    if (area.slice(2) === '0000') errors.push('前 6 位行政区划代码不能以 0000 结尾。');
    if (provinceCode === '71' || provinceCode === '81' || provinceCode === '82') {
      errors.push('当前解析主要针对大陆居民身份证号码，港澳台居民居住证编号规则不同，请以官方核验为准。');
    }

    const birth = parseBirth(Number(code18.slice(6, 10)), Number(code18.slice(10, 12)), Number(code18.slice(12, 14)));
    if (!birth) errors.push('第 7–14 位出生日期无效（不存在或晚于今天）。');

    const seq = code18.slice(14, 17);
    const gender = (Number(seq[2]) % 2 === 1) ? '男' : '女';
    const expected = checkDigit(base17);
    if (version === 18) {
      if (checkProvided !== expected) errors.push('校验位不一致：第 18 位是「' + checkProvided + '」，按前 17 位计算应为「' + expected + '」。');
    }
    if (errors.length) {
      return { ok: false, version, raw: s, code18, area, provinceCode, province, birth, gender, seq, checkProvided, checkExpected: expected, errors };
    }
    return { ok: true, version, raw: s, code18, area, provinceCode, province, birth, gender, seq, checkProvided: version === 18 ? checkProvided : expected, checkExpected: expected, errors: [] };
  }

  BT.idcard = function (root, ctx) {
    root.innerHTML = `
      <div class="panel idc-panel">
        <div class="field">
          <label class="field-label" for="idcInput">身份证号码 <span>18 位现行号码，或旧版 15 位号码（自动升位）</span></label>
          <div class="idc-input-row">
            <input class="input input-mono" id="idcInput" type="text" maxlength="22" placeholder="例如 110101199003071233" spellcheck="false" autocomplete="off" autocapitalize="characters">
            <button class="btn btn-ghost btn-sm" type="button" id="idcSample">填入示例</button>
          </div>
        </div>
        <div class="alert alert-info" id="idcStatus">输入身份证号码后，会立即在本机校验校验位，并解析出生日期、性别与省级地区。</div>
        <div class="stat-tiles" id="idcTiles" hidden></div>
        <div class="result-box" id="idcResult" hidden>
          <div class="result-head"><span class="result-title">解析结果</span><button class="btn btn-xs btn-primary" type="button" id="idcCopy">复制规范化号码</button></div>
          <div id="idcTable"></div>
        </div>
        <div class="alert alert-info">身份证号码只在本机浏览器内校验，不会上传或写入任何记录。校验位正确只说明号码结构符合编码规则，不代表该号码真实存在或属于输入者本人。</div>
        <p class="hint">校验规则依据 GB 11643：前 6 位为行政区划代码，第 7–14 位为出生日期，第 15–17 位为顺序码（末位奇数为男、偶数为女），第 18 位为 ISO 7064:1983 MOD 11-2 校验码。行政区划仅核验到省级代码，不展开区县名称。</p>
      </div>`;
    const input = $('#idcInput', root), status = $('#idcStatus', root), tiles = $('#idcTiles', root), result = $('#idcResult', root), table = $('#idcTable', root), copyBtn = $('#idcCopy', root);
    let current = null;

    function render() {
      const res = validate(input.value);
      current = res;
      if (res.empty) {
        status.className = 'alert alert-info';
        status.textContent = '输入身份证号码后，会立即在本机校验校验位，并解析出生日期、性别与省级地区。';
        tiles.hidden = true; result.hidden = true; tiles.innerHTML = ''; return;
      }
      if (!res.ok) {
        status.className = 'alert alert-error';
        status.innerHTML = '<strong>校验未通过：</strong>' + res.errors.map((x) => esc(x)).join('；');
        tiles.hidden = true; result.hidden = true; tiles.innerHTML = ''; return;
      }
      status.className = 'alert alert-ok';
      status.innerHTML = '✓ 校验通过：' + (res.version === 15 ? '旧版 15 位号码结构有效，已自动补全国标 18 位校验码。' : '18 位号码校验位一致，出生日期与省级行政区划代码有效。');
      tiles.hidden = false; result.hidden = false;
      tiles.innerHTML = K.statTiles([
        ['校验结果', res.version === 15 ? '结构有效 · 15 位' : '校验通过', res.version === 15 ? '已升位为 18 位' : '校验码一致'],
        ['出生日期', res.birth.iso, res.birth.age + ' 岁'],
        ['性别', res.gender, '顺序码 ' + res.seq + '，第 17 位' + (Number(res.seq[2]) % 2 === 1 ? '为奇数' : '为偶数')],
        ['登记省份', res.province, '行政区划 ' + res.area]
      ], 0);
      const rows = [
        ['规范化号码', res.code18 + (res.version === 15 ? '（由原 15 位号码 ' + res.raw + ' 推算）' : '')],
        ['号码版本', res.version === 15 ? '旧版 15 位（无校验码，已升位）' : '现行 18 位居民身份证'],
        ['行政区划代码', res.area + ' · ' + res.province + '（仅核验省级代码，不展开区县）'],
        ['出生日期', res.birth.iso + '（' + res.birth.age + ' 岁）'],
        ['性别', res.gender + '（顺序码 ' + res.seq + '，第 17 位' + (Number(res.seq[2]) % 2 === 1 ? '为奇数 → 男' : '为偶数 → 女') + '）'],
        ['校验位', '第 18 位：' + res.checkProvided + ' · 按前 17 位计算：' + res.checkExpected + ' · 一致']
      ];
      table.innerHTML = K.table(['项目', '结果'], rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="mono">${esc(v)}</td></tr>`));
    }

    input.addEventListener('input', K.debounce(render, 80));
    $('#idcSample', root).addEventListener('click', () => { input.value = SAMPLE; render(); input.focus(); });
    copyBtn.addEventListener('click', () => {
      if (current && current.ok) ctx.copy(current.code18, '规范化身份证号码已复制');
      else ctx.toast('暂无可复制的有效号码');
    });
    render();
  };
})();