# AuraHouse art style guide: cartoon 3D

Dec 8, 2026 · @denji

## Direction

AuraHouse is a chunky, toon-shaded cartoon 3D world seen from a raised camera, in the spirit of Clash of Clans, made friendly enough for offices and orgs, not only gamers. Everything is real 3D in React Three Fiber; nothing is a flat sprite.

Style pillars:

- **Chunky and soft.** Big rounded shapes, thick parts, slightly oversized props. Nothing thin or sharp.
- **Readable from above.** Every object is recognisable by its silhouette and colour from the default camera, even on a phone.
- **Warm and welcoming.** Sunny daylight, saturated but not neon colours, warm accents.
- **Toon, not realistic.** Three-step cel shading, dark outlines, flat colours. No PBR metal, no photo textures.
- **People first.** Avatars are the most detailed and most colourful thing on screen; the world is a calm stage for them.

References for mood (not to copy): Clash of Clans and Clash Royale for chunky shapes and camera, Animal Crossing for warmth, and the free KayKit and Quaternius packs for model complexity.

## Reference image

![The Lobby from the default camera at the end of Phase 1](reference/phase-1-default-camera.png)

`reference/phase-1-default-camera.png` is the Lobby (32 × 32 m) from the default camera
(FOV 30°, pitch 50°, yaw 45°, 18 m), at the end of Phase 1. Every Phase 2 visual should look
like it belongs in this picture: same light, same outline weight, same palette. (Name tags
and chat bubbles are page elements on top of the 3D view, so they are not in it.)

## Camera and world scale

The camera is a raised, angled perspective camera that follows your avatar; players can turn it in 90° steps and zoom. Dragging can tilt it briefly to look ahead, but it always springs back to the resting angle.

| Setting | Value | Why |
| --- | --- | --- |
| Camera type | Perspective, field of view 30° | Narrow lens looks almost isometric but keeps depth |
| Pitch (look-down angle) | 50° resting; drag tilts 15–70°, springs back on release | Shows faces and floors at once; a peek ahead when needed |
| Yaw (turn) | 45° start, snaps in 90° steps | Rooms always line up the same 4 ways |
| Distance to avatar | 18 m default, zoom 9–35 m | Close for chatting, far enough to see a whole 32 m Space |
| Follow | Smooth follow of own avatar, about 0.15 s lag | Feels soft, not jerky |
| Indoors | Walls between camera and avatar fade to 15% or drop to 0.4 m stubs | Cutaway, like the preview's front walls |

World units: **1 unit = 1 metre**, and the build grid is 1 m square.

| Thing | Size |
| --- | --- |
| Avatar height | 1.9 m (chibi proportions, see Characters) |
| Wall height, one storey | 3 m |
| Door opening | 1.2 m wide × 2.2 m tall |
| Desk or table top | 0.9 m high |
| Default Space (room) | 16 × 16 m; large hall up to 48 × 48 m |
| Walk speed | 3.5 m/s (keep in shared constants) |

Props are drawn about 1.2× real size so they read from the camera.

## Shape language and model budgets

Shapes are low-poly but rounded: bevel every edge, exaggerate thickness, and keep the silhouette simple enough to read in one glance.

- Bevel all hard edges by 2–5% of the object's size so the toon shading catches a highlight.
- No part thinner than 0.08 m; thicken chair legs, lamp posts and railings.
- Tops are wider than bases (roofs overhang, tree crowns are big, mushrooms not sticks).
- Use 2–4 big colour areas per object; detail comes from shape, not texture.
- Foliage and rocks use flat shading (visible facets); people, furniture and buildings use smooth shading.

| Asset type | Triangle budget | Materials |
| --- | --- | --- |
| Avatar (all parts together) | 2,500–4,000 | 1 shared palette material |
| Small prop (cup, plant, chair) | 100–600 | 1 |
| Large prop (desk, sofa, tree) | 400–1,500 | 1 |
| Building or room shell | 1,500–5,000 | 1–2 |
| Whole Space on screen | under 150,000 | as few as possible |

## Shading, outlines and lighting

Every surface uses three.js `MeshToonMaterial` with one shared 3-step gradient map, plus an inverted-hull outline; this is the whole look and it is cheap on phones.

