import random
import re

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from models.flashcard import Flashcard
from models.progresso import Progresso

flashcards_bp = Blueprint("flashcards", __name__)

LETRAS = ["a", "b", "c", "d"]

# Alternativas cujo sentido depende da posição ("todas as anteriores", "nenhuma das
# alternativas", "A e B"...) não entram no sorteio: ficam sempre no fim.
DEPENDEM_DA_POSICAO = re.compile(
    r"todas as|nenhuma d|ambas|alternativas? [a-d] e [a-d]", re.IGNORECASE
)


def embaralhar_alternativas(f):
    """
    Embaralha as alternativas SÓ na resposta da API (o banco não é alterado).

    Devolve (textos, ordem): `textos` na ordem em que serão exibidas e `ordem` com a
    letra ORIGINAL de cada posição. Ex.: ordem = ["c", "a", "d", "b"] -> a 1ª alternativa
    exibida é a "c" do banco. O front envia essa letra original em /responder, então a
    conferência com `correta` continua igual e nada precisa ser mudado lá.
    """
    pares = list(zip(LETRAS, [f.alt_a, f.alt_b, f.alt_c, f.alt_d]))
    fixas = [p for p in pares if DEPENDEM_DA_POSICAO.search(p[1])]
    moveis = [p for p in pares if p not in fixas]

    random.shuffle(moveis)
    pares = moveis + fixas

    return [texto for _, texto in pares], [letra for letra, _ in pares]


@flashcards_bp.route("/materias/<int:materia_id>/flashcards", methods=["GET"])
@jwt_required()
def listar_flashcards_por_materia(materia_id):
    usuario_id = int(get_jwt_identity())

    flashcards = (
        Flashcard.query
        .filter_by(materia_id=materia_id)
        .order_by(Flashcard.dificuldade)
        .all()
    )

    progressos = (
        Progresso.query
        .join(Flashcard, Progresso.flashcard_id == Flashcard.id)
        .filter(
            Progresso.usuario_id == usuario_id,
            Flashcard.materia_id == materia_id
        )
        .all()
    )

    progresso_por_flashcard = {p.flashcard_id: p for p in progressos}

    disponiveis = []
    em_espera = []  # ainda não dominados, mas com o intervalo da repetição espaçada pendente
    for f in flashcards:
        progresso = progresso_por_flashcard.get(f.id)

        if not progresso:
            disponiveis.append(f)
            continue

        if progresso.dominado:
            continue

        if progresso.flashcards_restantes > 0:
            em_espera.append((progresso.flashcards_restantes, f))
            continue

        disponiveis.append(f)

    # Se nada está "vencido" mas ainda há cards a dominar, libera os que faltam menos para
    # vencer. Sem isso, os últimos cards da matéria nunca voltam: o contador
    # flashcards_restantes só diminui quando o aluno responde OUTROS cards, e não há outros.
    if not disponiveis and em_espera:
        menor = min(restantes for restantes, _ in em_espera)
        disponiveis = [f for restantes, f in em_espera if restantes == menor]

    # O sorteio é opcional (?embaralhar=1). Um front antigo, que não sabe lidar com a ordem
    # embaralhada, continua recebendo as alternativas na ordem do banco e nada quebra.
    embaralhar = request.args.get("embaralhar") == "1"

    resultado = []
    for f in disponiveis:
        if embaralhar:
            alternativas, ordem = embaralhar_alternativas(f)
        else:
            alternativas, ordem = [f.alt_a, f.alt_b, f.alt_c, f.alt_d], list(LETRAS)
        resultado.append({
            "id": f.id,
            "pergunta": f.pergunta,
            "alternativas": alternativas,
            "ordem": ordem,
            "dificuldade": f.dificuldade,
        })

    return jsonify(resultado)