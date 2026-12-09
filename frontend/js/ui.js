// frontend/js/ui.js
// Pequenos helpers de interface compartilhados pelas páginas.

/** Deixa a logo do cabeçalho (.topo) clicável, levando para `destino` */
export function ligarLogo(destino) {
    const topo = document.querySelector('.topo');
    if (!topo) return;
    topo.style.cursor = 'pointer';
    topo.addEventListener('click', () => { window.location.href = destino; });
}

/**
 * Mostra/esconde um elemento. Usa o atributo [hidden] E o style inline, porque os CSS
 * das páginas definem "display: flex" em vários elementos e isso vence o [hidden]
 * (sem o inline, o card continuaria na tela).
 */
export function setVisivel(el, visivel) {
    if (!el) return;
    el.hidden = !visivel;
    el.style.display = visivel ? '' : 'none';
}

/** Mostra uma mensagem num elemento */
export function mostrar(el, texto) {
    if (!el) return;
    el.textContent = texto;
    setVisivel(el, true);
}

export function esconder(el) {
    setVisivel(el, false);
}

let timerAviso = null;

/**
 * Aviso visual temporário (ex.: botões de funcionalidades ainda não prontas).
 * Se o app.css não estiver carregado (aviso sem estilo), cai para o alerta do navegador.
 */
export function avisar(texto = 'Em desenvolvimento', duracaoMs = 2200) {
    let el = document.getElementById('aviso-flutuante');

    if (!el) {
        el = document.createElement('div');
        el.id = 'aviso-flutuante';
        el.className = 'aviso-flutuante';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');
        document.body.appendChild(el);
    }

    if (getComputedStyle(el).position !== 'fixed') {
        el.remove();
        window.alert(texto);
        return;
    }

    el.textContent = texto;
    el.classList.remove('visivel');
    void el.offsetWidth; // reinicia a transição se for chamado várias vezes seguidas
    el.classList.add('visivel');

    clearTimeout(timerAviso);
    timerAviso = setTimeout(() => el.classList.remove('visivel'), duracaoMs);

}