- **Toon ramp.** One 3×1 gradient texture with nearest filtering: dark 43%, mid 74%, light 100%. All toon materials share it.
- **Outlines.** A back-face copy of the mesh, scaled up 3–6% for small parts and 1–2% for large ones, in `#221A2E` (deep plum, never pure black). Skip outlines on tiny details like eyes and flowers.
- **Sun.** One directional light, warm white `#FFF4E0`, intensity 1.8, from high and to the side. It never moves within a Space.
- **Sky fill.** Hemisphere light, sky `#E8F4FF`, ground `#6A7A4A`, intensity 1.35, so shadows stay coloured, not grey.
- **Shadows.** Soft shadow map, 2048 px on desktop and 1024 px on phones, only around the camera.
- **Glow.** Lamps and screens use unlit `MeshBasicMaterial` so they look lit. Add a small point light only for one or two hero lamps.
- **No post-processing in v1.** Bloom or ambient occlusion can come in Phase 5 behind a quality setting.
- **Time of day (later).** Swap the sun and sky colours for evening and night presets; never add realistic sky.

## Colour palette

All models colour from one shared palette texture, so the hex values below are the only colours in the world; add a colour here before using it anywhere.

**World**

| Name | Hex | Used for |
| --- | --- | --- |
| Grass | `#7CC75A` | Ground, lawns |
| Grass shade | `#5DBD52` | Bushes, grass variation |
| Foliage | `#4FAE46` | Tree crowns |
| Soil | `#9A6A43` | Ground edges, pots |
| Path sand | `#ECD9A8` | Paths, plazas |
| Stone | `#A8A39A` | Foundations, rocks |
| Wood | `#8A5A3B` | Beams, doors, desks |
| Wall cream | `#F5E6C8` | Walls, interiors |
| Roof red | `#E0553F` | Roofs, awnings |
| Water | `#5BBBE8` | Ponds, fountains |
| Glass | `#9FDCF5` | Windows, screens off |
| Lamp glow | `#FFE08A` | Lamps, screens on |
| Outline | `#221A2E` | All outlines |
| Sky | `#A6DCF5` | Background |

**Skin tones** (offer all 8, no default): `#FBE0CC` `#F3CFB0` `#E9B98F` `#D9A07A` `#C68A5E` `#A8724C` `#7E5234` `#5A3A26`

**Hair:** `#161616` `#3B2A20` `#6B4428` `#B5713A` `#E8C35A` `#E9E4DA` `#E86A9A` `#5B8DEF` `#6FCF7E` `#9B6AD6`

**Clothing:** `#1F9E8A` teal · `#F2C230` sunflower · `#E8743A` orange · `#D94F5C` cherry · `#3E7BD6` blue · `#6A4AA0` grape · `#2D3A5C` navy · `#B9A77C` khaki · `#F6F6F6` white · `#3A3A48` charcoal

**UI:** panel `#FFF8EC`, panel border `#221A2E`, primary button `#F2C230` with text `#3A2A20`, confirm `#6FCF7E`, danger `#E0553F`, name tag `#2B2540` at 92% with white text.

Orgs can pick one accent from the clothing list for their flags, carpets and name-tag edge; the rest of the palette stays fixed.

## Characters

Avatars are 1.9 m chibi figures, about 2.3 heads tall, built from swappable parts on one shared skeleton, so every outfit works with every animation.

**Proportions**

| Part | Share of height | Notes |
| --- | --- | --- |
| Head (with hair) | 42% | Big round head carries all the personality |
| Torso | 32% | Short, slightly pear-shaped |
| Legs and feet | 26% | Short legs, big rounded shoes |
| Arms | reach mid-thigh | Round hands, no separate fingers |

**Face.** Tall oval eyes with one white highlight, small smile, blush dots. Eyes and mouth are textures on a face plane, so expressions are a texture swap, not a new model.

**Modular parts** (each is its own small glTF that snaps to the skeleton):

