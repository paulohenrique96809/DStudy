// frontend/js/pages/index.js
// index.html (na raiz de frontend/) só decide para onde ir.
import { auth } from '../auth.js';

window.location.replace(auth.estaLogado() ? 'pages/materias.html' : 'pages/home.html');
