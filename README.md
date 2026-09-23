# Revisor Textual Profissional

Aplicação web para revisão profissional de textos em português brasileiro, com análise detalhada de erros ortográficos, gramaticais e de concordância.

## Funcionalidades

- Detecta e categoriza erros: **ortográficos**, **gramaticais** e de **concordância**
- Fornece diagnósticos didáticos com referência às normas (VOLP, Bechara, Cunha & Cintra)
- Apresenta o texto corrigido na íntegra
- Respeita o estilo do autor (não altera escolhas estilísticas)

## Pré-requisitos

- Python 3.8+
- Chave de API da Anthropic (`ANTHROPIC_API_KEY`)

## Instalação

1. Clone o repositório e entre na pasta:
   ```bash
   cd mau500
   ```

2. (Opcional) Crie e ative um ambiente virtual:
   ```bash
   python -m venv venv
   source venv/bin/activate  # Linux/macOS
   venv\Scripts\activate     # Windows
   ```

3. Instale as dependências:
   ```bash
   pip install -r requirements.txt
   ```

4. Configure a chave de API:
   ```bash
   cp .env.example .env
   # Edite .env e insira sua ANTHROPIC_API_KEY
   ```

## Execução

```bash
python app.py
```

Abra [http://localhost:5000](http://localhost:5000) no navegador.

Atalho: `Ctrl+Enter` dentro da área de texto também aciona a revisão.

## Variáveis de ambiente

| Variável | Descrição | Padrão |
|---|---|---|
| `ANTHROPIC_API_KEY` | Chave da API Anthropic (obrigatória) | — |
| `PORT` | Porta do servidor | `5000` |

---

# The Ashen Gate (jogo)

A pasta [`ashen-gate/`](ashen-gate/) traz um jogo 3D no estilo *soulslike* para o navegador: Antoni Gaudí
percorre uma Barcelona coberta de fuligem, passando pelas próprias obras, e devolve a natureza à cidade.
Veja [`ashen-gate/README.md`](ashen-gate/README.md) para rodar e jogar.
