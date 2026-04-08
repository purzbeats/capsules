# Capsules Visual Style Guide

## Reference
Frosted translucent 3D capsules inspired by macOS Sequoia wallpaper aesthetic. The look sits between luxury product photography (furniture/cosmetics editorial) and Apple's signature frosted glass UI language.

## Mood
Soft, expensive, glassy. Like capsules you'd see in a skincare ad or a high-end furniture catalog — tangible enough to pick up, ethereal enough to glow.

## Camera
- **Orthographic** — no perspective distortion. Every capsule reads at the same scale regardless of depth.
- **Fill the frame** — capsules should extend edge-to-edge, cropped at viewport boundaries. Minimal background showing.
- **Responsive** — column count and sizing recalculate from viewport dimensions.

## Layout
- **Columnar grid** — vertical capsules in tight columns.
- **3-row structure** — tall capsules dominate the center, short squat lozenges peek at top and bottom rows.
- **Dramatic height variation** — alternating tall/medium between columns, not uniform.
- **Tight spacing** — columns nearly touch, small consistent gaps showing the warm background.

## Material
- **MeshPhysicalMaterial** with transmission (frosted glass, not plastic).
- **Zero clearcoat** — the single biggest anti-plastic rule.
- **High roughness (0.42)** — frosted, not glossy.
- **Near-zero specular (0.02)** — no white hotspot highlights.
- **Low env map intensity (0.2)** — subtle reflections, not mirror.
- **Transmission 0.68, thickness 2.0, IOR 1.4** — lets the backdrop gradient bleed through softly.
- **Attenuation color #f8d0e8** — warm pink tint as light passes through the glass.

## Gradients (Per-Capsule)
- Baked as **vertex colors** on the geometry, not shader uniforms.
- **Multi-stop ramps** with smoothstep interpolation (like Blender color ramps).
- Each capsule gets a random ramp from the palette.
- **Saturation boost** of 1.15x applied during bake.
- Gradient runs along the capsule's Y axis (top to bottom).

### Gradient Design Rules
These rules apply when creating ramps for any color palette — not just pink/cyan.

1. **Symmetry or intentional flow.** Every ramp should either be symmetric (same color at t=0 and t=1, peak in the middle) or have a clear directional flow (light top → saturated bottom, or vice versa). Never random splotchy stops.

2. **Pale endpoints.** Ramps should start and end with a pale/desaturated version of the palette. The intense color lives in the middle. This ensures the capsule caps (top/bottom curves) always feel light and airy, with the punch in the body.

3. **Max 2 hue shifts per ramp.** A ramp can transition through at most 2 distinct hues (e.g. pink → cyan, or magenta → white → magenta). More than 2 creates visual noise. The transition should feel like one smooth idea, not a rainbow.

4. **Smoothstep all transitions.** Never linear blending — always use smoothstep (`t*t*(3-2t)`) at each stop boundary. This prevents harsh banding and keeps the frosted glass feeling organic.

5. **Include "breathing room" ramps.** Every palette must have at least 1-2 ramps that are very subtle — near-monochrome with gentle value shifts. These act as visual rests between the more saturated capsules. Without them the composition feels exhausting.

6. **Saturation lives in the midtones.** The most saturated color in a ramp should appear between t=0.25 and t=0.75. The first and last 25% of the ramp should always be less saturated than the center. This creates the illusion of light wrapping around the form.

7. **One accent hue max.** If the palette has a primary hue (e.g. pink) and an accent (e.g. cyan), a single ramp should have at most one accent moment — not both accent colors. Accents should feel like they're appearing through the glass, not competing.

8. **Value contrast within a ramp.** Every ramp needs at least a 30% lightness difference between its lightest and darkest stop. Flat ramps with no contrast look like solid plastic, not glass.

9. **Test ramps at all capsule heights.** A ramp that looks great on a tall capsule might look like a flat blob on a short lozenge. Ensure the key color transition happens in the central 50% of the ramp so it's visible regardless of capsule aspect ratio.