1. Body base: 3 builds (narrow, regular, round), any skin tone
2. Hair: 12 styles at launch (short, curly, buzz, bob, long, ponytail, bun, braids, afro, spiky, side part, covered by headwear)
3. Top: hoodie, tee, shirt, jacket over tee, sweater, dress, kurta
4. Bottom: jeans, shorts, skirt, trousers
5. Shoes: sneakers, boots, sandals
6. Accessories: glasses, headphones, cap, beanie, scarf, backpack

Each part has 1–3 colour slots that players fill from the palette, so a few models give thousands of looks. The avatar record stores part ids plus colour ids only.

**Expressions** (face textures): neutral, happy, laughing, surprised, sleepy, talking A and B. When LiveKit says someone is speaking (Phase 3), the mouth flips between talking A and B.

**Animations** (one shared rig):

| Animation | Phase | Loop |
| --- | --- | --- |
| Idle (breathing, blink) | 1 | yes |
| Walk | 1 | yes |
| Run | 1 | yes |
| Wave | 1 | no |
| Sit on chair | 2 | yes |
| Talk gesture | 3 | yes |
| Emotes: clap, dance, thumbs up, think | 5 | mixed |
| Build or place | 4 | no |

Motion is bouncy: a little squash on each step, overshoot on waves, and 0.15 s blends between animations.

## World and environment kits

The world is built from kits of grid-snapped pieces (floors, walls, props) rather than one big model, so the same pieces power hand-made Spaces now and player building in Phase 4.

| Kit | Phase | Pieces |
| --- | --- | --- |
| Starter plaza | 1 | Grass tile, path tile, 2 trees, bush, rock, lamp post, bench, fountain |
| Office interior | 2 | Floor (wood, carpet), wall, wall with window, door, desk, office chair, monitor, plant, whiteboard, sofa, coffee table |
| Meeting and listening rooms | 3 | Round table, bean bag, speaker, rug, record player, stage platform, screen |
| Building kit | 4 | All of the above plus fence, stairs, roof pieces, shelves, kitchen set, colour-swap paint |
| Outdoor extras | 5 | Water edge, bridge, flower beds, campfire, seasonal decorations |

Rules for every piece:

- Snaps to the 1 m grid and rotates in 90° steps; small props may also snap to 0.25 m.
- Walls are 0.2 m thick and come in 1 m and 2 m lengths.
- Each Space has a visible ground edge (soil sides), like the preview, so it reads as a little island or room.
- Portals between Spaces (Phase 2) are glowing doorframes in the org's accent colour.

## UI and HUD style

The UI looks like the world: chunky rounded panels with dark outlines and a soft drop edge, like game buttons, but calm enough for work.

- **Fonts.** Fredoka (semi-bold) for titles, buttons and name tags; Nunito for chat and body text. Both are free Google Fonts under the Open Font License.
- **Panels.** Background `#FFF8EC`, 2 px outline `#221A2E`, 14 px corner radius, a 3 px darker strip at the bottom edge instead of a blurred shadow.
- **Buttons.** At least 44 px tall for thumbs. Pressed state moves down 2 px and loses the bottom strip.
- **Name tags.** Pill above the head, `#2B2540` at 92% with white Fredoka text; org accent as a 2 px left edge. A small green dot shows who is speaking.
- **Chat bubbles.** White pill with outline and a tail, above the name tag, fades after 6 s; the HUD chat log keeps the history.
- **Icons.** Thick-line rounded icons (Tabler or Phosphor "bold"), never thin hairlines.
- **Layout on phones.** Joystick bottom-left, action buttons bottom-right, chat collapses to a single button; nothing important within 24 px of the screen edges.
- **Motion.** Panels pop in with a small overshoot scale (0.9 to 1.0 in 150 ms).

## Asset pipeline

Every model is made or cleaned up in Blender and exported as one compressed `.glb` per piece. The client loads it with drei's `useGLTF`, then swaps its materials for the shared toon material at load time.

