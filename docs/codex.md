# Build a room with Codex

Start with [the local setup](../README.md#take-a-seat). Open this repository in Codex. Give it one change at a time. Keep a local checkpoint when the result feels right.

## 1. Put a real project on the laptop

> Read content/site.json and src/pages.ts. Keep the #study link. Replace the second project with the title, one-sentence problem and HTTPS link I provide below. Add both languages. Leave the remaining entries intact. Check the link with the keyboard on the laptop panel.

Work opens `#projects`. Direct links such as `?lang=zh#journal` also work. The browser renders titles as text. You can edit the JSON directly.

## 2. Change what the visitor sees

> Use my licensed public/prints/bay.webp as the first print with id bay. Add a short bilingual caption and keep the existing prints after it. Check the frame, next button and gallery at 390 and 1440 pixels. Run npm run check.

Use a portrait image for the frame and a landscape image for the second entry. The closed window crops the second print to about 2.62:1. Set focus between 0 and 100. The last print opens from the plate. Only add media you can redistribute. Remove location metadata before copying anything. Everything in public/ is included in dist/.

## 3. Make the place feel different

> Inspect src/room/walk.ts and src/room/sundial.ts. Start the room at 17:30. Keep the sunlight, time display and shadows in sync on the first frame. Change the time manually, open Inside the build and return. Confirm that my chosen time survives.

For a new interaction, follow one object from the ray hit in `src/room/walk.ts` through `spot()` in `src/main.ts` to `renderPage()` in `src/pages.ts`. Keep an equivalent button in Objects. The five-part tour uses the existing renderer, then restores its camera when the panel closes.

## 4. Verify and publish your own copy

> Run npm run build and npm run preview. Inspect /, /?lang=zh, /#study and /#court at desktop and phone widths. Test the door, album, turntable, Escape and reduced motion. Report any missing files or console errors. Stop before deployment.

Serve the **contents** of `dist/` with a static host. Keep its notices. Subpaths work because Vite uses a relative base and panels use URL fragments. For GitHub Pages in your own repository, select GitHub Actions in Settings → Pages and use [a Pages workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) with Node 24, `npm ci`, `npm run build` and `dist/` as the artifact. The included workflow only checks the build.
