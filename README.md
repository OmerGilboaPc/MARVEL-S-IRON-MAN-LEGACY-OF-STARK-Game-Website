# Marvel's Iron Man: Legacy of Stark (website)

The site for the game. It is plain HTML, CSS and JavaScript with no build step
and no dependencies. Open `index.html` in a browser to see it, or upload the
folder to any static host such as GitHub Pages, Netlify or Cloudflare Pages.

## What it does

Scrolling is a descent. The page starts above a cloud deck at sunrise, drops
through the cloud into a city, and ends at street level. The whole backdrop is
drawn live with WebGL2, and "Fly the city" hands the visitor the controls.

| Input | Steer | Faster | Slower | Leave |
| --- | --- | --- | --- | --- |
| Mouse and keyboard | Mouse, arrows or WASD | Shift or click | Space | Escape |
| Touch | Drag | Boost button | | Land button |

## Changing things

Start with `js/config.js`. It holds the trailer, screenshots, store links,
platforms, release date and legal line. Empty entries stay hidden on the page.

| File | Contents |
| --- | --- |
| `js/config.js` | Content you will update often |
| `index.html` | Headlines and copy |
| `css/style.css` | Layout, type and colour |
| `js/world.js` | City, clouds, 3D title and flight. `POSES` sets the camera for each section |
| `js/main.js` | Scrolling, sound and controls |

The site is set up for GitHub Pages at https://omergilboapc.github.io/MARVEL-S-IRON-MAN-LEGACY-OF-STARK-Game-Website/
If it moves to another address, update `og:url` and `og:image` in `index.html`.

## Notes

- Resolution adapts to the visitor's frame rate. Visitors who ask for reduced
  motion get still views, and browsers without WebGL2 get a plain version.
- The city is a mood piece for the site, not game footage. No character art or
  Marvel logos are included.
- The typeface is Saira, under the SIL Open Font License (`assets/fonts/OFL.txt`).
