/*
 * Conteúdo editável do site.
 * Os textos, fotos e informações ficam em data/textos/*.json e são editados
 * pelo painel (Pages CMS). Este script lê esses arquivos e coloca cada valor
 * no lugar certo da página, sem mexer no layout.
 *
 * Marcações usadas no HTML (o "arquivo" é o nome do JSON; o "campo" é a chave):
 *   data-c="arquivo.campo"             texto (aceita **negrito** e quebras de linha)
 *   data-c-img="arquivo.campo"         foto (src de <img> ou fundo de outros elementos)
 *   data-c-paragrafos="arquivo.campo"  vários parágrafos (linha em branco separa)
 *   data-c-lista="arquivo.campo"       lista (o 1º filho é o modelo; dentro dele,
 *                                      data-c-campo="x" e data-c-campo-img="y")
 *   data-c-whats="arquivo.campo"       mensagem pronta do botão de WhatsApp
 *   data-c-href="arquivo.campo"        endereço de um link
 *   data-c-tel / data-c-insta          (junto com data-c) monta o link do telefone/Instagram
 *
 * Se algum arquivo não carregar, o texto original do HTML continua aparecendo.
 */
(function () {
  "use strict";

  const ARQUIVOS = ["geral", "inicio", "sobre", "adocao", "ajudar"];
  const raiz = document.documentElement;

  const escapar = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  // **negrito** e quebras de linha
  const formatar = (s) => escapar(String(s).trim())
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\r?\n/g, "<br>");
  const vazio = (v) => v === undefined || v === null || (typeof v === "string" && !v.trim());

  function ler(dados, chave) {
    const [arq, ...resto] = chave.split(".");
    let v = dados[arq];
    for (const k of resto) v = v == null ? undefined : v[k];
    return v;
  }

  const caminhoImg = (s) => String(s).trim().replace(/^\//, "");
  function porImagem(el, src) {
    if (vazio(src)) return;
    const url = caminhoImg(src);
    if (el.tagName === "IMG") el.src = url;
    else el.style.backgroundImage = `url("${url.replace(/"/g, "%22")}")`;
  }

  function aplicar(dados, base) {
    base.querySelectorAll("[data-c]").forEach((el) => {
      const v = ler(dados, el.dataset.c);
      if (vazio(v)) return;
      el.innerHTML = formatar(v);
      if (el.hasAttribute("data-c-tel")) { const d = String(v).replace(/\D/g, ""); el.href = "tel:+" + (d.length <= 11 ? "55" + d : d); }
      if (el.hasAttribute("data-c-insta")) el.href = "https://instagram.com/" + String(v).trim().replace(/^@/, "");
    });
    base.querySelectorAll("[data-c-img]").forEach((el) => porImagem(el, ler(dados, el.dataset.cImg)));
    base.querySelectorAll("[data-c-whats]").forEach((el) => {
      const v = ler(dados, el.dataset.cWhats);
      if (!vazio(v)) el.dataset.whats = String(v).trim();
    });
    base.querySelectorAll("[data-c-href]").forEach((el) => {
      const v = ler(dados, el.dataset.cHref);
      if (!vazio(v)) el.href = String(v).trim();
    });
    base.querySelectorAll("[data-c-paragrafos]").forEach((el) => {
      const v = ler(dados, el.dataset.cParagrafos);
      if (vazio(v)) return;
      const modelo = el.querySelector("p");
      const partes = String(v).split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean);
      el.replaceChildren(...partes.map((txt) => {
        const p = modelo ? modelo.cloneNode(false) : document.createElement("p");
        p.innerHTML = formatar(txt);
        return p;
      }));
    });
    base.querySelectorAll("[data-c-lista]").forEach((el) => {
      const itens = ler(dados, el.dataset.cLista);
      const modelo = el.firstElementChild;
      if (!Array.isArray(itens) || !itens.length || !modelo) return;
      const passo = parseFloat(el.dataset.cPasso || 0);
      el.replaceChildren(...itens.map((item, i) => {
        const novo = modelo.cloneNode(true);
        novo.querySelectorAll("[data-c-campo]").forEach((c) => {
          const v = item[c.dataset.cCampo];
          c.innerHTML = vazio(v) ? "" : formatar(v);
        });
        novo.querySelectorAll("[data-c-campo-img]").forEach((c) => {
          c.style.backgroundImage = "";
          if (c.tagName === "IMG") c.removeAttribute("src");
          porImagem(c, item[c.dataset.cCampoImg]);
        });
        // atraso das animações: cada item entra um pouco depois do anterior
        if (passo) novo.querySelectorAll("[data-anim-atraso]").forEach((a) => {
          a.dataset.animAtraso = String(parseFloat(a.dataset.animAtraso || 0) + i * passo);
        });
        return novo;
      }));
    });
  }

  const carregar = (nome) => fetch(`data/textos/${nome}.json`, { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

  const pronto = new Promise((r) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", r) : r()));

  window.NIPA_CONTEUDO = Promise.all(ARQUIVOS.map(carregar)).then(async (lista) => {
    const dados = {};
    ARQUIVOS.forEach((n, i) => { dados[n] = lista[i] || {}; });
    window.NIPA_TEXTOS = dados;
    await pronto;
    try { aplicar(dados, document); } catch (e) { console.error("Conteúdo:", e); }
    raiz.classList.remove("c-espera");
    return dados;
  });
})();
