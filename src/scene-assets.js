(() => {
  const yifuDetails="data/yifu-details.js?v=86d7ea59";
  const groups = {
    walk: [
      "src/stadium-stand.js?v=0d0f0e9e",
      "src/stadium-north-walk.js?v=5ba352d5",
      "src/plaza-paving.js?v=ddb08689",
      "src/library-escalators.js?v=6ca24e1e",
      "src/library-upper.js?v=384ef3cb",
      "src/library-third.js?v=2b3c50a9",
      "src/library-lobby.js?v=8915f029",
      "src/walk-buildings.js?v=826ee3b2",
      "src/gym-interior.js?v=48b57b3b",
      "src/sports-buildings.js?v=a19415d2",
      "data/walk-surfaces.js",
      "data/wensi-timber.js?v=3b8e6e51",
      "data/avenue-surfaces.js?v=b362d247",
      "src/avenue-frontages.js?v=18991363",
      "src/yifu-building.js?v=9ce5e08b",
      "src/south-gate.js?v=b13f11c3",
      "src/bio-copper-relief.js?v=2905e265",
      "src/bio-history-relief.js?v=856a01e8",
      "src/bio-folk-gallery.js?v=2e53da6f",
      "src/bio-history-exhibits.js?v=3dd32d17",
      "src/bio-history-museum.js?v=0b7f0399",
      "src/bio-forecourt.js?v=607d0160",
      "src/shuttle-walk.js?v=605629cf",
      "src/music-junction.js?v=d9f1dffd",
      "src/yifu-walk.js?v=5dd6358d",
      "src/science-court.js?v=e9ee238e",
      "src/science-avenue.js?v=4b8f3704",
      "src/south-bank.js?v=ce40a4b4",
      "src/jiuzhang-bank.js?v=9d1f1f59",
      "src/east-quay.js?v=9ea41c73",
      "src/south-walk.js?v=d773939b",
      "src/west-second-gate.js?v=9b1a06fa",
      "src/qinyuan-life.js?v=309b0976",
      "src/south-approach.js?v=d870f6be",
      "src/xiling-junction.js?v=267c4ec4",
      "src/creek-blossoms.js?v=b34d0c9b",
      "src/econ-magnolias.js?v=835d7e8c",
      "src/humanities-walk.js?v=c92bff40",
      "src/xinyuan-walk.js?v=544238ad",
      "src/walk-landscape.js?v=e5db5131",
      "src/sports-reach.js?v=37ee378a",
      "data/hydro-entry-glyphs.js?v=c449b259",
      "src/hydro-court.js?v=233d199f",
      "src/hydro-upper.js?v=e156f306",
      "src/hydro-interior.js?v=b1104e55",
      "src/hydro-surroundings.js?v=160b9568",
      "src/hydro-walk.js?v=ebd2b654",
      "src/academic-avenue.js?v=b9910b92",
      "src/north-approach.js?v=f520b672",
      "src/science-front.js?v=838f8527",
      "src/creek-frontages.js?v=566b91c7",
      "src/walk-neighbors.js?v=9b94c5af",
      "src/quay-willows.js?v=1892df3c",
    ],
    plaza: ["data/plaza-surfaces.js?v=2d034a6d"],
    yifu: [yifuDetails],
    overview: [
      "src/stadium-stand.js?v=0d0f0e9e",
      "src/library-escalators.js?v=6ca24e1e",
      "src/library-upper.js?v=384ef3cb",
      "src/library-third.js?v=2b3c50a9",
      "src/library-lobby.js?v=8915f029",
      "src/walk-buildings.js?v=826ee3b2",
      yifuDetails,
      "src/yifu-building.js?v=9ce5e08b",
      "src/south-gate.js?v=b13f11c3",
      "src/music-junction.js?v=d9f1dffd",
    ],
  };

  const requests = new Map();

  function loadAsset(path, ordered = false) {
    if (!requests.has(path)) {
      // Classic scripts also work for the offline file:// entry.
      const script = document.createElement("script");
      script.src = path;
      script.async = !ordered;
      script.fetchPriority = ordered ? "high" : "low";
      const request = new Promise((resolve, reject) => {
        script.onload = resolve;
        script.onerror = () => {
          script.remove();
          requests.delete(path);
          reject(new Error(`无法加载校园素材 ${path}`));
        };
      });
      requests.set(path, request);
      document.head.append(script);
    }
    return requests.get(path);
  }

  function loadScene(group, progress = () => {}) {
    const paths = groups[group];
    let loaded = 0;
    progress(0, paths.length);
    return Promise.all(paths.map(path => loadAsset(path, true).then(() => progress(++loaded, paths.length))));
  }

  window.loadCampusAsset = loadAsset;
  window.CampusSceneAssets = { load: loadScene };
})();
