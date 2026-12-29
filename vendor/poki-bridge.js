// PokiBridge — shared portal adapter. No-op everywhere except inside a Poki iframe.
// Games call PokiBridge.gameplayStart() when a round begins and PokiBridge.gameplayStop()
// when the end screen appears. Keep this file portal-agnostic; CrazyGames gets its own bridge.
(function () {
  var host = location.hostname;
  var local = host === 'localhost' || host === '127.0.0.1' || host === '' ||
              host === 'buffalowwings00-cpu.github.io'; // our free hosting: no ads needed
  var sdk = null;

  function loadSdk() {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js';
      s.onload = function () {
        try {
          window.PokiSDK.init().then(function () {
            sdk = window.PokiSDK;
            resolve(sdk);
          }).catch(function () {
            // SDK loaded but init failed (e.g. not on poki.com): still usable in some contexts
            sdk = window.PokiSDK;
            resolve(sdk);
          });
        } catch (e) { reject(e); }
      };
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  window.PokiBridge = {
    embedded: false,
    init: function () {
      if (local) return Promise.resolve(null);
      return loadSdk().then(function (s) {
        window.PokiBridge.embedded = true;
        try { s.gameLoadingFinished(); } catch (e) {}
        return s;
      }).catch(function () { return null; }); // game must run even if SDK fails
    },
    gameplayStart: function () {
      if (!window.PokiBridge.embedded || !sdk) return;
      try { sdk.gameplayStart(); } catch (e) {}
    },
    gameplayStop: function () {
      if (!window.PokiBridge.embedded || !sdk) return;
      try {
        sdk.gameplayStop();
        // Natural break: player is on the end screen deciding to continue.
        sdk.commercialBreak(function () {});
      } catch (e) {}
    }
  };

  window.PokiBridge.init();
})();