# Carlos Humberto Jhon — Interactive 3D Portfolio

> **Unofficial fan project.** This is not an official Minecraft website. I have no affiliation with the Minecraft team, Mojang Studios or Microsoft. Neither Mojang Studios nor Microsoft has approved, sponsored or endorsed this project.

[Explore the portfolio](https://ch-26.github.io/)

I’m Carlos Humberto Jhon, a Computer Science Technology student at John Abbott College. I built this site for my Job Preparation portfolio project. I wanted employers to be able to go straight to my projects and résumé, while giving curious visitors a chance to explore a house I designed.

## Explore the house

Choose a destination on the wooden signs outside or use the navigation bar inside. The left and right arrow keys cycle through rooms. Escape closes an open menu or takes you outside.

| Destination | What you can do |
| --- | --- |
| Projects | Browse Hellbound, TravelFinder and this portfolio on the desk monitor. |
| About Me | Open the bedroom chest and select an item to read its story. Try rearranging the items. |
| Library | Open the book and turn the pages to read about my education, skills and upcoming internship. |
| Music | Choose a disc in the jukebox and keep listening as you explore. |
| Contact | Select the diamond sword for LinkedIn or the iron sword for GitHub. |

## How I built it

I built the house in Minecraft, exported it with jmc2obj and prepared the model in Blender. I used JavaScript and Three.js to turn the model into a navigable website.

Two parts of the house took some extra work.

- **Getting through doorways.** A smooth camera curve can cut through a wall when it rounds a corner. I mapped the rooms and doorways in [stops.js](./stops.js). The [camera tour](./cameraTour.js) finds the route between rooms and guides the camera through those intermediate points.
- **Making the monitor usable.** The screen displays a real [HTML page](./monitor.html). The [monitor code](./monitorScreen.js) casts a ray from the camera to the screen and translates the hit into a position on the page so visitors can click links and scroll.

## Run locally

With Node.js and npm installed, run these commands from the repository root.

```sh
npm ci
npx vite
```

Open the local URL printed by Vite. To build both the portfolio and the monitor page for GitHub Pages, run `npx vite build`. The generated files go into `dist/`.

## Credits

- **Design inspiration** — [Jesse Zhou’s interactive portfolio](https://jesse-zhou.com/).
- **Game assets** — The house uses Minecraft textures. The interface also includes Minecraft item artwork, a book page and chest sounds. Minecraft is a trademark of Microsoft.
- **Jukebox** — “Dreiton” and “Taswell” by C418, and “Pigstep (Stereo Mix)” by Lena Raine.
- **Typography** — The site uses locally hosted Minecraft-style font files.

I claim no ownership of the third-party artwork, music, sounds or fonts. Their respective owners retain their rights. See the [Minecraft Usage Guidelines](https://www.minecraft.net/en-us/usage-guidelines) for guidance on using Minecraft branding and assets.
