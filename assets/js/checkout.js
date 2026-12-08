/* =========================================================================
   Nucleo Racing — checkout
   Etapas: dados → entrega → pagamento → revisão → confirmar.

   MODO VITRINE (STORE.vendasAtivas = false, padrão):
   o fluxo funciona de ponta a ponta, mas nada é enviado nem cobrado.
   Para vender de verdade, integre o gateway em finalizarPedido() no fim do
   arquivo e mude STORE.vendasAtivas para true em data.js.

   Depende de data.js, consent.js e main.js (window.NR).
   ========================================================================= */
(function () {
    'use strict';
    const NR = window.NR;
    if (!NR) return;
    const { $, $$, esc, icon, money, onlyDigits, plural, cart, prefs, productMedia, productUrl, installments, quoteShipping } = NR;

    const root = $('[data-co]');
    if (!root) return;

    const DEMO = !STORE.vendasAtivas;
    const STEPS = ['dados', 'entrega', 'pagamento', 'revisao'];
    const STEP_NAMES = { dados: 'Seus dados', entrega: 'Entrega', pagamento: 'Pagamento', revisao: 'Revisão' };
    const PAY_NAMES = { pix: 'Pix', cartao: 'Cartão de crédito', boleto: 'Boleto bancário' };
    const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
    const KEY = 'nr-checkout-v2';
    const hasCoupons = typeof COUPONS === 'object' && Object.keys(COUPONS).length > 0;

    /* ---------- Estado (sessionStorage: some ao fechar a aba) ---------- */
    const blank = () => ({ step: 'dados', done: [], dados: {}, entrega: {}, pagamento: { metodo: 'pix', parcelas: 0 }, cupom: '', obs: '', aceite: false });
    let state;
    try { state = { ...blank(), ...JSON.parse(sessionStorage.getItem(KEY)) }; } catch (e) { state = blank(); }
    const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } };

    const forms = Object.fromEntries([...STEPS, 'confirmado'].map((s) => [s, $(`[data-step="${s}"]`, root)]));

    // Aviso do modo vitrine
    $$('[data-co-demo]').forEach((el) => { el.hidden = !DEMO; });

    /* ---------- Totais ---------- */
    function couponDiscount(sub) {
        const c = hasCoupons && COUPONS[state.cupom];
        if (!c) return 0;
        return Math.min(sub, c.tipo === 'fixo' ? c.valor : sub * (c.valor / 100));
    }
    function shippingQuote() {
        const e = state.entrega;
        if (!e.cep) return null;
        const opts = quoteShipping(e.cep, cart.subtotal() - couponDiscount(cart.subtotal()));
        return opts ? (opts.find((o) => o.id === e.metodo) || null) : null;
    }
    function totals(metodo = state.pagamento.metodo) {
        const sub = cart.subtotal();
        const cupom = couponDiscount(sub);
        const ship = shippingQuote();
        const frete = ship ? ship.preco : 0;
        const pix = metodo === 'pix' ? (sub - cupom) * ((STORE.descontoPix || 0) / 100) : 0;
        return { sub, cupom, ship, frete, pix, total: sub - cupom - pix + frete };
    }

    /* ---------- Resumo lateral ---------- */
    const itemRow = ({ qty, product: p, unit, label, opts }) => `
        <li>
            <a class="summary-thumb" href="${productUrl(p)}" tabindex="-1" aria-hidden="true">${productMedia(p, { opts })}<span class="summary-qty">${qty}</span></a>
            <span class="summary-name">${esc(p.nome)}${label ? `<small>${esc(label)}</small>` : ''}<small>${plural(qty, 'unidade', 'unidades')} × ${money(unit)}</small></span>
            <strong>${money(unit * qty)}</strong>
        </li>`;

    function renderSummary() {
        const t = totals();
        $('[data-sum-items]').innerHTML = cart.items.map(itemRow).join('');

        const rows = [[`Subtotal (${plural(cart.count(), 'item', 'itens')})`, money(t.sub)]];
        if (t.cupom) rows.push([`Cupom ${esc(state.cupom)} <button type="button" class="link-btn" data-coupon-remove>remover</button>`, `− ${money(t.cupom)}`, 'is-discount']);
        rows.push(['Frete', t.ship ? (t.frete ? money(t.frete) : '<span class="is-free">Grátis</span>') : '<span class="muted">Calculado na entrega</span>']);
        if (t.pix) rows.push([`Desconto Pix (${STORE.descontoPix}%)`, `− ${money(t.pix)}`, 'is-discount']);
        rows.push(['Total', money(t.total), 'is-total']);
        $('[data-sum-totals]').innerHTML = rows.map(([k, v, cls]) => `<div class="${cls || ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
        $('[data-sum-total-mobile]').textContent = money(t.total);

        const terms = $('[data-sum-terms]');
        if (state.pagamento.metodo === 'cartao') {
            const n = Math.min(state.pagamento.parcelas || 1, installments(t.total).n);
            terms.textContent = n > 1 ? `Em ${n}x de ${money(t.total / n)} sem juros no cartão.` : 'À vista no cartão.';
        } else if (state.pagamento.metodo === 'pix' && STORE.descontoPix) {
            terms.textContent = `Você economiza ${money(t.pix)} pagando no Pix.`;
        } else {
            terms.textContent = '';
        }
    }

    /* Resumo recolhível no celular */
    const toggle = $('.summary-toggle');
    toggle.addEventListener('click', () => {
        const open = toggle.getAttribute('aria-expanded') !== 'true';
        toggle.setAttribute('aria-expanded', String(open));
        $('[data-sum-toggle-label]').textContent = open ? 'Ocultar resumo' : 'Ver resumo';
        $('.checkout-summary').classList.toggle('is-open', open);
    });

    /* ---------- Navegação entre etapas ---------- */
    const canGo = (step) => step === 'confirmado' || STEPS.slice(0, STEPS.indexOf(step)).every((s) => state.done.includes(s));

    function goTo(step, { focus = true } = {}) {
        if (!canGo(step)) step = STEPS.find((s) => !state.done.includes(s)) || 'revisao';
        state.step = step;
        save();
        Object.entries(forms).forEach(([k, el]) => {
            const on = k === step;
            el.hidden = !on;
            if (on && !NR.reduceMotion) { el.classList.remove('is-entering'); void el.offsetWidth; el.classList.add('is-entering'); }
        });
        root.classList.toggle('is-done', step === 'confirmado');
        const idx = STEPS.indexOf(step);
        $$('[data-goto]').forEach((b, i) => {
            const s = b.dataset.goto;
            const li = b.parentElement;
            const isDone = state.done.includes(s) && s !== step;
            li.classList.toggle('is-current', i === idx);
            li.classList.toggle('is-done', isDone || step === 'confirmado');
            b.disabled = step === 'confirmado' || !canGo(s) || s === step;
            if (i === idx) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
            const st = $('[data-step-status]', b);
            if (st) st.textContent = `${isDone || step === 'confirmado' ? ', concluída' : ''}${i === idx ? ', etapa atual' : ''}`;
        });
        $('[data-stepper]').style.setProperty('--progress', step === 'confirmado' ? 1 : idx / (STEPS.length - 1));

        if (step === 'pagamento') renderPayment();
        if (step === 'revisao') renderReview();
        if (focus) {
            const top = root.getBoundingClientRect().top + window.scrollY - 90;
            if (window.scrollY > top) window.scrollTo({ top, behavior: NR.reduceMotion ? 'auto' : 'smooth' });
            const title = $('.co-step-title', forms[step]);
            if (title) title.focus({ preventScroll: true });
        }
    }
    const markDone = (s) => { if (!state.done.includes(s)) state.done.push(s); save(); };

    $('[data-stepper]').addEventListener('click', (e) => {
        const b = e.target.closest('[data-goto]');
        if (b && !b.disabled) goTo(b.dataset.goto);
    });
    $$('[data-back]', root).forEach((b) => b.addEventListener('click', () => goTo(STEPS[Math.max(0, STEPS.indexOf(state.step) - 1)])));

    /* Preenche um formulário a partir de um objeto */
    function fill(form, data) {
        Object.entries(data || {}).forEach(([k, v]) => {
            const el = form.elements[k];
            if (!el || el instanceof RadioNodeList || el.type === 'checkbox') return;
            el.value = v;
        });
    }

    /* ---------- 1. Dados ---------- */
    fill(forms.dados, state.dados);
    NR.liveValidation(forms.dados);
    forms.dados.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!NR.validate(forms.dados)) return;
        state.dados = Object.fromEntries(new FormData(forms.dados));
        markDone('dados');
        goTo('entrega');
    });

    /* ---------- 2. Entrega ---------- */
    const fe = forms.entrega;
    const cepInput = $('#co-cep', fe);
    const addr = $('[data-address]', fe);
    const hint = $('[data-cep-hint]', fe);
    const loading = $('[data-cep-loading]', fe);
    $('#co-uf', fe).innerHTML = '<option value="">UF</option>' + UFS.map((u) => `<option>${u}</option>`).join('');
    if (!state.entrega.cep && prefs.get('cep')) state.entrega.cep = prefs.get('cep');
    fill(fe, state.entrega);
    NR.liveValidation(fe);

    function renderShipOptions() {
        const box = $('[data-ship-opts]', fe);
        const opts = quoteShipping(cepInput.value, cart.subtotal() - couponDiscount(cart.subtotal()));
        if (!opts) { box.innerHTML = ''; return; }
        let chosen = state.entrega.metodo;
        if (!opts.some((o) => o.id === chosen)) chosen = opts[0].id;
        state.entrega.metodo = chosen;
        state.entrega.cep = cepInput.value;
        box.innerHTML = opts.map((o) => `
            <label class="choice">
                <input type="radio" name="metodo" value="${o.id}" ${o.id === chosen ? 'checked' : ''}>
                <span class="choice-body"><span class="choice-title">${icon(o.id === 'expresso' ? 'bolt' : 'truck-fast')} ${esc(o.nome)}</span><span class="choice-desc">${esc(o.prazo)} após a confirmação do pagamento</span></span>
                <strong class="choice-price ${o.preco === 0 ? 'is-free' : ''}">${o.preco === 0 ? 'Grátis' : money(o.preco)}</strong>
            </label>`).join('');
        save();
        renderSummary();
    }
    $('[data-ship-opts]', fe).addEventListener('change', (e) => {
        if (e.target.name !== 'metodo') return;
        state.entrega.metodo = e.target.value;
        $('[data-ship-error]', fe).textContent = '';
        save();
        renderSummary();
    });

    let cepReq = 0;
    async function lookupCep() {
        const cep = onlyDigits(cepInput.value);
        if (cep.length !== 8) return;
        prefs.set('cep', cepInput.value);
        if (cep === onlyDigits(state.entrega._looked)) { showAddress(); return; }
        const req = ++cepReq;
        loading.hidden = false;
        hint.textContent = '';
        let data = null;
        try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 6000);
            const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: ctrl.signal });
            clearTimeout(timer);
            data = await res.json();
        } catch (err) { data = null; }
        if (req !== cepReq) return;
        loading.hidden = true;
        state.entrega._looked = cep;

        if (data && !data.erro) {
            const set = (name, v) => { if (v) { fe.elements[name].value = v; NR.setFieldError(fe.elements[name], ''); } };
            set('rua', data.logradouro);
            set('bairro', data.bairro);
            set('cidade', data.localidade);
            set('uf', data.uf);
            hint.innerHTML = `${icon('location-dot')} ${esc([data.localidade, data.uf].filter(Boolean).join(' / '))}`;
            showAddress();
            (data.logradouro ? fe.elements.numero : fe.elements.rua).focus();
        } else {
            hint.textContent = data && data.erro
                ? 'Não encontramos esse CEP. Confira os números ou preencha o endereço abaixo.'
                : 'Não conseguimos consultar o CEP agora. Preencha o endereço abaixo.';
            showAddress();
        }
    }
    function showAddress() {
        const wasHidden = addr.hidden;
        addr.hidden = false;
        if (wasHidden && !NR.reduceMotion) addr.classList.add('is-entering');
        renderShipOptions();
    }
    cepInput.addEventListener('input', () => {
        const d = onlyDigits(cepInput.value);
        if (d.length === 8) lookupCep();
        else if (state.entrega.cep && onlyDigits(state.entrega.cep) !== d) {
            state.entrega.cep = '';
            save();
            renderSummary();
        }
    });
    if (onlyDigits(cepInput.value).length === 8) {
        if (state.entrega.rua) { addr.hidden = false; renderShipOptions(); }
        else lookupCep();
    }

    fe.addEventListener('submit', (e) => {
        e.preventDefault();
        if (addr.hidden && onlyDigits(cepInput.value).length === 8) showAddress();
        if (!NR.validate(fe)) return;
        if (!$('input[name="metodo"]:checked', fe)) {
            $('[data-ship-error]', fe).textContent = 'Escolha a forma de entrega.';
            return;
        }
        const data = Object.fromEntries(new FormData(fe));
        state.entrega = { ...state.entrega, ...data };
        markDone('entrega');
        goTo('pagamento');
    });

    /* ---------- 3. Pagamento ---------- */
    const fp = forms.pagamento;
    const parcelasSel = $('#co-parcelas', fp);
    const cardExtra = $('[data-card-extra]', fp);

    function renderPayment() {
        const base = totals('cartao').total;
        const max = installments(base).n;
        const pix = totals('pix').total;
        $('[data-pix-tag]', fp).textContent = STORE.descontoPix ? `${STORE.descontoPix}% off` : '';
        $('[data-pix-tag]', fp).hidden = !STORE.descontoPix;
        $('[data-pay-price="pix"]', fp).textContent = money(pix);
        $('[data-pay-price="cartao"]', fp).textContent = money(base);
        $('[data-pay-price="boleto"]', fp).textContent = money(base);
        $('[data-card-desc]', fp).textContent = max > 1 ? `Em até ${max}x de ${money(base / max)} sem juros.` : 'À vista.';

        // Sem escolha do cliente, sugere o máximo de parcelas sem juros
        const cur = state.pagamento.parcelas ? Math.min(state.pagamento.parcelas, max) : max;
        parcelasSel.innerHTML = Array.from({ length: max }, (_, i) => i + 1)
            .map((n) => `<option value="${n}" ${n === cur ? 'selected' : ''}>${n}x de ${money(base / n)}${n > 1 ? ' sem juros' : ' (à vista)'}</option>`).join('');
        state.pagamento.parcelas = cur;

        const metodo = state.pagamento.metodo || 'pix';
        $$('input[name="metodo"]', fp).forEach((r) => { r.checked = r.value === metodo; });
        cardExtra.hidden = metodo !== 'cartao';
    }
    fp.addEventListener('change', (e) => {
        if (e.target.name === 'metodo') {
            state.pagamento.metodo = e.target.value;
            cardExtra.hidden = e.target.value !== 'cartao';
            if (!cardExtra.hidden && !NR.reduceMotion) { cardExtra.classList.remove('is-entering'); void cardExtra.offsetWidth; cardExtra.classList.add('is-entering'); }
        }
        if (e.target.name === 'parcelas') state.pagamento.parcelas = parseInt(e.target.value, 10) || 1;
        save();
        renderSummary();
    });
    fp.addEventListener('submit', (e) => {
        e.preventDefault();
        markDone('pagamento');
        goTo('revisao');
    });

    /* ---------- 4. Revisão ---------- */
    const obs = $('#co-obs');
    obs.value = state.obs || '';
    obs.addEventListener('input', () => { state.obs = obs.value; save(); });
    const aceite = $('#co-aceite');
    aceite.checked = !!state.aceite;
    aceite.addEventListener('change', () => { state.aceite = aceite.checked; save(); });
    NR.liveValidation($('[data-review-form]'));

    function renderReview() {
        const d = state.dados, e = state.entrega, p = state.pagamento;
        const t = totals();
        const payText = p.metodo === 'cartao'
            ? `${PAY_NAMES.cartao}, ${p.parcelas > 1 ? `${p.parcelas}x de ${money(t.total / p.parcelas)} sem juros` : 'à vista'}`
            : p.metodo === 'pix' ? `Pix${t.pix ? `, com ${money(t.pix)} de desconto` : ''}` : PAY_NAMES.boleto;
        const block = (title, step, ic, html) => `<div class="review-block">
            <div class="review-head"><h3>${icon(ic)}${title}</h3><button type="button" class="link-btn" data-edit="${step}" aria-label="Alterar ${title.toLowerCase()}">Alterar</button></div>
            ${html}</div>`;
        $('[data-review]').innerHTML = [
            block('Seus dados', 'dados', 'user-shield', `<p>${esc(d.nome)}<br>${esc(d.email)}<br>CPF ${esc(d.cpf)} · ${esc(d.telefone)}</p>`),
            block('Entrega', 'entrega', 'truck-fast', `<p>${esc(e.rua)}, ${esc(e.numero)}${e.complemento ? ` — ${esc(e.complemento)}` : ''}<br>${esc(e.bairro)}, ${esc(e.cidade)} / ${esc(e.uf)}<br>CEP ${esc(e.cep)}</p>
                ${t.ship ? `<p class="review-meta">${esc(t.ship.nome)} · ${esc(t.ship.prazo)} · ${t.frete ? money(t.frete) : 'Grátis'}</p>` : ''}`),
            block('Pagamento', 'pagamento', 'credit-card', `<p>${esc(payText)}</p><p class="review-meta">Total: <strong>${money(t.total)}</strong></p>`)
        ].join('');
        $('[data-review-items]').innerHTML = cart.items.map(itemRow).join('');
    }
    $('[data-review]').addEventListener('click', (e) => {
        const b = e.target.closest('[data-edit]');
        if (b) goTo(b.dataset.edit);
    });

    const orderNumber = () => `NR-${new Date().getFullYear().toString().slice(2)}${Math.floor(Math.random() * 1e6).toString().padStart(6, '0')}`;

    function buildOrder() {
        const t = totals();
        return {
            numero: orderNumber(),
            demonstracao: DEMO,
            itens: cart.items.map(({ id, qty, product: p, unit, opts, label }) => ({ id, nome: p.nome, opcoes: opts, opcoesTexto: label, quantidade: qty, precoUnitario: unit, total: unit * qty })),
            cliente: { ...state.dados },
            entrega: {
                cep: state.entrega.cep, rua: state.entrega.rua, numero: state.entrega.numero, complemento: state.entrega.complemento || '',
                bairro: state.entrega.bairro, cidade: state.entrega.cidade, uf: state.entrega.uf,
                metodo: t.ship && t.ship.id, prazo: t.ship && t.ship.prazo, valor: t.frete
            },
            pagamento: { metodo: state.pagamento.metodo, parcelas: state.pagamento.metodo === 'cartao' ? state.pagamento.parcelas : 1 },
            cupom: t.cupom ? state.cupom : '',
            observacoes: state.obs || '',
            aceiteTermos: { aceito: true, versao: LEGAL.atualizadoEm, em: new Date().toISOString() },
            totais: { subtotal: t.sub, descontoCupom: t.cupom, descontoPix: t.pix, frete: t.frete, total: t.total },
            criadoEm: new Date().toISOString()
        };
    }

    const confirmBtn = $('[data-confirm]');
    confirmBtn.addEventListener('click', async () => {
        if (confirmBtn.classList.contains('is-loading')) return;
        if (!STEPS.slice(0, 3).every((s) => state.done.includes(s)) || !cart.count()) { goTo('dados'); return; }
        if (!NR.validate($('[data-review-form]'))) return;
        const order = buildOrder();
        confirmBtn.classList.add('is-loading');
        confirmBtn.setAttribute('aria-busy', 'true');
        $('[data-confirm-label]').textContent = 'Confirmando…';
        try {
            await finalizarPedido(order);
            renderDone(order);
            goTo('confirmado');
        } catch (err) {
            NR.toast('Não foi possível confirmar o pedido agora. Tente de novo em instantes.', { type: 'warn' });
        } finally {
            confirmBtn.classList.remove('is-loading');
            confirmBtn.removeAttribute('aria-busy');
            $('[data-confirm-label]').textContent = DEMO ? 'Simular pedido' : 'Confirmar pedido';
        }
    });
    $('[data-confirm-label]').textContent = DEMO ? 'Simular pedido' : 'Confirmar pedido';
    $('[data-goto-review]').addEventListener('click', () => goTo('revisao'));

    function renderDone(order) {
        $('[data-done-title]').textContent = DEMO ? 'Pedido simulado' : 'Pedido recebido';
        $('[data-done-number]').textContent = order.numero;
        $('[data-done-lead]').textContent = DEMO
            ? `${plural(order.itens.reduce((n, i) => n + i.quantidade, 0), 'item', 'itens')} · ${money(order.totais.total)} · ${PAY_NAMES[order.pagamento.metodo]}. Tudo certo com o fluxo de compra.`
            : `${plural(order.itens.reduce((n, i) => n + i.quantidade, 0), 'item', 'itens')} · ${money(order.totais.total)} · ${PAY_NAMES[order.pagamento.metodo]}. Enviaremos as atualizações para ${order.cliente.email}.`;
        $('[data-done-items]').innerHTML = cart.items.map(itemRow).join('');
        const msg = [
            'Olá! Montei este pedido no site e quero comprar:',
            ...order.itens.map((i) => `• ${i.quantidade}x ${i.nome}${i.opcoesTexto ? ` (${i.opcoesTexto})` : ''}`),
            `CEP de entrega: ${order.entrega.cep}`
        ].join('\n');
        const talk = $('[data-done-talk]');
        if (talk) talk.href = `contato.html?assunto=${encodeURIComponent('Compra de produto')}&pedido=${encodeURIComponent(msg)}`;
    }

    /* ---------- Cupom ---------- */
    const couponForm = $('[data-coupon]');
    if (hasCoupons) {
        couponForm.hidden = false;
        const input = $('#co-cupom', couponForm);
        couponForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const code = input.value.trim().toUpperCase();
            if (!code) { NR.setFieldError(input, 'Digite o código do cupom.'); return; }
            if (!COUPONS[code]) { NR.setFieldError(input, 'Cupom inválido ou expirado.'); return; }
            NR.setFieldError(input, '');
            state.cupom = code;
            input.value = '';
            save();
            refresh();
            NR.toast(`Cupom ${code} aplicado: ${COUPONS[code].descricao || 'desconto no pedido'}.`, { type: 'ok', icon: 'tag' });
        });
    }
    $('[data-sum-totals]').addEventListener('click', (e) => {
        if (!e.target.closest('[data-coupon-remove]')) return;
        state.cupom = '';
        save();
        refresh();
    });

    /* ---------- Carrinho vazio e mudanças no carrinho ---------- */
    function refresh() {
        const empty = !cart.count();
        $('[data-co-empty]').hidden = !empty;
        root.hidden = empty;
        if (empty) return;
        if (!addr.hidden) renderShipOptions();
        renderSummary();
        if (state.step === 'pagamento') renderPayment();
        if (state.step === 'revisao') renderReview();
    }
    cart.subscribe(() => {
        if (state.step === 'confirmado') goTo('revisao', { focus: false });
        refresh();
    });

    /* ---------- Integração de pagamento ----------
       TODO (quando as vendas forem ativadas):
       1. Envie `order` ao seu back-end (nunca confie no total calculado no navegador:
          recalcule preços, frete e descontos no servidor).
       2. Crie a cobrança no gateway (Mercado Pago, Pagar.me, Stripe…) e redirecione
          o cliente para o checkout seguro dele. Dados de cartão nunca passam por este site.
       3. Mude STORE.vendasAtivas para true em data.js.
       Hoje a função só simula a chamada: nada é enviado nem cobrado. */
    function finalizarPedido(order) {
        return new Promise((resolve) => {
            setTimeout(() => {
                console.info('[Nucleo Racing] Pedido simulado (modo vitrine):', order);
                resolve({ status: 'simulado', order });
            }, 900);
        });
    }

    /* ---------- Início ---------- */
    refresh();
    goTo(state.step === 'confirmado' ? 'revisao' : state.step, { focus: false });
})();
