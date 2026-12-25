/* 手机端增强：批注抽屉开关、计数同步、点击高亮打开抽屉并跳转对应批注 */
(function () {
  'use strict';

  var panel = document.getElementById('commentsPanel');
  var toggle = document.getElementById('mobileCommentsToggle');
  var mobileCount = document.getElementById('mobileCmCount');
  var cmCount = document.getElementById('cmCount');
  var cmList = document.getElementById('cmList');
  var docView = document.getElementById('docView');
  var close = document.getElementById('mobileCommentsClose');
  var narrow = window.matchMedia('(max-width: 768px)');
  var grip = document.getElementById('mobileCommentsResize');
  var heightKey = 'cr_mobile_comments_height_v1', heightRatio = 0.6, drag = null;
  try {
    var savedRatio = Number(localStorage.getItem(heightKey));
    if (savedRatio>0 && savedRatio<=1) heightRatio=savedRatio;
  } catch (_) {}

  function heightBounds() {
    var maximum=Math.max(0,window.innerHeight-12);
    return {minimum:Math.min(200,maximum),maximum:maximum};
  }
  function setHeight(height) {
    if (!panel || !grip) return;
    var bounds=heightBounds(),value=Math.max(bounds.minimum,Math.min(bounds.maximum,height));
    panel.style.setProperty('--mobile-comments-height',value+'px');
    grip.setAttribute('aria-valuemin',String(Math.round(bounds.minimum)));
    grip.setAttribute('aria-valuemax',String(Math.round(bounds.maximum)));
    grip.setAttribute('aria-valuenow',String(Math.round(value)));
    return value;
  }
  function applyPreferredHeight() { if (narrow.matches && !drag) setHeight(window.innerHeight*heightRatio); }
  function saveHeight(height) {
    heightRatio=height/Math.max(1,window.innerHeight);
    try { localStorage.setItem(heightKey,String(heightRatio)); } catch (_) {}
  }
  function finishResize(event) {
    if (!drag || event.pointerId!==drag.id) return;
    var pointer=drag.id;drag=null;
    panel.classList.remove('is-resizing');
    saveHeight(panel.getBoundingClientRect().height);
    if (grip.hasPointerCapture(pointer)) grip.releasePointerCapture(pointer);
  }
  if (grip) {
    grip.addEventListener('pointerdown',function (event) {
      if (!narrow.matches || !panel.classList.contains('open') || !event.isPrimary || event.button!==0 || drag) return;
      event.preventDefault();
      drag={id:event.pointerId,y:event.clientY,height:panel.getBoundingClientRect().height};
      grip.setPointerCapture(event.pointerId);
      panel.classList.add('is-resizing');
    });
    grip.addEventListener('pointermove',function (event) {
      if (!drag || drag.id!==event.pointerId) return;
      event.preventDefault();setHeight(drag.height+drag.y-event.clientY);
    });
    ['pointerup','pointercancel','lostpointercapture'].forEach(function (type) { grip.addEventListener(type,finishResize); });
    grip.addEventListener('keydown',function (event) {
      if (!narrow.matches) return;
      var bounds=heightBounds(),height=panel.getBoundingClientRect().height;
      if (event.key==='ArrowUp') height+=24;
      else if (event.key==='ArrowDown') height-=24;
      else if (event.key==='PageUp') height+=80;
      else if (event.key==='PageDown') height-=80;
      else if (event.key==='Home') height=bounds.minimum;
      else if (event.key==='End') height=bounds.maximum;
      else return;
      event.preventDefault();saveHeight(setHeight(height));
    });
  }
  window.addEventListener('resize',applyPreferredHeight);
  narrow.addEventListener('change',applyPreferredHeight);
  applyPreferredHeight();

  function syncDrawerState() {
    if (!panel || !toggle) return;
    var open = narrow.matches && panel.classList.contains('open');
    toggle.hidden = open;
    toggle.setAttribute('aria-controls', panel.id);
    toggle.setAttribute('aria-expanded', String(open));
    panel.inert = narrow.matches && !open;
    panel.setAttribute('aria-hidden', String(narrow.matches && !open));
  }
  var drawerOpener=null;
  function setDrawerOpen(open, restoreFocus) {
    if (!panel) return;
    const wasOpen=panel.classList.contains('open');
    if(open&&!wasOpen)drawerOpener=document.activeElement;
    panel.classList.toggle('open', open);
    syncDrawerState();
    if(open&&!wasOpen&&narrow.matches)close?.focus({preventScroll:true});
    if(!open&&restoreFocus&&narrow.matches)(drawerOpener?.isConnected&&!panel.contains(drawerOpener)&&drawerOpener!==document.body?drawerOpener:toggle)?.focus({preventScroll:true});
  }
  if (panel) new MutationObserver(syncDrawerState).observe(panel, {attributes:true,attributeFilter:['class']});
  narrow.addEventListener('change', syncDrawerState);
  close?.addEventListener('click', function () { setDrawerOpen(false, true); });
  document.addEventListener('keydown', function (event) {
    if (event.key==='Escape' && !event.defaultPrevented && narrow.matches && panel?.classList.contains('open')) {
      event.preventDefault();setDrawerOpen(false, true);
    }
  });
  syncDrawerState();

  // Footer text wraps at narrow widths; keep the trigger above it and the page status.
  var footer = document.querySelector('.site-footer');
  var pageStatus = document.getElementById('pageStatus');
  function updateBottomInset() {
    var footerHeight = footer ? footer.getBoundingClientRect().height : 0;
    var statusHeight = pageStatus && !pageStatus.hidden ? pageStatus.getBoundingClientRect().height + 25 : 0;
    document.documentElement.style.setProperty('--mobile-comments-bottom', (footerHeight + statusHeight + 12) + 'px');
  }
  if (window.ResizeObserver) {
    var bottomObserver = new ResizeObserver(updateBottomInset);
    if (footer) bottomObserver.observe(footer);
    if (pageStatus) bottomObserver.observe(pageStatus);
  }
  window.addEventListener('resize', updateBottomInset);
  updateBottomInset();

  /* ---------- 1. 批注抽屉开关 ---------- */
  if (panel && toggle) {
    toggle.addEventListener('click', function (e) {
      e.stopPropagation(); // 防止冒泡到 document 的"点外部收起"
      setDrawerOpen(!panel.classList.contains('open'));
    });
  }

  /* ---------- 2. 计数同步（cmCount 实时同步到悬浮按钮 badge） ---------- */
  function syncCount() {
    if (cmCount && mobileCount) {
      mobileCount.textContent = cmCount.textContent;
    }
    var count=Number((cmCount?.textContent||'').replace(/,/g,''));
    var label=window.CitationI18n?.locale==='en-US'?(count===1?'Comment':'Comments'):'批注';
    document.querySelectorAll('[data-comments-label]').forEach(function(node){node.textContent=label;});
  }
  if (cmList && 'MutationObserver' in window) {
    new MutationObserver(syncCount).observe(cmList, { childList: true, subtree: true });
  }
  if (cmCount && 'MutationObserver' in window) {
    new MutationObserver(syncCount).observe(cmCount, { childList: true, characterData: true });
  }
  syncCount();
  window.addEventListener('cr:locale-change',syncCount);

  /* ---------- 3. 点击高亮 → 打开抽屉并跳转对应批注卡片 ---------- */
  function openCommentForCmid(cmid) {
    if (!panel || !cmid) return;
    setDrawerOpen(true);
    var card = cmList ? cmList.querySelector('.cm-card[data-cmid="' + cmid + '"]') : null;
    if (!card) return;
    // 等抽屉展开动画后再滚动，确保定位正确
    requestAnimationFrame(function () {
      card.scrollIntoView({ block: 'center', behavior:window.CitationMotion?.scrollBehavior()||'instant' });
      card.classList.add('flash-cm');
      setTimeout(function () { card.classList.remove('flash-cm'); }, 1000);
    });
  }

  // 手机端：拦截高亮的点击，打开抽屉并跳转，阻止 app.js 的页面滚动跳转
  if (docView) {
    docView.addEventListener('click', function (e) {
      if (!narrow.matches) return;
      var hl = e.target.closest && e.target.closest('.hl');
      if (!hl) return;
      e.stopPropagation(); // 阻止 app.js 的 scrollToComment（页面滚动）
      e.preventDefault();
      openCommentForCmid(hl.getAttribute('data-cmid'));
    }, true);

    // 抽屉展开后，点击抽屉外部区域即收起（排除悬浮触发按钮与抽屉内部）
    document.addEventListener('click', function (e) {
      if (!narrow.matches || !panel || !panel.classList.contains('open')) return;
      // Filtering/actions can replace the clicked card before this handler runs.
      // The original event path still identifies that click as inside the drawer.
      var path = typeof e.composedPath === 'function' ? e.composedPath() : [];
      if (path.indexOf(panel) !== -1 || panel.contains(e.target)) return;
      if (toggle && (path.indexOf(toggle) !== -1 || toggle.contains(e.target))) return;
      setDrawerOpen(false);
    });
  }
})();