## Shader Effects (onBeforeCompile)
- **Dual Fresnel rim:**
  - Soft rim: `pow(fresnel, 1.5) * 0.3` — broad white-pink edge scatter.
  - Hard rim: `pow(fresnel, 4.0) * 0.25` — crisp bright silhouette edge.
- **Inner glow:** `diffuseColor.rgb += diffuseColor.rgb * 0.1` — subtle self-illumination.
- **Frosted noise normal perturbation:** Simplex noise at scale 12-18, strength 0.10-0.16 — micro-texture on the surface.

## Palette System

Palettes are named collections of ramps + scene colors, selected by seed or `?palette=X`. Each palette is self-contained — ramps never mix between palettes.

Current palettes: `rosecyan`, `peach`, `mint`, `lavender`, `ocean`, `sunset`

### Palette Construction Rules

These rules govern how to build a new palette. They were derived from analyzing what makes the good palettes (peach, ocean, lavender) feel cohesive and what made early mint versions fail.

1. **Background ≈ ramp endpoints in lightness.** The scene `bg` color and all ramp endpoint colors (t=0 and t=1) should be within ~5% lightness of each other, targeting 85-92% lightness. If bg is lighter than endpoints, capsules look like dark objects on a bright wall. If endpoints are lighter than bg, capsules glow unnaturally. They should feel like the same material.

2. **Midpoint lightness range: 55-70%.** The saturated center of each ramp (t=0.3 to t=0.7) should sit at 55-70% lightness. Darker than 50% looks heavy and foreign. Lighter than 75% washes out. The sweet spot is ~20-30% value difference from the endpoints.

3. **Stay in one hue family.** A palette's ramps should all live in the same ~60° hue arc. Peach lives in warm orange-coral. Ocean lives in blue. Lavender in purple. Mint in teal-green. The one exception: a single crossover ramp per palette that gently bridges to a neighboring hue (ocean → pink, mint → warm grey). Never more than one crossover.

4. **Backdrop is a softer echo of the ramps.** The scrolling backdrop gradient should use the same hue family as the ramps but at ~70-80% lightness — between the bg and the ramp midpoints. If the backdrop is too saturated, it creates a spotlight effect when scrolling. If too light, it washes out. It should feel like a tinted fog, not a colored wall.

5. **Attenuation color matches the palette.** The glass attenuation tint should be a light, desaturated version of the palette's primary hue — roughly matching the ramp endpoint colors. This ensures light passing through the glass feels consistent with the color world.

6. **No pure whites.** The lightest stop in any ramp should be a tinted off-white in the palette's hue family, never above ~93% lightness. Pure white blows out through transmission and creates harsh contrast. Use the palette's bg color as a reference ceiling.

7. **Ramp variety within constraints.** Every palette needs:
   - 1-2 breathing room ramps (subtle, <15% value swing)
   - 2-3 standard symmetric ramps (pale → saturated → pale)
   - 1 inverted ramp (saturated → light center → saturated)
   - 1 crossover ramp max (gentle bridge to neighboring hue)
   - 1-2 directional ramps (asymmetric flow)

8. **Test the scrolling backdrop.** Because the backdrop scrolls horizontally, its lightest and darkest points will alternate behind the capsules. The brightness difference between the backdrop's lightest and darkest stops should be <20% — enough to see color movement, not enough to create a spotlight.

### Palette-Specific Color Notes
- **Rose Cyan:** Pink/magenta primary, cyan accent. Warm pink bg.
- **Peach Coral:** Orange/coral primary, no accent hue. Warm peachy bg. The gold standard for cohesion.
- **Mint Teal:** Teal/green primary, one subtle warm crossover. Cool minty bg.
- **Lavender:** Purple/violet primary, one pink crossover. Soft purple bg.
- **Ocean:** Blue primary, one pink crossover. Cool blue-grey bg.
- **Sunset:** Warm red-orange primary, one pink-magenta crossover. Warm salmon bg.

## Post-Processing Stack

Uses **pmndrs `postprocessing`** library (not Three.js built-in). The Three.js EffectComposer/UnrealBloomPass has framebuffer corruption issues (black squares) with orthographic cameras and certain GPU drivers. The pmndrs library is architecturally more stable.

