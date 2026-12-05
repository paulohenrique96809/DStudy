// frontend/js/components/flashcard.js

import { setVisivel } from '../ui.js';

/**
 * FLASHCARD - Componente visual (design da Yasmin, página flashcards.html)
 *
 * O markup do card já está no HTML. Este componente só preenche textos e troca classes:
 *   .alternativa.selecionada | .correta | .errada   (em cada alternativa)
 *   .alternativas.respondida                        (trava novos cliques)
 *   .btn-proxima.visivel                            (mostra o "Próximo")
 *
 * Ordem embaralhada: o back-end embaralha as alternativas a cada abertura e manda "ordem"
 * (a letra ORIGINAL de cada posição). Na tela as posições são sempre A, B, C, D, mas o que
 * vai para o back-end (onResponder) e o que volta dele ("correta") são letras originais;
 * o componente faz a tradução nos dois sentidos.
 *
 * Fluxo: clicou numa alternativa -> onResponder(letra original) -> o estudo.js envia ao back-end
 * e chama mostrarResultado() -> o aluno clica em "Próximo" -> onProximo().
 * Nenhuma regra de domínio aqui: só mostra o que o back-end devolveu.
 */
export class FlashcardComponent {
    constructor() {
        this.flashcard = null;
        this.respondida = false;
        this.respostaSelecionada = null; // posição na tela: 'a' | 'b' | 'c' | 'd'
        this.ordem = ['a', 'b', 'c', 'd']; // letra original de cada posição (vem do back-end)
        this.callbacks = { onResponder: null, onProximo: null };

        this._ligarEventos();
    }

    // ---------- elementos do HTML ----------
    get _alternativas() { return document.getElementById('alternativas'); }
    get _btnProxima()   { return document.getElementById('btn-proxima'); }
    get _feedback()     { return document.getElementById('feedback-resposta'); }
    get _dica()         { return document.getElementById('dica-atalhos'); }

    /** As partes do card que aparecem/somem juntas */
    get _partes() {
        return [
            document.querySelector('.cartao-pergunta'),
            document.getElementById('contador'),
            this._alternativas,
            this._dica,
            this._feedback,
            this._btnProxima
        ].filter(Boolean);
    }

    _botoes() {
        return Array.from(document.querySelectorAll('#alternativas .alternativa'));
    }

    _letra(btn) {
        return (btn.dataset.letra || '').toLowerCase();
    }

