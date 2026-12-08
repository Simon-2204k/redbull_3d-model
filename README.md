
# Red Bull Racing No. 6 — 3D Model

An interactive 3D showcase of the No. 6 Red Bull Racing Formula 1 car, featuring detailed materials, studio lighting, and an orbitable web viewer.

[View on Sketchfab](https://sketchfab.com/models/316c859e5a624d6cbf7d2081dcd874a7)

## About the project

I created this project to explore how a detailed race car can look convincing in a real-time browser viewer. I used Blender and Python to shape the car from reference images, develop its textures, and set up the studio presentation. The reference views guided the visible proportions and livery, with estimates for dimensions and hidden surfaces.

## Model details

- Deep-blue bodywork, a bright yellow nose, and Red Bull Racing livery
- Directional wear on the Pirelli slick tyres and white sidewall markings
- Blue rim rings, open graphite spokes, and centre-lock hubs
- Carbon-fibre finishes on the wings, floor, and suspension
- Detailed cockpit halo, sidepods, and rear diffuser
- Embedded textures, including normal and roughness maps for the tyres and carbon fibre

## Tools used

| Tool | Purpose |
| --- | --- |
| Blender | Geometry, materials, studio lighting, and rendering |
| Python | Geometry and texture generation, plus GLB optimisation |
| Three.js and React Three Fiber | Web viewer with orbit and zoom controls |
| Sketchfab | Online model presentation |

## Project files

| File | Purpose |
| --- | --- |
| `Red-Bull-Studio-06.glb` | Textured model for websites and 3D viewers |
| `Red-Bull-Studio-06.blend` | Editable Blender scene with a studio camera and lighting |
| `Red-Bull-Studio-06-Web-Kit.zip` | GLB, HDR studio lighting, contact-shadow texture, preview image, and a React Three Fiber component |

## Use it on a website

1. Extract the web kit and copy `public/racing-studio` into your project's `public` folder.
2. Add `RacingStudio.jsx` to your React project. It uses `three`, `@react-three/fiber`, and `@react-three/drei`.
3. Render `<RacingStudio />` on your page. If you already have a Three.js viewer, you can load the GLB directly into that scene.

## Credits

This is a fan-made 3D showcase. Red Bull Racing, Pirelli, and sponsor marks belong to their respective owners. The studio lighting incorporates a CC0 environment by Greg Zaal.