### Composer Setup
- **No HalfFloatType** on the composer — causes black square artifacts on some NVIDIA drivers.
- **Multisampling: 4** (capped at `renderer.capabilities.maxSamples`) — hardware MSAA on the framebuffer.
- **Force even dimensions** on init — odd pixel sizes can corrupt mipmap chains.

### Effect Passes (in order)
1. **RenderPass** — base scene render.
2. **BloomEffect** (pmndrs)
   - Intensity: 0.4
   - Luminance threshold: 0.7
   - Luminance smoothing: 0.3
   - Mipmap blur: true
   - Goal: soft dreamy editorial glow. Luxury cosmetics/furniture ad feel.
3. **NoiseEffect** (film grain)
   - Blend function: SOFT_LIGHT
   - Opacity: 0.12
   - Premultiply: true
   - Goal: subtle photographic texture. Prevents the image from feeling too digital/sterile.
4. **SMAAEffect** — HIGH preset. Anti-aliasing cleanup.
5. **ChromaticAberrationEffect** (separate pass — cannot merge with other effects)
   - Offset: 0.0008
   - Radial modulation: true
   - Modulation offset: 0.3
   - Goal: very subtle RGB fringing at viewport edges, like a real lens.

### What NOT to use
- **Three.js UnrealBloomPass** — black square artifacts on ortho cameras.
- **Three.js SAOPass / pmndrs SSAOEffect** — black square artifacts with ortho cameras and transmission materials. Use the Fresnel-based fake contact shadow in the material shader instead.
- **DepthOfFieldEffect** — meaningless with orthographic camera (everything is at the same depth).
- **HalfFloatType on composer** — triggers driver bugs on some NVIDIA GPUs.

### Ramp Weighting
- ~88% of capsules get dramatic gradient ramps (indices 1+)
- ~12% get breathing room ramps (index 0) — rare subtle accents, not equal players

## Scrolling Backdrop
The backdrop is a wide (4096x1024) tileable texture that scrolls horizontally at 0.008 units/sec. This creates a slow ambient color drift across all capsules, like light moving through the scene.

- Texture wraps on X axis (`RepeatWrapping`), clamps on Y.
- Built by painting the palette backdrop stops as a horizontal gradient (doubled for seamless tiling), with a subtle vertical white overlay at edges.
- The mid-tone of the palette fills the canvas first, then the gradient is overlaid at 50% opacity — this prevents the scroll from creating brightness spotlights. The effect should be a hue shift, not a brightness shift.

## Lighting
- **Ambient:** `#ffe8f0` at 1.0 — warm fill everywhere.
- **Key directional:** `#fff0f6` at 0.9 from upper-right-front.
- **Fill directional:** `#ffe0ec` at 0.5 from lower-left.
- **Rim directional:** `#f0e0f0` at 0.3 from behind — subtle edge separation.
- No point lights. No harsh shadows. Even, soft, diffuse.

## Tone Mapping
- **LinearToneMapping** at exposure 1.0.
- Not ACES (shifts hues toward red).

## Seed & Palette System
- `?seed=X` — deterministic layout and ramp selection. If omitted, random seed assigned and URL updated.
- `?palette=X` — override palette by name. If omitted, seed picks one deterministically.
- `?nofx` — disable all post-processing (debug mode).
- **R key** or Randomize button — new random seed + palette.
- **S key** — save pixel-perfect screenshot (hides overlays, renders clean frame, downloads PNG).

## Anti-Patterns
- Plastic/glossy look (clearcoat, high specular, low roughness)
- Sharp white specular dots
- Purple/indigo where cyan should be
- Cool grey background gaps
- Perspective camera distortion
- Uniform capsule heights (needs variation)
- Over-saturated reds masquerading as pink
- Near-white (#fef+) stops in ramps — blow out through transmission. Use tinted off-whites.
- SSAO/SAO with orthographic cameras — always produces artifacts
- HalfFloatType on pmndrs EffectComposer — driver-specific black squares
