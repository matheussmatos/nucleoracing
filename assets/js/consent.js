/* =========================================================================
   Nucleo Racing — consentimento de cookies (LGPD)

   - Nada opcional roda antes do "sim" do visitante (opt-in).
   - Categorias: necessários (sempre ativos), preferências, estatísticas, marketing.
   - A escolha fica no cookie "nr_consent" (ou no armazenamento local, quando o
     navegador bloqueia cookies, como ao abrir o arquivo direto do disco).
   - Validade e versão vêm de LEGAL em data.js. Mudou a versão: pergunta de novo.
   - Google Analytics 4 e Pixel da Meta são carregados só com consentimento,
     a partir dos IDs em TRACKING (data.js). O Consent Mode v2 do Google começa
     como "negado" e é atualizado a cada escolha.
   - Scripts de terceiros podem ser bloqueados assim:
       <script type="text/plain" data-consent="estatisticas" data-src="https://..."></script>
     Eles só são ativados quando a categoria é aceita.

   API (window.NRConsent):
     has('estatisticas')  → true/false
     get()                → registro atual ou null
     open()               → abre o painel de preferências
     acceptAll() / rejectAll() / save({ preferencias: true, ... })
     onChange(fn)         → fn(registro, anterior); também dispara o evento "nr:consent"
   ========================================================================= */
