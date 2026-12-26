# Direction: the observatory hill

One night on a hill. Scrolling walks the visitor down a small mountain, from a telescope dome at 1am to a soccer pitch at sunrise. The site is Lakshan Suresh's portfolio. A visitor should learn within ten seconds that Lakshan builds websites and does market research, and is open to internships and client work.

Inspired by born-there.pages.dev in four ways only: one continuous place, copy on physical signs, light that changes as you scroll, small things to touch at each stop. Do not copy its tower, characters, marquee letters, awnings, palette or fonts.

## Rules that decide arguments

1. **It must look like painted wooden toys in real light.** Chunky, rounded, slightly oversized, matte. Every hard edge gets a bevel. A raw `BoxGeometry` or default grey is a bug.
2. **Dense, not sparse.** Each stop needs one hero object, three to five supporting props and a scatter of small ones (stones, grass tufts, mushrooms, mugs, rope). Bare terrace is a bug.
3. **Lamp yellow `#FFC84A` marks things you can click**, and nothing else on the ground is that colour. Every hotspot has a lamp or a lit part. Ordinary windows glow dim amber `#C9803A`.
4. **All text is real HTML** from `index.html`. Never draw copy into a texture. Copy is final: do not edit, add or invent any. Allowed in 3D: the five chalkboard words, and simple marks with no wording.
5. **No person who could be Lakshan.** No human figures. Animals are fine: an owl at the dome, a fox at the camp, a sleeping cat in the cabin.
6. **Never show** a school name, a town, a state name, stock charts, tickers, philosophy or basketball.
7. **Calm.** Loops are slow. One reaction per hotspot. Nothing flashes.

## Palette

| Role | Night | Sunrise |
|---|---|---|
| Sky top | `#0F2233` | `#5B8FB0` |
| Sky horizon | `#1D3F55` | `#F2795B` into `#FFD9A8` |
| Key light | moon `#9FC1DB` | sun `#FFC58F` |
| Fog | `#16303F` | `#EFA988` |

Paint: pine `#1F4D45`, light pine `#2F6B58`, moss `#5E8450`, timber `#A8623A`, dark timber `#6B3D28`, rock `#5C6B73`, light rock `#8697A0`, cream `#F3E6CC`, barn red `#B5412F`, sky blue `#4F8FB5`, ink `#14202B`, lamp `#FFC84A`.

Keep the night blue-green. Never purple.

## Type

- **National Park** (variable, 200 to 800): headings, signs, buttons. It is drawn from the routed lettering on US park signs. Weight 800 for headings, 700 for buttons.
- **Atkinson Hyperlegible Next**: all reading text. Built for legibility, which text over a moving scene needs.
- Self-hosted latin subsets. Sizes: 17px body minimum on signs, 18px in panels, headings 32 to 56px.

Signs are cream with ink text and a thin routed line inset from the edge, like a trail sign. Radius family: 6px for buttons, 12px for signs and panels. Focus ring: 3px lamp yellow with an ink outer line.

## Stops

| Stop | Dawn | Hero object | Around it | Reaction |
|---|---|---|---|---|
| dome | 0 | White-cream observatory dome with a barn red door, slit open, brass telescope poking out | Weather vane, instrument crate, thermos, folding stool, owl on the rail, snow patches, low stone wall | Telescope button: the scope tilts up, then the eyepiece opens |
| cabin | 0.15 | Log cabin with one big open side: desk, monitor with a plain blue screen, papers, chalkboard | Chimney smoke, bookshelf, cat asleep, stacked firewood, boots | Apex button: chalkboard words light in order: Hypothesis, Data, Costs, Out of sample, Decision |
| workshop | 0.3 | Long timber workshop with three open bays under one roof | Bay 1: shelves with a navy bottle, grey hoodie, keys on a pink tag, umbrella, one glove, backpack. Bay 2: a phone as tall as a door, its screen a ring split two to one. Bay 3: a big glass jar filling with coins, paper garland, gift boxes | Each bay lights up when it is in view, and its object reacts when opened |
| tools | 0.45 | Freestanding pegboard wall with a small roof and five oversized tools | FinSight: magnifier over a receipt. Essay Grader: red pencil. PDF Extractor: claw hammer pulling a page from a crate. Shorts pipeline: film clapper. Accounting: abacus. Sawhorse, wood shavings, paint tins | Each tool lifts off its hook |
| camp | 0.6 | Six ridge tents in different paints, in an arc round a campfire | Logs to sit on, kettle, fox curled up, bunting, small rocket model, notebook | Lanterns light one after another |
| lookout | 0.8 | Tall trail signpost with four arms on a rock ledge over a valley | Railing, coin binoculars, trophy on a plinth of stones, small pennant, wildflowers | The arm in focus swings to face the camera |
| pitch | 1 | Small soccer pitch at the foot with a goal and net, mailbox beside the path | Ball, corner flags, boots by a bench, water bottle, low mist, bushes | The ball is struck into the net, which bulges, then rolls back |

Trees, rocks and a stepped path with rope posts join the stops, so it always reads as one hill.

## Sky

- Real star positions, brightness and colour from the Yale Bright Star Catalogue, to magnitude 5.5. Milky Way as a soft band. Moon as a real sphere with painted seas.
- Stars are at full strength to dawn 0.3 and gone by 0.75.
- A shooting star about every 25 seconds at night.
- **Signature:** over the dome, about 150 of the brightest visible stars ease from their true positions into LAKSHAN SURESH, joined by thin constellation lines. It starts 0.6s after load, takes 2.4s, eases with `cubic-bezier(.2,.8,.2,1)` and is staggered from left to right. On scroll they drift back to their true places. With reduced motion it is already drawn. It must be readable at 390px wide, on two lines.

## Copy voice

First person, short and plain. No marketing words. All of it is in `index.html`.

## Refused

The current site: warm paper, thin serif, one italic red word, mono labels. Also refused: neon grids, floating laptops, a glowing particle brain, planets.

## Budgets

JavaScript under 250 KB gzipped. World data under 1.5 MB. Under 120 draw calls at any point. Pixel ratio capped at 1.75 and lowered when frames drop. No rendering when nothing moves or the tab is hidden.
