import os
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
from revisor import revisar_texto

load_dotenv()

app = Flask(__name__)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/calendario")
def calendario():
    return render_template("calendario.html")


@app.route("/revisar", methods=["POST"])
def revisar():
    data = request.get_json()
    if not data:
        return jsonify({"erro": "Requisição inválida"}), 400

    texto = data.get("texto", "").strip()
    if not texto:
        return jsonify({"erro": "Por favor, insira um texto para revisar."}), 400
    if len(texto) > 50_000:
        return jsonify({"erro": "Texto muito longo. Máximo de 50.000 caracteres."}), 400

    try:
        resultado = revisar_texto(texto)
        return jsonify({"resultado": resultado})
    except Exception as e:
        return jsonify({"erro": f"Erro ao processar: {str(e)}"}), 500


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(debug=True, port=port)