(function () {
    'use strict';

    const KEY = 'nr_consent';
    const OPTIONAL = ['preferencias', 'estatisticas', 'marketing'];
    const CFG = typeof COOKIES === 'object' ? COOKIES : {};
    const LEG = typeof LEGAL === 'object' ? LEGAL : {};
    const TRK = typeof TRACKING === 'object' ? TRACKING : {};
    const VERSION = String(LEG.versaoCookies || '1');
    const MAX_AGE = (LEG.validadeConsentimentoDias || 365) * 86400;

    /* Cookies de terceiros apagados quando a categoria é revogada */
    const CLEANUP = {
        estatisticas: [/^_ga/, /^_gid$/, /^_gat/],
        marketing: [/^_fbp$/, /^_fbc$/, /^fr$/]
    };

    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    /* ---------- Consent Mode v2 (antes de qualquer tag do Google) ---------- */
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {
        ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
        analytics_storage: 'denied', personalization_storage: 'denied',
        functionality_storage: 'granted', security_storage: 'granted',
        wait_for_update: 500
    });

    /* ---------- Armazenamento da escolha ---------- */
    function readCookie() {
        const m = document.cookie.match(new RegExp('(?:^|; )' + KEY + '=([^;]*)'));
        return m ? decodeURIComponent(m[1]) : null;
    }
    function writeCookie(value) {
        const secure = location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `${KEY}=${encodeURIComponent(value)}; Max-Age=${MAX_AGE}; Path=/; SameSite=Lax${secure}`;
        return readCookie() === value;
    }
    function store(rec) {
        const raw = JSON.stringify(rec);
        let ok = false;
        try { ok = writeCookie(raw); } catch (e) { /* cookies bloqueados */ }
        try {
            if (ok) localStorage.removeItem(KEY);
            else localStorage.setItem(KEY, raw);
        } catch (e) { /* sem armazenamento: vale só nesta página */ }
    }
    function load() {
        let raw = null;
        try { raw = readCookie(); } catch (e) { /* ignore */ }
        if (!raw) { try { raw = localStorage.getItem(KEY); } catch (e) { /* ignore */ } }
        if (!raw) return null;
        try {
            const rec = JSON.parse(raw);
            if (!rec || rec.v !== VERSION || !rec.cats) return null;
            if (Date.now() - rec.ts > MAX_AGE * 1000) return null;
            return rec;
        } catch (e) { return null; }
    }

    let record = load();
    const loaded = {};
    const subs = new Set();
    const has = (cat) => cat === 'necessarios' || !!(record && record.cats && record.cats[cat]);

    /* ---------- Limpeza ao revogar ---------- */
    function deleteCookie(name) {
        const host = location.hostname;
        const parts = host.split('.');
        const domains = [''];
        for (let i = 0; i < parts.length - 1; i++) domains.push('; Domain=.' + parts.slice(i).join('.'));
        domains.forEach((d) => { document.cookie = `${name}=; Max-Age=0; Path=/${d}`; });
    }
    function cleanup(cat) {
        if (cat === 'preferencias') {
            try { localStorage.removeItem('nr-prefs'); } catch (e) { /* ignore */ }
            return;
        }
        const rules = CLEANUP[cat] || [];
        document.cookie.split('; ').map((c) => c.split('=')[0]).forEach((name) => {
            if (rules.some((r) => r.test(name))) deleteCookie(name);
        });
    }

    /* ---------- Ferramentas condicionadas ---------- */
    function loadScript(src) {
        const s = document.createElement('script');
        s.async = true;
        s.src = src;
        document.head.appendChild(s);
        return s;
    }
    function loadGA() {
        const id = TRK.googleAnalytics;
        if (!id || loaded.ga) return;
        loaded.ga = true;
        loadScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`);
        window.gtag('js', new Date());
        window.gtag('config', id);
    }
    function loadPixel() {
        const id = TRK.metaPixel;
        if (!id || loaded.pixel) return;
        loaded.pixel = true;
        /* Snippet oficial da Meta, sem o <noscript> (que ignoraria o consentimento) */
        /* eslint-disable */
        !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
        /* eslint-enable */
        window.fbq('init', id);
        window.fbq('track', 'PageView');
    }
    function activateBlocked() {
        document.querySelectorAll('script[type="text/plain"][data-consent]').forEach((old) => {
            if (!has(old.dataset.consent) || old.dataset.activated) return;
            old.dataset.activated = '1';
            const s = document.createElement('script');
            Array.from(old.attributes).forEach((a) => {
                if (!['type', 'data-consent', 'data-src', 'data-activated'].includes(a.name)) s.setAttribute(a.name, a.value);
            });
            if (old.dataset.src) s.src = old.dataset.src; else s.text = old.text;
            old.after(s);
        });
    }

    function apply(prev) {
        window.gtag('consent', 'update', {
            analytics_storage: has('estatisticas') ? 'granted' : 'denied',
            ad_storage: has('marketing') ? 'granted' : 'denied',
            ad_user_data: has('marketing') ? 'granted' : 'denied',
            ad_personalization: has('marketing') ? 'granted' : 'denied',
            personalization_storage: has('preferencias') ? 'granted' : 'denied'
        });
        if (has('estatisticas')) loadGA();
        if (has('marketing')) loadPixel();
        activateBlocked();

        if (prev && prev.cats) {
            const revoked = OPTIONAL.filter((c) => prev.cats[c] && !has(c));
            revoked.forEach(cleanup);
            // Scripts de terceiros já carregados só param recarregando a página
            const mustReload = (revoked.includes('estatisticas') && loaded.ga) || (revoked.includes('marketing') && loaded.pixel);
            if (mustReload) setTimeout(() => location.reload(), 600);
        }
    }

    function save(cats, method) {
        const prev = record;
        const clean = {};
        OPTIONAL.forEach((c) => { clean[c] = !!(cats && cats[c]); });
        record = {
            v: VERSION,
            id: (prev && prev.id) || (window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)),
            ts: Date.now(),
            method: method || 'custom',
            cats: clean
        };
        store(record);
        apply(prev);
        hideBanner();
        const detail = { record, prev };
        subs.forEach((fn) => { try { fn(record, prev); } catch (e) { /* ignore */ } });
        document.dispatchEvent(new CustomEvent('nr:consent', { detail }));
        return record;
    }
    const acceptAll = () => save({ preferencias: true, estatisticas: true, marketing: true }, 'aceitar-todos');
    const rejectAll = () => save({}, 'rejeitar-opcionais');

    /* ---------- Banner ---------- */
    let banner, modal, lastFocus;

    function showBanner() {
        if (banner) { banner.hidden = false; return; }
        banner = document.createElement('section');
        banner.className = 'cookie-banner';
        banner.setAttribute('aria-labelledby', 'cookie-banner-title');
        banner.innerHTML = `
            <div class="cookie-banner-inner">
                <div class="cookie-banner-text">
                    <h2 class="cookie-banner-title" id="cookie-banner-title"><i class="i i-cookie-bite" aria-hidden="true"></i>Cookies e privacidade</h2>
                    <p>Usamos cookies necessários para o site funcionar. Com a sua permissão, também usamos cookies de preferências, estatísticas e marketing. Você pode mudar a escolha quando quiser. Saiba mais na <a href="politica-de-cookies.html">Política de Cookies</a>.</p>
                </div>
                <div class="cookie-banner-actions">
                    <button type="button" class="btn btn--sm btn--outline" data-consent-action="customize">Personalizar</button>
                    <button type="button" class="btn btn--sm btn--ink" data-consent-action="reject">Rejeitar opcionais</button>
                    <button type="button" class="btn btn--sm btn--ink" data-consent-action="accept">Aceitar todos</button>
                </div>
            </div>`;
        document.body.appendChild(banner);
        requestAnimationFrame(() => requestAnimationFrame(() => banner.classList.add('is-visible')));
        document.documentElement.classList.add('has-cookie-banner');
    }
    function hideBanner() {
        document.documentElement.classList.remove('has-cookie-banner');
        if (!banner) return;
        banner.classList.remove('is-visible');
        setTimeout(() => { if (banner) banner.hidden = true; }, 350);
    }

    /* ---------- Painel de preferências ---------- */
    function table(items) {
        return `<div class="table-wrap"><table class="data-table data-table--compact">
            <thead><tr><th scope="col">Nome</th><th scope="col">Origem</th><th scope="col">Finalidade</th><th scope="col">Validade</th></tr></thead>
            <tbody>${items.map((it) => `<tr>
                <td><code>${esc(it.nome)}</code>${it.ferramenta && !TRK[it.ferramenta] ? '<span class="tag tag--muted">Não ativado</span>' : ''}</td>
                <td>${esc(it.origem)}</td><td>${esc(it.finalidade)}</td><td>${esc(it.validade)}</td>
            </tr>`).join('')}</tbody></table></div>`;
    }

    function buildModal() {
        modal = document.createElement('dialog');
        modal.className = 'modal cookie-modal';
        modal.setAttribute('aria-labelledby', 'cookie-modal-title');
        const cats = Object.entries(CFG);
        modal.innerHTML = `
            <div class="modal-head">
                <h2 id="cookie-modal-title">Preferências de cookies</h2>
                <button type="button" class="icon-btn icon-btn--light" data-consent-action="close" aria-label="Fechar"><i class="i i-xmark" aria-hidden="true"></i></button>
            </div>
            <div class="modal-body">
                <p class="muted">Escolha o que podemos usar. Os cookies necessários ficam sempre ativos, porque sem eles o carrinho e o checkout não funcionam. Detalhes na <a href="politica-de-cookies.html">Política de Cookies</a> e na <a href="politica-de-privacidade.html">Política de Privacidade</a>.</p>
                <ul class="cookie-cats">
                    ${cats.map(([id, c]) => {
                        const always = id === 'necessarios';
                        const items = c.itens || [];
                        return `<li class="cookie-cat">
                            <div class="cookie-cat-head">
                                <div class="cookie-cat-text">
                                    <h3 id="cc-${id}">${esc(c.nome)}</h3>
                                    <p>${esc(c.descricao)}</p>
                                </div>
                                ${always
                                    ? '<span class="tag tag--ok">Sempre ativos</span>'
                                    : `<label class="switch"><input type="checkbox" role="switch" data-consent-cat="${id}" aria-labelledby="cc-${id}"><span class="switch-track" aria-hidden="true"></span></label>`}
                            </div>
                            ${items.length ? `<details class="cookie-cat-more"><summary>Ver ${items.length === 1 ? 'o item' : `os ${items.length} itens`}</summary>${table(items)}</details>` : ''}
                        </li>`;
                    }).join('')}
                </ul>
            </div>
            <div class="modal-foot">
                <button type="button" class="btn btn--outline" data-consent-action="reject">Rejeitar opcionais</button>
                <button type="button" class="btn btn--outline" data-consent-action="save">Salvar escolhas</button>
                <button type="button" class="btn btn--ink" data-consent-action="accept">Aceitar todos</button>
            </div>`;
        document.body.appendChild(modal);
        modal.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
        modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    }

    function open() {
        if (!modal) buildModal();
        modal.querySelectorAll('[data-consent-cat]').forEach((input) => { input.checked = has(input.dataset.consentCat); });
        lastFocus = document.activeElement;
        if (typeof modal.showModal === 'function') modal.showModal(); else modal.setAttribute('open', '');
        document.documentElement.classList.add('is-locked');
        requestAnimationFrame(() => modal.classList.add('is-open'));
    }
    function close() {
        if (!modal || !modal.open) return;
        modal.classList.remove('is-open');
        modal.close();
        document.documentElement.classList.remove('is-locked');
        if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
    }

    /* ---------- Eventos ---------- */
    document.addEventListener('click', (e) => {
        const opener = e.target.closest('[data-cookie-prefs]');
        if (opener) { e.preventDefault(); open(); return; }
        const btn = e.target.closest('[data-consent-action]');
        if (!btn) return;
        const act = btn.dataset.consentAction;
        if (act === 'accept') { acceptAll(); close(); }
        else if (act === 'reject') { rejectAll(); close(); }
        else if (act === 'customize') open();
        else if (act === 'close') close();
        else if (act === 'save') {
            const cats = {};
            modal.querySelectorAll('[data-consent-cat]').forEach((i) => { cats[i.dataset.consentCat] = i.checked; });
            save(cats, 'personalizado');
            close();
        }
    });

    window.NRConsent = {
        has, open, close, acceptAll, rejectAll,
        save: (cats) => save(cats, 'personalizado'),
        get: () => (record ? JSON.parse(JSON.stringify(record)) : null),
        onChange(fn) { subs.add(fn); return () => subs.delete(fn); },
        categories: OPTIONAL.slice()
    };

    /* ---------- Início ---------- */
    if (record) apply(null);
    else showBanner();
})();
