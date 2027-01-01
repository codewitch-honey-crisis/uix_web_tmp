# uix_web

UIX's website: the documentation, and the designer, which lays out screens and generates the C++ for them.

```
npm install
npm run dev
```

| | |
| --- | --- |
| `npm run dev` | The site, for working on it. |
| `npm run build` | The site, into `dist/`, with the WebAssembly that's there already. |
| `npm run wasm` | The WebAssembly, if what it's made from has changed. (`npm run wasm -- -Force` makes it anyway.) |
| `npm run site` | Both, in that order. **This is the one to publish with.** |

`dist/` can go on GitHub Pages as it is. It expects to be at `/uix_web/`. For anywhere else, set `UIX_WEB_BASE` first, to `/` or `/another_name/`.

## The documentation

It's read from GitHub, so what's shown is what's been pushed. To see your own copy, serve your clone of
[uix](https://github.com/codewitch-honey-crisis/uix) with anything that allows CORS, and say where it is:

```
npx http-server <your uix folder> --cors -p 8099
VITE_DOCS_REPO=http://localhost:8099/ npm run dev
```

`src/assets/logo.svg` and `src/assets/gallery.png` are copies of `logo.svg` and `docs/images/gallery.png` in the uix repository.

## The designer

`src/designer/`:

| | |
| --- | --- |
| `schema.js` | Every control, and what each has to set. The toolbox, the properties, the WebAssembly's calls and the C++ all come from it. |
| `formats.js` | The kinds of pixel. |
| `model.js` | The project: plain data, never changed in place. |
| `engine.js` | What talks to the WebAssembly. |
| `Surface.jsx` | What the mouse does on the screen that's being designed. UIX draws the screen itself. |
| `generator/` | The C++. `ui.js` makes the screens, and each platform is an object in `TARGETS`, in `index.js`. |
| `gfx_web/` | Copies of gfx_web's generators. |
| `wasm/` | What `build-web.ps1` made. It's checked in, so the site builds without Emscripten. |

`public/icons/icons.json` is a copy of gfx_web's.

**To add a control:** put it in `schema.js`, and in `make()` in `wasm/src/designer.cpp`. If it has a setting that no other control has, that goes in `designer.cpp` as well. If a setting is more than one call in the C++, it goes in `SPECIAL` in `generator/ui.js`.

Three kinds aren't just put in a panel. A tab view and a tile view only have pages in them, whose size `layout()` in `model.js` works out as UIX does. A message box is listed under its screen, and is open while it's selected. A radio group isn't a control: it's a name that its buttons have.

**To add a chip to the Arduino target:** put it in `CHIPS` in `generator/arduino.js`, with some pins to begin with. The user's own pins are in a file that the project has, and not in the designer.

**To add a platform:** write an object like the one in `generator/desktop.js`, and add it to `TARGETS`. There's a list of what it needs in `generator/index.js`.

## The WebAssembly

`wasm/` is UIX and GFX, compiled with Emscripten, once for each kind of pixel. `build-web.ps1` builds it. If there's no Emscripten in `.emsdk`, it gets it, which takes a while the first time. It needs git, CMake and Ninja, and finds the last two in Visual Studio if they aren't on the path. It works in PowerShell on Windows, and on Linux too.

It gets UIX's release from GitHub (`UIX_GIT_TAG` in `wasm/CMakeLists.txt`), and UIX gets GFX's. To build with a copy of your own, use `-UixDir`. If there's a `gfx` folder beside it, that's used too.
