/* ==========================================================================
   cfi.ccwu.cc — v3.5.0 additions (inspired by it-tools.tech audit)
   dockercompose · Docker Run 转 Compose
   bcrypt · Bcrypt 哈希与校验
   bip39 · BIP39 助记词
   emailnorm · 邮箱地址清洗
   eta · 完成时间估算
   asciiart · ASCII 艺术字
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  /* ======================================================================
     1. Docker Run → Docker Compose
     ====================================================================== */
  const DC_SAMPLE = `docker run -d --name my-nginx \\
  -p 8080:80 -p 8443:443 \\
  -v /data/nginx:/etc/nginx/conf.d:ro \\
  -e TZ=Asia/Shanghai -e NODE_ENV=production \\
  --restart unless-stopped --network web --hostname nginx \\
  --memory 512m --cpus 1.5 --cap-add NET_ADMIN \\
  --label com.example.owner=box \\
  nginx:1.27-alpine nginx -g "daemon off;"`;

  const DC_VALUE_FLAGS = {
    '--name': 'name',
    '-p': 'ports', '--publish': 'ports',
    '-v': 'volumes', '--volume': 'volumes',
    '-e': 'env', '--env': 'env', '--env-file': 'envFile',
    '-h': 'hostname', '--hostname': 'hostname',
    '-w': 'workdir', '--workdir': 'workdir',
    '-u': 'user', '--user': 'user',
    '--entrypoint': 'entrypoint', '--restart': 'restart',
    '--network': 'network', '--net': 'network', '--platform': 'platform',
    '-m': 'memory', '--memory': 'memory', '--memory-swap': 'memorySwap',
    '--cpus': 'cpus', '--cpu-shares': 'cpuShares', '--shm-size': 'shmSize',
    '--stop-signal': 'stopSignal', '--stop-timeout': 'stopTimeout',
    '--health-cmd': 'healthCmd', '--health-interval': 'healthInterval',
    '--health-timeout': 'healthTimeout', '--health-retries': 'healthRetries',
    '--health-start-period': 'healthStart',
    '--log-driver': 'logDriver', '--log-opt': 'logOpt',
    '--pid': 'pid', '--ipc': 'ipc',
    '--cap-add': 'capAdd', '--cap-drop': 'capDrop',
    '--device': 'devices', '--label': 'labels', '-l': 'labels',
    '--tmpfs': 'tmpfs', '--add-host': 'addHost', '--group-add': 'groupAdd',
    '--security-opt': 'securityOpt', '--sysctl': 'sysctl', '--expose': 'expose',
    '--mount': 'mount', '--network-alias': 'netAlias', '--pull': 'pull',
    '--label-file': 'labelFile', '--cidfile': 'cidfile', '--runtime': 'runtime',
    '--gpus': 'gpus', '--link': 'link', '--dns': 'dns', '--dns-search': 'dnsSearch',
    '--dns-option': 'dnsOpt', '--mac-address': 'mac', '--ip': 'ip', '--ip6': 'ip6',
    '--volume-driver': 'volumeDriver', '--cpu-period': 'cpuPeriod',
    '--cpu-quota': 'cpuQuota', '--cpuset-cpus': 'cpuset', '--blkio-weight': 'blkio',
    '--oom-score-adj': 'oomScore', '--pids-limit': 'pidsLimit', '--ulimit': 'ulimit',
  };
  const DC_BOOL_FLAGS = {
    '-d': 'detach', '--detach': 'detach', '--rm': 'rm',
    '-i': 'interactive', '--interactive': 'interactive',
    '-t': 'tty', '--tty': 'tty', '--privileged': 'privileged',
    '--init': 'init', '--read-only': 'readOnly', '--no-healthcheck': 'noHealthcheck',
    '-P': 'publishAll', '--publish-all': 'publishAll', '--oom-kill-disable': 'oomKillDisable',
  };
  const DC_SHORT_VALUE = { p: 'ports', v: 'volumes', e: 'env', h: 'hostname', w: 'workdir', u: 'user', m: 'memory', l: 'labels' };
  const DC_UNSUPPORTED = new Set([
    'mount', 'netAlias', 'pull', 'labelFile', 'cidfile', 'runtime', 'gpus', 'link', 'dns', 'dnsSearch',
    'dnsOpt', 'mac', 'ip', 'ip6', 'volumeDriver', 'cpuPeriod', 'cpuQuota', 'cpuset', 'blkio', 'oomScore',
    'pidsLimit', 'ulimit',
  ]);

  function dcJoinContinuations(text) {
    const src = String(text || '').replace(/\r\n?/g, '\n');
    let out = '';
    let quote = null;
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (quote) {
        if (ch === '\\' && quote === '"' && i + 1 < src.length) { out += ch + src[++i]; continue; }
        if (ch === quote) quote = null;
        out += ch;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; out += ch; continue; }
      if (ch === '\\') {
        const rest = src.slice(i + 1);
        const m = rest.match(/^[ \t]*\n/);
        if (m) { out += ' '; i += m[0].length; continue; }
        if (/^[ \t]*$/.test(rest)) { out += ' '; continue; }
        out += ch;
        continue;
      }
      out += ch;
    }
    return out;
  }

  function dcTokenize(text) {
    const joined = dcJoinContinuations(text);
    const tokens = [];
    let cur = '';
    let has = false;
    let quote = null;
    for (let i = 0; i < joined.length; i++) {
      const ch = joined[i];
      if (quote) {
        if (ch === quote) { quote = null; continue; }
        if (ch === '\\' && quote === '"' && i + 1 < joined.length) { cur += joined[++i]; has = true; continue; }
        cur += ch; has = true; continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; has = true; continue; }
      if (/\s/.test(ch)) {
        if (has) { tokens.push(cur); cur = ''; has = false; }
        continue;
      }
      if (ch === '\\' && i + 1 < joined.length) { cur += joined[++i]; has = true; continue; }
      cur += ch; has = true;
    }
    if (quote) throw new Error('命令里的引号没有闭合');
    if (has) tokens.push(cur);
    return tokens;
  }

  function dcScalar(value) {
    const s = String(value);
    if (!s) return '""';
    if (/^[A-Za-z0-9_][A-Za-z0-9_./:@+=-]*$/.test(s)
      && !/^(true|false|null|yes|no|on|off|~)$/i.test(s)
      && !/^\d+(:\d+)+$/.test(s)
      && !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)
      && !/^\d{4}-\d{2}-\d{2}/.test(s)) return s;
    return JSON.stringify(s);
  }

  function dcDuration(value) {
    const s = String(value == null ? '' : value).trim();
    if (/^\d+(\.\d+)?$/.test(s)) return s + 's';
    return s;
  }

  function dcLookupFlag(flag) {
    return Object.prototype.hasOwnProperty.call(DC_VALUE_FLAGS, flag) ? DC_VALUE_FLAGS[flag] : '';
  }

  function parseDockerRun(raw) {
    const tokens = dcTokenize(raw);
    if (!tokens.length) throw new Error('请输入 docker run 命令');
    let i = 0;
    if (tokens[0] === 'docker') {
      i = 1;
      if (tokens[i] === 'container') i++;
      if (tokens[i] === 'run') i++;
      else throw new Error('命令需要以 docker run 开头');
    } else if (tokens[0] === 'run') {
      i = 1;
    } else {
      throw new Error('命令需要以 docker run 开头');
    }

    const st = {
      name: '', image: '', restarts: '', hostname: '', user: '', workdir: '', platform: '', entrypoint: '',
      ports: [], volumes: [], env: [], envFile: [], expose: [], labels: [], devices: [], tmpfs: [],
      capAdd: [], capDrop: [], addHost: [], groupAdd: [], securityOpt: [],
      networkMode: '', customNetworks: [],
      memory: '', memorySwap: '', cpus: '', cpuShares: '', shmSize: '',
      stopSignal: '', stopTimeout: '', healthCmd: '', healthInterval: '', healthTimeout: '',
      healthRetries: '', healthStart: '', logDriver: '', logOpts: [], sysctls: [],
      pid: '', ipc: '', stdinOpen: false, tty: false, privileged: false, init: false, readOnly: false,
      noHealthcheck: false,
    };
    const warnings = [];
    let commandArgs = [];
    let image = '';
    let flagsOn = true;

    function consumeBool(flag) {
      const kind = DC_BOOL_FLAGS[flag];
      if (kind === 'detach') return;
      if (kind === 'rm') { warnings.push('--rm 在 Compose 服务中没有对应字段；临时运行可用 docker compose run --rm 服务名'); return; }
      if (kind === 'interactive') { st.stdinOpen = true; return; }
      if (kind === 'tty') { st.tty = true; return; }
      if (kind === 'privileged') { st.privileged = true; return; }
      if (kind === 'init') { st.init = true; return; }
      if (kind === 'readOnly') { st.readOnly = true; return; }
      if (kind === 'noHealthcheck') { st.noHealthcheck = true; return; }
      if (kind === 'publishAll') { warnings.push('-P / --publish-all 需要显式端口映射，Compose 中未自动转换'); return; }
      if (kind === 'oomKillDisable') { warnings.push('暂不支持 --oom-kill-disable（已忽略）'); }
    }

    function consumeValue(flag, value) {
      const kind = dcLookupFlag(flag);
      if (!kind) return;
      if (DC_UNSUPPORTED.has(kind)) {
        warnings.push(`暂不支持 ${flag}${value != null && value !== '' ? ' ' + value : ''}（已忽略）`);
        return;
      }
      switch (kind) {
        case 'name': st.name = value; break;
        case 'ports': st.ports.push(value); break;
        case 'volumes': st.volumes.push(value); break;
        case 'env': st.env.push(value); break;
        case 'envFile': st.envFile.push(value); break;
        case 'hostname': st.hostname = value; break;
        case 'workdir': st.workdir = value; break;
        case 'user': st.user = value; break;
        case 'entrypoint': st.entrypoint = value; break;
        case 'restart': st.restarts = value; break;
        case 'platform': st.platform = value; break;
        case 'network':
          if (value === 'bridge' || value === 'default') break;
          if (value === 'host' || value === 'none' || value.startsWith('container:')) {
            st.networkMode = value;
            st.customNetworks = [];
          } else {
            st.networkMode = '';
            st.customNetworks = [value];
          }
          break;
        case 'memory': st.memory = value; break;
        case 'memorySwap': st.memorySwap = value; break;
        case 'cpus': st.cpus = value; break;
        case 'cpuShares': st.cpuShares = value; break;
        case 'shmSize': st.shmSize = value; break;
        case 'stopSignal': st.stopSignal = value; break;
        case 'stopTimeout': st.stopTimeout = value; break;
        case 'healthCmd': st.healthCmd = value; break;
        case 'healthInterval': st.healthInterval = value; break;
        case 'healthTimeout': st.healthTimeout = value; break;
        case 'healthRetries': st.healthRetries = value; break;
        case 'healthStart': st.healthStart = value; break;
        case 'logDriver': st.logDriver = value; break;
        case 'logOpt': st.logOpts.push(value); break;
        case 'pid': st.pid = value; break;
        case 'ipc': st.ipc = value; break;
        case 'capAdd': st.capAdd.push(value); break;
        case 'capDrop': st.capDrop.push(value); break;
        case 'devices': st.devices.push(value); break;
        case 'labels': st.labels.push(value); break;
        case 'tmpfs': st.tmpfs.push(value); break;
        case 'addHost': st.addHost.push(value); break;
        case 'groupAdd': st.groupAdd.push(value); break;
        case 'securityOpt': st.securityOpt.push(value); break;
        case 'sysctl': st.sysctls.push(value); break;
        case 'expose': st.expose.push(value); break;
        default: warnings.push(`暂不支持 ${flag}（已忽略）`);
      }
    }

    while (i < tokens.length) {
      const tok = tokens[i];
      if (flagsOn && tok === '--') { flagsOn = false; i++; continue; }
      if (flagsOn && tok.startsWith('-') && tok !== '-') {
        if (tok.startsWith('--')) {
          const eq = tok.indexOf('=');
          const name = eq >= 0 ? tok.slice(0, eq) : tok;
          const hasEq = eq >= 0;
          const inlineVal = hasEq ? tok.slice(eq + 1) : '';
          if (Object.prototype.hasOwnProperty.call(DC_VALUE_FLAGS, name)) {
            let value = inlineVal;
            if (!hasEq) {
              if (i + 1 >= tokens.length) throw new Error(`选项 ${name} 缺少参数`);
              value = tokens[++i];
            }
            consumeValue(name, value);
          } else if (Object.prototype.hasOwnProperty.call(DC_BOOL_FLAGS, name)) {
            if (hasEq) throw new Error(`布尔选项 ${name} 不接受参数`);
            consumeBool(name);
          } else {
            warnings.push(`未识别的选项 ${name}（已忽略）`);
          }
        } else {
          const chars = tok.slice(1);
          if (chars.length === 1) {
            const flag = '-' + chars;
            if (Object.prototype.hasOwnProperty.call(DC_VALUE_FLAGS, flag)) {
              if (i + 1 >= tokens.length) throw new Error(`选项 ${flag} 缺少参数`);
              consumeValue(flag, tokens[++i]);
            } else if (Object.prototype.hasOwnProperty.call(DC_BOOL_FLAGS, flag)) {
              consumeBool(flag);
            } else {
              warnings.push(`未识别的选项 ${tok}（已忽略）`);
            }
          } else if (DC_SHORT_VALUE[chars[0]]) {
            let value = chars.slice(1);
            if (value.startsWith('=')) value = value.slice(1);
            consumeValue('-' + chars[0], value);
          } else if (chars.split('').every((c) => Object.prototype.hasOwnProperty.call(DC_BOOL_FLAGS, '-' + c))) {
            chars.split('').forEach((c) => consumeBool('-' + c));
          } else {
            const unknown = chars.split('').find((c) => !Object.prototype.hasOwnProperty.call(DC_BOOL_FLAGS, '-' + c) && !DC_SHORT_VALUE[c]);
            const allBoolExcept = chars.split('').every((c) => Object.prototype.hasOwnProperty.call(DC_BOOL_FLAGS, '-' + c) || c === unknown);
            if (allBoolExcept && unknown) {
              chars.split('').forEach((c) => { if (c !== unknown) consumeBool('-' + c); });
              warnings.push(`未识别的短选项 -${unknown}（已忽略）`);
            } else {
              warnings.push(`未识别的短选项 ${tok}（已忽略）`);
            }
          }
        }
        i++;
        continue;
      }
      if (!image) { image = tok; flagsOn = false; }
      else commandArgs.push(tok);
      i++;
    }

    if (!image) throw new Error('缺少镜像名称：docker run [OPTIONS] IMAGE [COMMAND] [ARG...]');
    st.image = image;
    st.commandArgs = commandArgs;
    let serviceName = '';
    if (st.name) {
      if (/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(st.name)) {
        serviceName = st.name;
      } else {
        serviceName = st.name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[^A-Za-z0-9]+/, '') || 'app';
        warnings.push(`--name ${st.name} 不符合 Compose 服务名规则，服务名已规范为 ${serviceName}（container_name 保留原值）`);
      }
    } else {
      let base = image.split('@')[0];
      base = base.slice(base.lastIndexOf('/') + 1);
      const colon = base.lastIndexOf(':');
      if (colon > 0) base = base.slice(0, colon);
      serviceName = base.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[^A-Za-z0-9]+/, '') || 'app';
    }
    const health = {};
    if (st.healthCmd) health.test = ['CMD-SHELL', st.healthCmd];
    if (st.healthInterval) health.interval = dcDuration(st.healthInterval);
    if (st.healthTimeout) health.timeout = dcDuration(st.healthTimeout);
    if (st.healthRetries) {
      if (/^\d+$/.test(String(st.healthRetries).trim())) health.retries = parseInt(st.healthRetries, 10);
      else warnings.push(`--health-retries 需要整数，已忽略：${st.healthRetries}`);
    }
    if (st.healthStart) health.start_period = dcDuration(st.healthStart);
    if (st.noHealthcheck) health.disable = true;

    return { st, serviceName, warnings, health };
  }

  function buildComposeYaml(parsed) {
    const { st, serviceName, health } = parsed;
    const L = [];
    L.push('services:');
    L.push(`  ${dcScalar(serviceName)}:`);
    L.push(`    image: ${dcScalar(st.image)}`);
    if (st.name) L.push(`    container_name: ${dcScalar(st.name)}`);
    if (st.restarts) L.push(`    restart: ${dcScalar(st.restarts)}`);
    if (st.hostname) L.push(`    hostname: ${dcScalar(st.hostname)}`);
    if (st.user) L.push(`    user: ${dcScalar(st.user)}`);
    if (st.workdir) L.push(`    working_dir: ${dcScalar(st.workdir)}`);
    if (st.platform) L.push(`    platform: ${dcScalar(st.platform)}`);
    if (st.ports.length) { L.push('    ports:'); st.ports.forEach((v) => L.push(`      - ${JSON.stringify(String(v))}`)); }
    if (st.expose.length) { L.push('    expose:'); st.expose.forEach((v) => L.push(`      - ${JSON.stringify(String(v))}`)); }
    if (st.volumes.length) { L.push('    volumes:'); st.volumes.forEach((v) => L.push(`      - ${JSON.stringify(String(v))}`)); }
    if (st.env.length) { L.push('    environment:'); st.env.forEach((v) => L.push(`      - ${JSON.stringify(String(v))}`)); }
    if (st.envFile.length) { L.push('    env_file:'); st.envFile.forEach((v) => L.push(`      - ${JSON.stringify(String(v))}`)); }
    if (st.networkMode) {
      L.push(`    network_mode: ${dcScalar(st.networkMode)}`);
    } else if (st.customNetworks.length) {
      L.push('    networks:');
      st.customNetworks.forEach((n) => L.push(`      - ${dcScalar(n)}`));
    }
    if (st.entrypoint) {
      L.push('    entrypoint:');
      L.push(`      - ${JSON.stringify(st.entrypoint)}`);
    }
    if (st.commandArgs.length) {
      L.push('    command:');
      st.commandArgs.forEach((a) => L.push(`      - ${JSON.stringify(String(a))}`));
    }
    if (st.labels.length) { L.push('    labels:'); st.labels.forEach((v) => L.push(`      - ${JSON.stringify(String(v))}`)); }
    if (st.devices.length) { L.push('    devices:'); st.devices.forEach((v) => L.push(`      - ${JSON.stringify(String(v))}`)); }
    if (st.capAdd.length) { L.push('    cap_add:'); st.capAdd.forEach((v) => L.push(`      - ${dcScalar(v)}`)); }
    if (st.capDrop.length) { L.push('    cap_drop:'); st.capDrop.forEach((v) => L.push(`      - ${dcScalar(v)}`)); }
    if (st.securityOpt.length) { L.push('    security_opt:'); st.securityOpt.forEach((v) => L.push(`      - ${JSON.stringify(String(v))}`)); }
    if (st.groupAdd.length) { L.push('    group_add:'); st.groupAdd.forEach((v) => L.push(`      - ${dcScalar(v)}`)); }
    if (st.addHost.length) { L.push('    extra_hosts:'); st.addHost.forEach((v) => L.push(`      - ${JSON.stringify(String(v))}`)); }
    if (st.tmpfs.length) { L.push('    tmpfs:'); st.tmpfs.forEach((v) => L.push(`      - ${JSON.stringify(String(v))}`)); }
    if (st.sysctls.length) {
      const pairs = [];
      st.sysctls.forEach((raw) => {
        const eq = String(raw).indexOf('=');
        if (eq > 0) pairs.push([raw.slice(0, eq), raw.slice(eq + 1)]);
      });
      if (pairs.length) {
        L.push('    sysctls:');
        pairs.forEach(([k, v]) => L.push(`      ${dcScalar(k)}: ${JSON.stringify(String(v))}`));
      }
    }
    if (st.stdinOpen) L.push('    stdin_open: true');
    if (st.tty) L.push('    tty: true');
    if (st.privileged) L.push('    privileged: true');
    if (st.init) L.push('    init: true');
    if (st.readOnly) L.push('    read_only: true');
    if (st.pid) L.push(`    pid: ${dcScalar(st.pid)}`);
    if (st.ipc) L.push(`    ipc: ${dcScalar(st.ipc)}`);
    if (st.stopSignal) L.push(`    stop_signal: ${dcScalar(st.stopSignal)}`);
    if (st.stopTimeout) L.push(`    stop_grace_period: ${dcScalar(dcDuration(st.stopTimeout))}`);
    const healthKeys = Object.keys(health);
    if (healthKeys.length) {
      L.push('    healthcheck:');
      if (health.disable) L.push('      disable: true');
      if (health.test) L.push(`      test: [${health.test.map((v) => JSON.stringify(v)).join(', ')}]`);
      if (health.interval) L.push(`      interval: ${dcScalar(health.interval)}`);
      if (health.timeout) L.push(`      timeout: ${dcScalar(health.timeout)}`);
      if (health.retries != null) L.push(`      retries: ${health.retries}`);
      if (health.start_period) L.push(`      start_period: ${dcScalar(health.start_period)}`);
    }
    if (st.logDriver || st.logOpts.length) {
      L.push('    logging:');
      if (st.logDriver) L.push(`      driver: ${dcScalar(st.logDriver)}`);
      const opts = [];
      st.logOpts.forEach((raw) => {
        const eq = String(raw).indexOf('=');
        if (eq > 0) opts.push([raw.slice(0, eq), raw.slice(eq + 1)]);
      });
      if (opts.length) {
        L.push('      options:');
        opts.forEach(([k, v]) => L.push(`        ${dcScalar(k)}: ${JSON.stringify(String(v))}`));
      }
    }
    if (st.memory) L.push(`    mem_limit: ${dcScalar(st.memory)}`);
    if (st.memorySwap) L.push(`    memswap_limit: ${dcScalar(st.memorySwap)}`);
    if (st.cpus) {
      if (/^\d+(\.\d+)?$/.test(st.cpus.trim())) L.push(`    cpus: ${st.cpus.trim()}`);
      else L.push(`    cpus: ${dcScalar(st.cpus)}`);
    }
    if (st.cpuShares) {
      if (/^\d+$/.test(st.cpuShares.trim())) L.push(`    cpu_shares: ${st.cpuShares.trim()}`);
      else L.push(`    cpu_shares: ${dcScalar(st.cpuShares)}`);
    }
    if (st.shmSize) L.push(`    shm_size: ${dcScalar(st.shmSize)}`);
    if (st.customNetworks.length && !st.networkMode) {
      L.push('networks:');
      st.customNetworks.forEach((n) => {
        L.push(`  ${dcScalar(n)}:`);
        L.push('    external: true');
      });
    }
    return L.join('\n') + '\n';
  }

  function dcStats(parsed) {
    const st = parsed.st;
    return {
      services: 1,
      ports: st.ports.length,
      volumes: st.volumes.length,
      env: st.env.length,
      networks: st.networkMode ? 1 : st.customNetworks.length,
    };
  }

  BT.dockercompose = function (root, ctx) {
    root.innerHTML = `
      <div class="panel dc-panel">
        <div class="dc-head">
          <div class="dc-head-left">
            <span class="micro-label">DOCKER RUN → COMPOSE</span>
            <h3 class="dc-title">粘贴 docker run 命令，直接得到 docker-compose.yml</h3>
          </div>
          <div class="dc-actions">
            <button class="btn btn-ghost btn-sm" type="button" id="dcSample">填入示例</button>
            <button class="btn btn-ghost btn-sm" type="button" id="dcClear">清空</button>
          </div>
        </div>
        <div class="dc-grid">
          <div class="field">
            <label class="field-label" for="dcInput">docker run 命令 <span>支持反斜杠续行、单双引号与常见短选项</span></label>
            <textarea class="textarea input-mono dc-input" id="dcInput" rows="12" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="docker run -d --name my-app -p 8080:80 -v /data:/app/data nginx:latest">${esc(DC_SAMPLE)}</textarea>
          </div>
          <div class="field">
            <div class="field-label dc-out-label">
              <label for="dcOutput">docker-compose.yml</label>
              <div class="dc-out-actions">
                <button class="btn btn-ghost btn-sm" type="button" id="dcCopy">复制 YAML</button>
                <button class="btn btn-ghost btn-sm" type="button" id="dcDownload">下载 .yml</button>
              </div>
            </div>
            <textarea class="textarea input-mono dc-out" id="dcOutput" rows="12" readonly spellcheck="false" aria-live="polite"></textarea>
          </div>
        </div>
        <div class="alert alert-error dc-error" id="dcError" hidden></div>
        <div class="dc-warnings" id="dcWarnings" hidden></div>
        <div class="dc-meta" id="dcMeta"></div>
        <p class="hint">仅在浏览器本地解析，不会执行命令或上传内容。支持 <code>--name</code> <code>-p</code> <code>-v</code> <code>-e</code> <code>--env-file</code> <code>--network</code> <code>--restart</code> <code>--hostname</code> <code>-w</code> <code>-u</code> <code>--entrypoint</code> <code>--memory</code> <code>--cpus</code> <code>--cap-add/drop</code> <code>--label</code> <code>--health-*</code> <code>--log-driver/opt</code> 与 <code>-it</code> 等常见参数；自定义网络按已存在网络（external: true）输出，未识别参数会逐条列出。</p>
      </div>`;

    const input = $('#dcInput', root);
    const output = $('#dcOutput', root);
    const errEl = $('#dcError', root);
    const warnEl = $('#dcWarnings', root);
    const metaEl = $('#dcMeta', root);
    const copyBtn = $('#dcCopy', root);
    const dlBtn = $('#dcDownload', root);
    let lastStats = null;

    function render() {
      const raw = input.value;
      if (!raw.trim()) {
        output.value = '';
        errEl.hidden = true; errEl.textContent = '';
        warnEl.hidden = true; warnEl.innerHTML = '';
        metaEl.innerHTML = '<span class="hint">输入 docker run 命令后自动生成 docker-compose.yml</span>';
        lastStats = null;
        return;
      }
      try {
        const parsed = parseDockerRun(raw);
        output.value = buildComposeYaml(parsed);
        lastStats = dcStats(parsed);
        errEl.hidden = true; errEl.textContent = '';
        if (parsed.warnings.length) {
          warnEl.hidden = false;
          warnEl.innerHTML = `<strong>转换提示（${parsed.warnings.length}）</strong><ul>${parsed.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>`;
        } else {
          warnEl.hidden = true; warnEl.innerHTML = '';
        }
        const chips = [
          `${lastStats.services} 个服务`,
          `${lastStats.ports} 个端口`,
          `${lastStats.volumes} 个卷`,
          `${lastStats.env} 个环境变量`,
          `${lastStats.networks} 个网络`,
        ];
        metaEl.innerHTML = chips.map((c) => `<span class="badge">${esc(c)}</span>`).join('');
      } catch (err) {
        output.value = '';
        lastStats = null;
        errEl.hidden = false;
        errEl.innerHTML = `<strong>无法转换：</strong>${esc(err && err.message ? err.message : String(err))}`;
        warnEl.hidden = true; warnEl.innerHTML = '';
        metaEl.innerHTML = '<span class="hint">修正命令后会自动重新生成</span>';
      }
    }

    const renderSoon = K.debounce(render, 120);
    input.addEventListener('input', renderSoon);
    $('#dcSample', root).addEventListener('click', () => { input.value = DC_SAMPLE; render(); ctx.toast('已填入示例命令'); });
    $('#dcClear', root).addEventListener('click', () => { input.value = ''; render(); input.focus(); });
    copyBtn.addEventListener('click', () => {
      if (!output.value) { ctx.toast('还没有可复制的 YAML'); return; }
      ctx.copy(output.value, 'docker-compose.yml 已复制');
    });
    dlBtn.addEventListener('click', () => {
      if (!output.value) { ctx.toast('还没有可下载的 YAML'); return; }
      ctx.download('docker-compose.yml', output.value, 'text/yaml;charset=utf-8');
      ctx.toast('已开始下载 docker-compose.yml');
    });

    render();
  };

  /* ======================================================================
     2. Bcrypt 哈希与校验
     ====================================================================== */
  function bcryptApi() {
    const b = window.dcodeIO && window.dcodeIO.bcrypt;
    return b && typeof b.hash === 'function' && typeof b.compare === 'function' ? b : null;
  }
  function bcryptHashAsync(b, password, rounds) {
    return new Promise((resolve, reject) => {
      try {
        b.hash(password, rounds, (err, hash) => { if (err) reject(err); else resolve(String(hash)); });
      } catch (err) { reject(err); }
    });
  }
  function bcryptCompareAsync(b, password, hash) {
    return new Promise((resolve, reject) => {
      try {
        b.compare(password, hash, (err, ok) => { if (err) reject(err); else resolve(Boolean(ok)); });
      } catch (err) { reject(err); }
    });
  }
  function bcryptCostLabel(v) {
    if (v <= 5) return '极快（仅适合测试）';
    if (v <= 8) return '较快（约 15–60 ms）';
    if (v === 9) return '约 50–100 ms';
    if (v === 10) return '常用默认（约 100 ms）';
    if (v === 11) return '较稳（约 200–300 ms）';
    if (v === 12) return '较慢（约 0.4–0.8 s）';
    if (v === 13) return '慢（约 1–2 s）';
    return '很慢（约 2–4 s）';
  }

  BT.bcrypt = function (root, ctx) {
    root.innerHTML = `
      <div class="panel bc-panel">
        <div class="bc-grid">
          <section class="bc-card">
            <div class="bc-card-head">
              <span class="micro-label">HASH</span>
              <h3>生成 Bcrypt 哈希</h3>
            </div>
            <div class="field">
              <label class="field-label" for="bcPass">明文 / 密码 <span>支持任意 Unicode 文本</span></label>
              <textarea class="textarea input-mono bc-text" id="bcPass" rows="3" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="输入要加密存储的密码…"></textarea>
            </div>
            <div class="bc-cost">
              <label class="field-label" for="bcRounds">Cost 因子 <span id="bcRoundsVal">10</span></label>
              <input type="range" id="bcRounds" min="4" max="14" step="1" value="10" aria-describedby="bcCostNote">
              <div class="bc-cost-meta">
                <span>4 最快</span>
                <strong id="bcCostNote">常用默认（约 100 ms）</strong>
                <span>14 最慢</span>
              </div>
            </div>
            <div class="bc-actions">
              <button class="btn btn-primary" type="button" id="bcHashBtn">生成哈希</button>
              <button class="btn btn-ghost" type="button" id="bcHashCopy" disabled>复制哈希</button>
              <span class="bc-busy" id="bcBusy" hidden>计算中…</span>
            </div>
            <div class="field">
              <label class="field-label" for="bcHashOut">Bcrypt 哈希结果 <span>60 位 · 每次随机盐不同</span></label>
              <textarea class="textarea input-mono bc-hash" id="bcHashOut" rows="3" readonly spellcheck="false" placeholder="$2a$10$..."></textarea>
            </div>
            <p class="hint">bcrypt 每次都会生成随机盐，同一个密码的两次结果不同；哈希不可逆，适合存储密码摘要。</p>
          </section>
          <section class="bc-card">
            <div class="bc-card-head">
              <span class="micro-label">VERIFY</span>
              <h3>校验密码与哈希</h3>
            </div>
            <div class="field">
              <label class="field-label" for="bcCheckPass">待校验明文</label>
              <textarea class="textarea input-mono bc-text" id="bcCheckPass" rows="3" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="输入要校验的密码…"></textarea>
            </div>
            <div class="field">
              <label class="field-label" for="bcCheckHash">Bcrypt 哈希</label>
              <textarea class="textarea input-mono bc-hash" id="bcCheckHash" rows="3" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="$2a$10$..."></textarea>
            </div>
            <div class="bc-actions">
              <button class="btn btn-primary" type="button" id="bcCheckBtn">校验是否匹配</button>
              <button class="btn btn-ghost" type="button" id="bcUseHash">填入上方生成的哈希</button>
              <span class="bc-busy" id="bcCheckBusy" hidden>校验中…</span>
            </div>
            <div class="bc-verdict" id="bcVerdict" role="status" aria-live="polite" hidden></div>
            <p class="hint">支持 <code>$2a$</code> / <code>$2b$</code> / <code>$2y$</code> 格式的 60 位哈希；校验在本地完成，明文与哈希不会离开浏览器。bcrypt 只使用密码的前 72 字节，超长密码建议先做预哈希。</p>
          </section>
        </div>
        <p class="hint">内置 bcrypt.js 2.4.3（Apache-2.0）· 使用浏览器 Web Crypto 生成随机盐 · 全部离线本地计算。</p>
      </div>`;

    const pass = $('#bcPass', root);
    const rounds = $('#bcRounds', root);
    const roundsVal = $('#bcRoundsVal', root);
    const costNote = $('#bcCostNote', root);
    const hashBtn = $('#bcHashBtn', root);
    const hashCopy = $('#bcHashCopy', root);
    const hashOut = $('#bcHashOut', root);
    const busy = $('#bcBusy', root);
    const checkPass = $('#bcCheckPass', root);
    const checkHash = $('#bcCheckHash', root);
    const checkBtn = $('#bcCheckBtn', root);
    const checkBusy = $('#bcCheckBusy', root);
    const verdict = $('#bcVerdict', root);

    function syncCost() {
      const v = Number(rounds.value) || 10;
      roundsVal.textContent = String(v);
      costNote.textContent = bcryptCostLabel(v);
    }
    rounds.addEventListener('input', syncCost);
    syncCost();

    hashBtn.addEventListener('click', async () => {
      const api = bcryptApi();
      if (!api) { ctx.toast('bcrypt 组件未加载，请刷新页面重试'); return; }
      const plain = pass.value;
      if (!plain) { ctx.toast('请先输入要生成哈希的密码'); pass.focus(); return; }
      const r = Math.max(4, Math.min(14, Number(rounds.value) || 10));
      hashBtn.disabled = true; busy.hidden = false;
      const oldText = hashBtn.textContent; hashBtn.textContent = '生成中…';
      try {
        const hash = await bcryptHashAsync(api, plain, r);
        hashOut.value = hash;
        hashCopy.disabled = false;
        ctx.toast(`已生成 bcrypt 哈希（cost ${r}）`);
      } catch (err) {
        ctx.toast('生成失败：' + (err && err.message ? err.message : String(err)));
      } finally {
        hashBtn.disabled = false; busy.hidden = true; hashBtn.textContent = oldText;
      }
    });

    hashCopy.addEventListener('click', () => {
      if (!hashOut.value) { ctx.toast('还没有可复制的哈希'); return; }
      ctx.copy(hashOut.value, 'bcrypt 哈希已复制');
    });

    $('#bcUseHash', root).addEventListener('click', () => {
      if (!hashOut.value) { ctx.toast('请先在左侧生成一个哈希'); return; }
      checkHash.value = hashOut.value;
      checkPass.focus();
      ctx.toast('已填入左侧生成的哈希');
    });

    function hideVerdict() { verdict.hidden = true; verdict.className = 'bc-verdict'; verdict.textContent = ''; }

    checkBtn.addEventListener('click', async () => {
      const api = bcryptApi();
      if (!api) { ctx.toast('bcrypt 组件未加载，请刷新页面重试'); return; }
      const hash = checkHash.value.trim();
      const plain = checkPass.value;
      if (!hash) { verdict.hidden = false; verdict.className = 'bc-verdict is-bad'; verdict.textContent = '请先填入 bcrypt 哈希'; checkHash.focus(); return; }
      if (!/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash)) {
        verdict.hidden = false; verdict.className = 'bc-verdict is-bad';
        verdict.textContent = '哈希格式无效：应为 60 位的 $2a$ / $2b$ / $2y$ 哈希';
        return;
      }
      checkBtn.disabled = true; checkBusy.hidden = false;
      try {
        const ok = await bcryptCompareAsync(api, plain, hash);
        verdict.hidden = false;
        verdict.className = 'bc-verdict ' + (ok ? 'is-ok' : 'is-bad');
        verdict.textContent = ok ? '✓ 匹配：明文与该 bcrypt 哈希一致' : '✗ 不匹配：明文与该 bcrypt 哈希不一致';
      } catch (err) {
        verdict.hidden = false; verdict.className = 'bc-verdict is-bad';
        verdict.textContent = '校验失败：' + (err && err.message ? err.message : String(err));
      } finally {
        checkBtn.disabled = false; checkBusy.hidden = true;
      }
    });

    checkPass.addEventListener('input', hideVerdict);
    checkHash.addEventListener('input', hideVerdict);
    [pass, checkPass, checkHash].forEach((el) => {
      el.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          if (el === pass) hashBtn.click();
          else checkBtn.click();
        }
      });
    });
  };

  /* ======================================================================
     3. BIP39 助记词
     ====================================================================== */
  function bipHexToBytes(hex) {
    const s = String(hex || '').replace(/\s+/g, '').toLowerCase();
    if (!/^[0-9a-f]*$/.test(s)) throw new Error('熵必须是十六进制字符（0-9、a-f）');
    if (s.length % 2 !== 0) throw new Error('熵的十六进制长度必须为偶数');
    const out = new Uint8Array(s.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
    return out;
  }
  function bipBytesToHex(bytes) {
    return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  function bipBytesToBits(bytes) {
    let bits = '';
    for (let i = 0; i < bytes.length; i++) bits += bytes[i].toString(2).padStart(8, '0');
    return bits;
  }
  function bipBitsToBytes(bits) {
    const bytes = new Uint8Array(bits.length / 8);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
    return bytes;
  }
  function bipSubtle() {
    const c = window.crypto;
    if (!c || !c.subtle) throw new Error('当前浏览器环境不支持 Web Crypto，无法校验或派生 BIP39（请使用 HTTPS 或 localhost 打开）');
    return c.subtle;
  }
  async function bipSha256(bytes) {
    const digest = await bipSubtle().digest('SHA-256', bytes);
    return new Uint8Array(digest);
  }
  function bipLangKey(lang) { return lang === 'chinese_simplified' ? 'chinese_simplified' : 'english'; }
  function bipWordlist(lang) {
    const all = window.BOX_BIP39_WORDLISTS || {};
    const wl = all[bipLangKey(lang)];
    if (!Array.isArray(wl) || wl.length !== 2048) throw new Error('BIP39 词库未加载，请刷新页面重试');
    return wl;
  }
  function bipWordMap(lang) {
    bipWordMap.cache = bipWordMap.cache || {};
    const key = bipLangKey(lang);
    if (!bipWordMap.cache[key]) {
      const map = new Map();
      bipWordlist(key).forEach((w, i) => map.set(w, i));
      bipWordMap.cache[key] = map;
    }
    return bipWordMap.cache[key];
  }
  function bipCountForEntropy(byteLen) {
    return { 16: 12, 20: 15, 24: 18, 28: 21, 32: 24 }[byteLen] || 0;
  }
  async function bipEntropyToMnemonic(entropyHex, lang) {
    const bytes = bipHexToBytes(entropyHex);
    const wordCount = bipCountForEntropy(bytes.length);
    if (!wordCount) throw new Error('熵长度必须为 16 / 20 / 24 / 28 / 32 字节（对应 12 / 15 / 18 / 21 / 24 词）');
    const wl = bipWordlist(lang);
    const entBits = bipBytesToBits(bytes);
    const csLen = entBits.length / 32;
    const csBits = bipBytesToBits(await bipSha256(bytes)).slice(0, csLen);
    const allBits = entBits + csBits;
    const words = [];
    for (let i = 0; i < allBits.length; i += 11) words.push(wl[parseInt(allBits.slice(i, i + 11), 2)]);
    return { mnemonic: words.join(' '), wordCount, entropyBits: entBits.length };
  }
  async function bipMnemonicToEntropy(mnemonic, lang) {
    const key = bipLangKey(lang);
    let raw = String(mnemonic || '').trim();
    if (key === 'english') raw = raw.toLowerCase();
    const words = raw ? raw.split(/\s+/) : [];
    const count = words.length;
    if (![12, 15, 18, 21, 24].includes(count)) {
      throw new Error(`词数无效：BIP39 助记词应为 12 / 15 / 18 / 21 / 24 个单词，当前为 ${count} 个`);
    }
    const map = bipWordMap(key);
    const invalid = [];
    const indices = words.map((w) => {
      const idx = map.get(w);
      if (idx == null) { invalid.push(w); return 0; }
      return idx;
    });
    if (invalid.length) {
      const err = new Error(`包含 ${invalid.length} 个不在${key === 'english' ? '英文' : '简体中文'}词库中的词：${invalid.slice(0, 6).join('、')}${invalid.length > 6 ? '…' : ''}`);
      err.invalidWords = invalid;
      throw err;
    }
    const totalBits = count * 11;
    const entBitsLen = totalBits - totalBits / 33;
    const csLen = totalBits / 33;
    const bits = indices.map((n) => n.toString(2).padStart(11, '0')).join('');
    const entBits = bits.slice(0, entBitsLen);
    const gotCs = bits.slice(entBitsLen);
    const bytes = bipBitsToBytes(entBits);
    const expectCs = bipBytesToBits(await bipSha256(bytes)).slice(0, csLen);
    if (gotCs !== expectCs) throw new Error('校验和（checksum）不匹配：助记词可能抄错、顺序不对或语言选错');
    return { entropy: bipBytesToHex(bytes), entropyBits: entBitsLen, wordCount: count };
  }
  async function bipMnemonicToSeed(mnemonic, passphrase) {
    const enc = new TextEncoder();
    const m = String(mnemonic || '').normalize('NFKD');
    const p = String(passphrase || '').normalize('NFKD');
    const subtle = bipSubtle();
    const key = await subtle.importKey('raw', enc.encode(m), 'PBKDF2', false, ['deriveBits']);
    const bits = await subtle.deriveBits(
      { name: 'PBKDF2', salt: enc.encode('mnemonic' + p), iterations: 2048, hash: 'SHA-512' },
      key,
      512
    );
    return bipBytesToHex(new Uint8Array(bits));
  }
  async function bipRandomEntropyHex(byteLen) {
    const bytes = new Uint8Array(byteLen);
    window.crypto.getRandomValues(bytes);
    return bipBytesToHex(bytes);
  }

  BT.bip39 = function (root, ctx) {
    root.innerHTML = `
      <div class="panel bip-panel">
        <div class="bip-controls">
          <div class="field">
            <label class="field-label" for="bipLang">词库语言</label>
            <select class="select" id="bipLang">
              <option value="english">English · 英文词库</option>
              <option value="chinese_simplified">简体中文词库</option>
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="bipCount">助记词长度</label>
            <select class="select" id="bipCount">
              <option value="12">12 词 · 128 位熵</option>
              <option value="15">15 词 · 160 位熵</option>
              <option value="18">18 词 · 192 位熵</option>
              <option value="21">21 词 · 224 位熵</option>
              <option value="24">24 词 · 256 位熵</option>
            </select>
          </div>
          <div class="bip-btns">
            <button class="btn btn-primary" type="button" id="bipGen">生成助记词</button>
            <button class="btn btn-ghost" type="button" id="bipCopyM">复制助记词</button>
          </div>
        </div>
        <div class="field">
          <label class="field-label" for="bipMnemonic">助记词 <span>可粘贴已有助记词自动校验并恢复</span></label>
          <textarea class="textarea input-mono bip-mnemonic" id="bipMnemonic" rows="3" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about"></textarea>
        </div>
        <div class="bip-status" id="bipStatus" role="status" aria-live="polite">点击「生成助记词」，或粘贴已有助记词开始校验</div>
        <div class="bip-grid">
          <div class="field">
            <label class="field-label" for="bipEntropyIn">从指定熵生成 <span>16–32 字节 HEX</span></label>
            <div class="bip-row">
              <input class="input input-mono" id="bipEntropyIn" type="text" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="例如 00000000000000000000000000000000">
              <button class="btn btn-ghost btn-sm" type="button" id="bipFromEntropy">由熵生成</button>
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="bipPass">BIP39 Passphrase <span>可选，留空则按空字符串参与 PBKDF2</span></label>
            <input class="input input-mono" id="bipPass" type="text" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="留空表示不使用额外口令">
          </div>
        </div>
        <div class="bip-grid">
          <div class="field">
            <label class="field-label" for="bipEntropyOut">当前熵 <span id="bipStrength">—</span></label>
            <div class="bip-row">
              <input class="input input-mono" id="bipEntropyOut" type="text" readonly placeholder="有效助记词对应的熵会显示在这里">
              <button class="btn btn-ghost btn-sm" type="button" id="bipCopyEnt">复制</button>
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="bipSeed">BIP39 种子 <span>64 字节 HEX · PBKDF2-SHA512</span></label>
            <div class="bip-row bip-row-top">
              <textarea class="textarea input-mono bip-seed" id="bipSeed" rows="3" readonly spellcheck="false" placeholder="有效助记词会自动派生种子（Passphrase 可留空）"></textarea>
              <button class="btn btn-ghost btn-sm" type="button" id="bipCopySeed">复制</button>
            </div>
          </div>
        </div>
        <p class="hint">遵循 BIP39 标准：熵位数 128–256 位，校验和取 SHA-256 前 ENT/32 位；种子使用 PBKDF2-HMAC-SHA512（2048 轮，盐为 <code>"mnemonic" + passphrase</code>，未填 Passphrase 时按空字符串派生）。词库内置英文与简体中文各 2048 词，全部本地计算，助记词、熵与种子不会上传网络。请离线抄写并妥善保管助记词与 Passphrase，泄露即等于泄露钱包。</p>
      </div>`;

    const langEl = $('#bipLang', root);
    const countEl = $('#bipCount', root);
    const genBtn = $('#bipGen', root);
    const copyMBtn = $('#bipCopyM', root);
    const mnemonicEl = $('#bipMnemonic', root);
    const statusEl = $('#bipStatus', root);
    const entropyIn = $('#bipEntropyIn', root);
    const fromEntBtn = $('#bipFromEntropy', root);
    const passEl = $('#bipPass', root);
    const entropyOut = $('#bipEntropyOut', root);
    const strengthEl = $('#bipStrength', root);
    const seedEl = $('#bipSeed', root);
    const copyEntBtn = $('#bipCopyEnt', root);
    const copySeedBtn = $('#bipCopySeed', root);

    let token = 0;
    let currentValid = false;

    function setStatus(kind, text) {
      statusEl.className = 'bip-status' + (kind ? ' is-' + kind : '');
      statusEl.textContent = text;
    }
    function clearDerived() {
      entropyOut.value = '';
      strengthEl.textContent = '—';
      seedEl.value = '';
      currentValid = false;
    }
    function langLabel() { return langEl.value === 'chinese_simplified' ? '简体中文' : '英文'; }

    async function deriveSeedFor(mnemonic, tk) {
      try {
        const seed = await bipMnemonicToSeed(mnemonic, passEl.value);
        if (tk !== token) return;
        seedEl.value = seed;
      } catch (err) {
        if (tk !== token) return;
        seedEl.value = '';
        ctx.toast(err && err.message ? err.message : String(err));
      }
    }

    async function validateCurrent() {
      const tk = ++token;
      const raw = mnemonicEl.value.trim();
      if (!raw) {
        clearDerived();
        setStatus('', '点击「生成助记词」，或粘贴已有助记词开始校验');
        return;
      }
      try {
        const info = await bipMnemonicToEntropy(raw, langEl.value);
        if (tk !== token) return;
        currentValid = true;
        entropyOut.value = info.entropy;
        entropyIn.value = info.entropy;
        countEl.value = String(info.wordCount);
        strengthEl.textContent = `${info.entropyBits} 位 · ${info.wordCount} 词`;
        setStatus('ok', `有效 BIP39 助记词 · ${langLabel()} · ${info.wordCount} 词 · ${info.entropyBits} 位熵`);
        seedEl.value = '';
        await deriveSeedFor(raw, tk);
      } catch (err) {
        if (tk !== token) return;
        clearDerived();
        setStatus('bad', err && err.message ? err.message : String(err));
      }
    }

    async function generateFromEntropyInput(showToast) {
      const tk = ++token;
      const hex = entropyIn.value.trim().replace(/\s+/g, '').toLowerCase();
      if (!hex) { setStatus('bad', '请输入熵的十六进制字符串，例如 00000000000000000000000000000000'); return; }
      try {
        const bytes = bipHexToBytes(hex);
        const wc = bipCountForEntropy(bytes.length);
        if (!wc) throw new Error('熵长度必须为 16 / 20 / 24 / 28 / 32 字节（对应 12 / 15 / 18 / 21 / 24 词）');
        const res = await bipEntropyToMnemonic(hex, langEl.value);
        if (tk !== token) return;
        entropyIn.value = hex;
        countEl.value = String(wc);
        mnemonicEl.value = res.mnemonic;
        if (showToast) ctx.toast(`已由熵生成 ${wc} 词助记词`);
        await validateCurrent();
      } catch (err) {
        if (tk !== token) return;
        clearDerived();
        setStatus('bad', err && err.message ? err.message : String(err));
      }
    }

    genBtn.addEventListener('click', async () => {
      const wc = parseInt(countEl.value, 10) || 12;
      const byteLen = (wc * 4) / 3;
      try {
        if (!window.crypto || !window.crypto.getRandomValues) throw new Error('当前环境缺少 Web Crypto 随机源');
        const hex = await bipRandomEntropyHex(byteLen);
        entropyIn.value = hex;
        await generateFromEntropyInput(false);
        ctx.toast(`已生成 ${wc} 词 BIP39 助记词`);
      } catch (err) {
        setStatus('bad', err && err.message ? err.message : String(err));
      }
    });

    fromEntBtn.addEventListener('click', () => generateFromEntropyInput(true));

    langEl.addEventListener('change', () => {
      if (mnemonicEl.value.trim()) {
        validateCurrent();
      } else if (entropyIn.value.trim()) {
        generateFromEntropyInput(false);
      }
    });

    let liveTimer = 0;
    mnemonicEl.addEventListener('input', () => {
      window.clearTimeout(liveTimer);
      liveTimer = window.setTimeout(validateCurrent, 260);
      if (!mnemonicEl.value.trim()) { token++; clearDerived(); setStatus('', '点击「生成助记词」，或粘贴已有助记词开始校验'); }
    });
    let passTimer = 0;
    passEl.addEventListener('input', () => {
      window.clearTimeout(passTimer);
      passTimer = window.setTimeout(() => {
        if (!currentValid) return;
        const raw = mnemonicEl.value.trim();
        const tk = ++token;
        seedEl.value = '';
        if (raw) deriveSeedFor(raw, tk);
      }, 260);
    });

    copyMBtn.addEventListener('click', () => {
      if (!mnemonicEl.value.trim()) { ctx.toast('还没有可复制的助记词'); return; }
      ctx.copy(mnemonicEl.value.trim(), '助记词已复制');
    });
    copyEntBtn.addEventListener('click', () => {
      if (!entropyOut.value) { ctx.toast('还没有可复制的熵'); return; }
      ctx.copy(entropyOut.value, '熵已复制');
    });
    copySeedBtn.addEventListener('click', () => {
      if (!seedEl.value) { ctx.toast('还没有可复制的种子，请先生成或粘贴有效助记词'); return; }
      ctx.copy(seedEl.value, 'BIP39 种子已复制');
    });

    // 不自动生成密钥材料；保持空状态，等待用户点击生成或粘贴
    clearDerived();
  };

  /* ======================================================================
     4. 邮箱地址清洗 · Email Normalizer
     ====================================================================== */
  const EN_SAMPLE = `Alice.Smith+promo@Gmail.com
alice.smith@gmail.com
Bob.Jones@Example.COM
not-an-email
Carol <CAROL+work@GoogleMail.com>
  carol@googlemail.com
DAVE@Example.com; dave@example.com
"Eve.Admin" <eve.admin@example.com>`;

  function enExtractAddress(segment) {
    let s = String(segment || '').trim();
    if (!s) return '';
    const m = s.match(/<([^<>]+)>/);
    if (m) s = m[1].trim();
    s = s.replace(/^["']+|["']+$/g, '').trim();
    return s;
  }
  function enIsValidEmail(addr) {
    if (!addr || addr.length > 254) return false;
    const at = addr.lastIndexOf('@');
    if (at <= 0 || at === addr.length - 1) return false;
    const local = addr.slice(0, at);
    const domain = addr.slice(at + 1);
    if (!local || local.length > 64 || /[\s@]/.test(local)) return false;
    if (!/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i.test(domain)) return false;
    return true;
  }
  function normalizeEmail(addr, opts) {
    let s = enExtractAddress(addr);
    if (!s) return { valid: false, reason: '空邮箱' };
    const at = s.lastIndexOf('@');
    if (at <= 0 || at === s.length - 1) return { valid: false, reason: '缺少用户名或域名' };
    let local = s.slice(0, at).trim();
    let domain = s.slice(at + 1).trim();
    if (opts.lower) {
      local = local.toLowerCase();
      domain = domain.toLowerCase();
    }
    const lowerDomain = domain.toLowerCase();
    const gmailLike = /^(gmail\.com|googlemail\.com)$/i.test(lowerDomain);
    if (opts.gmail && gmailLike) {
      local = local.toLowerCase().split('+')[0].replace(/\./g, '');
      domain = 'gmail.com';
    }
    const out = local + '@' + domain;
    if (!enIsValidEmail(out)) return { valid: false, reason: '邮箱格式无效' };
    return { valid: true, value: out };
  }
  function enRunNormalizer(raw, opts) {
    const lines = String(raw || '').split(/\r?\n/);
    const entries = [];
    lines.forEach((line, idx) => {
      const t = line.trim();
      if (!t) return;
      t.split(/[;,]+/).forEach((seg) => {
        const s = seg.trim();
        if (s) entries.push({ raw: s, line: idx + 1 });
      });
    });
    const valid = [];
    const invalid = [];
    const seen = new Set();
    let dupes = 0;
    entries.forEach((e) => {
      const res = normalizeEmail(e.raw, opts);
      if (!res.valid) {
        invalid.push({ raw: e.raw, line: e.line, reason: res.reason });
        return;
      }
      if (opts.dedupe) {
        if (seen.has(res.value)) { dupes++; return; }
        seen.add(res.value);
      }
      valid.push(res.value);
    });
    return { total: entries.length, valid, invalid, dupes, output: valid.join('\n') };
  }
  function enEscHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  BT.emailnorm = function (root, ctx) {
    root.innerHTML = `
      <div class="panel en-panel">
        <div class="en-opts">
          <label class="switch" for="enLower"><input type="checkbox" id="enLower" checked><span class="switch-track" aria-hidden="true"></span><span>转小写</span></label>
          <label class="switch" for="enGmail"><input type="checkbox" id="enGmail" checked><span class="switch-track" aria-hidden="true"></span><span>Gmail 忽略点号与 + 标签</span></label>
          <label class="switch" for="enDedupe"><input type="checkbox" id="enDedupe" checked><span class="switch-track" aria-hidden="true"></span><span>自动去重</span></label>
          <span class="en-opt-note">Gmail 规则同时把 googlemail.com 归一为 gmail.com</span>
        </div>
        <div class="en-grid">
          <div class="field">
            <div class="en-label-row">
              <label class="field-label" for="enInput">原始邮箱列表</label>
              <span class="hint">换行、逗号、分号分隔，支持 Name &lt;email&gt;</span>
            </div>
            <textarea class="textarea input-mono en-io" id="enInput" rows="12" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="Alice.Smith+promo@Gmail.com&#10;Bob@Example.com&#10;not-an-email">${enEscHtml(EN_SAMPLE)}</textarea>
          </div>
          <div class="field">
            <label class="field-label" for="enOutput">规范化结果 <span>仅保留有效邮箱，每行一个</span></label>
            <textarea class="textarea input-mono en-io" id="enOutput" rows="12" readonly spellcheck="false" aria-live="polite"></textarea>
          </div>
        </div>
        <div class="en-stats stat-tiles" id="enStats"></div>
        <div class="en-invalid" id="enInvalid" hidden></div>
        <div class="en-actions">
          <button class="btn btn-primary" type="button" id="enCopy">复制结果</button>
          <button class="btn btn-ghost" type="button" id="enSample">填入示例</button>
          <button class="btn btn-ghost" type="button" id="enClear">清空</button>
        </div>
        <p class="hint">域名统一按小写比较；Gmail 规则仅作用于 gmail.com / googlemail.com，会去掉用户名里的点号与 <code>+</code> 后缀，其他邮箱保留原始用户名规则。全部在浏览器本地处理，邮箱名单不会上传。</p>
      </div>`;

    const input = $('#enInput', root);
    const output = $('#enOutput', root);
    const lowerEl = $('#enLower', root);
    const gmailEl = $('#enGmail', root);
    const dedupeEl = $('#enDedupe', root);
    const statsEl = $('#enStats', root);
    const invalidEl = $('#enInvalid', root);
    const copyBtn = $('#enCopy', root);

    function render() {
      const res = enRunNormalizer(input.value, {
        lower: lowerEl.checked,
        gmail: gmailEl.checked,
        dedupe: dedupeEl.checked,
      });
      output.value = res.output;
      if (!res.total) {
        statsEl.innerHTML = '<span class="hint">粘贴邮箱列表后自动规范化</span>';
        statsEl.classList.add('is-empty');
        invalidEl.hidden = true; invalidEl.innerHTML = '';
        return;
      }
      statsEl.classList.remove('is-empty');
      statsEl.innerHTML = K.statTiles([
        ['输入条目', res.total, '按换行 / 逗号 / 分号拆分'],
        ['有效邮箱', res.valid.length, '已输出到右侧'],
        ['无效条目', res.invalid.length, res.invalid.length ? '见下方明细' : '格式全部通过'],
        ['去重移除', res.dupes, dedupeEl.checked ? '保留首次出现' : '已关闭去重'],
      ], 1);
      if (res.invalid.length) {
        invalidEl.hidden = false;
        invalidEl.innerHTML = `<strong>以下 ${res.invalid.length} 条无法识别为邮箱（已跳过）：</strong><ul>${res.invalid.map((it) => `<li><span>第 ${it.line} 行</span><code>${enEscHtml(it.raw)}</code><em>${enEscHtml(it.reason)}</em></li>`).join('')}</ul>`;
      } else {
        invalidEl.hidden = true; invalidEl.innerHTML = '';
      }
    }

    const renderSoon = K.debounce(render, 100);
    input.addEventListener('input', renderSoon);
    [lowerEl, gmailEl, dedupeEl].forEach((el) => el.addEventListener('change', render));
    copyBtn.addEventListener('click', () => {
      if (!output.value) { ctx.toast('还没有可复制的有效邮箱'); return; }
      ctx.copy(output.value, `已复制 ${output.value.split('\n').length} 个规范化邮箱`);
    });
    $('#enSample', root).addEventListener('click', () => { input.value = EN_SAMPLE; render(); ctx.toast('已填入示例邮箱列表'); });
    $('#enClear', root).addEventListener('click', () => { input.value = ''; render(); input.focus(); });

    render();
  };

  /* ======================================================================
     5. 完成时间估算 · ETA Calculator
     ====================================================================== */
  const ETA_PRESETS = {
    download: { total: 2000, done: 0, rate: 8, span: 1, unit: 's', item: 'MB', label: '下载 2 GB @ 8 MB/s' },
    dishes: { total: 500, done: 0, rate: 5, span: 3, unit: 'min', item: '个', label: '洗 500 个盘子（5 个 / 3 分钟）' },
    print: { total: 120, done: 30, rate: 6, span: 1, unit: 'min', item: '页', label: '打印 120 页（每页 10 秒）' },
  };
  const ETA_UNIT_MS = { s: 1000, min: 60000, h: 3600000, d: 86400000 };
  const ETA_WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  function etaPad(n) { return String(n).padStart(2, '0'); }
  function etaLocalInput(date) {
    return `${date.getFullYear()}-${etaPad(date.getMonth() + 1)}-${etaPad(date.getDate())}T${etaPad(date.getHours())}:${etaPad(date.getMinutes())}`;
  }
  function etaFmtDateTime(date) {
    return `${date.getFullYear()}-${etaPad(date.getMonth() + 1)}-${etaPad(date.getDate())} ${etaPad(date.getHours())}:${etaPad(date.getMinutes())}:${etaPad(date.getSeconds())}`;
  }
  function etaFmtCompact(ms) {
    const totalSec = Math.max(0, Math.round(ms / 1000));
    if (totalSec < 60) return `${totalSec} 秒`;
    const days = Math.floor(totalSec / 86400);
    let rem = totalSec % 86400;
    const hours = Math.floor(rem / 3600);
    rem %= 3600;
    const mins = Math.floor(rem / 60);
    const secs = rem % 60;
    if (days > 0) return `${days} 天 ${hours} 小时 ${mins} 分`;
    if (hours > 0) return `${hours} 小时 ${mins} 分 ${secs} 秒`;
    return `${mins} 分 ${secs} 秒`;
  }
  function etaFmtDetailed(ms) {
    const totalSec = Math.max(0, Math.round(ms / 1000));
    if (totalSec < 60) return `${totalSec} 秒`;
    const mins = Math.floor(totalSec / 60);
    if (mins < 60) return `${totalSec} 秒 · ${mins} 分钟`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${mins} 分钟 · ${hours} 小时 ${mins % 60} 分`;
    return `${hours} 小时 · ${Math.floor(hours / 24)} 天 ${hours % 24} 小时`;
  }
  function etaFmtNum(n) {
    if (!Number.isFinite(n)) return '—';
    if (Math.abs(n) >= 100) return n.toFixed(0);
    if (Math.abs(n) >= 10) return n.toFixed(1).replace(/\.0$/, '');
    return n.toFixed(2).replace(/\.?0+$/, '');
  }
  function etaCompute(total, done, rate, span, unit, start) {
    if (!Number.isFinite(total) || total <= 0) throw new Error('总量需要是大于 0 的数字');
    if (!Number.isFinite(done) || done < 0) throw new Error('已完成数量不能为负数');
    if (done > total) throw new Error('已完成数量不能大于总量');
    if (!Number.isFinite(rate) || rate <= 0) throw new Error('处理速度需要是大于 0 的数字');
    if (!Number.isFinite(span) || span <= 0) throw new Error('时间跨度需要是大于 0 的数字');
    if (!start || isNaN(start.getTime())) throw new Error('请选择有效的开始时间');
    const unitMs = ETA_UNIT_MS[unit];
    if (!unitMs) throw new Error('不支持的时间单位');
    const spanMs = span * unitMs;
    const msPerItem = spanMs / rate;
    const totalMs = total * msPerItem;
    const remainMs = (total - done) * msPerItem;
    const finish = new Date(start.getTime() + totalMs);
    const pct = Math.min(100, Math.max(0, (done / total) * 100));
    const itemsPerSec = rate / (spanMs / 1000);
    return {
      spanMs, msPerItem, totalMs, remainMs, finish, pct, itemsPerSec,
      totalItems: total, done, remainItems: total - done, rate, span, unit, start,
    };
  }

  BT.eta = function (root, ctx) {
    root.innerHTML = `
      <div class="panel eta-panel">
        <div class="eta-presets">
          <span class="micro-label">PRESETS</span>
          ${Object.keys(ETA_PRESETS).map((k) => `<button class="chip" type="button" data-eta-preset="${k}">${esc(ETA_PRESETS[k].label)}</button>`).join('')}
        </div>
        <div class="eta-form">
          <div class="field">
            <label class="field-label" for="etaTotal">待处理总量</label>
            <input class="input" id="etaTotal" type="number" min="0" step="any" value="500" inputmode="decimal">
          </div>
          <div class="field">
            <label class="field-label" for="etaDone">已完成</label>
            <input class="input" id="etaDone" type="number" min="0" step="any" value="0" inputmode="decimal">
          </div>
          <div class="field">
            <label class="field-label" for="etaRate">速度：每段时间处理量</label>
            <div class="eta-rate-row">
              <input class="input" id="etaRate" type="number" min="0" step="any" value="5" inputmode="decimal" aria-label="处理数量">
              <span class="eta-rate-sep">/</span>
              <input class="input" id="etaSpan" type="number" min="0" step="any" value="3" inputmode="decimal" aria-label="时间跨度">
              <select class="select" id="etaUnit" aria-label="时间单位">
                <option value="s">秒</option>
                <option value="min" selected>分钟</option>
                <option value="h">小时</option>
                <option value="d">天</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="etaItemUnit">单位名称</label>
            <input class="input" id="etaItemUnit" type="text" maxlength="8" value="个" placeholder="个 / 页 / MB">
          </div>
          <div class="field eta-start-field">
            <label class="field-label" for="etaStart">开始时间</label>
            <div class="eta-start-row">
              <input class="input" id="etaStart" type="datetime-local" step="1">
              <button class="btn btn-ghost btn-sm" type="button" id="etaNow">现在</button>
            </div>
          </div>
        </div>
        <div class="alert alert-error eta-error" id="etaError" hidden></div>
        <div class="eta-output" id="etaOutput">
          <div class="stat-tiles eta-tiles">
            <div class="stat-tile is-main">
              <small>FINISH · 预计完成</small>
              <strong id="etaFinish">--</strong>
              <span id="etaFinishSub">--</span>
            </div>
            <div class="stat-tile">
              <small>TOTAL · 总耗时</small>
              <strong id="etaTotalDur">--</strong>
              <span id="etaTotalSub">--</span>
            </div>
            <div class="stat-tile">
              <small>REMAIN · 剩余耗时</small>
              <strong id="etaRemainDur">--</strong>
              <span id="etaRemainSub">--</span>
            </div>
            <div class="stat-tile">
              <small>RATE · 当前速度</small>
              <strong id="etaSpeed">--</strong>
              <span id="etaSpeedSub">--</span>
            </div>
          </div>
          <div class="eta-progress">
            <div class="eta-progress-head">
              <span class="micro-label">PROGRESS</span>
              <strong id="etaPct">0%</strong>
            </div>
            <div class="eta-bar" id="etaBar" role="progressbar" aria-label="任务进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="etaBarFill"></i></div>
            <div class="eta-progress-meta">
              <span id="etaDoneText">已完成 0 / 500 个</span>
              <span id="etaRemainText">剩余 500 个</span>
            </div>
          </div>
        </div>
        <div class="eta-actions">
          <button class="btn btn-ghost btn-sm" type="button" id="etaCopy">复制估算摘要</button>
          <span class="hint">按「总量 × 每单位耗时」计算，不包含暂停、限速波动或中途中断。</span>
        </div>
      </div>`;

    const totalEl = $('#etaTotal', root);
    const doneEl = $('#etaDone', root);
    const rateEl = $('#etaRate', root);
    const spanEl = $('#etaSpan', root);
    const unitEl = $('#etaUnit', root);
    const itemEl = $('#etaItemUnit', root);
    const startEl = $('#etaStart', root);
    const errEl = $('#etaError', root);
    const outEl = $('#etaOutput', root);
    const finishEl = $('#etaFinish', root);
    const finishSubEl = $('#etaFinishSub', root);
    const totalDurEl = $('#etaTotalDur', root);
    const totalSubEl = $('#etaTotalSub', root);
    const remainDurEl = $('#etaRemainDur', root);
    const remainSubEl = $('#etaRemainSub', root);
    const speedEl = $('#etaSpeed', root);
    const speedSubEl = $('#etaSpeedSub', root);
    const pctEl = $('#etaPct', root);
    const barEl = $('#etaBar', root);
    const barFill = $('#etaBarFill', root);
    const doneTextEl = $('#etaDoneText', root);
    const remainTextEl = $('#etaRemainText', root);
    let summary = '';

    function setNow() { startEl.value = etaLocalInput(new Date()); }

    function recalc() {
      const itemUnit = (itemEl.value || '').trim() || '个';
      const total = K.num(totalEl.value);
      const done = K.num(doneEl.value);
      const rate = K.num(rateEl.value);
      const span = K.num(spanEl.value);
      const unit = unitEl.value;
      const start = startEl.value ? new Date(startEl.value) : null;
      try {
        const r = etaCompute(total, done, rate, span, unit, start);
        errEl.hidden = true; errEl.textContent = '';
        outEl.hidden = false;
        const full = etaFmtDateTime(r.finish);
        const wd = ETA_WEEKDAYS[r.finish.getDay()];
        finishEl.textContent = full;
        finishSubEl.textContent = `${wd} · 从 ${etaFmtDateTime(r.start)} 起算`;
        totalDurEl.textContent = etaFmtCompact(r.totalMs);
        totalSubEl.textContent = etaFmtDetailed(r.totalMs);
        remainDurEl.textContent = r.remainMs <= 0 ? '已完成' : etaFmtCompact(r.remainMs);
        remainSubEl.textContent = r.remainMs <= 0 ? '没有剩余工作量' : etaFmtDetailed(r.remainMs);
        let speedTxt, speedSub;
        const spanTxt = `每 ${etaFmtNum(r.span)} ${({ s: '秒', min: '分钟', h: '小时', d: '天' }[r.unit])}处理 ${etaFmtNum(r.rate)} ${itemUnit}`;
        if (r.itemsPerSec >= 1) {
          speedTxt = `${etaFmtNum(r.itemsPerSec)} ${itemUnit}/秒`;
          speedSub = spanTxt;
        } else {
          const perMin = r.itemsPerSec * 60;
          if (perMin >= 1) {
            speedTxt = `${etaFmtNum(perMin)} ${itemUnit}/分`;
            const secPerItem = 1 / r.itemsPerSec;
            speedSub = secPerItem < 120
              ? `约每 ${etaFmtNum(secPerItem)} 秒处理 1 ${itemUnit}`
              : `约每 ${etaFmtNum(secPerItem / 60)} 分钟处理 1 ${itemUnit}`;
          } else {
            const perHour = r.itemsPerSec * 3600;
            speedTxt = `${etaFmtNum(perHour)} ${itemUnit}/时`;
            speedSub = spanTxt;
          }
        }
        speedEl.textContent = speedTxt;
        speedSubEl.textContent = speedSub;
        const pct = Math.round(r.pct * 10) / 10;
        pctEl.textContent = `${etaFmtNum(r.pct)}%`;
        barEl.setAttribute('aria-valuenow', String(Math.round(r.pct)));
        barFill.style.width = `${r.pct}%`;
        doneTextEl.textContent = `已完成 ${etaFmtNum(r.done)} / ${etaFmtNum(r.totalItems)} ${itemUnit}`;
        remainTextEl.textContent = `剩余 ${etaFmtNum(r.remainItems)} ${itemUnit}`;
        summary = [
          `预计完成：${full}（${wd}）`,
          `开始时间：${etaFmtDateTime(r.start)}`,
          `总量：${etaFmtNum(r.totalItems)} ${itemUnit} · 已完成：${etaFmtNum(r.done)} ${itemUnit}（${etaFmtNum(r.pct)}%）`,
          `速度：每 ${etaFmtNum(r.span)} ${({ s: '秒', min: '分钟', h: '小时', d: '天' }[r.unit])}处理 ${etaFmtNum(r.rate)} ${itemUnit}（${speedTxt}）`,
          `总耗时：${etaFmtCompact(r.totalMs)} · 剩余耗时：${r.remainMs <= 0 ? '已完成' : etaFmtCompact(r.remainMs)}`,
        ].join('\n');
      } catch (err) {
        errEl.hidden = false;
        errEl.innerHTML = `<strong>无法估算：</strong>${esc(err && err.message ? err.message : String(err))}`;
        outEl.hidden = true;
        summary = '';
      }
    }

    function applyPreset(key) {
      const p = ETA_PRESETS[key];
      if (!p) return;
      totalEl.value = String(p.total);
      doneEl.value = String(p.done);
      rateEl.value = String(p.rate);
      spanEl.value = String(p.span);
      unitEl.value = p.unit;
      itemEl.value = p.item;
      if (!startEl.value) setNow();
      recalc();
      ctx.toast('已填入预设场景：' + p.label);
    }

    [totalEl, doneEl, rateEl, spanEl, unitEl, itemEl, startEl].forEach((el) => {
      el.addEventListener('input', recalc);
      el.addEventListener('change', recalc);
    });
    $$('[data-eta-preset]', root).forEach((b) => b.addEventListener('click', () => applyPreset(b.getAttribute('data-eta-preset'))));
    $('#etaNow', root).addEventListener('click', () => { setNow(); recalc(); ctx.toast('开始时间已设为现在'); });
    $('#etaCopy', root).addEventListener('click', () => {
      if (!summary) { ctx.toast('当前没有可复制的估算结果'); return; }
      ctx.copy(summary, '估算摘要已复制');
    });

    if (!startEl.value) setNow();
    recalc();
  };

  /* ======================================================================
     6. ASCII 艺术字 · ASCII Art Text
     ====================================================================== */
  // 5×7 dot-matrix font: each glyph = 7 rows × 5 bits (bit 4 = leftmost pixel)
  const AA_FONT = {
    A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14],
    D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
    G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14],
    J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14],
    P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
    S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14],
    V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31],
    3: [31, 2, 4, 2, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14],
    6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14],
    9: [14, 17, 17, 15, 1, 2, 12],
    ' ': [0, 0, 0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 0, 6, 6], ',': [0, 0, 0, 0, 0, 4, 8],
    '!': [4, 4, 4, 4, 4, 0, 4], '?': [14, 17, 1, 2, 4, 0, 4], ':': [0, 6, 6, 0, 6, 6, 0],
    ';': [0, 6, 6, 0, 4, 4, 8], '-': [0, 0, 0, 31, 0, 0, 0], '_': [0, 0, 0, 0, 0, 0, 31],
    '+': [0, 4, 4, 31, 4, 4, 0], '=': [0, 0, 31, 0, 31, 0, 0], '/': [1, 2, 2, 4, 8, 8, 16],
    '\\': [16, 8, 8, 4, 2, 2, 1], '(': [2, 4, 8, 8, 8, 4, 2], ')': [8, 4, 2, 2, 2, 4, 8],
    '[': [14, 8, 8, 8, 8, 8, 14], ']': [14, 2, 2, 2, 2, 2, 14], '<': [2, 4, 8, 16, 8, 4, 2],
    '>': [8, 4, 2, 1, 2, 4, 8], '@': [14, 17, 1, 13, 21, 21, 14], '#': [10, 10, 31, 10, 31, 10, 10],
    '$': [4, 15, 20, 14, 5, 30, 4], '%': [24, 25, 2, 4, 8, 19, 3], '&': [12, 18, 20, 8, 21, 18, 13],
    '*': [0, 4, 21, 14, 21, 4, 0], "'": [4, 4, 8, 0, 0, 0, 0], '"': [10, 10, 0, 0, 0, 0, 0],
    '^': [4, 10, 17, 0, 0, 0, 0], '|': [4, 4, 4, 4, 4, 4, 4], '~': [0, 0, 8, 21, 2, 0, 0],
    '`': [8, 4, 2, 0, 0, 0, 0],
  };
  const AA_STYLES = {
    blocks: { label: '实心方块 ██', scale: 2, mode: 'filled' },
    hash: { label: '实心字符 #', scale: 1, mode: 'filled' },
    outline: { label: '空心轮廓 #', scale: 3, mode: 'outline' },
    slant: { label: '斜体 /', scale: 1, mode: 'slant' },
    shadow: { label: '3D 阴影 ░', scale: 1, mode: 'shadow' },
    dots: { label: '点阵 ·', scale: 1, mode: 'dots' },
  };
  function aaGlyph(ch) {
    return AA_FONT[ch] || AA_FONT['?'];
  }
  function aaPixelRow(mask) {
    const arr = [];
    for (let c = 0; c < 5; c++) arr.push((mask >> (4 - c)) & 1);
    return arr;
  }
  function aaRenderChunk(chunk, styleKey) {
    const style = AA_STYLES[styleKey] || AA_STYLES.blocks;
    const { scale, mode } = style;
    const glyphRows = 7;
    const chars = Array.from(chunk);
    // 空心轮廓：把每个 5×7 点阵像素放大成 3×3 空心方环，相邻像素连成双线描边
    if (mode === 'outline') {
      const rows = Array.from({ length: glyphRows * 3 }, () => []);
      chars.forEach((rawCh, gi) => {
        const ch = rawCh >= 'a' && rawCh <= 'z' ? rawCh.toUpperCase() : rawCh;
        const glyph = AA_FONT[ch] ? aaGlyph(ch) : aaGlyph('?');
        const grid = glyph.map(aaPixelRow);
        if (gi > 0) rows.forEach((r) => r.push(' '));
        for (let r = 0; r < glyphRows * 3; r++) {
          let line = '';
          const gr = Math.floor(r / 3);
          const dr = r % 3;
          for (let c = 0; c < 5; c++) {
            if (!grid[gr][c]) { line += '   '; continue; }
            for (let dc = 0; dc < 3; dc++) {
              line += (dr === 0 || dr === 2 || dc === 0 || dc === 2) ? styleChar(styleKey) : ' ';
            }
          }
          rows[r].push(line);
        }
      });
      return rows.map((parts) => parts.join('').replace(/\s+$/, ''));
    }
    const extraBottom = mode === 'shadow' ? 1 : 0;
    const rows = [];
    for (let r = 0; r < glyphRows + extraBottom; r++) rows.push([]);
    chars.forEach((rawCh, gi) => {
      const ch = rawCh >= 'a' && rawCh <= 'z' ? rawCh.toUpperCase() : rawCh;
      const glyph = AA_FONT[ch] ? aaGlyph(ch) : aaGlyph('?');
      const grid = glyph.map(aaPixelRow);
      const glyphWidth = mode === 'shadow' ? 6 : 5;
      if (gi > 0) {
        for (let r = 0; r < rows.length; r++) rows[r].push(' '.repeat(scale));
      }
      for (let r = 0; r < rows.length; r++) {
        let line = '';
        const srcR = r;
        for (let c = 0; c < glyphWidth; c++) {
          let on = false;
          let isShadow = false;
          if (mode === 'shadow') {
            if (srcR < glyphRows && c < 5 && grid[srcR][c]) on = true;
            else if (srcR >= 1 && c >= 1 && srcR - 1 < glyphRows && c - 1 < 5 && grid[srcR - 1][c - 1]) isShadow = true;
          } else if (srcR < glyphRows && c < 5 && grid[srcR][c]) {
            on = true;
          }
          let unitChar = ' ';
          if (on) unitChar = styleChar(styleKey);
          else if (isShadow) unitChar = '░';
          line += unitChar.repeat(scale);
        }
        rows[r].push(line);
      }
    });
    if (mode === 'slant') {
      // add leading spaces per row to produce a right-leaning italic
      return rows.map((parts, r) => ' '.repeat(Math.floor((6 - r + 1) / 2)) + parts.join(''));
    }
    return rows.map((parts) => parts.join('').replace(/\s+$/, ''));
  }
  function styleChar(styleKey) {
    if (styleKey === 'blocks') return '█';
    if (styleKey === 'dots') return '.';
    return '#';
  }
  function aaWrapLine(line, maxChars) {
    if (!maxChars || line.length <= maxChars) return [line];
    const out = [];
    let rest = line;
    while (rest.length > maxChars) {
      let cut = rest.lastIndexOf(' ', maxChars);
      if (cut <= 0) cut = maxChars;
      let head = rest.slice(0, cut);
      rest = rest.slice(cut).replace(/^\s+/, '');
      if (head.trim()) out.push(head.replace(/\s+$/, ''));
      if (!rest) break;
    }
    if (rest.length || !out.length) out.push(rest);
    return out;
  }
  function aaBuild(inputText, styleKey, widthCols, prefix) {
    const style = AA_STYLES[styleKey] || AA_STYLES.blocks;
    const glyphCols = styleKey === 'blocks' ? 12 : styleKey === 'outline' ? 16 : (style.mode === 'shadow' ? 7 : 6);
    const gapCols = styleKey === 'blocks' ? 2 : 1;
    const limit = widthCols > 0 ? Math.max(1, Math.floor((widthCols + gapCols) / glyphCols)) : 0;
    const srcLines = String(inputText == null ? '' : inputText).replace(/\r\n?/g, '\n').split('\n');
    const blocks = [];
    let replaced = 0;
    let glyphCount = 0;
    srcLines.forEach((rawLine) => {
      const line = rawLine.replace(/\s+$/, '');
      if (!line.trim()) { blocks.push([]); return; }
      const chars = Array.from(line);
      let knownChars = '';
      chars.forEach((rawCh) => {
        const ch = rawCh >= 'a' && rawCh <= 'z' ? rawCh.toUpperCase() : rawCh;
        if (AA_FONT[ch]) { knownChars += ch; glyphCount++; }
        else { replaced++; knownChars += '?'; glyphCount++; }
      });
      const chunks = limit ? aaWrapLine(knownChars, limit) : [knownChars];
      chunks.forEach((chunk) => {
        const rendered = aaRenderChunk(chunk, styleKey);
        blocks.push(prefix ? rendered.map((l) => (l ? prefix + l : '')) : rendered);
      });
    });
    while (blocks.length && blocks[blocks.length - 1].length === 0) blocks.pop();
    const lines = [];
    blocks.forEach((block) => {
      if (!block.length) return;
      if (lines.length) lines.push('');
      block.forEach((l) => lines.push(l.replace(/\s+$/, '')));
    });
    const output = lines.join('\n');
    const widths = lines.map((l) => Array.from(l).length);
    const maxWidth = widths.length ? Math.max.apply(null, widths) : 0;
    return { output, replaced, glyphCount, lineCount: lines.length, maxWidth, styleLabel: style.label };
  }

  BT.asciiart = function (root, ctx) {
    root.innerHTML = `
      <div class="panel aa-panel">
        <div class="aa-top">
          <div class="field aa-text-field">
            <label class="field-label" for="aaInput">文字（英文 / 数字 / 符号）<span>实时渲染</span></label>
            <textarea class="textarea input-mono aa-input" id="aaInput" rows="2" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="BOX 300">BOX 300</textarea>
            <div class="aa-samples">
              <button class="chip" type="button" data-aa-sample="BOX 300">BOX 300</button>
              <button class="chip" type="button" data-aa-sample="HELLO WORLD">HELLO WORLD</button>
              <button class="chip" type="button" data-aa-sample="300 TOOLS">300 TOOLS</button>
              <button class="chip" type="button" data-aa-sample="OPEN THE BOX">OPEN THE BOX</button>
            </div>
          </div>
          <div class="aa-controls">
            <div class="field">
              <label class="field-label" for="aaStyle">风格</label>
              <select class="select" id="aaStyle">
                ${Object.keys(AA_STYLES).map((k) => `<option value="${k}">${esc(AA_STYLES[k].label)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label class="field-label" for="aaWidth">换行宽度</label>
              <select class="select" id="aaWidth">
                <option value="0" selected>不换行</option>
                <option value="60">60 列</option>
                <option value="80">80 列</option>
                <option value="100">100 列</option>
                <option value="120">120 列</option>
              </select>
            </div>
            <div class="field">
              <label class="field-label" for="aaPrefix">注释前缀</label>
              <select class="select" id="aaPrefix">
                <option value="">无</option>
                <option value="// ">// 行注释</option>
                <option value="# "># 注释</option>
                <option value="; ">; 注释</option>
                <option value=" * "> * 块注释</option>
              </select>
            </div>
          </div>
        </div>
        <div class="field">
          <div class="aa-out-head">
            <label class="field-label" for="aaOutput">ASCII 字符画</label>
            <div class="aa-actions">
              <button class="btn btn-primary btn-sm" type="button" id="aaCopy">复制字符画</button>
              <button class="btn btn-ghost btn-sm" type="button" id="aaDownload">下载 TXT</button>
              <button class="btn btn-ghost btn-sm" type="button" id="aaClear">清空</button>
            </div>
          </div>
          <textarea class="textarea input-mono aa-output" id="aaOutput" rows="14" readonly spellcheck="false" aria-live="polite"></textarea>
        </div>
        <div class="aa-meta" id="aaMeta"></div>
        <p class="hint">内置 5×7 点阵字库，支持 A–Z、0–9 与常用符号；小写字母自动转大写，中文、Emoji 等暂不支持的字符会显示为 <code>?</code> 并在下方提示。全部本地渲染，不加载外部字体或远程脚本；可直接粘贴到代码注释、终端欢迎语或 README。</p>
      </div>`;

    const input = $('#aaInput', root);
    const styleEl = $('#aaStyle', root);
    const widthEl = $('#aaWidth', root);
    const prefixEl = $('#aaPrefix', root);
    const output = $('#aaOutput', root);
    const metaEl = $('#aaMeta', root);

    function render() {
      const raw = input.value;
      if (!raw.trim()) {
        output.value = '';
        metaEl.innerHTML = '<span class="hint">输入英文、数字或符号后实时生成 ASCII 字符画</span>';
        return;
      }
      const res = aaBuild(raw, styleEl.value, parseInt(widthEl.value, 10) || 0, prefixEl.value);
      output.value = res.output;
      const chips = [
        `<span class="badge">${esc(res.styleLabel)}</span>`,
        `<span class="badge">${res.glyphCount} 个字符</span>`,
        `<span class="badge">${res.lineCount} 行</span>`,
        `<span class="badge">最大 ${res.maxWidth} 列</span>`,
      ];
      if (res.replaced) chips.push(`<span class="badge badge-acid">已用 ? 替换 ${res.replaced} 个不支持的字符</span>`);
      metaEl.innerHTML = chips.join('');
    }

    const renderSoon = K.debounce(render, 80);
    input.addEventListener('input', renderSoon);
    styleEl.addEventListener('change', render);
    widthEl.addEventListener('change', render);
    prefixEl.addEventListener('change', render);
    $$('[data-aa-sample]', root).forEach((b) => b.addEventListener('click', () => {
      input.value = b.getAttribute('data-aa-sample');
      render();
      input.focus();
    }));
    $('#aaCopy', root).addEventListener('click', () => {
      if (!output.value) { ctx.toast('还没有可复制的字符画'); return; }
      ctx.copy(output.value, 'ASCII 字符画已复制');
    });
    $('#aaDownload', root).addEventListener('click', () => {
      if (!output.value) { ctx.toast('还没有可下载的字符画'); return; }
      ctx.download('ascii-art.txt', output.value, 'text/plain;charset=utf-8');
      ctx.toast('已开始下载 ascii-art.txt');
    });
    $('#aaClear', root).addEventListener('click', () => { input.value = ''; render(); input.focus(); });

    render();
  };
})();