/* 声枢 · LIFU 神经调控全景图谱 — app logic (vanilla, no deps) */
(function () {
  'use strict';

  var D = window.LIFU_DATA;
  if (!D) { document.body.innerHTML = '<p style="padding:40px">数据文件 data.js 未加载</p>'; return; }

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var fmt = function (n) { return Number(n || 0).toLocaleString('en-US'); };

  /* ---------- derived indexes ---------- */
  var PAPERS = D.papers || [];
  var TRIALS = D.trials || [];
  var EXPERTS = D.experts || [];
  var INSTS = D.institutions || [];
  var COMPANIES = D.companies || [];

  var STAGE_LABEL = { clinical: '临床/人体', animal: '动物', mechanism: '机制', review: '综述', preprint: '预印本' };
  var STAGE_CLASS = { clinical: '', animal: 'st-animal', mechanism: 'st-mechanism', review: 'st-review', preprint: 'st-preprint' };
  var STATUS_LABEL = {
    RECRUITING: '招募中', COMPLETED: '已完成', UNKNOWN: '状态未知', NOT_YET_RECRUITING: '尚未招募',
    ACTIVE_NOT_RECRUITING: '进行中·不招募', ENROLLING_BY_INVITATION: '邀请入组', WITHDRAWN: '已撤回',
    TERMINATED: '已终止', SUSPENDED: '已暂停', AVAILABLE: '可获取'
  };
  var COUNTRY_CN = { 'United States': '美国', 'Canada': '加拿大', 'China': '中国', 'Taiwan': '中国台湾', 'South Korea': '韩国', 'United Kingdom': '英国', 'Hong Kong': '中国香港', 'Switzerland': '瑞士', 'Italy': '意大利', 'Israel': '以色列', 'France': '法国', 'Spain': '西班牙', 'Japan': '日本', 'Australia': '澳大利亚', 'Germany': '德国', 'Netherlands': '荷兰', 'Belgium': '比利时', 'Brazil': '巴西', 'Egypt': '埃及', 'Croatia': '克罗地亚', 'Philippines': '菲律宾' };
  var cnCountry = function (c) { return COUNTRY_CN[c] || c; };

  function countBy(arr, fn) {
    var m = Object.create(null);
    arr.forEach(function (x) { var k = fn(x); if (k) m[k] = (m[k] || 0) + 1; });
    return m;
  }
  function sortedEntries(m) { return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }); }

  var PAPER_IND = sortedEntries(countBy(PAPERS, function (p) { return p.ind; }));
  var MECH_INDS = ['机制/设备/方法', '基础神经科学/机制'];
  var SUBCATS = ['离子通道与膜力学', '细胞与分子机制', '神经环路与脑区', '电生理与神经振荡', '血流动力学与功能成像', '行为与认知', '热效应与安全性', '空化与微泡', '声场仿真与建模', '换能器与阵列', '靶向与影像引导', '参数与剂量学', '闭环与实时调控', '综合/其他'];
  var SUB_COUNTS = countBy(PAPERS.filter(function (p) { return p.sub; }), function (p) { return p.sub; });
  var SUB_ORDER = SUBCATS.filter(function (k) { return SUB_COUNTS[k]; }).concat(Object.keys(SUB_COUNTS).filter(function (k) { return SUBCATS.indexOf(k) === -1; }));
  function isMech(p) { return !!p.sub; }
  var TRIAL_IND = sortedEntries(countBy(TRIALS, function (t) { return t.ind; }));
  var YEARS = sortedEntries(countBy(PAPERS, function (p) { return p.y; })).filter(function (y) { return /^\d{4}$/.test(y); }).sort(function (a, b) { return b - a; });
  var STATUSES = sortedEntries(countBy(TRIALS, function (t) { return t.stt; }));

  /* ---------- drawer ---------- */
  var drawer = $('#drawer'), drawerBody = $('#drawer-body');
  function openDrawer(html) {
    drawerBody.innerHTML = html;
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    drawer.querySelector('.drawer-sheet').scrollTop = 0;
    document.body.style.overflow = 'hidden';
  }
  function closeDrawer() {
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
  drawer.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) closeDrawer(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });

  /* ---------- paper / trial / expert / company detail cards ---------- */
  function paperCard(p) {
    var links = [];
    if (p.src === 'pubmed' && p.id) links.push('<a href="https://pubmed.ncbi.nlm.nih.gov/' + encodeURIComponent(p.id) + '/" target="_blank" rel="noopener">PubMed ' + esc(p.id) + '</a>');
    if (p.doi) links.push('<a href="https://doi.org/' + encodeURIComponent(p.doi) + '" target="_blank" rel="noopener">DOI</a>');
    if (p.src === 'openalex' && p.id) links.push('<a href="https://openalex.org/W' + encodeURIComponent(p.id.replace(/^W/, '')) + '" target="_blank" rel="noopener">OpenAlex</a>');
    var abs = p.a ? esc(p.a) + (p.a.length >= 420 ? '…' : '') : '暂无摘要（仅收录题录）。';
    return '<h2>' + esc(p.t) + '</h2>' +
      '<div class="dmeta"><span>' + esc(p.y) + '</span><span>' + esc(p.j || '未注明期刊') + '</span></div>' +
      '<div class="dmeta"><span class="tag ' + (STAGE_CLASS[p.st] || '') + '">' + esc(STAGE_LABEL[p.st] || p.st) + '</span><span class="tag ty">' + esc(p.ty) + '</span><span class="tag">' + esc(p.ind) + '</span>' + (p.sub ? '<span class="tag sub">机制 · ' + esc(p.sub) + '</span>' : '') + '</div>' +
      '<div class="dabs">' + abs + '</div>' +
      '<div class="dsec"><h4>作者</h4><p>' + esc((p.au || []).join('；') || '未注明') + '</p></div>' +
      (p.inst && p.inst.length ? '<div class="dsec"><h4>机构</h4><p>' + esc(p.inst.join('；')) + '</p></div>' : '') +
      '<div class="links">' + links.join('') + '</div>';
  }

  function trialCard(t) {
    var sites = (t.site || []).join('；');
    var rows = [
      ['登记号', t.nct],
      ['状态', STATUS_LABEL[t.stt] || t.stt],
      ['研究阶段', (t.stg === 'GCP' ? 'GCP / 注册路径' : 'IIT / 研究者发起') + (t.ph && t.ph !== 'NA' ? ' · ' + t.ph : '')],
      ['适应症', t.ind],
      ['牵头单位', t.sp || '—'],
      ['入组人数', t.enr ? fmt(t.enr) : '—'],
      ['启动年份', t.yr || '—'],
      ['国家/地区', (t.co || []).map(cnCountry).join('、') || '—'],
      ['干预', (t.inv || []).join('；') || '—'],
      ['研究中心', sites || '—']
    ];
    return '<h2>' + esc(t.title) + '</h2>' +
      '<div class="dmeta"><span class="nct">' + esc(t.nct) + '</span><span>' + esc(t.ind) + '</span></div>' +
      '<div class="dabs">' + esc(t.sum || '暂无摘要。') + '</div>' +
      '<div class="dsec"><h4>试验信息</h4><dl class="kv">' + rows.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl></div>' +
      '<div class="links"><a href="https://clinicaltrials.gov/study/' + encodeURIComponent(t.nct) + '" target="_blank" rel="noopener">在 ClinicalTrials.gov 查看</a></div>';
  }

  function expertCard(e) {
    var mine = PAPERS.filter(function (p) { return (p.au || []).indexOf(e.name) !== -1; });
    mine.sort(function (a, b) { return (b.y || '') > (a.y || '') ? 1 : -1; });
    var list = mine.slice(0, 15).map(function (p) {
      return '<li><button class="tt" data-paper="' + esc(p.id) + '">' + esc(p.t) + '</button><span class="yr">' + esc(p.y) + '</span></li>';
    }).join('');
    return '<h2>' + esc(e.name) + '</h2>' +
      '<div class="dmeta"><span>' + fmt(e.papers) + ' 篇文献</span><span>' + esc(e.first_year) + '–' + esc(e.last_year) + '</span></div>' +
      '<div class="dsec"><h4>机构</h4><p>' + esc((e.institutions || []).join('；') || '未注明') + '</p></div>' +
      '<div class="dsec"><h4>主要领域</h4><p>' + esc((e.indications || []).join('、')) + '</p></div>' +
      '<div class="dsec"><h4>代表论文（按年份）</h4><ul class="minilist">' + list + '</ul></div>';
  }

  function instCard(i) {
    return '<h2>' + esc(i.name) + '</h2>' +
      '<div class="dmeta"><span>' + fmt(i.papers) + ' 篇文献</span><span>' + esc(i.first_year) + '–' + esc(i.last_year) + '</span></div>' +
      '<div class="dsec"><h4>主要方向</h4><p>' + esc((i.indications || []).join('、')) + '</p></div>' +
      (i.trials ? '<div class="dsec"><h4>注册试验</h4><p>以牵头单位身份登记 ' + i.trials + ' 项</p></div>' : '');
  }

  function companyCard(c) {
    var links = [];
    if (c.web) links.push('<a href="' + esc(c.web) + '" target="_blank" rel="noopener">官网</a>');
    var trs = TRIALS.filter(function (t) { return (c.trial_ncts || []).indexOf(t.nct) !== -1; });
    var trHtml = trs.slice(0, 8).map(function (t) {
      return '<li><button class="tt" data-trial="' + esc(t.nct) + '">' + esc(t.title) + '</button><span class="yr">' + esc(t.nct) + '</span></li>';
    }).join('');
    return '<h2>' + esc(c.name) + '</h2>' +
      '<div class="dmeta"><span>' + esc([c.country, c.city].filter(Boolean).join(' · ')) + '</span></div>' +
      '<div class="dsec"><h4>方向</h4><p>' + esc(c.focus || '—') + '</p></div>' +
      '<div class="dsec"><h4>适应症</h4><p>' + esc((c.indications || []).join('、') || '—') + '</p></div>' +
      (c.funding_stage ? '<div class="dsec"><h4>融资 / 阶段</h4><p>' + esc(c.funding_stage) + '</p></div>' : '') +
      (trHtml ? '<div class="dsec"><h4>相关注册试验</h4><ul class="minilist">' + trHtml + '</ul></div>' : '') +
      (links.length ? '<div class="links">' + links.join('') + '</div>' : '');
  }

  var paperById = {}; PAPERS.forEach(function (p) { if (p.id) paperById[p.id] = p; });
  var trialByNct = {}; TRIALS.forEach(function (t) { trialByNct[t.nct] = t; });

  drawerBody.addEventListener('click', function (e) {
    var b = e.target.closest('[data-paper]');
    if (b && paperById[b.dataset.paper]) { openDrawer(paperCard(paperById[b.dataset.paper])); return; }
    b = e.target.closest('[data-trial]');
    if (b && trialByNct[b.dataset.trial]) { openDrawer(trialCard(trialByNct[b.dataset.trial])); return; }
  });

  /* =====================================================================
     OVERVIEW
     ===================================================================== */
  function renderOverview() {
    var el = $('#route-overview');
    var byYear = countBy(PAPERS, function (p) { return /^\d{4}$/.test(p.y) ? p.y : ''; });
    var yrs = Object.keys(byYear).sort();
    var maxY = Math.max.apply(null, yrs.map(function (y) { return byYear[y]; }));
    var bars = yrs.map(function (y) {
      var h = Math.round(byYear[y] / maxY * 100);
      return '<div class="yearbar" title="' + y + '：' + byYear[y] + ' 篇"><b style="bottom:calc(' + h + '% + 3px)">' + byYear[y] + '</b><i style="height:' + h + '%"></i></div>';
    }).join('');
    var firstYear = yrs[0] || '', lastYear = yrs[yrs.length - 1] || '';

    var stageCounts = countBy(PAPERS, function (p) { return p.st; });
    var stageOrder = ['clinical', 'animal', 'mechanism', 'review', 'preprint'];
    var stageColors = { clinical: '#0B6E69', animal: '#2C6A9A', mechanism: '#6A5A8C', review: '#A8721B', preprint: '#7C8A87' };
    var stMax = Math.max.apply(null, stageOrder.map(function (k) { return stageCounts[k] || 0; }));
    var stageRows = stageOrder.map(function (k) {
      var v = stageCounts[k] || 0;
      return '<div class="stagerow"><span class="sw" style="background:' + stageColors[k] + '"></span><span class="lb">' + STAGE_LABEL[k] + '</span><span class="bd"><i style="width:' + Math.round(v / stMax * 100) + '%;background:' + stageColors[k] + '"></i></span><span class="ct">' + fmt(v) + '</span></div>';
    }).join('');

    var indMax = Math.max.apply(null, PAPER_IND.map(function (k) { return countBy(PAPERS, function (p) { return p.ind; })[k]; }));
    var indCounts = countBy(PAPERS, function (p) { return p.ind; });
    var indBars = PAPER_IND.slice(0, 12).map(function (k) {
      return '<div class="indbar"><span class="nm" title="' + esc(k) + '">' + esc(k) + '</span><span class="track"><i class="fill" style="width:' + Math.round(indCounts[k] / indMax * 100) + '%"></i></span><span class="ct">' + fmt(indCounts[k]) + '</span></div>';
    }).join('');

    var trialStage = countBy(TRIALS, function (t) { return t.stg; });
    var trialStatusTop = STATUSES.slice(0, 5).map(function (s) {
      return '<span class="pill status">' + esc(STATUS_LABEL[s] || s) + ' ' + countBy(TRIALS, function (t) { return t.stt; })[s] + '</span>';
    }).join(' ');

    var recent = PAPERS.slice().sort(function (a, b) {
      if (b.y !== a.y) return (b.y || '') > (a.y || '') ? 1 : -1;
      return (b.id || '') > (a.id || '') ? 1 : -1;
    }).slice(0, 8);

    var topTrials = TRIALS.slice().sort(function (a, b) { return (b.enr || 0) - (a.enr || 0); }).slice(0, 7);

    var topCompanies = COMPANIES.slice().sort(function (a, b) { return (b.trials || 0) - (a.trials || 0); }).slice(0, 6);

    el.innerHTML =
      '<section class="hero">' +
        '<div>' +
          '<p class="hero-kicker">LIFU / tFUS NEUROMODULATION · ' + firstYear + '–' + lastYear + '</p>' +
          '<h1>低强度聚焦超声<br>神经调控的<em>全景图</em></h1>' +
          '<p class="hero-lead">把散落在 PubMed、OpenAlex、ClinicalTrials.gov 与产业年报里的 LIFU 神经调控信息，按适应症、研究阶段、医院与专家、公司四个维度汇到一张图上。面向学者、临床研究者与产业从业者。</p>' +
          '<div class="hero-stats">' +
            '<div class="hero-stat"><b>' + fmt(PAPERS.length) + '</b><span>篇文献</span></div>' +
            '<div class="hero-stat"><b>' + fmt(TRIALS.length) + '</b><span>项注册试验</span></div>' +
            '<div class="hero-stat"><b>' + fmt(EXPERTS.length) + '</b><span>位活跃学者</span></div>' +
            '<div class="hero-stat"><b>' + fmt(INSTS.length) + '</b><span>家机构</span></div>' +
            '<div class="hero-stat"><b>' + fmt(COMPANIES.length) + '</b><span>家公司</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="hero-chart">' +
          '<div class="hero-chart-head"><h2>逐年文献量</h2><span>' + firstYear + ' — ' + lastYear + '</span></div>' +
          '<div class="yearbars" role="img" aria-label="逐年文献发表量柱状图">' + bars + '</div>' +
          '<div class="yearlabels"><span>' + firstYear + '</span><span>' + yrs[Math.floor(yrs.length / 3)] + '</span><span>' + yrs[Math.floor(yrs.length * 2 / 3)] + '</span><span>' + lastYear + '</span></div>' +
        '</div>' +
      '</section>' +

      '<section class="blk">' +
        '<div class="blk-head"><h2>全景图三个维度</h2><span class="blk-note">与讨论稿框架一致，每个维度都可下钻</span></div>' +
        '<div class="lenses">' +
          '<div class="lens l1"><h3><span class="dot"></span>核心分类维度</h3>' +
            '<ul>' +
              '<li>按<strong>适应症</strong>做全景分类梳理</li>' +
              '<li>按所属<strong>医院 / 机构</strong>做全景分类梳理</li>' +
              '<li>按机构内<strong>专家</strong>做全景分类梳理</li>' +
              '<li>覆盖<strong>全球范围</strong>内的相关主体</li>' +
            '</ul>' +
            '<div class="lens-foot">收录 <b>' + fmt(PAPERS.length) + '</b> 篇文献 · <b>' + fmt(INSTS.length) + '</b> 家机构 · <b>' + fmt(EXPERTS.length) + '</b> 位专家</div>' +
          '</div>' +
          '<div class="lens l2"><h3><span class="dot"></span>临床进展分类</h3>' +
            '<ul>' +
              '<li>区分临床研究阶段为 <strong>IIT 类型</strong>（研究者发起）</li>' +
              '<li>区分临床研究阶段为 <strong>GCP 类型</strong>（注册 / 药监路径）</li>' +
              '<li>区分是否处于<strong>动物实验阶段</strong></li>' +
              '<li>区分是否处于<strong>前期机理探索阶段</strong></li>' +
            '</ul>' +
            '<div class="lens-foot"><b>' + fmt(trialStage.IIT || 0) + '</b> 项 IIT · <b>' + fmt(trialStage.GCP || 0) + '</b> 项 GCP · 文献中动物 <b>' + fmt(stageCounts.animal || 0) + '</b> 篇 / 机制 <b>' + fmt(stageCounts.mechanism || 0) + '</b> 篇</div>' +
          '</div>' +
          '<div class="lens l3"><h3><span class="dot"></span>配套补充内容</h3>' +
            '<ul>' +
              '<li>纳入所有相关<strong>学者</strong>的全景信息</li>' +
              '<li>整理对应所有相关<strong>公开文献</strong></li>' +
              '<li>覆盖全球做 LIFU 的<strong>超声公司</strong></li>' +
              '<li>包含公司<strong>融资阶段</strong>及对应适应症</li>' +
            '</ul>' +
            '<div class="lens-foot"><b>' + fmt(COMPANIES.length) + '</b> 家公司 · 其中 <b>' + fmt(COMPANIES.filter(function (c) { return c.trials; }).length) + '</b> 家有注册试验记录</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="blk">' +
        '<div class="blk-head"><h2>适应症分布</h2><button class="blk-link" data-goto="papers">查看文献 →</button></div>' +
        '<div class="split">' +
          '<div>' +
            '<p class="blk-note" style="margin-bottom:12px">文献按题名与摘要归类，共 ' + PAPER_IND.length + ' 个方向</p>' +
            '<div class="indbars">' + indBars + '</div>' +
          '</div>' +
          '<div>' +
            '<p class="blk-note" style="margin-bottom:12px">文献所处研究阶段</p>' +
            '<div class="stagerows">' + stageRows + '</div>' +
            '<p class="blk-note" style="margin:26px 0 12px">注册试验（' + TRIALS.length + ' 项）按路径划分</p>' +
            '<div class="stagerows">' +
              '<div class="stagerow"><span class="sw" style="background:#22608C"></span><span class="lb">GCP / 注册路径</span><span class="bd"><i style="width:' + Math.round((trialStage.GCP || 0) / TRIALS.length * 100) + '%;background:#22608C"></i></span><span class="ct">' + fmt(trialStage.GCP || 0) + '</span></div>' +
              '<div class="stagerow"><span class="sw" style="background:#A8721B"></span><span class="lb">IIT / 研究者发起</span><span class="bd"><i style="width:' + Math.round((trialStage.IIT || 0) / TRIALS.length * 100) + '%;background:#A8721B"></i></span><span class="ct">' + fmt(trialStage.IIT || 0) + '</span></div>' +
            '</div>' +
            '<div class="chiprow" style="margin-top:14px">' + trialStatusTop + '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="blk">' +
        '<div class="blk-head"><h2>机制研究细分</h2><button class="blk-link" data-goto="papers">查看机制文献 →</button></div>' +
        '<p class="blk-note" style="margin-bottom:14px">' + fmt(PAPERS.filter(isMech).length) + ' 篇机制 / 设备 / 基础神经科学文献，按研究对象与切入点分为 ' + SUB_ORDER.length + ' 类</p>' +
        '<div class="indbars">' + (function () {
          var mx = Math.max.apply(null, SUB_ORDER.map(function (k) { return SUB_COUNTS[k]; }));
          return SUB_ORDER.map(function (k) {
            return '<div class="indbar"><span class="nm">' + esc(k) + '</span><span class="track"><i class="fill" style="width:' + Math.round(SUB_COUNTS[k] / mx * 100) + '%"></i></span><span class="ct">' + fmt(SUB_COUNTS[k]) + '</span></div>';
          }).join('');
        })() + '</div>' +
      '</section>' +

      '<section class="blk">' +
        '<div class="blk-head"><h2>最新文献</h2><button class="blk-link" data-goto="papers">全部文献 →</button></div>' +
        '<ol class="minilist">' + recent.map(function (p, i) {
          return '<li><span class="idx">' + String(i + 1).padStart(2, '0') + '</span><button class="tt" data-paper="' + esc(p.id) + '">' + esc(p.t) + '</button><span class="yr">' + esc(p.y) + '</span></li>';
        }).join('') + '</ol>' +
      '</section>' +

      '<section class="blk">' +
        '<div class="blk-head"><h2>规模最大的注册试验</h2><button class="blk-link" data-goto="trials">全部试验 →</button></div>' +
        '<ol class="minilist">' + topTrials.map(function (t, i) {
          return '<li><span class="idx">' + String(i + 1).padStart(2, '0') + '</span><button class="tt" data-trial="' + esc(t.nct) + '">' + esc(t.title) + '</button><span class="yr">' + esc(t.nct) + ' · ' + (t.enr ? fmt(t.enr) + ' 人' : '—') + '</span></li>';
        }).join('') + '</ol>' +
      '</section>' +

      '<section class="blk">' +
        '<div class="blk-head"><h2>登记试验最多的公司</h2><button class="blk-link" data-goto="companies">全部公司 →</button></div>' +
        '<div class="cgrid">' + topCompanies.map(function (c) {
          return '<div class="company"><h3><span>' + esc(c.name) + '</span></h3>' +
            '<div class="loc">' + esc([c.country, c.city].filter(Boolean).join(' · ')) + '</div>' +
            '<div class="focus">' + esc(c.focus || '—') + '</div>' +
            '<div class="tcount">' + (c.trials || 0) + ' 项相关注册试验</div></div>';
        }).join('') + '</div>' +
      '</section>';

    el.onclick = function (e) {
      var g = e.target.closest('[data-goto]');
      if (g) { location.hash = '#/' + g.dataset.goto; return; }
      var b = e.target.closest('[data-paper]');
      if (b && paperById[b.dataset.paper]) { openDrawer(paperCard(paperById[b.dataset.paper])); return; }
      b = e.target.closest('[data-trial]');
      if (b && trialByNct[b.dataset.trial]) { openDrawer(trialCard(trialByNct[b.dataset.trial])); return; }
    };
  }

  /* =====================================================================
     PAPERS
     ===================================================================== */
  var paperState = { q: '', ind: '', sub: '', year: '', kind: '', sort: 'year', shown: 60 };

  function kindOfPaper(p) {
    if (p.st === 'preprint' || p.ty === '预印本') return 'preprint';
    if (p.ty === '综述' || /review/i.test(p.ty)) return 'review';
    return 'research';
  }

  function filteredPapers() {
    var q = paperState.q.trim().toLowerCase();
    var out = PAPERS.filter(function (p) {
      if (paperState.ind && p.ind !== paperState.ind) return false;
      if (paperState.sub && p.sub !== paperState.sub) return false;
      if (paperState.year && p.y !== paperState.year) return false;
      if (paperState.kind && kindOfPaper(p) !== paperState.kind) return false;
      if (q) {
        var hay = (p.t + ' ' + p.a + ' ' + (p.au || []).join(' ') + ' ' + (p.inst || []).join(' ') + ' ' + p.j + ' ' + (p.doi || '') + ' ' + p.id).toLowerCase();
        var terms = q.split(/\s+/);
        for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) === -1) return false;
      }
      return true;
    });
    if (paperState.sort === 'year') out.sort(function (a, b) { return (b.y || '') > (a.y || '') ? 1 : ((b.y || '') === (a.y || '') ? 0 : -1); });
    else if (paperState.sort === 'title') out.sort(function (a, b) { return a.t.localeCompare(b.t); });
    else if (paperState.sort === 'cited') out.sort(function (a, b) { return (b.cited || 0) - (a.cited || 0); });
    return out;
  }

  function paperRow(p) {
    return '<article class="paper">' +
      '<span class="yr">' + esc(p.y) + '</span>' +
      '<div>' +
        '<h3><button data-paper="' + esc(p.id) + '">' + esc(p.t) + '</button></h3>' +
        '<div class="meta"><span>' + esc(p.j || '未注明期刊') + '</span><span>' + esc((p.au || []).slice(0, 3).join(', ') || '—') + ((p.au || []).length > 3 ? ' 等' : '') + '</span>' + ((p.inst || []).length ? '<span>' + esc(p.inst[0]) + '</span>' : '') + '</div>' +
        (p.a ? '<p class="abs">' + esc(p.a) + '</p>' : '') +
      '</div>' +
      '<div class="tags">' +
        '<span class="tag">' + esc(p.ind) + '</span>' +
        (p.sub ? '<span class="tag sub">' + esc(p.sub) + '</span>' : '') +
        '<span class="tag ' + (STAGE_CLASS[p.st] || '') + '">' + esc(STAGE_LABEL[p.st] || p.st) + '</span>' +
        '<span class="tag ty">' + esc(kindOfPaper(p) === 'review' ? '综述' : kindOfPaper(p) === 'preprint' ? '预印本' : '研究') + '</span>' +
      '</div>' +
    '</article>';
  }

  function renderPapers() {
    var el = $('#route-papers');
    var chips = '<button class="chip' + (!paperState.ind ? ' on' : '') + '" data-ind="">全部<span class="n">' + fmt(PAPERS.length) + '</span></button>' +
      PAPER_IND.map(function (k) {
        var n = countBy(PAPERS, function (p) { return p.ind; })[k];
        return '<button class="chip' + (paperState.ind === k ? ' on' : '') + '" data-ind="' + esc(k) + '">' + esc(k) + '<span class="n">' + n + '</span></button>';
      }).join('');
    var years = '<option value="">全部年份</option>' + YEARS.map(function (y) {
      return '<option value="' + esc(y) + '"' + (paperState.year === y ? ' selected' : '') + '>' + esc(y) + '</option>';
    }).join('');
    var kinds = [['', '全部类型'], ['research', '研究论文'], ['review', '综述'], ['preprint', '预印本']].map(function (k) {
      return '<option value="' + k[0] + '"' + (paperState.kind === k[0] ? ' selected' : '') + '>' + k[1] + '</option>';
    }).join('');
    var sorts = [['year', '最新优先'], ['title', '标题 A–Z'], ['cited', '引用量']].map(function (k) {
      return '<option value="' + k[0] + '"' + (paperState.sort === k[0] ? ' selected' : '') + '>' + k[1] + '</option>';
    }).join('');

    if (!el.dataset.built) {
      el.innerHTML =
        '<div class="route-head"><div><h1>文献</h1><p>低强度聚焦超声（LIFU / tFUS）神经调控相关公开文献，来源 PubMed 与 OpenAlex，按适应症与研究阶段自动归类。</p></div><span class="count" id="papers-count"></span></div>' +
        '<div class="controls">' +
          '<div class="searchrow"><label class="searchbox"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input id="paper-q" type="search" placeholder="检索标题、作者、摘要、机构、期刊、DOI…" autocomplete="off"></label><button class="clearbtn" id="paper-clear">重置</button></div>' +
          '<div class="chiprow" id="paper-chips">' + chips + '</div>' +
          '<div class="chiprow subrow" id="paper-subs" hidden></div>' +
          '<div class="selrow"><select id="paper-year">' + years + '</select><select id="paper-kind">' + kinds + '</select><select id="paper-sort">' + sorts + '</select><span class="rescount" id="paper-rescount"></span></div>' +
        '</div>' +
        '<div class="paperlist" id="paper-list"></div>' +
        '<div id="paper-morewrap"></div>';
      el.dataset.built = '1';

      var qInput = $('#paper-q', el);
      var t;
      qInput.addEventListener('input', function () {
        clearTimeout(t);
        t = setTimeout(function () { paperState.q = qInput.value; paperState.shown = 60; drawPapers(); }, 160);
      });
      el.addEventListener('click', function (e) {
        var c = e.target.closest('.chip[data-ind]');
        if (c) { paperState.ind = c.dataset.ind; paperState.shown = 60; syncPaperChips(); drawPapers(); return; }
        var sc = e.target.closest('.chip[data-sub]');
        if (sc) { paperState.sub = sc.dataset.sub; paperState.shown = 60; syncPaperChips(); drawPapers(); return; }
        var b = e.target.closest('[data-paper]');
        if (b && paperById[b.dataset.paper]) { openDrawer(paperCard(paperById[b.dataset.paper])); return; }
        if (e.target.id === 'paper-clear') {
          paperState = { q: '', ind: '', sub: '', year: '', kind: '', sort: 'year', shown: 60 };
          qInput.value = ''; $('#paper-year', el).value = ''; $('#paper-kind', el).value = ''; $('#paper-sort', el).value = 'year';
          syncPaperChips(); drawPapers(); return;
        }
        if (e.target.id === 'paper-more') { paperState.shown += 60; drawPapers(); return; }
      });
      $('#paper-year', el).addEventListener('change', function (e) { paperState.year = e.target.value; paperState.shown = 60; drawPapers(); });
      $('#paper-kind', el).addEventListener('change', function (e) { paperState.kind = e.target.value; paperState.shown = 60; drawPapers(); });
      $('#paper-sort', el).addEventListener('change', function (e) { paperState.sort = e.target.value; paperState.shown = 60; drawPapers(); });
    }
    syncPaperChips();
    drawPapers();
  }

  function syncPaperChips() {
    var el = $('#route-papers');
    $$('.chip[data-ind]', el).forEach(function (c) { c.classList.toggle('on', c.dataset.ind === paperState.ind); });
    var row = $('#paper-subs', el);
    if (!row) return;
    var inMech = MECH_INDS.indexOf(paperState.ind) !== -1;
    if (paperState.ind && !inMech) { paperState.sub = ''; row.hidden = true; row.innerHTML = ''; return; }
    row.hidden = false;
    var pool = PAPERS.filter(function (p) { return p.sub && (!paperState.ind || p.ind === paperState.ind); });
    var counts = countBy(pool, function (p) { return p.sub; });
    row.innerHTML = '<span class="sub-label">机制细分</span>' +
      '<button class="chip' + (!paperState.sub ? ' on' : '') + '" data-sub="">全部<span class="n">' + fmt(pool.length) + '</span></button>' +
      SUB_ORDER.filter(function (k) { return counts[k]; }).map(function (k) {
        return '<button class="chip' + (paperState.sub === k ? ' on' : '') + '" data-sub="' + esc(k) + '">' + esc(k) + '<span class="n">' + fmt(counts[k]) + '</span></button>';
      }).join('');
  }

  function drawPapers() {
    var el = $('#route-papers');
    var list = filteredPapers();
    var cnt = $('#papers-count', el); if (cnt) cnt.textContent = '共 ' + fmt(list.length) + ' 条';
    var rc = $('#paper-rescount', el); if (rc) rc.textContent = '命中 ' + fmt(list.length) + ' 条';
    var slice = list.slice(0, paperState.shown);
    var listEl = $('#paper-list', el);
    if (!slice.length) {
      listEl.innerHTML = '<div class="empty"><b>没有匹配的文献</b>换个关键词，或点“重置”清除筛选。</div>';
      $('#paper-morewrap', el).innerHTML = '';
      return;
    }
    listEl.innerHTML = slice.map(paperRow).join('');
    $('#paper-morewrap', el).innerHTML = list.length > paperState.shown
      ? '<button class="more" id="paper-more">显示更多（还有 ' + fmt(list.length - paperState.shown) + ' 条）</button>' : '';
  }

  /* =====================================================================
     TRIALS
     ===================================================================== */
  var trialState = { q: '', ind: '', stage: '', status: '', shown: 50 };

  function filteredTrials() {
    var q = trialState.q.trim().toLowerCase();
    return TRIALS.filter(function (t) {
      if (trialState.ind && t.ind !== trialState.ind) return false;
      if (trialState.stage && t.stg !== trialState.stage) return false;
      if (trialState.status && t.stt !== trialState.status) return false;
      if (q) {
        var hay = (t.title + ' ' + t.nct + ' ' + t.sp + ' ' + (t.inv || []).join(' ') + ' ' + (t.co || []).join(' ') + ' ' + (t.site || []).join(' ') + ' ' + t.ind + ' ' + (t.sum || '')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    }).sort(function (a, b) { return (b.enr || 0) - (a.enr || 0); });
  }

  function trialRow(t) {
    return '<article class="trial">' +
      '<div>' +
        '<span class="nct">' + esc(t.nct) + '</span>' +
        '<h3><button data-trial="' + esc(t.nct) + '">' + esc(t.title) + '</button></h3>' +
        '<div class="meta"><span>' + esc(t.sp || '—') + '</span><span>' + esc((t.co || []).slice(0, 3).map(cnCountry).join('、') || '—') + '</span><span>启动 ' + esc(t.yr || '—') + '</span>' + (t.enr ? '<span>入组 ' + fmt(t.enr) + '</span>' : '') + '</div>' +
      '</div>' +
      '<div class="side">' +
        '<span class="pill ' + (t.stg === 'GCP' ? 'stg-gcp' : 'stg-iit') + '">' + (t.stg === 'GCP' ? 'GCP / 注册路径' : 'IIT / 研究者发起') + '</span>' +
        '<span class="pill status">' + esc(STATUS_LABEL[t.stt] || t.stt) + '</span><span class="pill ind">' + esc(t.ind) + '</span>' +
        (t.ph && t.ph !== 'NA' ? '<span class="pill ph">' + esc(t.ph) + '</span>' : '') +
      '</div>' +
    '</article>';
  }

  function renderTrials() {
    var el = $('#route-trials');
    var indCounts = countBy(TRIALS, function (t) { return t.ind; });
    var chips = '<button class="chip' + (!trialState.ind ? ' on' : '') + '" data-ind="">全部<span class="n">' + TRIALS.length + '</span></button>' +
      TRIAL_IND.map(function (k) {
        return '<button class="chip' + (trialState.ind === k ? ' on' : '') + '" data-ind="' + esc(k) + '">' + esc(k) + '<span class="n">' + indCounts[k] + '</span></button>';
      }).join('');
    var stageChips = [['', '全部路径'], ['GCP', 'GCP / 注册路径'], ['IIT', 'IIT / 研究者发起']].map(function (s) {
      return '<button class="chip' + (trialState.stage === s[0] ? ' on' : '') + '" data-stage="' + s[0] + '">' + s[1] + '</button>';
    }).join('');
    var statusOpts = '<option value="">全部状态</option>' + STATUSES.map(function (s) {
      return '<option value="' + esc(s) + '"' + (trialState.status === s ? ' selected' : '') + '>' + esc(STATUS_LABEL[s] || s) + '</option>';
    }).join('');

    if (!el.dataset.built) {
      el.innerHTML =
        '<div class="route-head"><div><h1>临床试验</h1><p>ClinicalTrials.gov 上与 LIFU / tFUS 神经调控、脑部超声相关的注册研究。已剔除热消融与声动力治疗等非神经调控条目；“IIT / GCP”按是否进入药监或企业注册路径自动划分。</p></div><span class="count" id="trials-count"></span></div>' +
        '<div class="controls">' +
          '<div class="searchrow"><label class="searchbox"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input id="trial-q" type="search" placeholder="检索试验题目、NCT 号、牵头单位、中心、国家…" autocomplete="off"></label><button class="clearbtn" id="trial-clear">重置</button></div>' +
          '<div class="chiprow" id="trial-chips">' + chips + '</div>' +
          '<div class="selrow"><span style="font-size:12px;color:var(--mute)">研究路径</span>' + stageChips + '<select id="trial-status">' + statusOpts + '</select><span class="rescount" id="trial-rescount"></span></div>' +
        '</div>' +
        '<div id="trial-list"></div>' +
        '<div id="trial-morewrap"></div>';
      el.dataset.built = '1';
      var qi = $('#trial-q', el), tm;
      qi.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { trialState.q = qi.value; trialState.shown = 50; drawTrials(); }, 160); });
      el.addEventListener('click', function (e) {
        var c = e.target.closest('.chip[data-ind]');
        if (c) { trialState.ind = c.dataset.ind; trialState.shown = 50; syncTrialChips(); drawTrials(); return; }
        c = e.target.closest('.chip[data-stage]');
        if (c) { trialState.stage = c.dataset.stage; trialState.shown = 50; syncTrialChips(); drawTrials(); return; }
        var b = e.target.closest('[data-trial]');
        if (b && trialByNct[b.dataset.trial]) { openDrawer(trialCard(trialByNct[b.dataset.trial])); return; }
        if (e.target.id === 'trial-clear') {
          trialState = { q: '', ind: '', stage: '', status: '', shown: 50 };
          qi.value = ''; $('#trial-status', el).value = '';
          syncTrialChips(); drawTrials(); return;
        }
        if (e.target.id === 'trial-more') { trialState.shown += 50; drawTrials(); return; }
      });
      $('#trial-status', el).addEventListener('change', function (e) { trialState.status = e.target.value; trialState.shown = 50; drawTrials(); });
    } else syncTrialChips();
    drawTrials();
  }

  function syncTrialChips() {
    var el = $('#route-trials');
    $$('.chip[data-ind]', el).forEach(function (c) { c.classList.toggle('on', c.dataset.ind === trialState.ind); });
    $$('.chip[data-stage]', el).forEach(function (c) { c.classList.toggle('on', c.dataset.stage === trialState.stage); });
  }

  function drawTrials() {
    var el = $('#route-trials');
    var list = filteredTrials();
    var c = $('#trials-count', el); if (c) c.textContent = '共 ' + fmt(list.length) + ' 项';
    var rc = $('#trial-rescount', el); if (rc) rc.textContent = '命中 ' + fmt(list.length) + ' 项';
    var slice = list.slice(0, trialState.shown);
    var listEl = $('#trial-list', el);
    if (!slice.length) {
      listEl.innerHTML = '<div class="empty"><b>没有匹配的试验</b>换个关键词，或点“重置”清除筛选。</div>';
      $('#trial-morewrap', el).innerHTML = '';
      return;
    }
    listEl.innerHTML = slice.map(trialRow).join('');
    $('#trial-morewrap', el).innerHTML = list.length > trialState.shown
      ? '<button class="more" id="trial-more">显示更多（还有 ' + fmt(list.length - trialState.shown) + ' 项）</button>' : '';
  }

  /* =====================================================================
     PEOPLE (experts + institutions)
     ===================================================================== */
  var peopleTab = 'experts';
  var peopleQ = '';

  function renderPeople() {
    var el = $('#route-people');
    if (!el.dataset.built) {
      el.innerHTML =
        '<div class="route-head"><div><h1>医院与专家</h1><p>按发文量统计的活跃学者与所在机构，覆盖全球范围。点击条目查看其论文与主要方向。</p></div><span class="count" id="people-count"></span></div>' +
        '<div class="tabbar" id="people-tabs"><button data-tab="experts" class="on">学者专家</button><button data-tab="insts">医院 / 机构</button></div>' +
        '<div class="controls" style="border-bottom:0;padding-top:12px"><div class="searchrow"><label class="searchbox"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input id="people-q" type="search" placeholder="检索姓名、机构、方向…" autocomplete="off"></label></div></div>' +
        '<div id="people-list"></div>';
      el.dataset.built = '1';
      var qi = $('#people-q', el), tm;
      qi.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { peopleQ = qi.value.trim().toLowerCase(); drawPeople(); }, 140); });
      el.addEventListener('click', function (e) {
        var tb = e.target.closest('#people-tabs button');
        if (tb) { peopleTab = tb.dataset.tab; $$('#people-tabs button', el).forEach(function (b) { b.classList.toggle('on', b === tb); }); drawPeople(); return; }
        var ex = e.target.closest('[data-expert]');
        if (ex) {
          var name = ex.dataset.expert;
          var obj = EXPERTS.filter(function (x) { return x.name === name; })[0];
          if (obj) openDrawer(expertCard(obj));
          return;
        }
        var ins = e.target.closest('[data-inst]');
        if (ins) {
          var idx = +ins.dataset.inst;
          if (INSTS[idx]) openDrawer(instCard(INSTS[idx]));
          return;
        }
        var p = e.target.closest('[data-paper]');
        if (p && paperById[p.dataset.paper]) openDrawer(paperCard(paperById[p.dataset.paper]));
      });
    }
    drawPeople();
  }

  function drawPeople() {
    var el = $('#route-people');
    var c = $('#people-count', el);
    var out = '';
    if (peopleTab === 'experts') {
      var arr = EXPERTS.filter(function (e) {
        if (!peopleQ) return true;
        return (e.name + ' ' + (e.institutions || []).join(' ') + ' ' + (e.indications || []).join(' ')).toLowerCase().indexOf(peopleQ) !== -1;
      });
      if (c) c.textContent = arr.length + ' 位';
      out = '<div class="peoplegrid">' + arr.map(function (e, i) {
        return '<div class="person">' +
          '<span class="rank">' + String(i + 1).padStart(2, '0') + '</span>' +
          '<div><h3><button data-expert="' + esc(e.name) + '">' + esc(e.name) + '</button></h3>' +
          '<div class="aff">' + esc((e.institutions || []).join('；') || '—') + '</div>' +
          '<div class="inds">' + (e.indications || []).slice(0, 3).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div></div>' +
          '<div class="ct">' + e.papers + '<small>篇</small></div>' +
        '</div>';
      }).join('') + '</div>';
      if (!arr.length) out = '<div class="empty"><b>没有匹配的学者</b>换个关键词试试。</div>';
    } else {
      var arr2 = INSTS.filter(function (x) {
        if (!peopleQ) return true;
        return (x.name + ' ' + (x.indications || []).join(' ')).toLowerCase().indexOf(peopleQ) !== -1;
      });
      if (c) c.textContent = arr2.length + ' 家';
      out = '<div class="peoplegrid">' + arr2.map(function (x, i) {
        var idx = INSTS.indexOf(x);
        return '<div class="person">' +
          '<span class="rank">' + String(i + 1).padStart(2, '0') + '</span>' +
          '<div><h3><button data-inst="' + idx + '">' + esc(x.name) + '</button></h3>' +
          '<div class="aff">' + esc((x.indications || []).join('、') || '—') + '</div>' +
          '<div class="inds">' + (x.trials ? '<span>牵头 ' + x.trials + ' 项试验</span>' : '') + '<span>' + esc(x.first_year) + '–' + esc(x.last_year) + '</span></div></div>' +
          '<div class="ct">' + x.papers + '<small>篇</small></div>' +
        '</div>';
      }).join('') + '</div>';
      if (!arr2.length) out = '<div class="empty"><b>没有匹配的机构</b>换个关键词试试。</div>';
    }
    $('#people-list', el).innerHTML = out;
  }

  /* =====================================================================
     COMPANIES
     ===================================================================== */
  var compQ = '';

  function renderCompanies() {
    var el = $('#route-companies');
    if (!el.dataset.built) {
      el.innerHTML =
        '<div class="route-head"><div><h1>公司图谱</h1><p>全球做 LIFU / 聚焦超声神经调控的公司，含所在地、方向、对应适应症、融资阶段与相关注册试验。名单主要来自 FUSF《2026 State of the Field》与 ClinicalTrials.gov 企业申办方，融资信息来自公开报道。</p></div><span class="count" id="comp-count"></span></div>' +
        '<div class="controls"><div class="searchrow"><label class="searchbox"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input id="comp-q" type="search" placeholder="检索公司、国家、适应症…" autocomplete="off"></label></div></div>' +
        '<div class="cgrid" id="comp-grid"></div>';
      el.dataset.built = '1';
      var qi = $('#comp-q', el), tm;
      qi.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { compQ = qi.value.trim().toLowerCase(); drawCompanies(); }, 140); });
      el.addEventListener('click', function (e) {
        var c = e.target.closest('[data-company]');
        if (c) {
          var idx = +c.dataset.company;
          if (COMPANIES[idx]) openDrawer(companyCard(COMPANIES[idx]));
          return;
        }
        var p = e.target.closest('[data-paper]');
        if (p && paperById[p.dataset.paper]) openDrawer(paperCard(paperById[p.dataset.paper]));
      });
    }
    drawCompanies();
  }

  function drawCompanies() {
    var el = $('#route-companies');
    var arr = COMPANIES.filter(function (c) {
      if (!compQ) return true;
      return (c.name + ' ' + c.country + ' ' + c.city + ' ' + c.focus + ' ' + (c.indications || []).join(' ') + ' ' + (c.funding_stage || '')).toLowerCase().indexOf(compQ) !== -1;
    });
    $('#comp-count', el).textContent = arr.length + ' 家';
    if (!arr.length) { $('#comp-grid', el).innerHTML = '<div class="empty"><b>没有匹配的公司</b>换个关键词试试。</div>'; return; }
    $('#comp-grid', el).innerHTML = arr.map(function (c) {
      var idx = COMPANIES.indexOf(c);
      return '<article class="company">' +
        '<h3><button data-company="' + idx + '" style="background:none;border:0;padding:0;font:inherit;color:inherit;cursor:pointer;text-align:left">' + esc(c.name) + '</button></h3>' +
        '<div class="loc">' + esc([c.country, c.city].filter(Boolean).join(' · ') || '—') + '</div>' +
        '<div class="focus">' + esc(c.focus || '—') + '</div>' +
        '<div class="inds">' + (c.indications || []).slice(0, 4).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>' +
        '<div class="foot">' + (c.funding_stage ? '<span><b>融资/阶段</b>　' + esc(c.funding_stage) + '</span>' : '') +
          '<span class="tcount">' + (c.trials ? c.trials + ' 项相关注册试验' : '暂无匹配的注册试验') + '</span></div>' +
      '</article>';
    }).join('');
  }

  /* =====================================================================
     ROUTER
     ===================================================================== */
  var ROUTES = {
    overview: { render: renderOverview, title: '全景' },
    papers: { render: renderPapers, title: '文献' },
    trials: { render: renderTrials, title: '临床试验' },
    people: { render: renderPeople, title: '医院与专家' },
    companies: { render: renderCompanies, title: '公司图谱' }
  };
  var current = '';

  function route() {
    var h = (location.hash || '#/overview').replace(/^#\/?/, '').split('?')[0] || 'overview';
    if (!ROUTES[h]) h = 'overview';
    if (h === current) return;
    current = h;
    $$('.route').forEach(function (s) { s.classList.toggle('on', s.id === 'route-' + h); });
    $$('#routing button').forEach(function (b) { b.classList.toggle('on', b.dataset.route === h); });
    document.title = ROUTES[h].title + ' · 声枢 · LIFU 神经调控全景图谱';
    ROUTES[h].render();
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }

  $('#routing').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-route]');
    if (b) location.hash = '#/' + b.dataset.route;
  });
  window.addEventListener('hashchange', route);

  /* header meta + colophon */
  var meta = D.meta || {};
  $('#masthead-meta').textContent = '快照 ' + (meta.generated || '') + ' · ' + fmt(meta.papers || PAPERS.length) + ' 文献 / ' + fmt(meta.trials || TRIALS.length) + ' 试验';
  $('#colophon-src').textContent = '数据来源：' + (meta.sources || []).join(' · ') + '。';

  route();
})();
