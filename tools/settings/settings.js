/* Settings page: local AI configuration UI. */
(function(){
  var Q = window.QuizAI;
  var statusEl = document.getElementById('testStatus');
  var stateEl = document.getElementById('configState');
  var providerSel = document.getElementById('setProvider');
  var baseInput = document.getElementById('setBase');
  var modelInput = document.getElementById('setModel');
  var keyInput = document.getElementById('setKey');
  var noteEl = document.getElementById('providerNote');
  if (!Q || !providerSel) return;

  var cfg = Q.getConfig();
  var selected = Q.providerForBase(cfg.baseUrl);
  providerSel.innerHTML = '<option value="">自定义 / 手动填写</option>' + Q.providers.map(function(p){
    return '<option value="' + p.id + '"' + (selected && selected.id === p.id ? ' selected' : '') + '>' +
      p.name.replace(/&/g,'&amp;').replace(/</g,'&lt;') + (p.cors === 'warn' ? '（CORS 未确认）' : '') + '</option>';
  }).join('');
  baseInput.value = cfg.baseUrl || '';
  modelInput.value = cfg.model || '';
  keyInput.value = cfg.apiKey || '';

  function setStatus(msg, kind){
    statusEl.textContent = msg || '';
    statusEl.className = 'set-test-status ' + (kind || '');
  }
  function updateState(){
    var c = Q.getConfig();
    if (c.apiKey && c.baseUrl && c.model){
      stateEl.innerHTML = '<i class="dot ok"></i>已配置 · ' + Q.maskedKey(c.apiKey);
    } else {
      stateEl.innerHTML = '<i class="dot"></i>未配置';
    }
  }
  function note(){
    var p = null;
    for (var i=0;i<Q.providers.length;i++) if (Q.providers[i].id === providerSel.value) p = Q.providers[i];
    if (!p){
      noteEl.textContent = '自定义 Base URL 需到 /v1 为止，或填写完整的 /chat/completions 地址。';
      noteEl.className = 'set-provider-note';
    } else if (p.cors === 'warn'){
      noteEl.textContent = '当前网络实测超时，浏览器 CORS 未确认；需要能访问该接口的网络或代理。';
      noteEl.className = 'set-provider-note warn';
    } else {
      noteEl.textContent = '已实测浏览器可直连；模型名可按账号可用模型修改。';
      noteEl.className = 'set-provider-note ok';
    }
  }
  providerSel.addEventListener('change', function(){
    var p = null;
    for (var i=0;i<Q.providers.length;i++) if (Q.providers[i].id === providerSel.value) p = Q.providers[i];
    if (p){ baseInput.value = p.base; modelInput.value = p.model; }
    note(); setStatus('', '');
  });
  note();

  document.getElementById('saveBtn').addEventListener('click', function(){
    var next = {
      baseUrl: baseInput.value.trim().replace(/\/+$/,''),
      model: modelInput.value.trim(),
      apiKey: keyInput.value.trim()
    };
    if (!next.baseUrl || !next.model || !next.apiKey){
      setStatus('Base URL、模型名、API Key 三项都要填写。', 'bad');
      return;
    }
    Q.saveConfig(next);
    updateState();
    setStatus('已保存到当前浏览器。', 'ok');
  });

  document.getElementById('testBtn').addEventListener('click', function(){
    var next = {
      baseUrl: baseInput.value.trim().replace(/\/+$/,''),
      model: modelInput.value.trim(),
      apiKey: keyInput.value.trim()
    };
    if (!next.baseUrl || !next.model || !next.apiKey){
      setStatus('先把三项填完整。', 'bad');
      return;
    }
    setStatus('正在请求…', 'busy');
    Q.request(next, [{ role: 'user', content: '只回复 OK 两个字母。' }], 20)
      .then(function(){ setStatus('连接成功，接口可用。', 'ok'); })
      .catch(function(err){ setStatus(err.message || String(err), 'bad'); });
  });

  document.getElementById('clearBtn').addEventListener('click', function(){
    Q.clearConfig();
    keyInput.value = '';
    updateState();
    setStatus('已清除本机保存的 Key。', 'ok');
  });

  function safeReturnUrl(value){
    if (!value) return null;
    try {
      var target = new URL(value, location.href);
      var allowedProtocol = target.protocol === 'http:' || target.protocol === 'https:';
      if (!allowedProtocol || target.origin !== location.origin || target.username || target.password) return null;
      return target.href;
    } catch (error) {
      return null;
    }
  }

  var back = safeReturnUrl(new URLSearchParams(location.search).get('return'));
  if (back){
    var link = document.getElementById('backLink');
    link.href = back;
    link.textContent = '← 返回刚才的页面';
  }
})();
