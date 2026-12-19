// Runtime URL inventory for the Welcome load. Keep version queries identical
// to the CSS/JS consumers so the same fetch can satisfy later usage.
// JS modules and fonts are loaded separately by the application entry point.
const A="./assets/";
const files=(dir,names,extension,version="") =>
  names.map(name=>A+dir+name+"."+extension+(version?"?v="+version:""));
const characters=["orthodox","demonic","unorthodox"].flatMap(path=>
  ["female","male"].map(gender=>path+"-"+gender));
const poses=(names,suffixes)=>names.flatMap(name=>suffixes.map(pose=>name+"-"+pose));
const freeze=({image=[],audio=[],file=[]})=>Object.freeze({
  image:Object.freeze([...new Set(image)]),
  audio:Object.freeze([...new Set(audio)]),
  file:Object.freeze([...new Set(file)])
});

export const GAMEPLAY_ASSETS=Object.freeze({
  common:freeze({
    image:[
      ...files("rework/ui/",["title-seal","command","notes","settings","back","close","sheet",
        "history","root-relic","divider","plinth"],"webp","chronicle-2"),
      A+"ui/game-icon-180.png",
      ...files("rework/sigils/",["path-orthodox","path-demonic","path-unorthodox"],"webp","chronicle-2"),

      // Every gender/path combination, including the two prior versions that
      // the visible img's error handler can choose.
      ...files("gemini/ink-characters-recast/",poses(characters,["standing","seated"]),"webp","ink-recast-1"),
      ...files("gemini/ink-characters/",poses(characters,["stand","sit"]),"webp","rain-characters-1"),
      ...files("cultivators/",characters,"webp","front-facing-r4"),
      ...files("rework/characters/",poses(characters,["sit"]),"webp","front-facing-r4"),

      // Gemini Reroll Studio: URLs shared by the renderer and the root result.
      ...files("root-reroll/vfx/",["sanctuary_stage","cloud_vortex","ink_burst"],"jpg","root-gemini-pack-2"),
      ...files("root-reroll/roots/",["azure_cloud","vermilion_flame","frost_moon","golden_mountain",
        "fivefold_heaven","primordial_star"],"webp","root-gemini-pack-2"),

      ...files("gemini/rain-ink-environments/",["jade-valley-wide"],"webp","rain-ink-scene-1"),
      ...files("rework/world/",["valley-basin","valley-structures","valley-shoulder","valley-threshold",
        "valley-rail","hall-seal","far-peaks","rush-mat","hall-back","qi-frame","qi-fill",
        "cultivate-button","breakthrough-button"],"webp","chronicle-2"),
      ...files("rework/world/",["market-plaque"],"webp","market-1"),
      ...files("ui/",["main-top-hud","main-bottom-hud"],"webp","valley-ui-2"),
      A+"ui/spirit-stones-celadon.png?v=valley-ui-3",
      A+"valley/main-bg.png",

      ...files("gemini/rain-ink-ui/",["primary","primary-pressed","breakthrough",
        "breakthrough-pressed","utility","hud-wash","qi-frame","qi-fill"],"webp","gemini-ui-1"),
      A+"gemini/xuan-paper-grain.webp?v=xuan-grain-1",
      ...files("rework/effects/",["silk-current","prism-glint","suspended-facets","pearl-petals"],"webp")
    ],
    // GameAudio and the native media transport use the same URL without a
    // version query. Warming bytes does not request playback or an audio device.
    audio:files("audio/",["music","ambient-valley","ambient-hall","button","roll","open-hall",
      "break-start","break-finish","realm-advance","unlock-silence"],"mp3"),
    file:[
      // The fragment picks a filter within the same downloaded SVG.
      A+"gemini/rain-ink-environments/hall-materials.svg?v=hall-materials-1",
      "./manifest.webmanifest?v=mountain-chronicle-2",
      "./favicon.ico"
    ]
  }),
  ios:freeze({image:[
    A+"gemini/rain-gate-welcome.webp?v=rain-ink-1",
    ...files("rework/opening/",["welcome-tall","character-tall"],"webp","chronicle-2"),
    ...files("gemini/rain-ink-environments/",["inner-hall-stone-chamber"],"webp","stone-chamber-1"),
    ...files("gemini/rain-ink-environments/",["inner-hall-portrait"],"webp","rain-ink-scene-1"),
    ...files("rework/world/",["chamber-tall"],"webp","chronicle-2")
  ]}),
  desktop:freeze({image:[
    ...files("rework/opening/",["welcome","character"],"webp","chronicle-2"),
    ...files("gemini/rain-ink-environments/",["inner-hall-stone-chamber-wide"],"webp","stone-chamber-1"),
    ...files("gemini/rain-ink-environments/",["inner-hall-landscape-crop"],"webp","rain-ink-scene-1"),
    ...files("rework/world/",["chamber-wide"],"webp","chronicle-2")
  ]})
});
