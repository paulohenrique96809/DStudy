// frontend/js/auth.js

export class Auth {
    constructor() {
        // Onde o token fica salvo
        this.chaveToken = 'dstudy_token';
        this.chaveUsuario = 'dstudy_usuario';
    }

    /**
     * Salva o token e os dados do usuário após o login
     */
    salvarSessao(token, usuario) {
        localStorage.setItem(this.chaveToken, token);
        localStorage.setItem(this.chaveUsuario, JSON.stringify(usuario));
        console.log('🔐 [AUTH] Sessão salva com sucesso.');
    }

    /**
     * Retorna o token para o api.js usar
     */
    getToken() {
        return localStorage.getItem(this.chaveToken);
    }

    /**
     * Retorna os dados do usuário (id, nome, email)
     */
    getUsuario() {
        const dados = localStorage.getItem(this.chaveUsuario);
        return dados ? JSON.parse(dados) : null;
    }

    /**
     * Verifica se o usuário está logado
     */
    estaLogado() {
        const token = this.getToken();
        if (!token || token === 'undefined' || token === 'null') {
            if (token) this.logout(); // lixo no storage
            return false;
        }

        // O Flask expira o token (15 min por padrão). Token vencido = deslogado:
        // limpa agora, em vez de descobrir pelo 401 da API depois de trocar de página.
        if (this.tokenExpirado(token)) {
            this.logout();
            return false;
        }
        return true;
    }

    /**
     * Lê o "exp" do JWT só para saber se já venceu (a assinatura é conferida pelo back-end).
     * Se não der para ler, considera válido e deixa o back-end decidir.
     */
    tokenExpirado(token) {
        try {
            const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            const payload = JSON.parse(atob(base64));
            return typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now();
        } catch {
            return false;
        }
    }

    /**
     * Limpa a sessão (logout)
     */
    logout() {
        localStorage.removeItem(this.chaveToken);
        localStorage.removeItem(this.chaveUsuario);
        console.log('🚪 [AUTH] Logout realizado.');
    }
}

export const auth = new Auth();

// ===== GUARDAS DE PÁGINA =====

/**
 * Páginas que exigem login (matérias, flashcards, apoio).
 * Devolve true se pode continuar; senão manda para o login e devolve false.
 */
export function exigirLogin(destino = 'login.html') {
    if (auth.estaLogado()) return true;
    window.location.replace(destino);
    return false;
}


/**
 * Páginas públicas (home, login, cadastro): quem já está logado vai direto às matérias.
 * Devolve true se a página pode seguir; false se está redirecionando.
 */
export function redirecionarSeLogado(destino = 'materias.html') {
    if (!auth.estaLogado()) return true;
    window.location.replace(destino);
    return false;
}