    _ligarEventos() {
        const alternativas = this._alternativas;
        if (!alternativas) return; // página sem flashcard

        alternativas.addEventListener('click', (e) => {
            const btn = e.target.closest('.alternativa');
            if (btn) this._escolher(this._letra(btn));
        });

        this._btnProxima?.addEventListener('click', () => this._proximo());

        // Atalhos: A-D / 1-4 escolhem; Enter ou Espaço avançam
        document.addEventListener('keydown', (e) => {
            if (!this.flashcard || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;

            const letras = { '1': 'a', '2': 'b', '3': 'c', '4': 'd', a: 'a', b: 'b', c: 'c', d: 'd' };
            const tecla = e.key === ' ' ? 'espaco' : e.key.toLowerCase();
            const letra = letras[tecla];

            if (!this.respondida && letra) {
                e.preventDefault();
                this._pressionar(tecla);
                this._escolher(letra);
                return;
            }

            if (this.respondida && (e.key === 'Enter' || e.key === ' ') && this._proximaVisivel()) {
                e.preventDefault();
                this._pressionar(tecla === 'espaco' ? 'espaco' : 'enter');
                this._proximo();
            }
        });
    }

    /**
     * Preenche o card. Devolve false se o flashcard for inválido.
     * @param {Object} flashcard - { id, pergunta, alternativas: [...] } (ou alt_a..alt_d)
     * @param {Object} opcoes - { materia, atual, total, onResponder(letra), onProximo() }
     */
    renderizar(flashcard, opcoes = {}) {
        if (!this._alternativas || !flashcard || !flashcard.pergunta) return false;

        const alternativas = this._extrairAlternativas(flashcard);
        if (alternativas.length === 0) return false;

        this.flashcard = flashcard;
        this.respondida = false;
        this.respostaSelecionada = null;
        this.ordem = this._extrairOrdem(flashcard, alternativas.length);
        this.callbacks = {
            onResponder: opcoes.onResponder || null,
            onProximo: opcoes.onProximo || null
        };

        document.getElementById('tag-materia').textContent = opcoes.materia || '';
        document.getElementById('pergunta').textContent = flashcard.pergunta;
        document.getElementById('contador').textContent =
            `Card ${opcoes.atual} de ${opcoes.total}` + (flashcard.revisao ? ' • Revisão' : '');

        const porLetra = Object.fromEntries(alternativas.map(a => [a.letra, a.texto]));
        this._botoes().forEach(btn => {
            const texto = porLetra[this._letra(btn)];
            setVisivel(btn, texto !== undefined);
            btn.querySelector('.alt-texto').textContent = texto ?? '';
            btn.classList.remove('selecionada', 'correta', 'errada');
        });

        this._alternativas.classList.remove('respondida');
        this._mostrarFeedback('', '');

        this.ultimoCard = opcoes.atual >= opcoes.total;
        this._mostrarDica('responder', alternativas.map(a => a.letra));

        const btnProxima = this._btnProxima;
        btnProxima.classList.remove('visivel');
        btnProxima.textContent = this.ultimoCard ? 'Finalizar' : 'Próximo';

        this._partes.forEach(el => setVisivel(el, true));
        return true;
    }

    /** Aceita alternativas: [...] (API atual) ou alt_a..alt_d (formato antigo) */
    _extrairAlternativas(flashcard) {
        if (Array.isArray(flashcard.alternativas)) {
            return flashcard.alternativas
                .map((texto, i) => ({ letra: String.fromCharCode(97 + i), texto }))
                .filter(a => a.texto);
        }

        return ['a', 'b', 'c', 'd']
            .filter(l => flashcard[`alt_${l}`])
            .map(l => ({ letra: l, texto: flashcard[`alt_${l}`] }));
    }

    /**
     * Letra original de cada posição. Sem "ordem" (ou se vier inválida) vale a ordem do banco.
     * Ex.: ['c', 'a', 'd', 'b'] -> a alternativa exibida como A é a "c" do banco.
     */
    _extrairOrdem(flashcard, quantidade) {
        const padrao = ['a', 'b', 'c', 'd'].slice(0, quantidade);
        const ordem = Array.isArray(flashcard.ordem) ? flashcard.ordem.map(l => String(l).toLowerCase()) : null;

        const valida = ordem
            && ordem.length === quantidade
            && ordem.every(l => /^[a-d]$/.test(l))
            && new Set(ordem).size === quantidade;

        return valida ? ordem : padrao;
    }

    /** Posição na tela ('a'..'d') da alternativa que tem esta letra original */
    _posicaoDe(letraOriginal) {
        const i = this.ordem.indexOf(letraOriginal);
        return i >= 0 ? String.fromCharCode(97 + i) : null;
    }

    _escolher(letra) {
        if (!this.flashcard || this.respondida) return;
        const btn = this._botoes().find(b => this._letra(b) === letra);
        if (!btn || btn.hidden) return;

        this.respondida = true;
        this.respostaSelecionada = letra;

        btn.classList.add('selecionada');
        this._alternativas.classList.add('respondida');

        // Para o back-end vão a letra ORIGINAL da alternativa e o TEXTO escolhido. A conferência
        // é feita pelo texto (ele não muda, não importa a ordem em que as alternativas foram exibidas).
        const letraOriginal = this.ordem[letra.charCodeAt(0) - 97] || letra;
        const texto = btn.querySelector('.alt-texto').textContent;
        if (this.callbacks.onResponder) this.callbacks.onResponder(letraOriginal, texto);
    }

    _normalizar(texto) {
        return String(texto || '').replace(/\s+/g, ' ').trim().toLowerCase();
    }

    /**
     * Mostra o resultado devolvido pelo back-end.
     * @param {boolean} acertou
     * @param {Object} info - { correta, corretaTexto, dominado, revisao, sequencia }
     */
    mostrarResultado(acertou, info = {}) {
        // 1º) pelo TEXTO da correta (não depende de ordem nenhuma); 2º) pela letra original
        // convertida para a posição na tela; 3º) se o back-end não mandar nada, só a escolhida.
        const textoCorreta = this._normalizar(info.corretaTexto);
        const porTexto = textoCorreta
            ? this._botoes().find(b => !b.hidden && this._normalizar(b.querySelector('.alt-texto').textContent) === textoCorreta)
            : null;
        const correta = (porTexto ? this._letra(porTexto) : null)
            || this._posicaoDe((info.correta || '').toLowerCase())
            || (acertou ? this.respostaSelecionada : null);

        this._botoes().forEach(btn => {
            const letra = this._letra(btn);
            btn.classList.remove('selecionada', 'correta', 'errada');

            if (letra === correta) btn.classList.add('correta');
            else if (!acertou && letra === this.respostaSelecionada) btn.classList.add('errada');
        });

        let mensagem = acertou ? 'Acertou!' : 'Errou!';
        if (info.revisao) mensagem += acertou ? ' Revisão concluída.' : ' Esse card volta para o estudo.';
        else if (info.dominado) mensagem += ' Flashcard dominado!';
        else if (info.sequencia > 0) mensagem += ` Sequência: ${info.sequencia}/3`;
        this._mostrarFeedback(mensagem, acertou ? 'acerto' : 'erro');

        this._mostrarDica('avancar');

        const btnProxima = this._btnProxima;
        btnProxima.classList.add('visivel');
        btnProxima.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    /** Erro ao falar com a API: destrava as alternativas para tentar de novo */
    mostrarErro(mensagem) {
        this.respondida = false;
        this.respostaSelecionada = null;
        this._alternativas?.classList.remove('respondida');
        this._botoes().forEach(b => b.classList.remove('selecionada'));
        this._mostrarFeedback(mensagem, 'erro');
        this._mostrarDica('responder', this._botoes().filter(b => !b.hidden).map(b => this._letra(b)));
    }

    // ---------- dica de atalhos de teclado ----------

    /**
     * Mostra a instrução da etapa atual:
     *   'responder' -> "Responda com [A] [B] [C] [D] ou [1] [2] [3] [4]"
     *   'avancar'   -> "Avance com [Enter] ou [Espaço]"
     */
    _mostrarDica(etapa, letras = []) {
        const dica = this._dica;
        if (!dica) return;
        dica.replaceChildren();

        const texto = (t) => {
            const s = document.createElement('span');
            s.className = 'dica-texto';
            s.textContent = t;
            return s;
        };
        const tecla = (rotulo, id) => {
            const k = document.createElement('kbd');
            k.textContent = rotulo;
            k.dataset.tecla = id;
            return k;
        };

        const partes = [];
        if (etapa === 'responder') {
            partes.push(texto('Responda com'));
            letras.forEach(l => partes.push(tecla(l.toUpperCase(), l)));
            partes.push(texto('ou'));
            letras.forEach((l, i) => partes.push(tecla(String(i + 1), String(i + 1))));
        } else {
            partes.push(
                texto(this.ultimoCard ? 'Finalize com' : 'Avance com'),
                tecla('Enter', 'enter'),
                texto('ou'),
                tecla('Espaço', 'espaco')
            );
        }

        // Espaços de verdade entre as partes: o layout (flex) ignora, mas o leitor de tela lê certo
        dica.append(...partes.flatMap((parte, i) => (i === 0 ? [parte] : [' ', parte])));
    }

    /** Acende por um instante a tecla desenhada na dica */
    _pressionar(id) {
        const k = this._dica?.querySelector(`kbd[data-tecla="${id}"]`);
        if (!k) return;
        k.classList.add('pressionada');
        setTimeout(() => k.classList.remove('pressionada'), 180);
    }

    _proximaVisivel() {
        return !!this._btnProxima && this._btnProxima.classList.contains('visivel');
    }

    _proximo() {
        if (!this.respondida || !this._proximaVisivel()) return;
        this._btnProxima.classList.remove('visivel'); // evita clique duplo
        if (this.callbacks.onProximo) this.callbacks.onProximo();
    }

    _mostrarFeedback(texto, tipo) {
        const el = this._feedback;
        if (!el) return;
        el.textContent = texto;
        el.className = `feedback-resposta ${tipo || ''}`.trim();
    }

    /** Esconde o card e zera o estado */
    limpar() {
        this.flashcard = null;
        this.respondida = false;
        this.respostaSelecionada = null;
        this.callbacks = { onResponder: null, onProximo: null };
        this._partes.forEach(el => setVisivel(el, false));
        this._mostrarFeedback('', '');
        this._dica?.replaceChildren();
    }
}

export const flashcardComponent = new FlashcardComponent();
