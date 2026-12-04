/* Nossos diferenciais: carrossel da equipe (mesmo efeito das categorias da Home) e sanfonas. */
(function () {
  /* ---------- Carrossel da equipe ---------- */
  var el = document.querySelector('.dif-equipe__swiper');
  if (el && typeof Swiper !== 'undefined') {
    // o carrossel em loop precisa de mais slides do que os 3 do HTML: repete a lista
    var lista = el.querySelector('.swiper-wrapper');
    var originais = Array.prototype.slice.call(lista.children);
    originais.forEach(function (slide) { lista.appendChild(slide.cloneNode(true)); });

    var equipe = new Swiper(el, {
      modules: [window.efeitoCarrossel],
      effect: 'carousel',
      carouselEffect: { opacityStep: 0.33, scaleStep: 0.2, sideSlides: 2, backGap: 0, visibleSides: 1, passoCelular: 78, opacityStepCelular: 0.5, larguraCelular: 900, passoDesktop: 62 },
      grabCursor: true,
      loop: true,
      observer: true,
      observeParents: true,
      slidesPerView: 'auto',
      spaceBetween: 0,
      centeredSlides: true,
      slideToClickedSlide: true,
      autoplay: { delay: 5000, disableOnInteraction: false, pauseOnMouseEnter: true }
    });

    var ligar = function (seta, acao) {
      if (!seta) return;
      seta.addEventListener('click', function () { equipe[acao](); });
      seta.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); equipe[acao](); }
      });
    };
    ligar(document.querySelector('.dif-equipe__seta.is-anterior'), 'slidePrev');
    ligar(document.querySelector('.dif-equipe__seta.is-proxima'), 'slideNext');
  }

  /* ---------- Sanfonas ---------- */
  var reduz = window.matchMedia("(prefers-reduced-motion: reduce)");
  document.querySelectorAll('.dif-sanfona').forEach(function (sanfona) {
    var cabecalho = sanfona.querySelector('.dif-sanfona__cabecalho');
    var conteudo = sanfona.querySelector('.dif-sanfona__conteudo');

    function alternar() {
      var aberta = sanfona.classList.toggle('is-aberta');
      cabecalho.setAttribute('aria-expanded', String(aberta));
      if (reduz.matches) { conteudo.hidden = !aberta; conteudo.style.height = ""; return; }
      if (aberta) {
        conteudo.hidden = false;
        conteudo.style.height = "0px"; conteudo.style.opacity = "0";
        void conteudo.offsetHeight; // força o navegador a registrar o ponto de partida
        conteudo.style.height = conteudo.scrollHeight + "px"; conteudo.style.opacity = "1";
      } else {
        conteudo.style.height = conteudo.scrollHeight + "px";
        void conteudo.offsetHeight;
        conteudo.style.height = "0px"; conteudo.style.opacity = "0";
      }
    }

    conteudo.addEventListener("transitionend", function (e) {
      if (e.propertyName !== "height") return;
      if (sanfona.classList.contains("is-aberta")) conteudo.style.height = "auto"; // volta a acompanhar o conteúdo se a tela mudar
      else conteudo.hidden = true;
    });

    cabecalho.addEventListener('click', alternar);
    cabecalho.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); }
    });
  });
})();
