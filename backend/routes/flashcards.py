from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from models.flashcard import Flashcard
from models.progresso import Progresso

flashcards_bp = Blueprint("flashcards", __name__)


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

    resultado = [
        {
            "id": f.id,
            "pergunta": f.pergunta,
            "alternativas": [f.alt_a, f.alt_b, f.alt_c, f.alt_d],
            "dificuldade": f.dificuldade,
        }
        for f in disponiveis
    ]

    return jsonify(resultado)