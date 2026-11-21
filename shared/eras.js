/* Time Travel Mode — shared era + effect definitions.
   Loaded by the popup, the background worker and the content script. */
(function (root) {
  const ERAS = [
    {
      id: '1984',
      ink: '#15803d',
      year: 1984,
      name: 'Green terminal',
      short: 'Terminal',
      tagline: 'Phosphor glow, monospace, blinking cursors',
      accent: '#39ff6a',
      bottomOffset: 26,
      marquee: '*** WELCOME TO {title} *** 640K MEMORY OK *** LOADING... PLEASE WAIT *** READY.',
      construction: '[ SYSTEM UNDER CONSTRUCTION ]',
      counterLabel: 'USERS LOGGED',
      spark: ['█', '▓', '▒', '░'],
      sparkColors: ['#39ff6a', '#8dffa8', '#1fd14b'],
      postcard: { bg: '#031005', ink: '#39ff6a', font: '"Courier New", monospace' }
    },
    {
      id: '1989',
      ink: '#a21caf',
      year: 1989,
      name: '8-bit arcade',
      short: 'Arcade',
      tagline: 'Pixel sunset, outlined type, game menu boxes',
      accent: '#ffc85c',
      bottomOffset: 0,
      marquee: 'PRESS START ★ {title} ★ PLAYER 1 READY ★ HIGH SCORE TABLE BELOW ★ GAME OVER IS NOT AN OPTION ★',
      construction: 'LEVEL UNDER CONSTRUCTION',
      counterLabel: 'CREDITS',
      spark: ['■', '▪', '◆'],
      sparkColors: ['#ffe27a', '#8affc1', '#ffffff', '#ff9a5c'],
      postcard: { bg: '#3b1a6e', ink: '#ffc85c', font: '"Lucida Console", monospace' }
    },
    {
      id: '1996',
      ink: '#2251d6',
      year: 1996,
      name: 'Starfield homepage',
      short: 'Homepage',
      tagline: 'Comic Sans, centred text, marquees',
      accent: '#ffe600',
      bottomOffset: 0,
      marquee: '★ Welcome to my Homepage!!! ★ {title} ★ You are surfing the Information Superhighway ★ Don\'t forget to sign my Guestbook! ★',
      construction: 'UNDER CONSTRUCTION',
      counterLabel: 'You are visitor #',
      spark: ['✦', '★', '✧', '✶', '·'],
      sparkColors: ['#ffff00', '#00ffff', '#ff00ff', '#00ff00', '#ffffff'],
      postcard: { bg: '#000040', ink: '#ffe600', font: '"Comic Sans MS", cursive' }
    },
    {
      id: '1999',
      ink: '#0f766e',
      year: 1999,
      name: 'Beige box desktop',
      short: 'Desktop',
      tagline: 'Bevelled buttons, teal desktop, Y2K ready',
      accent: '#3aa6ff',
      bottomOffset: 34,
      marquee: 'Y2K READY ✔ {title} — Get ready for the new millennium! — Now with 56k support — Best viewed at 800×600',
      construction: 'This page is under construction.',
      counterLabel: 'Hits since 1999',
      spark: ['✶', '✸', '✹'],
      sparkColors: ['#000080', '#008080', '#c0c0c0', '#ffffff'],
      postcard: { bg: '#008080', ink: '#ffffff', font: 'Tahoma, sans-serif' }
    },
    {
      id: '2005',
      ink: '#d9480f',
      year: 2005,
      name: 'Web 2.0 beta',
      short: 'Web 2.0',
      tagline: 'Glossy buttons, reflections, lime & orange',
      accent: '#8bd31a',
      bottomOffset: 0,
      marquee: 'NEW! {title} is now in BETA ✦ Ajax-powered ✦ Tag it, share it, subscribe via RSS ✦ Now 2.0 ✦',
      construction: 'Coming soon: v2.0',
      counterLabel: 'Happy users',
      spark: ['●', '◉', '○'],
      sparkColors: ['#8bd31a', '#ff8a00', '#ff0084', '#0063dc'],
      postcard: { bg: '#eaf5d6', ink: '#ff7a00', font: '"Trebuchet MS", sans-serif' }
    },
    {
      id: '2007',
      ink: '#db2777',
      year: 2007,
      name: 'Glitter profile',
      short: 'Profile',
      tagline: 'Black and hot pink, glitter text, a music player',
      accent: '#ff3cac',
      bottomOffset: 0,
      marquee: '♥ thanks 4 the add!! ♥ {title} ♥ leave me a comment ♥ pc4pc ♥ xoxo ♥',
      construction: 'page under construction xoxo',
      counterLabel: 'Profile views',
      spark: ['♥', '✦', '✧', '★'],
      sparkColors: ['#ff3cac', '#ff8fd8', '#c86bff', '#ffffff'],
      postcard: { bg: '#14001a', ink: '#ff3cac', font: 'Verdana, sans-serif' }
    },
    {
      id: '2010',
      ink: '#8a4b1c',
      year: 2010,
      name: 'Skeuo leather',
      short: 'Leather',
      tagline: 'Linen, stitched leather, letterpress text',
      accent: '#d9a066',
      bottomOffset: 0,
      marquee: '{title} — now with rich textures ✦ Pinch, zoom & enjoy the leather ✦ There\'s an app for this page ✦',
      construction: 'Work in progress',
      counterLabel: 'Downloads',
      spark: ['✦', '✧'],
      sparkColors: ['#d9a066', '#fff6e5', '#8a5a33'],
      postcard: { bg: '#e9e4da', ink: '#5b3a22', font: 'Georgia, serif' }
    },
    {
      id: '2084',
      ink: '#6d5dfc',
      year: 2084,
      name: 'Hologram future',
      short: 'Future',
      tagline: 'Iridescent foil, frosted glass, weightless type',
      accent: '#b57bff',
      bottomOffset: 0,
      marquee: 'incoming from 2084 ✦ {title} ✦ rendered in light ✦ please do not adjust your timeline ✦',
      construction: 'Reassembling this page…',
      counterLabel: 'Temporal visits',
      spark: ['✦', '◇', '○'],
      sparkColors: ['#5b8cff', '#b57bff', '#ff86c8', '#6ff0cc'],
      postcard: { bg: '#f6f6fb', ink: '#6d5dfc', font: 'Bahnschrift, sans-serif' }
    }
  ];

  const EFFECTS = [
    { id: 'fonts',        label: 'Retro fonts',        icon: 'Aa', def: true,  hint: 'Period typefaces' },
    { id: 'marquee',      label: 'Marquee',                 icon: '⇆',  def: true,  hint: 'Scrolling banner on top' },
    { id: 'construction', label: 'Construction',       icon: '🚧', def: true,  hint: 'Animated sign, click to hide' },
    { id: 'counter',      label: 'Hit counter',        icon: '#',  def: true,  hint: 'Counts your visits' },
    { id: 'cursor',       label: 'Sparkle cursor',     icon: '✦',  def: true,  hint: 'Pixel cursor with a trail' },
    { id: 'dialup',       label: 'Dial-up images',     icon: '▤',  def: true,  hint: 'Pictures load line by line' },
    { id: 'chrome',       label: 'Era extras',         icon: '▣',  def: true,  hint: 'Taskbars, badges, ribbons' },
    { id: 'guestbook',    label: 'Guestbook',          icon: '✎',  def: true,  hint: 'Notes you leave on a site' },
    { id: 'blink',        label: 'Blink tags',         icon: '◐',  def: false, hint: 'Headings flash on and off' },
    { id: 'crt',          label: 'CRT screen',         icon: '▦',  def: false, hint: 'Scanlines and dark corners' },
    { id: 'sound',        label: 'Modem sounds',       icon: '♪',  def: true,  hint: 'Dial-up noise when you press Play' }
  ];

  function defaultEffects() {
    const o = {};
    EFFECTS.forEach(e => { o[e.id] = e.def; });
    return o;
  }

  function era(id) {
    return ERAS.find(e => e.id === String(id)) || ERAS[1];
  }

  function nextEra(id, dir = 1) {
    const i = ERAS.findIndex(e => e.id === String(id));
    return ERAS[(i + dir + ERAS.length) % ERAS.length];
  }

  root.TTM = { ERAS, EFFECTS, defaultEffects, era, nextEra, PRESENT: new Date().getFullYear() };
})(typeof self !== 'undefined' ? self : this);
