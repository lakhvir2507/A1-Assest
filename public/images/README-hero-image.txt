hero-neighborhood.png is the panoramic illustration used as the Phase 1
scene artwork. It is rendered by components/Scene.tsx, anchored to the
bottom-center of the viewport, full width, inside .scene-art-wrap.

If a newer Studio render is meant to replace this (e.g. saved to
public/art/...), update the <img src> in components/Scene.tsx to point
to the new path and confirm its exact aspect ratio so the anchored
effects (steam, halos, glints, bulb chase) can be re-aligned.
