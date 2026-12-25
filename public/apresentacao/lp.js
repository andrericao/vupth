// Página de vendas: detalhes de navegador, sem dependências.
// O único caso que muda o conteúdo é o iPhone, que não tem app para instalar.

(function () {
  "use strict";

  let d = document;

  // Link oficial da Play Store. Enquanto estiver vazio, os CTAs de download
  // caem no /baixar, que continua funcionando.
  let PLAY_URL = "https://play.google.com/store/apps/details?id=com.vupth.client";

  let iOS =
    /iPhone|iPad|iPod/i.test(navigator.userAgent || "") ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  if (iOS) {
    d.documentElement.classList.add("ios");
    d.querySelectorAll("[data-baixar]").forEach(function (el) {
      el.hidden = true;
    });
    d.querySelectorAll("[data-cta-web]").forEach(function (el) {
      el.hidden = false;
    });
    d.querySelectorAll(".cta-fixo-link").forEach(function (el) {
      el.hidden = true;
    });
    d.querySelectorAll("[data-acoes]").forEach(function (grupo) {
      grupo.classList.add("acoes-ios");
    });
    d.querySelectorAll("[data-nota-ios]").forEach(function (nota) {
      nota.textContent = "No iPhone, o VUPTH abre direto no navegador. Grátis.";
    });
  }

  if (PLAY_URL) {
    d.querySelectorAll("[data-play]").forEach(function (el) {
      el.href = PLAY_URL;
    });
  }

  let topo = d.querySelector(".topo");
  let cta = d.querySelector("[data-cta-fixo]");
  let celular = d.querySelector(".celular-embed");

  function aoRolar() {
    let y = window.scrollY || d.documentElement.scrollTop;
    if (topo) topo.classList.toggle("rolado", y > 8);
    let celularNaTela = false;
    if (celular) {
      let area = celular.getBoundingClientRect();
      celularNaTela = area.bottom > 0 && area.top < window.innerHeight;
    }
    // A barra fixa não pode cobrir os botões do protótipo.
    if (cta) cta.classList.toggle("oculto", y < 380 || celularNaTela);
  }

  window.addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  let ano = d.querySelector("[data-ano]");
  if (ano) ano.textContent = String(new Date().getFullYear());

  let vivo = d.documentElement.classList.contains("live");

  // Entrada da landing: 3, 2, 1, "Chegou a sua vez!" e a cortina. Só roda com
  // .live e .entrada-pendente (o motion-live.js já checou sessão e reduced).
  let entrada = d.querySelector("[data-entrada]");
  if (entrada && vivo && d.documentElement.classList.contains("entrada-pendente")) {
    let entradaNumero = entrada.querySelector("[data-entrada-numero]");
    let entradaLabel = entrada.querySelector("[data-entrada-label]");
    let entradaTitulo = entrada.querySelector("[data-entrada-titulo]");
    let entradaPular = entrada.querySelector("[data-entrada-pular]");
    let entradaDica = entrada.querySelector("[data-entrada-dica]");
    let entradaPasso = 3;
    let entradaChegou = false;
    let entradaAbrindo = false;
    let entradaTimers = [];

    let entradaLimpar = function () {
      entradaTimers.forEach(function (t) {
        window.clearTimeout(t);
      });
      entradaTimers = [];
    };

    let entradaAgendar = function (fn, ms) {
      let t = window.setTimeout(fn, ms);
      entradaTimers.push(t);
    };

    let entradaAbrir = function () {
      if (entradaAbrindo) return;
      entradaAbrindo = true;
      entradaLimpar();
      entrada.classList.add("aberta");
      let main = d.getElementById("conteudo");
      if (main) {
        main.animate(
          [
            { opacity: 0.9, transform: "scale(1.012)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 950, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "both" }
        );
      }
      d.documentElement.classList.remove("entrada-pendente");
      try {
        sessionStorage.setItem("vupth-entrada", "1");
      } catch {
        /* sessão indisponível */
      }
      window.setTimeout(function () {
        entrada.hidden = true;
        entrada.setAttribute("aria-hidden", "true");
        let main = d.getElementById("conteudo");
        if (main) main.focus({ preventScroll: true });
      }, 950);
    };

    let entradaTrocar = function (novo) {
      if (entradaNumero.textContent === String(novo)) return;
      let antigo = entradaNumero.cloneNode(true);
      antigo.classList.add("entrada-numero-antigo");
      antigo.setAttribute("aria-hidden", "true");
      entradaNumero.parentNode.insertBefore(antigo, entradaNumero);
      entradaNumero.textContent = String(novo);
      let saida = antigo.animate(
        [
          { opacity: 1, transform: "translate(-50%, 0)" },
          { opacity: 0, transform: "translate(-50%, -28px)" },
        ],
        { duration: 350, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "both" }
      );
      saida.onfinish = function () {
        antigo.remove();
      };
      entradaNumero.animate(
        [
          { opacity: 0, transform: "translateY(28px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 450, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "both" }
      );
    };

    let entradaEntrar = function () {
      let alvos = [
        [entrada.querySelector(".entrada-topo"), 0, -10],
        [entrada.querySelector(".entrada-eyebrow"), 100, 12],
        [entrada.querySelector(".entrada-label"), 180, 12],
        [entrada.querySelector(".entrada-dica"), 340, 12],
      ];
      alvos.forEach(function (item) {
        if (!item[0]) return;
        item[0].animate(
          [
            { opacity: 0, transform: "translateY(" + item[2] + "px)" },
            { opacity: 1, transform: "none" },
          ],
          {
            duration: 650,
            delay: item[1],
            easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
            fill: "both",
          }
        );
      });
      if (entradaNumero) {
        entradaNumero.animate(
          [
            { opacity: 0, transform: "scale(0.92)" },
            { opacity: 1, transform: "none" },
          ],
          {
            duration: 700,
            delay: 120,
            easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
            fill: "both",
          }
        );
      }
      let v = entrada.querySelector(".entrada-v");
      if (v) {
        v.animate(
          [
            { clipPath: "inset(0 100% 0 0)", opacity: 0 },
            { clipPath: "inset(0 0 0 0)", opacity: 0.08 },
          ],
          {
            duration: 950,
            delay: 100,
            easing: "cubic-bezier(0.65, 0, 0.35, 1)",
            fill: "both",
          }
        );
      }
    };

    let entradaChegar = function () {
      if (entradaChegou) return;
      entradaChegou = true;
      entradaLimpar();
      entradaNumero.hidden = true;
      entradaLabel.hidden = true;
      entradaTitulo.hidden = false;
      entradaTitulo.animate(
        [
          { clipPath: "inset(0 100% 0 0)", opacity: 0, transform: "translateY(12px)" },
          { clipPath: "inset(0 0 0 0)", opacity: 1, transform: "none" },
        ],
        { duration: 750, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "both" }
      );
      if (entradaDica) entradaDica.textContent = "Toque para entrar";
      entradaAgendar(entradaAbrir, 1100);
    };

    let entradaContar = function () {
      if (entradaChegou || entradaAbrindo) return;
      if (entradaPasso > 1) {
        entradaPasso -= 1;
        entradaTrocar(entradaPasso);
        entradaAgendar(entradaContar, 700);
      } else {
        entradaChegar();
      }
    };

    entradaPular.addEventListener("click", function (evento) {
      evento.stopPropagation();
      entradaAbrir();
    });

    entrada.addEventListener("click", function (evento) {
      if (entradaAbrindo) return;
      if (evento.target.closest && evento.target.closest("[data-entrada-pular]")) return;
      if (entradaChegou) {
        entradaAbrir();
        return;
      }
      entradaLimpar();
      if (entradaPasso > 1) {
        entradaPasso -= 1;
        entradaTrocar(entradaPasso);
        entradaAgendar(entradaContar, 700);
      } else {
        entradaChegar();
      }
    });

    d.addEventListener("keydown", function (evento) {
      if (evento.key === "Escape" && !entradaAbrindo) entradaAbrir();
    });

    entrada.hidden = false;
    if (entradaPular) entradaPular.focus({ preventScroll: true });
    entradaEntrar();
    entradaAgendar(entradaContar, 700);
  }

  // Entradas discretas (skill motion-design). O .live entra no <head>; aqui
  // só observamos quem está abaixo da dobra. Sem .live, nada fica escondido.
  if (vivo) {
    d.querySelectorAll("[data-revelar-grupo]").forEach(function (grupo) {
      grupo.querySelectorAll("[data-revelar]").forEach(function (el, i) {
        el.style.setProperty("--atraso", (i * 0.07).toFixed(2) + "s");
      });
    });
    let itensRevelar = d.querySelectorAll("[data-revelar]");
    if ("IntersectionObserver" in window) {
      const observador = new IntersectionObserver(
        function (entradas) {
          entradas.forEach(function (entrada) {
            if (!entrada.isIntersecting) return;
            entrada.target.classList.add("revelado");
            observador.unobserve(entrada.target);
          });
        },
        { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
      );
      itensRevelar.forEach(function (el) {
        observador.observe(el);
      });
    } else {
      itensRevelar.forEach(function (el) {
        el.classList.add("revelado");
      });
    }
  }

  // O relógio da barra de status do celular acompanha a hora real. O
  // protótipo dentro do iframe calcula o "início estimado" a partir de agora;
  // um 9:41 fixo brigaria com esse número.
  function atualizarRelogio() {
    let relogio = d.querySelector(".app-status-embed > span:first-child");
    if (!relogio) return;
    let agora = new Date();
    relogio.textContent =
      String(agora.getHours()).padStart(2, "0") +
      ":" +
      String(agora.getMinutes()).padStart(2, "0");
  }
  atualizarRelogio();
  window.setInterval(atualizarRelogio, 30000);
  // Prévia da fila + protótipo embutido.
  // O iframe funciona quando a página é servida (localhost ou Cloudflare).
  // Aberto direto do arquivo, o navegador bloqueia a página dentro dele; a
  // prévia fica no lugar e o link "Tela cheia" abre o protótipo de verdade.
  let iframe = d.querySelector(".prototipo-embed");
  let reserva = d.querySelector("[data-demo-reserva]");
  let legenda = d.querySelector("[data-demo-legenda]");
  if (iframe) iframe.setAttribute("tabindex", "-1");

  // A prévia do arquivo (sem servidor) não roda o iframe. O relógio dela
  // continua descendo para não parecer uma imagem morta.
  let reservaTempo = d.querySelector("[data-reserva-tempo]");
  let reservaLabel = d.querySelector("[data-reserva-label]");
  let reservaInicio = d.querySelector("[data-reserva-inicio]");
  let reservaPessoasEl = d.querySelector("[data-reserva-pessoas]");
  let reservaTag = d.querySelector(".demo-reserva-tag");
  let reservaFolha = d.querySelector("[data-reserva-folha]");
  let reservaConcluir = d.querySelector("[data-reserva-concluir]");
  let reservaOpcoes = d.querySelector("[data-reserva-opcoes]");
  let reservaSegundos = 17 * 60 + 42;
  let reservaPessoasValor = 2;
  let reservaEncerrado = false;
  let reservaTimer = null;

  function atualizarReserva() {
    if (!reservaTempo || !reserva || reserva.hidden || reservaEncerrado) return;
    let segundos = Math.max(0, reservaSegundos);
    let m = Math.floor(segundos / 60);
    let s = segundos % 60;
    reservaTempo.textContent =
      String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
    if (reservaLabel) {
      reservaLabel.textContent =
        segundos === 0 ? "Sua vez chegou!" : "tempo estimado";
    }
    if (reservaInicio) {
      let inicio = new Date(Date.now() + segundos * 1000);
      reservaInicio.textContent =
        String(inicio.getHours()).padStart(2, "0") +
        ":" +
        String(inicio.getMinutes()).padStart(2, "0");
    }
    if (reservaPessoasEl) {
      reservaPessoasEl.textContent = segundos === 0 ? 0 : reservaPessoasValor;
    }
    if (reservaConcluir) reservaConcluir.hidden = segundos !== 0;
    if (segundos > 0) reservaSegundos -= 1;
  }

  if (reservaTempo) {
    atualizarReserva();
    reservaTimer = window.setInterval(atualizarReserva, 1000);
  }

  if (reservaOpcoes && reservaFolha) {
    reservaOpcoes.addEventListener("click", function () {
      reservaFolha.hidden = !reservaFolha.hidden;
    });
    d.querySelectorAll("[data-reserva-acao]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        let acao = botao.getAttribute("data-reserva-acao");
        if (acao === "fechar") {
          reservaFolha.hidden = true;
          return;
        }
        reservaFolha.hidden = true;
        if (acao === "trocar") {
          reservaSegundos = 0;
          reservaPessoasValor = 0;
          atualizarReserva();
        } else if (acao === "final") {
          reservaSegundos = 30 * 60;
          reservaPessoasValor = 6;
          atualizarReserva();
        } else if (acao === "concluir" || acao === "sair") {
          reservaEncerrado = true;
          if (reservaTimer) {
            window.clearInterval(reservaTimer);
            reservaTimer = null;
          }
          if (reservaLabel) {
            reservaLabel.textContent =
              acao === "concluir" ? "Atendimento concluído." : "Você desistiu da vez.";
          }
          if (reservaTag) {
            reservaTag.textContent = acao === "concluir" ? "Concluído" : "Encerrado";
          }
          if (reservaConcluir) reservaConcluir.hidden = true;
          if (reservaPessoasEl) reservaPessoasEl.textContent = 0;
        }
      });
    });
  }

  function iframePronto() {
    try {
      let doc = iframe && iframe.contentDocument;
      return !!(doc && doc.querySelector(".tela-app.ativa"));
    } catch {
      return false;
    }
  }

  function usarPrototipo() {
    if (!iframePronto()) return false;
    if (reserva) reserva.hidden = true;
    if (legenda) legenda.textContent = "Prévia do app. Toque para explorar.";
    iframe.removeAttribute("tabindex");
    if (reservaTimer) {
      window.clearInterval(reservaTimer);
      reservaTimer = null;
    }
    return true;
  }

  if (iframe) {
    iframe.addEventListener("load", usarPrototipo);
    let tentativas = 0;
    const checagem = window.setInterval(function () {
      tentativas += 1;
      if (usarPrototipo() || tentativas >= 20) window.clearInterval(checagem);
    }, 500);
    window.setTimeout(function () {
      if (reserva && !reserva.hidden && legenda) {
        legenda.textContent = "Prévia do app. Abra em tela cheia para interagir.";
      }
    }, 2500);
  }

  // Assistente de dúvidas: respostas fixas do Suporte, sem backend.
  let assistente = d.querySelector("[data-assistente]");
  if (assistente) {
    let SUPORTE = "https://suporte.vupth.com/";
    let TOPICOS = [
      {
        id: "fila",
        rotulo: "Como funciona a espera",
        termos: ["fila", "funciona", "entrar", "espera", "estimativa", "tempo"],
        texto:
          "Escolha a loja e o serviço, veja a estimativa e confirme. A tela mostra quantas pessoas faltam e o início previsto. Quando a vez anda, o número atualiza sozinho.",
      },
      {
        id: "preco",
        rotulo: "É grátis?",
        termos: ["gratis", "preco", "custa", "pagar", "valor", "quanto"],
        texto:
          "Baixar e usar o VUPTH é grátis. Você paga só o serviço na loja, pelo preço que aparece antes de entrar.",
      },
      {
        id: "conta",
        rotulo: "Preciso de conta?",
        termos: ["conta", "cadastro", "cadastrar", "login"],
        texto:
          "Para ver lojas, serviços e preços, não precisa. Para pegar a sua vez, sim: o cadastro é com e-mail e senha e leva menos de um minuto.",
      },
      {
        id: "aviso",
        rotulo: "Como recebo o aviso?",
        termos: ["aviso", "notificacao", "notificar", "quase"],
        texto:
          "Na primeira vez, o app pede para ativar as notificações. Com elas ligadas, chega o aviso quando a sua vez está perto. Pode fechar o app.",
      },
      {
        id: "sair",
        rotulo: "Posso sair ou mudar?",
        termos: ["sair", "mudar", "trocar", "desistir", "cancelar", "multa"],
        texto:
          "Na tela da sua vez, dá para ir para o fim, trocar de lugar ou sair. Se a loja tiver alguma regra, o app mostra o valor e pede confirmação antes.",
      },
      {
        id: "iphone",
        rotulo: "Tem app para iPhone?",
        termos: ["iphone", "ios", "apple"],
        texto:
          "Ainda não tem app para iPhone. Use o VUPTH pelo navegador; o app Android está no Google Play.",
      },
      {
        id: "dados",
        rotulo: "Como apago minha conta?",
        termos: ["apagar", "excluir", "deletar", "dados", "privacidade"],
        texto:
          "No Perfil, no fim da tela, toque em Deletar minha conta. O app pede a senha e avisa que a exclusão não pode ser desfeita.",
      },
      {
        id: "agendar",
        rotulo: "Dá para agendar?",
        termos: ["agendar", "horario", "marcar"],
        texto:
          "Dá para pedir um horário pelo app, mesmo fora do horário de funcionamento. A loja responde quando puder.",
      },
      {
        id: "baixar",
        rotulo: "Como baixar o app",
        termos: ["baixar", "instalar", "download", "android", "google"],
        texto:
          "O app está no Google Play. Use o botão Baixar no Google Play aqui na página ou abra o link.",
        link: { href: PLAY_URL, texto: "Abrir no Google Play" },
      },
      {
        id: "suporte",
        rotulo: "Falar com o Suporte",
        termos: ["suporte", "humano", "atendimento"],
        texto: "O Suporte tem o passo a passo e responde por lá.",
        link: { href: SUPORTE, texto: "Ir para o Suporte" },
      },
    ];
    let QUICK = ["fila", "preco", "conta", "aviso", "iphone", "suporte"];
    let INTRO = "Oi! Sou o assistente do VUPTH. Posso tirar dúvidas sobre a espera, conta, preço e avisos.";
    let FALLBACK =
      "Ainda não entendi. Posso te ajudar com espera, conta, preço, aviso, sair ou iPhone. Se preferir, fale com o Suporte.";

    let asBotoes = assistente.querySelectorAll("[data-assistente-abrir]");
    let asBotao = assistente.querySelector(".assistente-botao");
    let asPainel = assistente.querySelector("[data-assistente-painel]");
    let asTeaser = assistente.querySelector("[data-assistente-teaser]");
    let asDispensar = assistente.querySelector("[data-assistente-dispensar]");
    let asFechar = assistente.querySelector("[data-assistente-fechar]");
    let asMensagens = assistente.querySelector("[data-assistente-mensagens]");
    let asRapidas = assistente.querySelector("[data-assistente-rapidas]");
    let asForm = assistente.querySelector("[data-assistente-form]");
    let asCampo = assistente.querySelector("[data-assistente-campo]");

    let semAcento = function (texto) {
      return texto
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
    };

    let rolarMensagens = function () {
      asMensagens.scrollTop = asMensagens.scrollHeight;
    };

    let asMsg = function (texto, quem, link) {
      let el = d.createElement("div");
      el.className = "assistente-msg " + (quem === "user" ? "assistente-msg-user" : "assistente-msg-bot");
      let p = d.createElement("p");
      p.textContent = texto;
      el.appendChild(p);
      if (link) {
        let a = d.createElement("a");
        a.href = link.href;
        a.textContent = link.texto;
        a.target = "_blank";
        a.rel = "noopener";
        el.appendChild(a);
      }
      asMensagens.appendChild(el);
      rolarMensagens();
    };

    let asDigitando = function () {
      let el = d.createElement("div");
      el.className = "assistente-msg assistente-msg-bot assistente-digitando";
      el.innerHTML = "<span></span><span></span><span></span>";
      asMensagens.appendChild(el);
      rolarMensagens();
      return el;
    };

    let PRIORIDADE = { sair: 3, dados: 2, suporte: 2 };
    let acharTopico = function (texto) {
      let limpo = semAcento(texto);
      let melhor = null;
      let melhorPontos = 0;
      TOPICOS.forEach(function (topico) {
        let pontos = 0;
        topico.termos.forEach(function (termo) {
          let alvo = semAcento(termo);
          if (limpo.indexOf(alvo) !== -1) pontos += alvo.length;
        });
        if (!pontos) return;
        pontos += (PRIORIDADE[topico.id] || 0) * 10;
        if (pontos > melhorPontos) {
          melhorPontos = pontos;
          melhor = topico;
        }
      });
      return melhor;
    };

    let responder = function (topico, rotulo) {
      if (topico) asMsg(rotulo || topico.rotulo, "user");
      let bolha = asDigitando();
      window.setTimeout(function () {
        bolha.remove();
        if (topico) {
          asMsg(topico.texto, "bot", topico.link);
        } else {
          asMsg(FALLBACK, "bot", { href: SUPORTE, texto: "Falar com o Suporte" });
        }
      }, 420);
    };

    let renderRapidas = function () {
      asRapidas.innerHTML = "";
      QUICK.forEach(function (id) {
        let topico = null;
        for (let i = 0; i < TOPICOS.length; i += 1) {
          if (TOPICOS[i].id === id) topico = TOPICOS[i];
        }
        if (!topico) return;
        let b = d.createElement("button");
        b.type = "button";
        b.textContent = topico.rotulo;
        b.addEventListener("click", function () {
          responder(topico);
        });
        asRapidas.appendChild(b);
      });
    };

    let abrirAssistente = function () {
      if (!asPainel.hidden) return;
      asTeaser.hidden = true;
      asPainel.hidden = false;
      assistente.classList.add("aberto");
      asBotoes.forEach(function (b) {
        b.setAttribute("aria-expanded", "true");
      });
      if (!asMensagens.children.length) {
        asMsg(INTRO, "bot");
        renderRapidas();
      }
      if (asCampo) asCampo.focus({ preventScroll: true });
      rolarMensagens();
    };

    let fecharAssistente = function () {
      if (asPainel.hidden) return;
      asPainel.hidden = true;
      assistente.classList.remove("aberto");
      asBotoes.forEach(function (b) {
        b.setAttribute("aria-expanded", "false");
      });
      if (asBotao) asBotao.focus({ preventScroll: true });
    };

    let mostrarTeaser = function () {
      if (!asPainel.hidden || !asTeaser.hidden) return;
      try {
        if (sessionStorage.getItem("vupth-chat-teaser") === "1") return;
        sessionStorage.setItem("vupth-chat-teaser", "1");
      } catch {
        /* sessão indisponível */
      }
      asTeaser.hidden = false;
    };

    asBotoes.forEach(function (b) {
      b.addEventListener("click", abrirAssistente);
    });
    if (asFechar) asFechar.addEventListener("click", fecharAssistente);
    if (asDispensar) {
      asDispensar.addEventListener("click", function () {
        asTeaser.hidden = true;
      });
    }
    d.addEventListener("keydown", function (evento) {
      if (evento.key === "Escape" && !asPainel.hidden) fecharAssistente();
    });
    if (asForm) {
      asForm.addEventListener("submit", function (evento) {
        evento.preventDefault();
        let texto = asCampo.value.trim();
        if (!texto) return;
        asCampo.value = "";
        asMsg(texto, "user");
        responder(acharTopico(texto));
      });
    }

    d.documentElement.classList.add("com-assistente");
    window.setTimeout(mostrarTeaser, 25000);
    let chamadaFinal = d.querySelector(".chamada");
    if (chamadaFinal && "IntersectionObserver" in window) {
      const obsAssistente = new IntersectionObserver(
        function (entradas) {
          entradas.forEach(function (entrada) {
            if (!entrada.isIntersecting) return;
            mostrarTeaser();
            obsAssistente.disconnect();
          });
        },
        { threshold: 0.35 }
      );
      obsAssistente.observe(chamadaFinal);
    }
  }
})();
