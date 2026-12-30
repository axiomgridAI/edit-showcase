/* AxiomGrid Labs — Interactive Digital Flip-Book Preview Engine */
(() => {
  'use strict';

  const cfg = window.BOOK_CONFIG;
  if (!cfg) return;

  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[c]);

  const fmt = (n) => (n ? `₹${Number(n).toLocaleString('en-IN')}` : cfg.freeLabel || 'On Request');

  let lang = 'en';
  let view = 'book';
  let page = 0; // 0 = cover, 1..N = categories, N+1 = info/visit
  const cart = new Map();
  let touchStartX = null;

  const totalPages = cfg.sections.length + 2;

  const root = document.getElementById('app');

  function t(en, ta) {
    return lang === 'ta' && ta ? ta : en;
  }

  function allItems() {
    const map = new Map();
    cfg.sections.forEach((s) => s.items.forEach((it) => map.set(it.id, it)));
    return map;
  }

  function cartTotals() {
    const map = allItems();
    let count = 0;
    let total = 0;
    cart.forEach((qty, id) => {
      const it = map.get(id);
      if (!it || qty <= 0) return;
      count += qty;
      total += (it.price || 0) * qty;
    });
    return { count, total };
  }

  function buildWhatsAppUrl() {
    const map = allItems();
    const lines = [];
    let total = 0;
    cart.forEach((qty, id) => {
      const it = map.get(id);
      if (!it || qty <= 0) return;
      const lineTotal = (it.price || 0) * qty;
      total += lineTotal;
      lines.push(`• ${qty}x ${it.nameEn}${it.price ? ` — ₹${lineTotal.toLocaleString('en-IN')}` : ''}`);
    });
    const header = cfg.waHeader || `Hello ${cfg.name}, I would like to inquire/book:`;
    const body = [
      header,
      cfg.locationBadge ? `Tag: ${cfg.locationBadge}` : '',
      '',
      ...lines,
      total > 0 ? `\nEstimated Total: ₹${total.toLocaleString('en-IN')}` : '',
      '\n(Sent via digital lookbook preview)',
    ]
      .filter((x) => x !== '')
      .join('\n');
    const phone = String(cfg.whatsapp || '').replace(/\D/g, '');
    return phone ? `https://wa.me/${phone}?text=${encodeURIComponent(body)}` : `https://wa.me/?text=${encodeURIComponent(body)}`;
  }

  function itemRowHtml(it) {
    const qty = cart.get(it.id) || 0;
    const ctrl = qty > 0
      ? `<div class="qty-box">
           <button type="button" data-dec="${esc(it.id)}" aria-label="Remove one">-</button>
           <span>${qty}</span>
           <button type="button" data-inc="${esc(it.id)}" aria-label="Add one">+</button>
         </div>`
      : `<button type="button" class="qty-btn" data-inc="${esc(it.id)}">${t(cfg.addLabel || '+ Select', cfg.addLabelTa || '+ சேர்')}</button>`;
    return `
      <div class="item-row">
        <div>
          <div class="item-name">${esc(t(it.nameEn, it.nameTa))}${it.tag ? `<span class="item-tag">${esc(it.tag)}</span>` : ''}</div>
          ${it.descEn ? `<div class="item-desc">${esc(t(it.descEn, it.descTa))}</div>` : ''}
        </div>
        <div class="item-right">
          <div class="item-price">${esc(fmt(it.price))}</div>
          ${ctrl}
        </div>
      </div>
    `;
  }

  function renderPageHtml() {
    if (page === 0) {
      return `
        <div class="cover-page">
          <div class="cover-border">
            <div class="cover-eyebrow">${esc(t(cfg.eyebrowEn || 'Digital Lookbook', cfg.eyebrowTa || 'டிஜிட்டல் புத்தகம்'))}</div>
            <div>
              <div class="crest">${esc(cfg.initials || 'AG')}</div>
              <div class="cover-title">${esc(cfg.name)}</div>
              <div class="cover-sub">${esc(t(cfg.subtitleEn, cfg.subtitleTa))}</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;align-items:center;">
              ${cfg.locationBadge ? `<span class="cover-badge">${esc(cfg.locationBadge)}</span>` : ''}
              <button type="button" class="open-book-btn" data-go="1">${esc(t(cfg.openLabelEn || 'Open Book →', cfg.openLabelTa || 'திறக்கவும் →'))}</button>
            </div>
          </div>
        </div>
      `;
    }

    if (page <= cfg.sections.length) {
      const sec = cfg.sections[page - 1];
      return `
        <div class="page-head">
          <h2>${esc(t(sec.titleEn, sec.titleTa))}</h2>
          <span>${page} / ${cfg.sections.length}</span>
        </div>
        <div class="page-body">
          ${sec.items.map(itemRowHtml).join('')}
        </div>
        <div class="page-foot">
          <span>${esc(cfg.name)}</span>
          <span>${esc(t('Swipe or tap Next →', 'அடுத்த பக்கம் →'))}</span>
        </div>
      `;
    }

    // Back / Info page
    return `
      <div class="page-head">
        <h2>${esc(t(cfg.infoTitleEn || 'Visit & Contact', cfg.infoTitleTa || 'தொடர்பு & முகவரி'))}</h2>
        <span>${esc(t('Back Page', 'பின்பக்கம்'))}</span>
      </div>
      <div class="page-body">
        ${(cfg.infoBlocks || [])
          .map(
            (b) => `
          <div class="info-block">
            <strong>${esc(t(b.labelEn, b.labelTa))}</strong>
            <div>${esc(b.value)}</div>
          </div>`,
          )
          .join('')}
        <div class="info-block" style="text-align:center;background:#4d1626;color:#fff;border-color:#c69d4c;">
          <strong style="color:#ead4a1;">${esc(t('Preview Note', 'முன்னோட்டக் குறிப்பு'))}</strong>
          <div style="font-size:12px;color:#f5ece1;margin-top:4px;">
            Interactive concept preview built by <strong>AxiomGrid Labs</strong>. Zero app install, bilingual EN/TA, printable QR table standees &amp; 1-tap WhatsApp requests.
          </div>
          <a href="https://axiomgridai.github.io/" target="_blank" rel="noopener" style="display:inline-block;margin-top:8px;color:#ead4a1;font-weight:700;font-size:12px;">axiomgridai.github.io →</a>
        </div>
      </div>
      <div class="page-foot">
        <span>${esc(cfg.name)}</span>
        <button type="button" class="qty-btn" data-go="0">${esc(t('Back to Cover', 'முகப்பிற்கு'))}</button>
      </div>
    `;
  }

  function render() {
    const { count, total } = cartTotals();
    root.innerHTML = `
      <div class="top-strip">
        <div><strong>AxiomGrid Preview</strong> &bull; ${esc(cfg.name)}</div>
        <div class="controls">
          <button type="button" class="pill-btn ${view === 'book' ? 'active' : ''}" data-view="book">${t('Book', 'புத்தகம்')}</button>
          <button type="button" class="pill-btn ${view === 'list' ? 'active' : ''}" data-view="list">${t('List', 'பட்டியல்')}</button>
          <button type="button" class="pill-btn ${lang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
          <button type="button" class="pill-btn ${lang === 'ta' ? 'active' : ''}" data-lang="ta">தமிழ்</button>
        </div>
      </div>

      <main class="stage">
        ${
          view === 'book'
            ? `
          <div class="book-wrap">
            <div class="book-frame" id="bookFrame">${renderPageHtml()}</div>
          </div>
          <div class="book-nav">
            <button type="button" class="nav-btn" data-step="-1" ${page === 0 ? 'disabled' : ''}>← ${t('Previous', 'முந்தைய')}</button>
            <span>${t('Page', 'பக்கம்')} ${page + 1} / ${totalPages}</span>
            <button type="button" class="nav-btn" data-step="1" ${page >= totalPages - 1 ? 'disabled' : ''}>${t('Next', 'அடுத்த')} →</button>
          </div>`
            : `
          <div class="list-view">
            <div class="page-head">
              <h2>${esc(cfg.name)}</h2>
              <span>${esc(cfg.locationBadge || '')}</span>
            </div>
            ${cfg.sections
              .map(
                (sec) => `
              <div class="list-section-title">${esc(t(sec.titleEn, sec.titleTa))}</div>
              <div class="page-body">${sec.items.map(itemRowHtml).join('')}</div>`,
              )
              .join('')}
          </div>`
        }

        <div class="footnote">
          Interactive concept preview (illustrative pricing/items) prepared by <a href="https://axiomgridai.github.io/" target="_blank" rel="noopener">AxiomGrid Labs</a>.<br/>
          Works on any phone browser &bull; Printable QR standees included.
        </div>
      </main>

      ${
        count > 0
          ? `
        <div class="cart-bar">
          <div>
            <div style="font-size:11px;color:#ead4a1;">${count} ${count === 1 ? t('item selected', 'தேர்வு') : t('items selected', 'தேர்வுகள்')}</div>
            <div style="font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;">${total > 0 ? esc(fmt(total)) : t('Ready to inquire', 'அனுப்பத் தயார்')}</div>
          </div>
          <button type="button" class="cart-cta" id="openCart">${esc(t(cfg.ctaLabelEn || 'Send on WhatsApp →', cfg.ctaLabelTa || 'WhatsApp அனுப்பு →'))}</button>
        </div>`
          : ''
      }

      <div class="modal-bg hidden" id="cartModal">
        <div class="modal-sheet">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <h3 style="font-family:Georgia,serif;color:#4d1626;">${esc(t(cfg.modalTitleEn || 'Your Request Summary', cfg.modalTitleTa || 'உங்கள் தேர்வுகள்'))}</h3>
            <button type="button" class="qty-btn" id="closeCart">${t('Close', 'மூடு')}</button>
          </div>
          <div id="cartLines"></div>
          <a class="wa-link" href="${esc(buildWhatsAppUrl())}" target="_blank" rel="noopener">${esc(t('Open in WhatsApp →', 'WhatsApp-ல் திறக்கவும் →'))}</a>
        </div>
      </div>
    `;

    // Wire events
    root.querySelectorAll('[data-view]').forEach((b) =>
      b.addEventListener('click', () => {
        view = b.dataset.view;
        render();
      }),
    );
    root.querySelectorAll('[data-lang]').forEach((b) =>
      b.addEventListener('click', () => {
        lang = b.dataset.lang;
        render();
      }),
    );
    root.querySelectorAll('[data-go]').forEach((b) =>
      b.addEventListener('click', () => turnTo(Number(b.dataset.go))),
    );
    root.querySelectorAll('[data-step]').forEach((b) =>
      b.addEventListener('click', () => turnTo(page + Number(b.dataset.step))),
    );
    root.querySelectorAll('[data-inc]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.inc;
        cart.set(id, (cart.get(id) || 0) + 1);
        render();
      }),
    );
    root.querySelectorAll('[data-dec]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.dec;
        const next = (cart.get(id) || 0) - 1;
        if (next <= 0) cart.delete(id);
        else cart.set(id, next);
        render();
      }),
    );

    const openBtn = document.getElementById('openCart');
    if (openBtn) {
      openBtn.addEventListener('click', () => {
        const map = allItems();
        let html = '';
        let sum = 0;
        cart.forEach((qty, id) => {
          const it = map.get(id);
          if (!it || qty <= 0) return;
          const lt = (it.price || 0) * qty;
          sum += lt;
          html += `<div class="item-row"><div><strong>${qty}x ${esc(t(it.nameEn, it.nameTa))}</strong></div><div class="item-price">${esc(fmt(lt))}</div></div>`;
        });
        if (sum > 0) {
          html += `<div style="display:flex;justify-content:space-between;padding-top:10px;font-weight:700;font-size:15px;"><span>${t('Estimated Total', 'மதிப்பிடப்பட்ட மொத்தம்')}</span><span style="color:#4d1626;">${esc(fmt(sum))}</span></div>`;
        }
        document.getElementById('cartLines').innerHTML = html;
        document.getElementById('cartModal').classList.remove('hidden');
      });
    }
    const closeBtn = document.getElementById('closeCart');
    if (closeBtn) closeBtn.addEventListener('click', () => document.getElementById('cartModal').classList.add('hidden'));

    const frame = document.getElementById('bookFrame');
    if (frame) {
      frame.addEventListener('touchstart', (e) => {
        touchStartX = e.changedTouches[0]?.clientX ?? null;
      });
      frame.addEventListener('touchend', (e) => {
        if (touchStartX === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? touchStartX) - touchStartX;
        touchStartX = null;
        if (dx < -45) turnTo(page + 1);
        else if (dx > 45) turnTo(page - 1);
      });
    }
  }

  function turnTo(target) {
    const next = Math.max(0, Math.min(totalPages - 1, target));
    if (next === page) return;
    const frame = document.getElementById('bookFrame');
    if (frame) {
      frame.classList.add(next > page ? 'turning-next' : 'turning-prev');
      setTimeout(() => {
        page = next;
        render();
      }, 140);
    } else {
      page = next;
      render();
    }
  }

  render();
})();
