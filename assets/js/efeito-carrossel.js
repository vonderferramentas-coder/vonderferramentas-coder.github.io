/* Efeito "carousel" para o Swiper: o card do meio fica grande e os laterais encolhem,
   ficam transparentes e se sobrepõem. Usado nas categorias da Home e no carrossel de Nossos diferenciais. */
(function () {
  window.efeitoCarrossel = function(args) {
    var swiper = args.swiper, on = args.on, extendParams = args.extendParams;
    extendParams({ carouselEffect: { opacityStep: 0.33, scaleStep: 0.2, sideSlides: 2, backGap: 0 } });

    on('beforeInit', function () {
      if (swiper.params.effect !== 'carousel') return;
      swiper.classNames.push(swiper.params.containerModifierClass + 'carousel');
      var fixos = { watchSlidesProgress: true, centeredSlides: true };
      Object.assign(swiper.params, fixos);
      Object.assign(swiper.originalParams, fixos);
    });

    on('progress', function () {
      if (swiper.params.effect !== 'carousel') return;
      var ef = swiper.params.carouselEffect;
      var lados = Math.max(Math.min(ef.sideSlides, 3), 1);
      var fator = { 1: 2, 2: 1, 3: 0.2 }[lados];
      var passo = { 1: 50, 2: 50, 3: 67 }[lados];
      // celular (até 600px): parâmetros próprios, se existirem (cards laterais mais para dentro e mais transparentes)
      var celular = window.innerWidth <= (ef.larguraCelular || 600);
      if (celular && ef.passoCelular != null) passo = ef.passoCelular;
      // computador (a partir de 1025px): passo próprio, se existir (laterais mais para dentro quando o card central é grande)
      if (window.innerWidth >= 1025 && ef.passoDesktop != null) passo = ef.passoDesktop;
      var passoOpacidade = (celular && ef.opacityStepCelular != null) ? ef.opacityStepCelular : ef.opacityStep;
      var total = swiper.slides.length;

      for (var i = 0; i < swiper.slides.length; i++) {
        var slide = swiper.slides[i];
        var progresso = slide.progress;
        var distancia = Math.abs(progresso);
        var extra = distancia > 1 ? (distancia - 1) * 0.3 * fator + 1 : 1;
        var sentido = progresso > 0 ? 1 : progresso < 0 ? -1 : 0;
        var folga = distancia > 1 ? (ef.backGap || 0) * sentido : 0;
        var deslocamento = (progresso * extra * passo * (swiper.rtlTranslate ? -1 : 1)) + '%';

        slide.style.transform = 'translateX(calc(' + deslocamento + ' + ' + folga + 'px)) scale(' + (1 - distancia * ef.scaleStep) + ')';
        slide.style.zIndex = total - Math.abs(Math.round(progresso));
        slide.style.opacity = (distancia > lados + 1 || (ef.visibleSides != null && distancia > ef.visibleSides + 0.01)) ? 0 : 1;
        slide.querySelectorAll('.swiper-carousel-animate-opacity').forEach(function (el) {
          el.style.opacity = Math.max(0, 1 - distancia * passoOpacidade);
          el.style.setProperty('--veu', Math.min(1, distancia * passoOpacidade)); // usado por quem prefere véu em vez de transparência
          slide.style.setProperty('--veu', Math.min(1, distancia * passoOpacidade)); // idem, para véu aplicado no próprio slide
        });
      }
    });

    on('setTransition', function (_swiper, duracao) {
      if (swiper.params.effect !== 'carousel') return;
      for (var i = 0; i < swiper.slides.length; i++) {
        var slide = swiper.slides[i];
        slide.style.transitionDuration = duracao + 'ms';
        slide.querySelectorAll('.swiper-carousel-animate-opacity').forEach(function (el) {
          el.style.transitionDuration = duracao + 'ms';
        });
      }
    });
  };
})();
