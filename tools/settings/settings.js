/* Settings page: local AI configuration UI. */
(function(){
  var Q = window.QuizAI;
  var statusEl = document.getElementById('testStatus');
  var stateEl = document.getElementById('configState');
  var providerSel = document.getElementById('setProvider');
  var baseInput = document.getElementById('setBase');
  var modelInput = document.getElementById('setModel');
  var modelSelect = document.getElementById('setModelPreset');
  var modelHint = document.getElementById('setModelHint');
  var keyInput = document.getElementById('setKey');
  var noteEl = document.getElementById('providerNote');
  if (!Q || !providerSel) return;

  function esc(s){
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function selectedProvider(){
    for (var i=0;i<Q.providers.length;i++) if (Q.providers[i].id === providerSel.value) return Q.providers[i];
    return null;
  }
  function modelHintFor(provider){
    if (!provider) return '自定义接口请手动填写';
    if (provider.aggregator) return '聚合平台当前最新几款；可在下方直接修改';
    if (!Q.hasRecentModels(provider)) return '近 6 个月暂无 API 新品，显示当前可用型号';
    return '近 6 个月新模型；可在下方直接修改';
  }
  function syncModelSelect(provider, value){
    if (!modelSelect) return;
    if (!provider){
      modelSelect.innerHTML = '<option value="">自定义接口（请在下方填写）</option>';
      modelSelect.value = '';
      modelSelect.disabled = true;
      return;
    }
    var models = Q.modelsForProvider(provider);
    var current = String(value || '').trim();
    var matched = models.some(function(m){ return m.id === current; });
    modelSelect.disabled = false;
    modelSelect.innerHTML = '<option value="">手动模型 / 请选择</option>' + models.map(function(m){
      return '<option value="' + esc(m.id) + '">' + esc(m.label) + ' · ' + esc(m.releasedAt) + '</option>';
    }).join('');
    modelSelect.value = matched ? current : '';
  }
  function updateModelHint(provider){
    if (modelHint) modelHint.textContent = modelHintFor(provider);
  }

  var cfg = Q.getConfig();
  var selected = Q.providerForBase(cfg.baseUrl);
  providerSel.innerHTML = '<option value="">自定义 / 手动填写</option>' + Q.providers.map(function(p){
    return '<option value="' + p.id + '"' + (selected && selected.id === p.id ? ' selected' : '') + '>' +
      p.name.replace(/&/g,'&amp;').replace(/</g,'&lt;') + (p.cors === 'warn' ? '（CORS 未确认）' : '') + '</option>';
  }).join('');
  baseInput.value = cfg.baseUrl || '';
  modelInput.value = cfg.model || '';
  keyInput.value = cfg.apiKey || '';
  syncModelSelect(selected, cfg.model || '');
  updateModelHint(selected);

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
    var n = Q.providerNote ? Q.providerNote(providerSel.value) : { text: '', cls: '' };
    noteEl.textContent = n.text;
    noteEl.className = 'set-provider-note ' + n.cls;
  }
  providerSel.addEventListener('change', function(){
    var p = selectedProvider();
    if (p){
      baseInput.value = p.base;
      var models = Q.modelsForProvider(p);
      modelInput.value = models[0] ? models[0].id : '';
    }
    syncModelSelect(p, modelInput.value);
    updateModelHint(p);
    note();
    setStatus('', '');
  });
  if (modelSelect){
    modelSelect.addEventListener('change', function(){
      if (this.value) modelInput.value = this.value;
      setStatus('', '');
    });
  }
  modelInput.addEventListener('input', function(){
    syncModelSelect(selectedProvider(), this.value);
    setStatus('', '');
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
