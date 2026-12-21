# Working on Coastal Home

- Read the visitor's brief and `content/site.json` first. Keep text changes there. Both languages and all print IDs matter.
- The room and the tour borrow the same renderer. Close a tour before starting another one. Preserve camera, time and window state on return.
- Keep assets local and licensed. Never import a photo library, private journal, paid track or credential. Anything in `public/` ships in the build.
- Use Node 24 and `npm ci`. Run `npm run build` after changes. For visual edits, check a desktop and phone viewport, the keyboard, touch controls and reduced motion. Test both the main scene and a direct `?lang=zh#study` entry.
- Keep the app usable from a subdirectory. Use `asset()` in TypeScript and relative links in the document.
- Ask the owner before publishing a build or changing a remote.
