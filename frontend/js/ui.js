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