1. **Model in Blender** at real scale (1 unit = 1 m), facing +Z, origin at the bottom centre (feet for avatars).
2. **Colour by UV-mapping onto the palette texture.** One 256×256 image of flat swatches from the Colour palette section, so a whole Space can share one material.
3. **Rig avatars once.** All bodies, clothes and hair are weighted to the same skeleton; animations live in a separate `anims.glb`.
4. **Export glTF binary** (`.glb`), apply transforms, no cameras or lights.
5. **Compress** with `gltf-transform` (meshopt + texture resize). Target under 150 KB per prop and under 600 KB per avatar part set.
6. **Name files** `kit_piece_variant.glb`, for example `office_desk_wide.glb`, `hair_bob.glb`, `top_hoodie.glb`.
7. **Put them** in `apps/client/public/assets/<kit>/`, with a `catalog.json` listing id, grid size, colour slots and phase. Building and the avatar editor read only this catalog.

To start fast, use free CC0 packs (free for commercial use, no credit needed) and re-colour them to our palette: KayKit by Kay Lousberg (for example [Prototype Bits](https://kaylousberg.itch.io/prototype-bits), which ships glTF files), Furniture Bits, Forest Nature Pack and City Builder Bits; Quaternius (nature and Universal Base Characters); and Kenney's 3D kits. Check the licence file inside every download, because a few packs have paid extended versions with different terms. Characters should become our own models by Phase 3 so AuraHouse has a recognisable look.

## Phone performance budget

AuraHouse must hold 60 fps on a mid-range phone browser (around a 2022 Android phone) with 20 avatars in view, and the art budgets above are set to make that possible.

| Measure | Phone | Desktop |
| --- | --- | --- |
| Draw calls per frame | under 120 | under 300 |
| Triangles on screen | under 150,000 | under 500,000 |
| Shadow map | 1024 px | 2048 px |
| Pixel ratio | capped at 1.5 | capped at 2 |
| Download to enter a Space | under 8 MB | under 15 MB |
| Avatars fully animated | nearest 20 | nearest 40 |

- Repeated props (trees, chairs, floor tiles) use instanced meshes, so 100 chairs cost one draw call.
- Avatars beyond the limit, or over 30 m away, drop to a simpler model and stop animating.
- A Low / High quality setting turns off shadows and outlines on weak devices.

## What this changes in the plan

The stack and server stay exactly the same; only what the client draws, and the Phase 4 building model, change.

| Phase | Change |
| --- | --- |
| 0 Foundations (done) | Nothing. React Three Fiber, drei and the 3D test scene stay. |
| 1 Walk together (now) | Add the follow camera (50° pitch, 90° snap turns, zoom). Avatar is a toon-shaded placeholder (sphere head, cylinder body, outline) in the chosen colours. Starter plaza from a free CC0 pack. Name tags and chat bubbles in the UI style. |
| 2 Orgs and gates | Office kit, portals as glowing doorframes, org accent colour. Org UI in the chunky panel style. Avatars stay as the Phase 1 placeholder. |
| 3 Voice, video, Aura | Talking mouth driven by LiveKit speaking state, listening-room kit, our own character models replace the placeholders. |
| 4 Building | "Voxel building" becomes **kit building**: place catalog pieces on the 1 m grid, rotate in 90° steps, recolour from the palette. |
| 5 Polish | Avatar customiser (skin, hair, top, colours), emotes, quality setting, optional bloom, time-of-day presets. |
| v2 Studio and games | Games use the same toon style and catalog; game-specific kits (cars, tracks, arenas) follow these rules. |

The architecture summary's open question (voxels or low-poly) is closed: **cartoon 3D, toon-shaded, raised follow camera, kit building.**

## Do and don't

Check every new asset against this list before it goes into the catalog.

| Do | Don't |
| --- | --- |
| Colour only from the palette texture | Add one-off colours or photo textures |
| Bevel edges and thicken thin parts | Leave razor edges or parts under 0.08 m |
| Keep 2–4 colour areas per object | Paint tiny detail that vanishes at camera distance |
| Use the shared toon material and outline | Use `MeshStandardMaterial`, metalness or realistic reflections |
| Model at 1 m = 1 unit, facing +Z, origin at base | Scale or rotate models in code to fix them |
| Test on a phone from the default camera | Judge an asset only up close in Blender |
| Make avatars the brightest thing on screen | Use saturated colours on large walls and floors |
| Use outline colour `#221A2E` | Use pure black anywhere |
