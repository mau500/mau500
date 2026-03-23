const textoEl = document.getElementById("texto");
const btnRevisar = document.getElementById("btn-revisar");
const btnLimpar = document.getElementById("btn-limpar");
const btnCopiar = document.getElementById("btn-copiar");
const charCount = document.getElementById("char-count");
const loadingEl = document.getElementById("loading");
const erroEl = document.getElementById("erro");
const resultadoSection = document.getElementById("resultado-section");
const resultadoEl = document.getElementById("resultado");

// Character counter
textoEl.addEventListener("input", () => {
  const count = textoEl.value.length;
  charCount.textContent = `${count.toLocaleString("pt-BR")} / 50.000 caracteres`;
  if (count >= 50000) {
    charCount.style.color = "#c62828";
  } else if (count >= 40000) {
    charCount.style.color = "#e65100";
  } else {
    charCount.style.color = "#888";
  }
});

// Clear button
btnLimpar.addEventListener("click", () => {
  textoEl.value = "";
  charCount.textContent = "0 / 50.000 caracteres";
  charCount.style.color = "#888";
  hideAll();
});

// Copy result button
btnCopiar.addEventListener("click", () => {
  const text = resultadoEl.textContent;
  navigator.clipboard.writeText(text).then(() => {
    const original = btnCopiar.textContent;
    btnCopiar.textContent = "✅ Copiado!";
    setTimeout(() => { btnCopiar.textContent = original; }, 2000);
  }).catch(() => {
    btnCopiar.textContent = "❌ Erro ao copiar";
    setTimeout(() => { btnCopiar.textContent = "📋 Copiar"; }, 2000);
  });
});

// Submit on Ctrl+Enter
textoEl.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.key === "Enter") {
    btnRevisar.click();
  }
});

// Main action
btnRevisar.addEventListener("click", async () => {
  const texto = textoEl.value.trim();
  if (!texto) {
    showErro("Por favor, insira um texto para revisar.");
    return;
  }

  setLoading(true);
  hideAll();
  loadingEl.classList.remove("hidden");

  try {
    const resp = await fetch("/revisar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texto }),
    });

    const data = await resp.json();

    if (!resp.ok || data.erro) {
      showErro(data.erro || "Erro desconhecido.");
      return;
    }

    showResultado(data.resultado);
  } catch (e) {
    showErro("Erro de conexão. Verifique se o servidor está rodando.");
  } finally {
    setLoading(false);
    loadingEl.classList.add("hidden");
  }
});

function setLoading(on) {
  btnRevisar.disabled = on;
  btnRevisar.textContent = on ? "Analisando..." : "Revisar Texto";
}

function hideAll() {
  loadingEl.classList.add("hidden");
  erroEl.classList.add("hidden");
  resultadoSection.classList.add("hidden");
}

function showErro(msg) {
  erroEl.textContent = msg;
  erroEl.classList.remove("hidden");
  erroEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function showResultado(text) {
  resultadoEl.textContent = text;
  resultadoSection.classList.remove("hidden");
  resultadoSection.scrollIntoView({ behavior: "smooth" });
}
