# Monsoon drive experiments
1. Overcast sky, softened sun and cool fog (26–57 s), existing shaders, zero new draws.
2. Water film with stretched road reflections and puddles (26–57 s), asphalt shader, zero extra scene renders.
3. Refracting drops, longer trails and aligned blade clearing (26–43 s), existing canvas and pass, zero extra draws.
4. Wrapped wheel, roof trim and moving flower fringe (8–43 s), reuse meshes, up to two draws.
5. Bilingual overhead boards, toll panel, median paint and houses (36–57 s), merged geometry, three draws.
6. Traffic placement, cargo artwork and wheel spray (0–7 and 44–57 s), two draws.
7. Cool wet grade (26–57 s), reuse finish pass.
8. Roof, glass, motor and wet tyre mix (20–36 s), up to three audio nodes.

Keep the heavier geometry and shader setup in a dynamic import after the first render. Preserve dry presets and use the existing branch for the comparison.
