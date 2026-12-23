/* GeoPulse 3D — editorial content.
   All copy lives here so it can be replaced without touching markup.
   Style: active voice, sentence case headings, no em dashes. */
window.GEOPULSE = {
  handle: '@geopulse.3d',
  profile: 'https://www.instagram.com/geopulse.3d/',
  mail: 'hello@geopulse.studio',

  plates: [
    {
      id: 'hormuz',
      title: 'Strait of Hormuz',
      place: 'Musandam · OM / IR',
      lat: 26.5667,
      lon: 56.25,
      series: 'Water & Power',
      kind: 'coast',
      zoom: 9,
      format: 'Reel · 0:42',
      caption:
        'Twenty-one nautical miles at the narrowest point. A fifth of the world’s petroleum liquids passes through it. Rendered as density instead of linework, the strait stops looking like a gate and starts looking like a choke.',
    },
    {
      id: 'nile',
      title: 'Nile Delta, Subsiding',
      place: 'Kafr el-Sheikh · EG',
      lat: 31.04,
      lon: 31.24,
      series: 'Water & Power',
      kind: 'contour',
      zoom: 20,
      format: 'Reel · 0:58',
      caption:
        'Two rivers become seven mouths, then one slow drowning. The delta sinks a few millimetres a year while the sea keeps arriving. Lift the ground into relief and the change becomes visible.',
    },
    {
      id: 'kowloon',
      title: 'Kowloon Stack',
      place: 'Kowloon · HK',
      lat: 22.3193,
      lon: 114.1694,
      series: 'Cities at Altitude',
      kind: 'blocks',
      zoom: 24,
      format: 'Reel · 1:06',
      caption:
        'Eleven thousand buildings in four square kilometres. Each one is extruded from its footprint, and height does all the work. The densest place on earth reads as a single object.',
    },
    {
      id: 'jakobshavn',
      title: 'Jakobshavn Isbræ',
      place: 'Ilulissat · GL',
      lat: 69.1667,
      lon: -51.1,
      series: 'Ice, Measured',
      kind: 'strata',
      zoom: 12,
      format: 'Reel · 0:51',
      caption:
        'A glacier that moves twenty metres a day and calves bergs into the North Atlantic. Every band in the section is a winter, compressed. Read the stack from top to bottom and the retreat becomes a diagram.',
    },
    {
      id: 'suez',
      title: 'Suez, Six Days Adrift',
      place: 'Great Bitter Lake · EG',
      lat: 30.58,
      lon: 32.27,
      series: 'Water & Power',
      kind: 'ridge',
      zoom: 10,
      format: 'Plate · 3 part',
      caption:
        'One hull at an angle closed the shortest sea route between Asia and Europe for six days. The cross-section shows how little of the canal is navigable, and how much trade depends on it.',
    },
    {
      id: 'anatolia',
      title: 'Anatolia, Two Plates',
      place: 'Anatolian Fault · TR',
      lat: 37.0,
      lon: 37.5,
      series: 'Fault Lines',
      kind: 'contour',
      zoom: 14,
      format: 'Reel · 0:47',
      caption:
        'The Anatolian block slides west at roughly two centimetres a year. Contours show what sits under the border, and how patiently it moves.',
    },
    {
      id: 'tenochtitlan',
      title: 'Tenochtitlan, Buried',
      place: 'Centro Histórico · MX',
      lat: 19.4326,
      lon: -99.1332,
      series: 'Cities at Altitude',
      kind: 'blocks',
      zoom: 28,
      format: 'Plate · 2 part',
      caption:
        'A city on a lake, drained and built over, now sinking into the clay beneath it. The old causeways still run under the avenues. You can find them where the buildings lean.',
    },
    {
      id: 'amu',
      title: 'The Amu Darya Runs Dry',
      place: 'Aral Basin · UZ / TM',
      lat: 42.0,
      lon: 59.0,
      series: 'Water & Power',
      kind: 'ridge',
      zoom: 9,
      format: 'Reel · 0:39',
      caption:
        'Two rivers were diverted to grow cotton, and a sea left its ships on dry sand. In relief, the Aral reads like a tide mark: the edge of what used to be wet.',
    },
    {
      id: 'cape',
      title: 'Cape of Storms',
      place: 'Cape Point · ZA',
      lat: -34.3568,
      lon: 18.474,
      series: 'Fault Lines',
      kind: 'coast',
      zoom: 11,
      format: 'Reel · 0:44',
      caption:
        'Two oceans meet at the end of a continent and disagree about it. The first chart called it the Cape of Storms. The crown renamed it Good Hope and kept the storms.',
    },
  ],

  series: [
    {
      title: 'Water & Power',
      blurb: 'Rivers, canals and choke points. The hydraulics of politics.',
      plate: 'hormuz',
    },
    {
      title: 'Ice, Measured',
      blurb: 'The slowest work on the channel, timed with a calendar.',
      plate: 'jakobshavn',
    },
    {
      title: 'Cities at Altitude',
      blurb: 'Every building extruded from its footprint. Height carries the story.',
      plate: 'kowloon',
    },
    {
      title: 'Fault Lines',
      blurb: 'What moves under the border, and how patiently it moves.',
      plate: 'anatolia',
    },
  ],

  process: [
    {
      n: '01',
      title: 'Survey',
      body: 'Every plate starts as a surface: elevation, bathymetry, coastline. Build it at 1:110m first, then refine. Nothing is drawn before it is measured.',
      art: 'survey',
    },
    {
      n: '02',
      title: 'Relief',
      body: 'Extrude the surface and light it from one direction. A place becomes legible the moment it can cast a shadow.',
      art: 'relief',
    },
    {
      n: '03',
      title: 'Pulse',
      body: 'Add time. Water rises, ice retreats, borders redraw. The plate moves, and the movement carries the argument.',
      art: 'pulse',
    },
  ],

  ticker: [
    'PLATE 01 · STRAIT OF HORMUZ · 21 NM WIDE',
    'ORTHOGRAPHIC PROJECTION',
    'SOURCE · NATURAL EARTH 1:110M',
    'PLATE 03 · KOWLOON · 11,000 BUILDINGS',
    'RENDERED IN 4K AT 60 FRAMES',
    'PLATE 04 · JAKOBSHAVN · 20 M PER DAY',
    'NO FRAMEWORKS · HAND-WRITTEN CANVAS',
    'PLATE 08 · AMU DARYA · 68,000 KM² DRY',
  ],

  specs: [
    ['PROJECTION', 'Orthographic'],
    ['SOURCE', 'Natural Earth 1:110m'],
    ['PLATES', '09'],
    ['SERIES', '04'],
    ['RELIEF', '30 m DEM'],
    ['OUTPUT', '4K · 60 fps'],
    ['TYPE', 'Instrument Serif'],
    ['BUILD', 'No frameworks'],
  ],
};
