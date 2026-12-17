(function (global) {
  "use strict";

  const GameConfig = {
    title: "OBELISK : SANDS OF TIME",
    subtitle: "Echoes of the Sunlit Dunes",
    canvas: {
      width: 1280,
      height: 720,
      maxDpr: 2,
    },
    timing: {
      maxDelta: 0.05,
    },
    palette: {
      skyTop: "#1b1429",
      skyMid: "#7d3e34",
      skyHorizon: "#e79b57",
      sunCore: "#fff4cf",
      sunGlow: "rgba(255, 196, 108, 0.38)",
      farDune: "#9e5c39",
      midDune: "#bc7446",
      nearDune: "#d99156",
      foregroundSand: "#c77d46",
      obeliskLight: "#6a4c39",
      obeliskShadow: "#35231b",
      obeliskGold: "#f4c86a",
      runeGlow: "#56e5d5",
      uiText: "#f6e7cb",
      uiMuted: "#cbb18b",
      uiPanel: "rgba(18, 11, 8, 0.68)",
    },
    environment: {
      particleCount: 75,
      windSpeed: 42,
    },
    levels: [
      {
        id: 1,
        name: "Sunlit Threshold",
        skyTop: "#1b1429",
        skyMid: "#7d3e34",
        skyHorizon: "#e79b57",
        windMultiplier: 1.0,
        runeColor: "#56e5d5",
      },
      {
        id: 2,
        name: "Whispering Dunes",
        skyTop: "#241734",
        skyMid: "#8e4637",
        skyHorizon: "#eeaa62",
        windMultiplier: 1.25,
        runeColor: "#63f0c4",
      },
      {
        id: 3,
        name: "Sunken Courtyard",
        skyTop: "#161e30",
        skyMid: "#5b3b49",
        skyHorizon: "#d68756",
        windMultiplier: 1.4,
        runeColor: "#ffd269",
      },
      {
        id: 4,
        name: "Crimson Sirocco",
        skyTop: "#220c14",
        skyMid: "#8a2926",
        skyHorizon: "#e97542",
        windMultiplier: 1.75,
        runeColor: "#ff9d5c",
      },
      {
        id: 5,
        name: "Heart of the Obelisk",
        skyTop: "#0d0b1a",
        skyMid: "#3b234a",
        skyHorizon: "#d4845a",
        windMultiplier: 1.5,
        runeColor: "#7cf7ff",
      },
    ],
  };

  global.ObeliskGame = global.ObeliskGame || {};
  global.ObeliskGame.Config = GameConfig;
})(window);
