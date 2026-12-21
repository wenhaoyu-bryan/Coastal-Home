# Coastal Home

[中文指南](docs/zh.md) · [Build with Codex](docs/codex.md) · [Wenhao’s personal site](https://wenhaoyu-bryan.github.io/)

A walkable portfolio in a seaside camper. The laptop opens your projects, the notebook holds your writing and the frame opens a gallery. Pull a divider across the room to see the triangles under the wood.

![A split view of the live wireframe and the sunlit table](docs/inside.jpg)

## Take a seat

Use Node.js 24 and a browser with WebGL 2.

```sh
git clone https://github.com/wenhaoyu-bryan/Coastal-Home.git
cd Coastal-Home
npm ci
npm run dev
```

Open the local address Vite prints. Drag to look, use **WASD** or the touch stick to move and **E** to use the door. **Objects** opens a keyboard-friendly menu. Choose **Inside the build** to explore the mesh, materials, lighting, a basketball shot and pointer picking. Use **Esc** to return.

## Make it yours

Open this folder in Codex. Paste the following, adding your two project links and one paragraph.

> Read AGENTS.md and content/site.json. Keep the interactive tour first. Replace the remaining sample projects and journal with the material below in English and Chinese. Leave the room geometry alone. Run npm run build and show me a local preview. Do not publish.

| Change | Start here |
| --- | --- |
| Title, writing, links and prints | [content/site.json](content/site.json) |
| How a physical object opens a panel | [src/main.ts](src/main.ts) and [src/pages.ts](src/pages.ts) |
| Camera, light and the hinged window | [src/room/walk.ts](src/room/walk.ts) |
| Wireframe comparison and shot replay | [src/study](src/study) |
| Local audio and the volume through the window | [src/sound.ts](src/sound.ts) |

Run `npm run build` to check the content and generate `dist/`. Run `npm run preview` to inspect the static build. [More prompts and publishing steps](docs/codex.md).

![The starter at the table with five original prints available](docs/home.jpg)

The starter includes original prints, two instrumental loops and the shot replay. The personal site has its own writing, albums, streaming integrations and full basketball game. No account, API key or media download is needed to run this example after installation.

[MIT](LICENSE) © 2026 Wenhao Yu. See [asset sources and third-party licenses](THIRD_PARTY.md).
