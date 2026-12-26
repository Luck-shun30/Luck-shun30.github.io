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

## Information lives on the objects

No cards slide over the scene, on any screen. Every piece of text in `index.html` with class `face` is fixed to one object in the world, named by its id. The camera glides from view to view (`data-view`) and rests close enough to read.

- At rest, body text is at least 17px on a 1440 wide screen and 16px on a phone. `.metric` numbers are at least twice the body size, National Park 800.
- Text sits on a real surface made for it: slate, paper, canvas, stone, wood. The surface is the object, not a cream rectangle stuck in front of it. HTML draws over everything, so nothing in the scene may pass between a face and the camera.
- A face never hides the object it describes.
- Portrait has its own views. Each fact gets a close-up that fills about 88% of the width.

| Stop | Dawn | Hero object | Faces | Around it | Reaction |
|---|---|---|---|---|---|
| dome | 0 | Cream observatory dome, barn red door, brass telescope | Trail sign. In portrait it stands in front of the dome | Vane, crate, thermos, stool, owl, snow, stone wall | Scope tilts up, then the eyepiece opens |
| cabin | 0.15 | Log cabin with one big open side | Large chalkboard with the research text and five steps. Two posters pinned to the log wall | Desk, monitor with a plain blue screen, papers, bookshelf, sleeping cat, chimney smoke, firewood, boots | Steps light in order. Posters lift off their pins |
| workshop | 0.3 | Timber workshop with three open bays | Lost & Found counter sign clear of the shelves. A phone as tall as a door whose screen holds the Moiety text under a ring split two to one. A label on a big glass jar | Bay 1 as built. Bay 2: bench, charger cable, sketches, small devices. Bay 3: coins, paper garland, gift boxes | Keys swing. Ring turns. Coins drop in |
| tools | 0.45 | Freestanding pegboard wall with a small roof and five oversized tools | A hanging tag per tool: magnifier over a receipt, red pencil, claw hammer pulling a page from a crate, film clapper, abacus | Sawhorse, wood shavings, paint tins | The tool lifts off its hook |
| camp | 0.6 | **Six ridge tents** in six paints, in an arc round a campfire, all visible in the first view | Carved log sign by the fire. The open flaps of the three front tents carry the work | Logs to sit on, kettle, curled fox, bunting, rocket model, notebook | Six lanterns light one after another. A flap ripples and its tent glows |
| lookout | 0.8 | Tall signpost on a rock ledge over a valley with the sunrise behind it | Trophy plinth, two signpost arms, eight standing stones in two rows (fives, then fours) with a large carved number each | Railing, coin binoculars, pennant, wildflowers | Trophy turns. Arms swing to face you. A stone glints |
| pitch | 1 | Small soccer pitch with goal and net, sunrise sky filling the top third | Wooden scoreboard beside the goal, and a small board for the off-hours line | Mailbox, ball, corner flags, boots by a bench, water bottle, low mist, bushes | Ball flies into the net, which bulges, then rolls back |

Trees, rocks and a stepped path with rope posts join the stops, so it always reads as one hill.

## Life on the hill

- Red fox, two deer, a family of rabbits, a raccoon. Same painted-toy style. They run along ledges and the path at random, stop to look around, and leave. Usually one in view, never more than three. They never pass in front of a face.
- Fireflies in soft green `#C8E66A`, in loose drifting groups, summit to camp, gone by sunrise. Never lamp yellow.
- Reduced motion: animals stand still, fireflies glow steadily.

## Sky

- Real star positions, brightness and colour from the Yale Bright Star Catalogue, to magnitude 6.5. Milky Way as a soft band. Moon as a real sphere with painted seas.
- Stars are at full strength to dawn 0.3 and gone by 0.75.
- A shooting star about every 25 seconds at night.
- **Signature:** over the dome, about 150 of the brightest visible stars ease from their true positions into LAKSHAN SURESH, joined by thin constellation lines. It starts 0.6s after load, takes 2.4s, eases with `cubic-bezier(.2,.8,.2,1)` and is staggered from left to right. On scroll they drift back to their true places. With reduced motion it is already drawn. It must be readable at 390px wide, on two lines.

## Copy voice

First person, short and plain. No marketing words. All of it is in `index.html`.

## Refused

The current site: warm paper, thin serif, one italic red word, mono labels. Also refused: neon grids, floating laptops, a glowing particle brain, planets.

## Budgets

JavaScript under 250 KB gzipped. World data under 1.5 MB. Under 120 draw calls at any point. Pixel ratio capped at 1.75 and lowered when frames drop. 30 frames a second when the visitor is not interacting, none when the tab is hidden.
