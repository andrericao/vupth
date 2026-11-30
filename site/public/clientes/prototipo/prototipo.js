// Protótipo navegável do VUPTH. Sem biblioteca e sem rede: tudo roda no
// navegador, com dados de exemplo. O objetivo é mostrar o fluxo de quem entra
// na fila, não reproduzir as regras do backend.

(function () {
  "use strict";

  let $ = function (seletor, raiz) {
    return (raiz || document).querySelector(seletor);
  };
  let $$ = function (seletor, raiz) {
    return Array.prototype.slice.call((raiz || document).querySelectorAll(seletor));
  };

  let TELAS = ["inicio", "loja", "servicos", "fila", "atendimentos", "perfil"];
  let NOMES = {
    inicio: "Início",
    loja: "Barbearia",
    servicos: "Serviços",
    fila: "Sua vez",
    atendimentos: "Atendimentos",
    perfil: "Perfil",
  };

  let LOJAS = {
    ricardo: {
      nome: "Barbearia do Ricardo",
      iniciais: "BR",
      nota: "4,8",
      avaliacoes: "128",
      tipo: "Barbearia",
      distancia: "1,2 km",
      endereco: "Rua das Palmeiras, 42 · Centro",
      horario: "Aberto até 19:00",
      profissional: "Ricardo Almeida",
      profissionalIniciais: "RA",
      fila: "2 pessoas na frente · ~12 min",
      fechada: false,
    },
    studio: {
      nome: "Studio Beleza Total",
      iniciais: "SB",
      nota: "4,6",
      avaliacoes: "94",
      tipo: "Salão",
      distancia: "2,0 km",
      endereco: "Av. Central, 310 · Jardim",
      horario: "Aberto até 18:00",
      profissional: "Bianca Souza",
      profissionalIniciais: "BS",
      fila: "Sem espera · atende agora",
      fechada: false,
    },
    vila: {
      nome: "Barbearia Vila",
      iniciais: "BV",
      nota: "4,9",
      avaliacoes: "76",
      tipo: "Barbearia",
      distancia: "2,8 km",
      endereco: "Rua do Mercado, 8 · Vila",
      horario: "Abre amanhã às 9h",
      profissional: "Vitor Lima",
      profissionalIniciais: "VL",
      fila: "Abre amanhã às 9h",
      fechada: true,
    },
    unhas: {
      nome: "Studio Unhas",
      iniciais: "SU",
      nota: "4,7",
      avaliacoes: "51",
      tipo: "Unhas",
      distancia: "3,4 km",
      endereco: "Rua das Flores, 120 · Centro",
      horario: "Aberto até 20:00",
      profissional: "Camila Reis",
      profissionalIniciais: "CR",
      fila: "4 pessoas na frente · ~40 min",
      fechada: false,
    },
    cilios: {
      nome: "Studio Cílios",
      iniciais: "SC",
      nota: "4,8",
      avaliacoes: "39",
      tipo: "Sobrancelha",
      distancia: "4,1 km",
      endereco: "Alameda Sul, 55 · Sul",
      horario: "Aberto até 19:30",
      profissional: "Sofia Alves",
      profissionalIniciais: "SA",
      fila: "Sem espera · atende agora",
      fechada: false,
    },
  };

  let TEMPO_INICIAL = 17 * 60 + 42;

  let estado = {
    inQueue: false,
    loja: "ricardo",
    segundos: TEMPO_INICIAL,
    pessoasNaFrente: 2,
    duracao: 50,
    total: 80,
    passou: 0,
    selecionados: [],
    historico: [],
    categoria: "Tudo",
    busca: "",
    verTodos: false,
  };

  let timer = null;

  function lojaAtual() {
    return LOJAS[estado.loja] || LOJAS.ricardo;
  }

  function atualizarLoja() {
    let loja = lojaAtual();
    let set = function (seletor, texto) {
      let el = $(seletor);
      if (el) el.textContent = texto;
    };
    set("#loja-iniciais", loja.iniciais);
    set("#titulo-loja", loja.nome);
    set("#loja-nota", loja.nota);
    set("#loja-avaliacoes", loja.avaliacoes);
    set("#loja-tipo", loja.tipo);
    set("#loja-distancia", loja.distancia);
    set("#loja-endereco", loja.endereco);
    set("#loja-horario", loja.horario);
    set("#loja-profissional-avatar", loja.profissionalIniciais);
    set("#loja-profissional-nome", loja.profissional);
    set("#loja-profissional-meta", loja.fila);
    set("#servicos-profissional", loja.profissional);
    set("#servicos-loja", loja.nome);
    let status = $("#loja-status");
    if (status) {
      status.classList.toggle("fechada", loja.fechada);
      status.innerHTML =
        '<i aria-hidden="true"></i> ' + (loja.fechada ? "Fechada" : "Aberta agora");
    }
    let cta = $("#loja-cta");
    if (cta) cta.textContent = loja.fechada ? "Pedir horário" : "Pegar a minha vez";
    $$("[data-loja-opcoes]").forEach(function (el) {
      el.textContent = loja.nome;
    });
    $$("[data-profissional-opcoes]").forEach(function (el) {
      el.textContent = loja.profissional;
    });
  }
  let camadaAberta = null;
  let focoSalvo = null;
  let toastTimer = null;

  /* ---------- utilidades ---------- */

  function reais(valor) {
    return "R$ " + valor.toFixed(2).replace(".", ",");
  }

  function duracaoTexto(minutos) {
    if (minutos < 60) return minutos + " min";
    let horas = Math.floor(minutos / 60);
    let resto = minutos % 60;
    return resto ? horas + " h " + resto + " min" : horas + " h";
  }

  function relogio(segundos) {
    let h = Math.floor(segundos / 3600);
    let m = Math.floor((segundos % 3600) / 60);
    let s = segundos % 60;
    let mm = String(m).padStart(2, "0");
    let ss = String(s).padStart(2, "0");
    return h > 0 ? h + ":" + mm + ":" + ss : mm + ":" + ss;
  }

  function semAcento(texto) {
    return texto
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function anunciar(texto) {
    let el = $("#anuncio");
    if (el) el.textContent = texto;
  }

  function toast(texto) {
    let el = $("#toast");
    if (!el) return;
    el.textContent = texto;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.hidden = true;
    }, 2800);
  }

  /* ---------- navegação ---------- */

  function idDoEndereco() {
    let id = (location.hash || "").replace(/^#/, "");
    return TELAS.indexOf(id) !== -1 ? id : "inicio";
  }

  function irPara(id) {
    if (TELAS.indexOf(id) === -1) id = "inicio";
    if (location.hash === "#" + id) {
      mostrar(id);
    } else {
      location.hash = id;
    }
  }

  function fecharCamadas(restaurarFoco) {
    let estavaAberta = camadaAberta;
    $$(".folha, .dialogo").forEach(function (el) {
      el.hidden = true;
    });
    let veu = $("#veu");
    if (veu) veu.hidden = true;
    camadaAberta = null;
    document.removeEventListener("keydown", tecladoDaCamada);
    if (restaurarFoco !== false && focoSalvo && document.contains(focoSalvo)) {
      focoSalvo.focus();
    }
    if (restaurarFoco !== false) focoSalvo = null;
    return estavaAberta;
  }

  function abrirCamada(id) {
    let el = document.getElementById(id);
    if (!el) return;
    if (!camadaAberta && !focoSalvo) focoSalvo = document.activeElement;
    fecharCamadas(false);
    camadaAberta = el;
    el.hidden = false;
    let veu = $("#veu");
    if (veu) veu.hidden = false;
    let alvo = el.hasAttribute("tabindex") ? el : el.querySelector("button:not([disabled]), [href]");
    if (alvo) {
      window.setTimeout(function () {
        alvo.focus();
      }, 0);
    }
    document.addEventListener("keydown", tecladoDaCamada);
  }

  function tecladoDaCamada(evento) {
    if (!camadaAberta) return;
    if (evento.key === "Escape") {
      evento.preventDefault();
      fecharCamadas();
      return;
    }
    if (evento.key !== "Tab") return;
    let focaveis = $$(
      "button:not([disabled]), [href], input:not([disabled])",
      camadaAberta
    );
    if (!focaveis.length) return;
    let primeiro = focaveis[0];
    let ultimo = focaveis[focaveis.length - 1];
    if (document.activeElement === camadaAberta) {
      if (evento.shiftKey) {
        evento.preventDefault();
        ultimo.focus();
      }
      return;
    }
    if (evento.shiftKey && document.activeElement === primeiro) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primeiro.focus();
    }
  }

  function prepararFilaDeExemplo() {
    if (estado.inQueue) return;
    estado.inQueue = true;
    estado.loja = "ricardo";
    estado.segundos = TEMPO_INICIAL;
    estado.pessoasNaFrente = 2;
    estado.duracao = 50;
    estado.total = 80;
    estado.passou = 0;
    atualizarLoja();
    iniciarTimer();
  }

  function mostrar(id) {
    if (TELAS.indexOf(id) === -1) id = "inicio";
    if (id === "fila" && !estado.inQueue) prepararFilaDeExemplo();

    $$("[data-tela]").forEach(function (tela) {
      tela.classList.toggle("ativa", tela.getAttribute("data-tela") === id);
    });

    $$(".aba").forEach(function (aba) {
      let ativa = aba.getAttribute("data-aba") === id;
      aba.classList.toggle("ativa", ativa);
      if (ativa) aba.setAttribute("aria-current", "page");
      else aba.removeAttribute("aria-current");
    });

    let tela = $('[data-tela="' + id + '"]');
    if (tela) {
      let rolagem = $(".conteudo, .fila-conteudo", tela);
      if (rolagem) rolagem.scrollTop = 0;
      let titulo = $("h2", tela);
      if (titulo) {
        window.setTimeout(function () {
          titulo.focus({ preventScroll: true });
        }, 0);
      }
    }

    if (id === "inicio") renderHome();
    if (id === "loja") atualizarLoja();
    if (id === "atendimentos") renderAtendimentos();
    if (id === "fila") renderFila();
    if (id === "servicos") {
      atualizarLoja();
      renderResumo();
    }
    if (estado.inQueue && !timer) iniciarTimer();
    atualizarControlesDemo();

    anunciar("Tela: " + (NOMES[id] || id));
  }

  window.addEventListener("hashchange", function () {
    mostrar(idDoEndereco());
  });

  /* ---------- serviço e fila ---------- */

  function renderResumo() {
    let quantidade = estado.selecionados.length;
    let total = 0;
    let duracao = 0;
    estado.selecionados.forEach(function (servico) {
      total += servico.preco;
      duracao += servico.duracao;
    });
    if (quantidade > 0) {
      estado.total = total;
      estado.duracao = duracao;
    }

    let resumo = $("#resumo");
    if (resumo) resumo.hidden = quantidade === 0;

    $$("[data-resumo-duracao]").forEach(function (el) {
      el.textContent = duracaoTexto(duracao || estado.duracao);
    });
    $$("[data-resumo-total]").forEach(function (el) {
      el.textContent = reais(total || estado.total);
    });
    let esperaSegundos = estado.inQueue ? estado.segundos : TEMPO_INICIAL;
    let inicio = new Date(Date.now() + esperaSegundos * 1000);
    $$("[data-resumo-inicio]").forEach(function (el) {
      el.textContent =
        String(inicio.getHours()).padStart(2, "0") +
        ":" +
        String(inicio.getMinutes()).padStart(2, "0");
    });
    $$("[data-fila-duracao]").forEach(function (el) {
      el.textContent = duracaoTexto(duracao || estado.duracao);
    });

    let botao = $("#entrar-fila");
    if (botao) {
      botao.disabled = quantidade === 0;
      botao.textContent = quantidade === 0 ? "Escolha um serviço" : "Pegar a minha vez";
    }
  }

  function renderHome() {
    let loja = lojaAtual();
    let card = $("#fila-ativa");
    if (card) card.hidden = !estado.inQueue;
    if (estado.inQueue) {
      let numero = $("[data-fila-ativa-numero]");
      let sub = $("[data-fila-ativa-sub]");
      if (numero) {
        if (estado.segundos === 0) numero.textContent = "Sua vez!";
        else if (estado.pessoasNaFrente === 1) numero.textContent = "Falta 1";
        else numero.textContent = "Faltam " + estado.pessoasNaFrente;
      }
      if (sub) {
        sub.textContent =
          estado.segundos === 0
            ? loja.nome
            : "~" + Math.ceil(estado.segundos / 60) + " min · " + loja.nome;
      }
    }
    atualizarControlesDemo();
  }

  function renderFila() {
    if (!estado.inQueue) {
      atualizarControlesDemo();
      return;
    }
    let loja = lojaAtual();
    let nome = $("#titulo-fila");
    if (nome) nome.textContent = loja.profissional;
    let nomeLoja = $("#fila-loja");
    if (nomeLoja) nomeLoja.textContent = loja.nome;
    $$("[data-fila-duracao]").forEach(function (el) {
      el.textContent = duracaoTexto(estado.duracao);
    });
    atualizarTimer();
    renderHome();
    renderAtendimentos();
    atualizarControlesDemo();
  }

  function renderAtendimentos() {
    let vazio = $("#atendimentos-vazio");
    let ativo = $("#atendimentos-ativo");
    let historico = $("#atendimentos-historico");
    let temHistorico = estado.historico.length > 0;
    if (vazio) vazio.hidden = estado.inQueue || temHistorico;
    if (ativo) ativo.hidden = !estado.inQueue;
    if (historico) historico.hidden = !temHistorico;

    if (estado.inQueue) {
      let loja = lojaAtual();
      $$("[data-fila-duracao]").forEach(function (el) {
        el.textContent = duracaoTexto(estado.duracao);
      });
      $$("[data-atendimento-profissional]").forEach(function (el) {
        el.textContent = loja.profissional;
      });
      $$("[data-atendimento-loja]").forEach(function (el) {
        el.textContent = loja.nome;
      });
      let tempo = $("#atendimento-tempo");
      if (tempo) tempo.textContent = relogio(estado.segundos);
    }
    renderHistorico();
  }

  function atualizarTimer() {
    let segundos = Math.max(0, estado.segundos);
    let tempo = $("#tempo-fila");
    if (tempo) tempo.textContent = relogio(segundos);
    let label = $("#tempo-label");
    if (label) {
      label.textContent =
        segundos === 0 ? "Sua vez chegou!" : "tempo estimado";
    }
    let pessoas = $("#fila-pessoas");
    if (pessoas) pessoas.textContent = segundos === 0 ? 0 : estado.pessoasNaFrente;
    let inicio = new Date(Date.now() + segundos * 1000);
    let estimado = $("#inicio-estimado");
    if (estimado) {
      estimado.textContent =
        String(inicio.getHours()).padStart(2, "0") +
        ":" +
        String(inicio.getMinutes()).padStart(2, "0");
    }
    let valor = $("#valor-fila");
    if (valor) valor.textContent = reais(estado.total);

    let progresso = $("#fila-progresso");
    if (progresso) {
      progresso.hidden = estado.passou <= 0;
      if (!progresso.hidden) {
        progresso.textContent =
          estado.passou === 1
            ? "Você já passou 1 pessoa"
            : "Você já passou " + estado.passou + " pessoas";
      }
    }

    let atendimento = $("#atendimento-tempo");
    if (atendimento) atendimento.textContent = relogio(segundos);
    let concluir = $("#concluir-fila");
    if (concluir) concluir.hidden = !(estado.inQueue && segundos === 0);

    let homeNumero = $("[data-fila-ativa-numero]");
    if (homeNumero && estado.inQueue) {
      if (segundos === 0) homeNumero.textContent = "Sua vez!";
      else if (estado.pessoasNaFrente === 1) homeNumero.textContent = "Falta 1";
      else homeNumero.textContent = "Faltam " + estado.pessoasNaFrente;
    }
    let homeSub = $("[data-fila-ativa-sub]");
    if (homeSub && estado.inQueue) {
      homeSub.textContent =
        segundos === 0
          ? lojaAtual().nome
          : "~" + Math.ceil(segundos / 60) + " min · " + lojaAtual().nome;
    }
  }

  function iniciarTimer() {
    pararTimer();
    atualizarTimer();
    timer = window.setInterval(function () {
      if (!estado.inQueue) return;
      if (estado.segundos > 0) {
        estado.segundos -= 1;
        if (estado.segundos === 0) estado.pessoasNaFrente = 0;
        atualizarTimer();
      }
    }, 1000);
  }

  function pararTimer() {
    if (timer) window.clearInterval(timer);
    timer = null;
  }

  function renderHistorico() {
    let lista = $("#historico-lista");
    if (!lista) return;
    lista.innerHTML = "";
    estado.historico.forEach(function (item) {
      let card = document.createElement("div");
      card.className = "card-historico";
      card.innerHTML =
        '<div class="card-atendimento-topo"><span class="selo-concluido"><i aria-hidden="true"></i> Concluído</span><span class="quando">' +
        item.quando +
        '</span></div><b></b><small></small><div class="card-historico-rodape"><span></span><button type="button" class="botao-repetir">Repetir</button></div>';
      card.querySelector("b").textContent = item.profissional;
      card.querySelector("small").textContent =
        item.loja + " · " + duracaoTexto(item.duracao);
      card.querySelector(".card-historico-rodape span").textContent = reais(
        item.total
      );
      card.querySelector(".botao-repetir").addEventListener("click", function () {
        repetirAtendimento(item.id);
      });
      lista.appendChild(card);
    });
  }

  function atualizarControlesDemo() {
    $$("[data-demo-avancar]").forEach(function (botao) {
      botao.disabled = !estado.inQueue || estado.segundos <= 0;
    });
    let nota = $("[data-demo-nota]");
    if (nota) {
      nota.textContent = !estado.inQueue
        ? "Pegue a sua vez para liberar o avanço."
        : estado.segundos === 0
        ? "Sua vez chegou. Abra Opções para concluir."
        : "Um toque leva a espera a 00:00.";
    }
  }

  function atualizarHora() {
    let status = $(".status-proto > span:first-child");
    if (!status) return;
    let agora = new Date();
    status.textContent =
      String(agora.getHours()).padStart(2, "0") +
      ":" +
      String(agora.getMinutes()).padStart(2, "0");
  }

  function textoDaMulta() {
    let texto = $("#texto-sair");
    if (!texto) return;
    let segundos = estado.segundos;
    if (segundos >= 3600) {
      texto.innerHTML =
        "Sair agora é de graça. Você ainda tem mais de 1 hora até a sua vez.";
      return;
    }
    let valor = segundos > 1800 ? "3,00" : "5,00";
    texto.innerHTML =
      "Sair agora gera uma multa de <b>R$ " +
      valor +
      "</b>, cobrada no seu próximo atendimento.";
  }

  /* ---------- início: busca e filtros ---------- */

  function filtrarLojas() {
    let busca = semAcento(estado.busca.trim());
    let visiveis = 0;
    $$(".card-loja").forEach(function (card) {
      let nome = semAcento(card.getAttribute("data-nome") || "");
      let tipo = card.getAttribute("data-tipo") || "";
      let extra = card.getAttribute("data-extra") === "1";
      let combina =
        busca === "" ||
        nome.indexOf(busca) !== -1 ||
        semAcento(tipo).indexOf(busca) !== -1;
      let combinaCategoria =
        estado.categoria === "Tudo" || tipo === estado.categoria;
      let mostrar =
        combina &&
        combinaCategoria &&
        (estado.verTodos ||
          !extra ||
          busca.length > 0 ||
          estado.categoria !== "Tudo");
      card.hidden = !mostrar;
      if (mostrar) visiveis++;
    });
    let vazio = $("#busca-vazia");
    if (vazio) vazio.hidden = visiveis > 0;
  }

  function atualizarFiltroUI() {
    $$("[data-categoria]").forEach(function (botao) {
      let ativo = botao.getAttribute("data-categoria") === estado.categoria;
      botao.classList.toggle("ativo", ativo);
      botao.setAttribute("aria-pressed", String(ativo));
    });
  }

  function selecionarServicos(nomes) {
    $$(".servico").forEach(function (servico) {
      let selecionado = nomes.indexOf(servico.getAttribute("data-servico")) !== -1;
      servico.setAttribute("aria-pressed", String(selecionado));
      servico.classList.toggle("selecionado", selecionado);
    });
    estado.selecionados = $$(".servico.selecionado").map(function (el) {
      return {
        nome: el.getAttribute("data-servico"),
        preco: Number(el.getAttribute("data-preco")),
        duracao: Number(el.getAttribute("data-duracao")),
      };
    });
    renderResumo();
  }

  /* ---------- eventos ---------- */

  function ligarEventos() {
    $$("[data-ir]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        irPara(botao.getAttribute("data-ir"));
      });
    });

    $$("[data-abrir]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        let id = botao.getAttribute("data-abrir");
        if (id === "dialogo-sair") textoDaMulta();
        abrirCamada(id);
      });
    });

    $$("[data-fechar]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        fecharCamadas();
      });
    });

    let veu = $("#veu");
    if (veu) {
      veu.addEventListener("click", function () {
        fecharCamadas();
      });
    }

    $$("#abrir-sair, #sair-da-fila").forEach(function (botao) {
      botao.addEventListener("click", function () {
        fecharCamadas(false);
        textoDaMulta();
        abrirCamada("dialogo-sair");
      });
    });

    let confirmarSair = $("#confirmar-sair");
    if (confirmarSair) {
      confirmarSair.addEventListener("click", function () {
        pararTimer();
        estado.inQueue = false;
        fecharCamadas(false);
        focoSalvo = null;
        renderHome();
        renderAtendimentos();
        irPara("inicio");
        toast("Você desistiu da vez.");
      });
    }

    let concluir = $("#concluir-fila");
    if (concluir) {
      concluir.addEventListener("click", function () {
        fecharCamadas(false);
        concluirAtendimento();
      });
    }

    let irFinal = $("#ir-para-final");
    if (irFinal) {
      irFinal.addEventListener("click", irParaFinal);
    }

    $$("[data-posicao]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        mudarPosicao(Number(botao.getAttribute("data-posicao")));
      });
    });

    $$("[data-demo-avancar]").forEach(function (botao) {
      botao.addEventListener("click", avancarFila);
    });
    $$("[data-demo-reiniciar]").forEach(function (botao) {
      botao.addEventListener("click", reiniciarDemo);
    });

    $$("[data-categoria]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        estado.categoria = botao.getAttribute("data-categoria");
        atualizarFiltroUI();
        fecharCamadas(false);
        filtrarLojas();
        toast(
          estado.categoria === "Tudo"
            ? "Mostrando todos os lugares."
            : "Filtrando por " + estado.categoria + "."
        );
      });
    });

    let lojaCta = $("#loja-cta");
    if (lojaCta) {
      lojaCta.addEventListener("click", function () {
        if (lojaAtual().fechada) {
          toast("Pedido de horário enviado. A loja responde quando abrir.");
          return;
        }
        irPara("servicos");
      });
    }

    let compartilhar = $("#compartilhar-loja");
    if (compartilhar) {
      compartilhar.addEventListener("click", function () {
        let loja = lojaAtual();
        let dados = {
          title: loja.nome,
          text: "Conheça " + loja.nome + " no VUPTH",
          url: location.href,
        };
        if (navigator.share) {
          navigator.share(dados).catch(function () {});
        } else if (navigator.clipboard) {
          navigator.clipboard.writeText(location.href).then(
            function () {
              toast("Link copiado.");
            },
            function () {
              toast("Link do protótipo: " + location.href);
            }
          );
        } else {
          toast("Link do protótipo: " + location.href);
        }
      });
    }

    let confirmarConta = $("#confirmar-conta");
    if (confirmarConta) {
      confirmarConta.addEventListener("click", function () {
        reiniciarDemo();
        toast("Sessão encerrada. Você pode testar de novo.");
      });
    }

    $$("[data-demo]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        toast(botao.getAttribute("data-demo") + ": esta parte não está no protótipo.");
        if (botao.closest(".folha")) fecharCamadas();
      });
    });

    $$(".servico").forEach(function (servico) {
      servico.addEventListener("click", function () {
        let selecionado = servico.getAttribute("aria-pressed") === "true";
        servico.setAttribute("aria-pressed", String(!selecionado));
        servico.classList.toggle("selecionado", !selecionado);
        estado.selecionados = $$(".servico.selecionado").map(function (el) {
          return {
            nome: el.getAttribute("data-servico"),
            preco: Number(el.getAttribute("data-preco")),
            duracao: Number(el.getAttribute("data-duracao")),
          };
        });
        renderResumo();
      });
    });

    let entrar = $("#entrar-fila");
    if (entrar) {
      entrar.addEventListener("click", function () {
        if (!estado.selecionados.length) return;
        prepararFilaParaEntrada();
        irPara("fila");
        toast("A sua vez está guardada.");
      });
    }

    let busca = $("#busca");
    if (busca) {
      busca.addEventListener("input", function () {
        estado.busca = busca.value;
        filtrarLojas();
      });
    }

    let verTodos = $("#ver-todos");
    if (verTodos) {
      verTodos.addEventListener("click", function () {
        estado.verTodos = !estado.verTodos;
        verTodos.textContent = estado.verTodos ? "Ver menos" : "Ver todos";
        verTodos.setAttribute("aria-expanded", String(estado.verTodos));
        filtrarLojas();
      });
    }

    let repetir = $("[data-repetir]");
    if (repetir) {
      repetir.addEventListener("click", function () {
        estado.loja = "ricardo";
        atualizarLoja();
        selecionarServicos(["Corte", "Barba"]);
        irPara("servicos");
      });
    }

    $$(".card-loja").forEach(function (card) {
      card.addEventListener("click", function () {
        let chave = card.getAttribute("data-loja");
        if (!LOJAS[chave]) return;
        if (estado.loja !== chave) {
          estado.selecionados = [];
          $$(".servico").forEach(function (servico) {
            servico.setAttribute("aria-pressed", "false");
            servico.classList.remove("selecionado");
          });
          renderResumo();
        }
        estado.loja = chave;
        atualizarLoja();
        irPara("loja");
      });
    });


    $$("a.aba").forEach(function (aba) {
      aba.addEventListener("click", function (evento) {
        let id = aba.getAttribute("data-aba");
        if (location.hash === "#" + id) {
          evento.preventDefault();
          mostrar(id);
        }
      });
    });

    // No iPhone não há APK para instalar. O protótipo não repete o convite.
    let iOS =
      /iPhone|iPad|iPod/i.test(navigator.userAgent || "") ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (iOS) {
      $$("[data-baixar]").forEach(function (link) {
        link.hidden = true;
      });
    }
  }

  function prepararFilaParaEntrada() {
    estado.inQueue = true;
    estado.segundos = TEMPO_INICIAL;
    estado.pessoasNaFrente = 2;
    estado.passou = 0;
    iniciarTimer();
    renderFila();
    renderHome();
    renderAtendimentos();
  }

  function avancarFila() {
    if (!estado.inQueue) {
      toast("Pegue a sua vez para testar o avanço.");
      return;
    }
    if (estado.segundos <= 0) {
      toast("Sua vez já chegou. Abra Opções para concluir.");
      return;
    }
    estado.segundos = 0;
    estado.pessoasNaFrente = 0;
    estado.passou += 1;
    atualizarTimer();
    renderHome();
    renderAtendimentos();
    toast("Sua vez chegou!");
  }

  function mudarPosicao(posicao) {
    estado.pessoasNaFrente = Math.max(0, posicao - 1);
    estado.segundos = estado.pessoasNaFrente * 6 * 60;
    estado.passou = 0;
    fecharCamadas(false);
    atualizarTimer();
    renderHome();
    renderAtendimentos();
    toast(
      posicao === 1
        ? "Sua vez chegou. Abra Opções para concluir."
        : "Agora você é o " + posicao + "º a ser atendido."
    );
  }

  function irParaFinal() {
    estado.pessoasNaFrente = 6;
    estado.segundos = 36 * 60;
    estado.passou = 0;
    fecharCamadas(false);
    atualizarTimer();
    renderHome();
    renderAtendimentos();
    toast("Você foi para o final.");
  }

  function concluirAtendimento() {
    if (!estado.inQueue) return;
    let loja = lojaAtual();
    estado.historico.unshift({
      id: "h" + Date.now(),
      lojaChave: estado.loja,
      loja: loja.nome,
      profissional: loja.profissional,
      quando: "hoje",
      total: estado.total,
      duracao: estado.duracao,
      servicos: estado.selecionados.slice(),
    });
    pararTimer();
    estado.inQueue = false;
    estado.segundos = 0;
    estado.pessoasNaFrente = 0;
    estado.passou = 0;
    estado.selecionados = [];
    $$(".servico").forEach(function (servico) {
      servico.setAttribute("aria-pressed", "false");
      servico.classList.remove("selecionado");
    });
    renderResumo();
    renderHome();
    renderAtendimentos();
    irPara("atendimentos");
    toast("Atendimento concluído. Obrigado!");
  }

  function repetirAtendimento(id) {
    let item = null;
    estado.historico.forEach(function (h) {
      if (h.id === id) item = h;
    });
    if (!item) return;
    estado.loja = item.lojaChave;
    atualizarLoja();
    selecionarServicos(
      item.servicos.map(function (servico) {
        return servico.nome;
      })
    );
    irPara("servicos");
  }

  function reiniciarDemo() {
    fecharCamadas(false);
    focoSalvo = null;
    pararTimer();
    estado.inQueue = false;
    estado.loja = "ricardo";
    estado.segundos = TEMPO_INICIAL;
    estado.pessoasNaFrente = 2;
    estado.duracao = 50;
    estado.total = 80;
    estado.passou = 0;
    estado.selecionados = [];
    estado.historico = [];
    estado.categoria = "Tudo";
    estado.busca = "";
    estado.verTodos = false;
    let busca = $("#busca");
    if (busca) busca.value = "";
    let verTodos = $("#ver-todos");
    if (verTodos) {
      verTodos.textContent = "Ver todos";
      verTodos.setAttribute("aria-expanded", "false");
    }
    $$(".servico").forEach(function (servico) {
      servico.setAttribute("aria-pressed", "false");
      servico.classList.remove("selecionado");
    });
    atualizarLoja();
    atualizarFiltroUI();
    renderResumo();
    renderHome();
    renderAtendimentos();
    filtrarLojas();
    irPara("inicio");
    toast("Demo reiniciada. Você está no Início.");
  }

  /* ---------- início ---------- */

  // Endereço direto para #fila mostra a tela com o exemplo, sem exigir que a
  // pessoa refaça o caminho inteiro.
  if (!location.hash) {
    try {
      history.replaceState(null, "", "#inicio");
    } catch {
      // about:srcdoc (protótipo embutido) não aceita replaceState.
      // O hash inicial fica a cargo de quem embute.
    }
  }
  if (idDoEndereco() === "fila" && !estado.inQueue) {
    prepararFilaDeExemplo();
  }

  ligarEventos();
  atualizarLoja();
  atualizarFiltroUI();
  atualizarHora();
  window.setInterval(atualizarHora, 30000);
  mostrar(idDoEndereco());
})();
