// Puts licensed assets that can't be in the public repo into the app being built: today,
// the plastic-wrap overlays Now playing lays over album covers (sleeves/*.webp, from
// Pixelbuddha's Plastic Wrap Texture Overlays, cut down to 1024 px; listed in sleeves.json;
// left out of the public release),
// Marvin Visions Big Bold (Atelier Triay), licensed to Henry for pistonTV, for headings,
// tabs and the clock; the console models some tabs' backdrops show (background/products.ts), and the handhelds' screens. They're kept
// outside the repo, in ~/.config/vaportv (the font cut down to Latin characters, as WOFF2),
// and copied to src/renderer/public/private/, which git ignores. Without them (anyone
// else's build) pistonTV uses its free fonts, and those tabs the usual backdrop.
//
// The models are optimised first (optimiseModel, below): duplicate textures merged and single-colour ones made
// plain colours, textures to WebP at their own size, geometry meshopt-compressed. A tenth to a thirtieth of the size, so they load that much sooner; the results are
// kept in ~/.cache/vaportv/models, so it's done once per model, not every build.
//
// The models ship encrypted (AES-256-GCM: a 12-byte IV, then the ciphertext and its tag) as .vtm, so the build
// doesn't hand out plain .glb files; background/product/scene.ts decrypts them. The key lives beside them in
// ~/.config/vaportv/model-key (made here the first time), never in the repo, and electron.vite.config.ts builds
// it into the renderer. It deters casual copying only: the key ships in the app.
//
// The models built for pistonTV itself (OURS) are in the repo too, in models/, encrypted the same way: a build with the
// key but without the .glb files uses those. After changing one: node scripts/private-assets.mjs --repo, then commit.
//
//   node scripts/private-assets.mjs     (run by npm run dev / build / dist)
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createCipheriv, createHash, createHmac, randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const SOURCE = join(homedir(), '.config', 'vaportv')
const OUT = 'src/renderer/public/private'
const ASSETS = [
  { from: 'fonts/marvin-visions-big-bold.woff2', to: 'display.woff2', name: 'Marvin Visions Big Bold' },
  // Its other weights (Henry, 2026-12-04): Regular for titles outside the header bar, Medium for windows'
  // titles (Light until 2026-12-05), DemiBold for buttons. Check the licence covers them (a family licence) before a release.
  { from: 'fonts/marvin-visions-big-demibold.otf', to: 'display-demibold.otf', name: 'Marvin Visions Big DemiBold' },
  // The paper texture over the empty cards (Henry, 2026-12-05): his "cardboard-2" (800 px,
  // seamless) as light and dark specks on clear (each pixel's distance from the
  // mean grey as white or black, its alpha that distance), so it can lie on glass. WebP. (textures/noise.png, the film grain tried first, is kept there unused.)
  { from: 'textures/cardboard.webp', to: 'card-texture.webp', name: 'Card texture' },
  { from: 'models/ps3.glb', to: 'ps3.vtm', name: 'PS3 model' },
  { from: 'models/switch.glb', to: 'switch.vtm', name: 'Switch model', keepAttributes: true },
  // Henry's Steam Machine (steammachine.blend), its faceplate woodgrain (his wood.png) at export.
  { from: 'models/steam-machine.glb', to: 'steam-machine.vtm', name: 'Steam Machine model', keepAttributes: true },
  { from: 'models/wii.glb', to: 'wii.vtm', name: 'Wii model' },
  { from: 'models/wiiu.glb', to: 'wiiu.vtm', name: 'Wii U model' },
  { from: 'models/n64.glb', to: 'n64.vtm', name: 'N64 model' },
  { from: 'models/xbox360.glb', to: 'xbox360.vtm', name: 'Xbox 360 model' },
  { from: 'models/gamecube.glb', to: 'gamecube.vtm', name: 'GameCube model' },
  { from: 'models/psp.glb', to: 'psp.vtm', name: 'PSP model', keepAttributes: true },
  { from: 'models/saturn.glb', to: 'saturn.vtm', name: 'Saturn model' },
  { from: 'models/saturnjp.glb', to: 'saturnjp.vtm', name: 'Saturn (Japan) model' },
  { from: 'models/dreamcast.glb', to: 'dreamcast.vtm', name: 'Dreamcast model' },
  { from: 'models/ps2.glb', to: 'ps2.vtm', name: 'PS2 model' },
  { from: 'models/psx.glb', to: 'psx.vtm', name: 'PlayStation model' },
  { from: 'models/snes.glb', to: 'snes.vtm', name: 'SNES model' },
  { from: 'models/steamdeck.glb', to: 'steamdeck.vtm', name: 'Steam Deck model', keepAttributes: true },
  { from: 'models/nes.glb', to: 'nes.vtm', name: 'NES model' },
  { from: 'models/genesis.glb', to: 'genesis.vtm', name: 'Genesis model', keepAttributes: true },
  { from: 'models/megadrive.glb', to: 'megadrive.vtm', name: 'Mega Drive model', keepAttributes: true },
  { from: 'models/megadrivejp.glb', to: 'megadrivejp.vtm', name: 'Mega Drive (Japan) model', keepAttributes: true },
  { from: 'models/xbox.glb', to: 'xbox.vtm', name: 'Xbox model' },
  { from: 'models/egret29.glb', to: 'egret29.vtm', name: 'Arcade cabinet model', keepAttributes: true, textureSize: 2048 },
  // The Sega New Astro City, from photos (measuring only: astrocity_build/SOURCES.md). keepAttributes: its tube has no texture.
  { from: 'models/astrocity.glb', to: 'astrocity.vtm', name: 'Astro City cabinet model', keepAttributes: true },
  // Sega's Naomi Universal Cabinet, likewise (naomicab_build/SOURCES.md).
  { from: 'models/naomicab.glb', to: 'naomicab.vtm', name: 'Naomi cabinet model', keepAttributes: true },
  // Sammy's Atomiswave cabinet, likewise (atomiscab_build/SOURCES.md).
  { from: 'models/atomiscab.glb', to: 'atomiscab.vtm', name: 'Atomiswave cabinet model', keepAttributes: true },
  // The Studio backdrop's arcade stick (background/StudioBackdrop.tsx).
  { from: 'models/arcade-8bitdo.glb', to: 'joystick.vtm', name: '8BitDo arcade stick model' },
  { from: 'models/neogeo.glb', to: 'neogeo.vtm', name: 'Neo Geo model' },
  { from: 'models/neogeocd.glb', to: 'neogeocd.vtm', name: 'Neo Geo CD model', keepAttributes: true },
  { from: 'models/pcfx.glb', to: 'pcfx.vtm', name: 'PC-FX model' },
  // The Panasonic FZ-1, built from photos (3do.blend, 3do_build/3do_build.py).
  { from: 'models/3do.glb', to: '3do.vtm', name: '3DO model' },
  // Built from photos too: amigacd32.blend and vectrex.blend, with their build scripts beside them. The Vectrex is its own TV
  // (components/tvSet.ts): keepAttributes, as its tube has no texture and prune would drop the UVs its picture's drawn through.
  { from: 'models/amigacd32.glb', to: 'amigacd32.vtm', name: 'Amiga CD32 model' },
  { from: 'models/vectrex.glb', to: 'vectrex.vtm', name: 'Vectrex model', keepAttributes: true },
  // The Amiga 1000 with its monitor, keyboard and mouse: amiga1000.blend, amiga1000_build/_amiga.py and _cmon.py. Measured from CC BY-SA photos (none of
  // their pixels are in it: amiga1000_build/SOURCES.md), unlike the public-domain ones. Decide on it before giving the plain models away.
  { from: 'models/amiga1000.glb', to: 'amiga1000.vtm', name: 'Amiga 1000 model', keepAttributes: true },
  // The DOS tab's 486 with its monitor, keyboard and mouse: dospc.blend, dospc_build/_dos.py. Our own design: no photos, no real make's logos.
  { from: 'models/dospc.glb', to: 'dospc.vtm', name: 'DOS PC model', keepAttributes: true },
  // The X68000 tab's set: x68000.blend, x68000_build/ (three parts, joined).
  { from: 'models/x68000.glb', to: 'x68000.vtm', name: 'Sharp X68000 model', keepAttributes: true },
  // The FM Towns tab's set, with its monitor: fmtowns.blend, fmtowns_build/ (three parts, joined).
  { from: 'models/fmtowns.glb', to: 'fmtowns.vtm', name: 'FM Towns model', keepAttributes: true },
  // The PC-88 and PC-98 tabs' sets, with their monitors: pc88.blend, pc98.blend and their _build/ folders (three parts each, joined).
  { from: 'models/pc88.glb', to: 'pc88.vtm', name: 'PC-88 model', keepAttributes: true },
  { from: 'models/pc98.glb', to: 'pc98.vtm', name: 'PC-98 model', keepAttributes: true },
  // The Apple II with its drive and monitor, and the ZX Spectrum: apple2.blend, zxspectrum.blend and their _build/ folders.
  { from: 'models/apple2.glb', to: 'apple2.vtm', name: 'Apple II model', keepAttributes: true },
  { from: 'models/zxspectrum.glb', to: 'zxspectrum.vtm', name: 'ZX Spectrum model', keepAttributes: true },
  // The Apple IIGS and the first Macintosh: apple2gs.blend, macintosh.blend and their _build/ folders.
  { from: 'models/apple2gs.glb', to: 'apple2gs.vtm', name: 'Apple IIGS model', keepAttributes: true },
  { from: 'models/macintosh.glb', to: 'macintosh.vtm', name: 'Macintosh model', keepAttributes: true },
  // The Atari 1040STF with its monitor and mouse: atarist.blend and its _build/ folder.
  { from: 'models/atarist.glb', to: 'atarist.vtm', name: 'Atari ST model', keepAttributes: true },
  // The Sharp X1 tab's set, with its TV: x1.blend, x1_build/ (three parts, joined). The Atari 800: atari800.blend, atari800_build/.
  { from: 'models/x1.glb', to: 'x1.vtm', name: 'Sharp X1 model', keepAttributes: true },
  { from: 'models/atari800.glb', to: 'atari800.vtm', name: 'Atari 800 model', keepAttributes: true },
  // From photos as well: c64.blend, c64_build/c64_build.py.
  { from: 'models/c64.glb', to: 'c64.vtm', name: 'Commodore 64 model' },
  // From photos as well: famicom_build and fds_build (the console's script, _fami.py, is in both).
  { from: 'models/famicom.glb', to: 'famicom.vtm', name: 'Famicom model' },
  { from: 'models/fds.glb', to: 'fds.vtm', name: 'Famicom Disk System model' },
  // From photos as well: superfamicom_build and sg1000_build.
  { from: 'models/sfc.glb', to: 'sfc.vtm', name: 'Super Famicom model' },
  { from: 'models/sg1000.glb', to: 'sg1000.vtm', name: 'SG-1000 model' },
  { from: 'models/apps-tv.glb', to: 'apps-tv.vtm', name: 'TV stand model' },
  // The pistonTV website's retro CRT (warm-studio.glb, its backdrop taken out): the Apps tab's model since 2026-12-11.
  { from: 'models/crt-tv.glb', to: 'apps-crt.vtm', name: 'CRT TV model' },
  // The keep case the list view's game boxes are built on (components/BoxStage.tsx): our own, each real size its own (~/pistontv-models/cases/cases.py); its Case recoloured per system at runtime.
  // keepAttributes: its insert has no texture (the app paints one), so prune would drop the UVs it's painted through;
  // and its parts are found by material name, so dedup mustn't merge the plain (identical) ones into one.
  { from: 'models/cases/case-dvd.glb', to: 'case-dvd.vtm', name: 'DVD case model', keepAttributes: true },
  { from: 'models/cases/case-bluray.glb', to: 'case-bluray.vtm', name: 'Blu-ray case model', keepAttributes: true },
  { from: 'models/cases/case-switch.glb', to: 'case-switch.vtm', name: 'Switch case model', keepAttributes: true },
  { from: 'models/cases/case-ds.glb', to: 'case-ds.vtm', name: 'DS case model', keepAttributes: true },
  { from: 'models/cases/case-psp.glb', to: 'case-psp.vtm', name: 'PSP case model', keepAttributes: true },
  { from: 'models/cases/case-vita.glb', to: 'case-vita.vtm', name: 'PS Vita case model', keepAttributes: true },
  { from: 'models/cases/case-clamshell.glb', to: 'case-clamshell.vtm', name: 'Sega clamshell case model', keepAttributes: true },
  { from: 'models/cases/case-card.glb', to: 'case-card.vtm', name: 'Cardboard box model', keepAttributes: true },
  { from: 'models/cases/case-neogeo.glb', to: 'case-neogeo.vtm', name: 'Neo Geo snap case model', keepAttributes: true },
  { from: 'models/cases/case-fds.glb', to: 'case-fds.vtm', name: 'Famicom Disk System case model', keepAttributes: true },
  { from: 'models/cases/case-ngp.glb', to: 'case-ngp.vtm', name: 'Neo Geo Pocket case model', keepAttributes: true },
  { from: 'models/cases/case-gx4000.glb', to: 'case-gx4000.vtm', name: 'GX4000 case model', keepAttributes: true },
  { from: 'models/cases/case-record.glb', to: 'case-record.vtm', name: 'LP and jacket model', keepAttributes: true },
  { from: 'models/cases/case-jewel.glb', to: 'case-jewel.vtm', name: 'Jewel case model', keepAttributes: true },
  { from: 'models/cases/case-jewel-long.glb', to: 'case-jewel-long.vtm', name: 'Long jewel case model', keepAttributes: true },
  { from: 'models/cases/case-vhs.glb', to: 'case-vhs.vtm', name: 'VHS tape model', keepAttributes: true },
  // What came in the boxes (~/pistontv-models/media/SOURCES.md; Game art: Physical media).
  { from: 'models/media/cd.glb', to: 'media-cd.vtm', name: 'CD model', keepAttributes: true },
  { from: 'models/media/dvd.glb', to: 'media-dvd.vtm', name: 'DVD model', keepAttributes: true },
  { from: 'models/media/minidvd.glb', to: 'media-minidvd.vtm', name: 'GameCube disc model', keepAttributes: true },
  { from: 'models/media/wiiudisc.glb', to: 'media-wiiudisc.vtm', name: 'Wii U disc model', keepAttributes: true },
  { from: 'models/media/laserdisc.glb', to: 'media-laserdisc.vtm', name: 'LaserDisc model', keepAttributes: true },
  { from: 'models/media/umd.glb', to: 'media-umd.vtm', name: 'UMD model', keepAttributes: true },
  { from: 'models/media/floppy35.glb', to: 'media-floppy35.vtm', name: '3.5-inch floppy model', keepAttributes: true },
  { from: 'models/media/floppy525.glb', to: 'media-floppy525.vtm', name: '5.25-inch floppy model', keepAttributes: true },
  { from: 'models/media/floppy3.glb', to: 'media-floppy3.vtm', name: '3-inch floppy model', keepAttributes: true },
  { from: 'models/media/fdscard.glb', to: 'media-fdscard.vtm', name: 'Famicom disk model', keepAttributes: true },
  { from: 'models/media/cassette.glb', to: 'media-cassette.vtm', name: 'Cassette model', keepAttributes: true },
  { from: 'models/media/cart-nes.glb', to: 'media-cart-nes.vtm', name: 'NES cartridge model', keepAttributes: true },
  { from: 'models/media/cart-famicom.glb', to: 'media-cart-famicom.vtm', name: 'Famicom cartridge model', keepAttributes: true },
  { from: 'models/media/cart-snesus.glb', to: 'media-cart-snesus.vtm', name: 'Super NES (America) cartridge model', keepAttributes: true },
  { from: 'models/media/cart-sfc.glb', to: 'media-cart-sfc.vtm', name: 'Super Famicom cartridge model', keepAttributes: true },
  { from: 'models/media/cart-n64.glb', to: 'media-cart-n64.vtm', name: 'Nintendo 64 cartridge model', keepAttributes: true },
  { from: 'models/media/cart-gb.glb', to: 'media-cart-gb.vtm', name: 'Game Boy cartridge model', keepAttributes: true },
  { from: 'models/media/cart-gbc.glb', to: 'media-cart-gbc.vtm', name: 'Game Boy Color cartridge model', keepAttributes: true },
  { from: 'models/media/cart-gba.glb', to: 'media-cart-gba.vtm', name: 'Game Boy Advance cartridge model', keepAttributes: true },
  { from: 'models/media/cart-virtualboy.glb', to: 'media-cart-virtualboy.vtm', name: 'Virtual Boy cartridge model', keepAttributes: true },
  { from: 'models/media/cart-genesis.glb', to: 'media-cart-genesis.vtm', name: 'Genesis cartridge model', keepAttributes: true },
  { from: 'models/media/cart-genesisea.glb', to: 'media-cart-genesisea.vtm', name: 'Electronic Arts Genesis cartridge model', keepAttributes: true },
  { from: 'models/media/cart-genesisacc.glb', to: 'media-cart-genesisacc.vtm', name: 'Accolade Genesis cartridge model', keepAttributes: true },
  { from: 'models/media/cart-megadrivejp.glb', to: 'media-cart-megadrivejp.vtm', name: 'Japanese Mega Drive cartridge model', keepAttributes: true },
  { from: 'models/media/cart-sega32x.glb', to: 'media-cart-sega32x.vtm', name: '32X cartridge model', keepAttributes: true },
  { from: 'models/media/cart-mastersystem.glb', to: 'media-cart-mastersystem.vtm', name: 'Master System cartridge model', keepAttributes: true },
  { from: 'models/media/cart-gamegear.glb', to: 'media-cart-gamegear.vtm', name: 'Game Gear cartridge model', keepAttributes: true },
  { from: 'models/media/cart-sg1000.glb', to: 'media-cart-sg1000.vtm', name: 'SG-1000 cartridge model', keepAttributes: true },
  { from: 'models/media/cart-mycard.glb', to: 'media-cart-mycard.vtm', name: 'Sega My Card model', keepAttributes: true },
  { from: 'models/media/cart-hucard.glb', to: 'media-cart-hucard.vtm', name: 'HuCard model', keepAttributes: true },
  { from: 'models/media/cart-nds.glb', to: 'media-cart-nds.vtm', name: 'DS card model', keepAttributes: true },
  { from: 'models/media/cart-n3ds.glb', to: 'media-cart-n3ds.vtm', name: '3DS card model', keepAttributes: true },
  { from: 'models/media/cart-switch.glb', to: 'media-cart-switch.vtm', name: 'Switch card model', keepAttributes: true },
  { from: 'models/media/cart-psvita.glb', to: 'media-cart-psvita.vtm', name: 'PS Vita card model', keepAttributes: true },
  { from: 'models/media/cart-mmc.glb', to: 'media-cart-mmc.vtm', name: 'MultiMediaCard model', keepAttributes: true },
  { from: 'models/media/cart-atari2600.glb', to: 'media-cart-atari2600.vtm', name: 'Atari 2600 cartridge model', keepAttributes: true },
  { from: 'models/media/cart-atari7800.glb', to: 'media-cart-atari7800.vtm', name: 'Atari 7800 cartridge model', keepAttributes: true },
  { from: 'models/media/cart-atari5200.glb', to: 'media-cart-atari5200.vtm', name: 'Atari 5200 cartridge model', keepAttributes: true },
  { from: 'models/media/cart-atarixe.glb', to: 'media-cart-atarixe.vtm', name: 'Atari XE cartridge model', keepAttributes: true },
  { from: 'models/media/cart-lynx.glb', to: 'media-cart-lynx.vtm', name: 'Lynx card model', keepAttributes: true },
  { from: 'models/media/cart-jaguar.glb', to: 'media-cart-jaguar.vtm', name: 'Jaguar cartridge model', keepAttributes: true },
  { from: 'models/media/cart-neogeo.glb', to: 'media-cart-neogeo.vtm', name: 'Neo Geo cartridge model', keepAttributes: true },
  { from: 'models/media/cart-msx.glb', to: 'media-cart-msx.vtm', name: 'MSX cartridge model', keepAttributes: true },
  { from: 'models/media/cart-ngp.glb', to: 'media-cart-ngp.vtm', name: 'Neo Geo Pocket cartridge model', keepAttributes: true },
  { from: 'models/media/cart-wonderswan.glb', to: 'media-cart-wonderswan.vtm', name: 'WonderSwan cartridge model', keepAttributes: true },
  { from: 'models/media/cart-colecovision.glb', to: 'media-cart-colecovision.vtm', name: 'ColecoVision cartridge model', keepAttributes: true },
  { from: 'models/media/cart-slab.glb', to: 'media-cart-slab.vtm', name: 'Plain cartridge model', keepAttributes: true },
  { from: 'models/media/cart-intellivision.glb', to: 'media-cart-intellivision.vtm', name: 'Intellivision cartridge model', keepAttributes: true },
  { from: 'models/media/cart-gx4000.glb', to: 'media-cart-gx4000.vtm', name: 'GX4000 cartridge model', keepAttributes: true },
  { from: 'models/media/cart-vectrex.glb', to: 'media-cart-vectrex.vtm', name: 'Vectrex cartridge model', keepAttributes: true },
  { from: 'models/media/cart-odyssey2.glb', to: 'media-cart-odyssey2.vtm', name: 'Odyssey 2 cartridge model', keepAttributes: true },
  { from: 'models/media/cart-supervision.glb', to: 'media-cart-supervision.vtm', name: 'Supervision cartridge model', keepAttributes: true },
  { from: 'models/media/cart-gamate.glb', to: 'media-cart-gamate.vtm', name: 'Gamate card model', keepAttributes: true },
  { from: 'models/media/cart-megaduck.glb', to: 'media-cart-megaduck.vtm', name: 'Mega Duck cartridge model', keepAttributes: true },
  { from: 'models/media/cart-gamecom.glb', to: 'media-cart-gamecom.vtm', name: 'Game.com cartridge model', keepAttributes: true },
  { from: 'models/media/cart-pokemini.glb', to: 'media-cart-pokemini.vtm', name: 'Pokémon mini cartridge model', keepAttributes: true },
  { from: 'models/media/cart-supracan.glb', to: 'media-cart-supracan.vtm', name: 'Super A’Can cartridge model', keepAttributes: true },
  { from: 'models/media/cart-vsmile.glb', to: 'media-cart-vsmile.vtm', name: 'V.Smile cartridge model', keepAttributes: true },
  { from: 'models/media/cart-scv.glb', to: 'media-cart-scv.vtm', name: 'Super Cassette Vision cartridge model', keepAttributes: true },
  { from: 'models/media/cart-pv1000.glb', to: 'media-cart-pv1000.vtm', name: 'PV-1000 cartridge model', keepAttributes: true },
  { from: 'models/media/cart-crvision.glb', to: 'media-cart-crvision.vtm', name: 'CreatiVision cartridge model', keepAttributes: true },
  { from: 'models/media/cart-channelf.glb', to: 'media-cart-channelf.vtm', name: 'Channel F Videocart model', keepAttributes: true },
  { from: 'models/media/cart-arcadia.glb', to: 'media-cart-arcadia.vtm', name: 'Arcadia 2001 cartridge model', keepAttributes: true },
  { from: 'models/media/cart-astrocade.glb', to: 'media-cart-astrocade.vtm', name: 'Astrocade cartridge model', keepAttributes: true },
  { from: 'models/media/cart-adam.glb', to: 'media-cart-adam.vtm', name: 'Adam cartridge model', keepAttributes: true },
  { from: 'models/media/cart-atari800.glb', to: 'media-cart-atari800.vtm', name: 'Atari 800 cartridge model', keepAttributes: true },
  // The 2000s' systems' TV, a Sony BRAVIA XR A80L (tvflat_build/SOURCES.md).
  { from: 'models/cases/tv-flat.glb', to: 'tv-flat.vtm', name: 'Flat-screen TV model', keepAttributes: true },
  // The 70s' systems' TV, a Zenith 12-inch portable (tvzen_build/SOURCES.md).
  { from: 'models/cases/tv-crt70.glb', to: 'tv-crt70.vtm', name: 'Zenith portable TV model', keepAttributes: true, textureSize: 2048 },
  { from: 'models/cases/tv-crt80.glb', to: 'tv-crt80.vtm', name: 'Hitachi CT1937 TV model', keepAttributes: true, textureSize: 2048 },
  // The 90s' systems' TV and the Apps tab's model, a Sony PVM-1354Q (tvpvm_build/SOURCES.md).
  { from: 'models/cases/tv-crt90.glb', to: 'tv-crt90.vtm', name: 'Sony PVM monitor model', keepAttributes: true, textureSize: 2048 },
  { from: 'models/cases/tv-crt00.glb', to: 'tv-crt00.vtm', name: 'Sony WEGA TV model', keepAttributes: true, textureSize: 2048 },
  // The rest of each decade's TVs, dealt by turns (components/tvLineup.ts; ~/pistontv-models/decades and wide, SOURCES.md).
  { from: 'models/tvs/tv-cons.glb', to: 'tv-cons.vtm', name: "Magnavox's 4656, a 25-inch console of 1975 model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-trin.glb', to: 'tv-trin.vtm', name: "Sony's Trinitron KV-1201 (1972) model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-vsph.glb', to: 'tv-vsph.vtm', name: "JVC's Videosphere model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-cube.glb', to: 'tv-cube.vtm', name: "Sharp's cube, the 5P-12G, in white model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-fami.glb', to: 'tv-fami.vtm', name: "Sharp's C1, the Famicom TV model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-prof.glb', to: 'tv-prof.vtm', name: "Sony's Profeel KX-1901 model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-pye.glb', to: 'tv-pye.vtm', name: "Pye's Tube Cube, in white model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-emer.glb', to: 'tv-emer.vtm', name: "Emerson's VCT120, its tape door shut model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-mxw.glb', to: 'tv-mxw.vtm', name: "Bang & Olufsen's BeoVision MX 7000, in white model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-xbr2n.glb', to: 'tv-xbr2n.vtm', name: "Sony's Trinitron XBR2, KV-32XBR100 model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-c1701.glb', to: 'tv-c1701.vtm', name: "Commodore's 1701 monitor model", keepAttributes: true },
  { from: 'models/tvs/tv-g13w.glb', to: 'tv-g13w.vtm', name: "Panasonic's CT-20G13W model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-m939.glb', to: 'tv-m939.vtm', name: "Panasonic's PV-M939 Road Show model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-zen.glb', to: 'tv-zen.vtm', name: "Zenith's clear green H13E05LG model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-la60.glb', to: 'tv-la60.vtm', name: "Panasonic's TX-20LA60P model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-iart.glb', to: 'tv-iart.vtm', name: "JVC's I'Art, AV-27F803 model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-mdtr.glb', to: 'tv-mdtr.vtm', name: "Magnavox's 27MDTR20, its DVD player and VCR built in model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-wega.glb', to: 'tv-wega.vtm', name: "Sony's WEGA KD-34XBR960 (2004) model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-vt60.glb', to: 'tv-vt60.vtm', name: "Panasonic's TC-P60VT60 plasma model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-insig.glb', to: 'tv-insig.vtm', name: "Insignia's NS-30HTV (2006) model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-aquos.glb', to: 'tv-aquos.vtm', name: "Sharp's Aquos LC-30HV2 (2002) model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-xel.glb', to: 'tv-xel.vtm', name: "Sony's XEL-1, the first OLED TV (2007) model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-c8000.glb', to: 'tv-c8000.vtm', name: "Samsung's UN46C8000 (2010) model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-lgoled.glb', to: 'tv-lgoled.vtm', name: "LG's curved OLED, 55EA980V (2013) model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-frme.glb', to: 'tv-frme.vtm', name: "Samsung's The Frame, in walnut model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-x900.glb', to: 'tv-x900.vtm', name: "Sony's XBR-65X900A (2013), its speakers at the sides model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-vzio.glb', to: 'tv-vzio.vtm', name: "Vizio's M551d-A2 (2013) model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-lgc1.glb', to: 'tv-lgc1.vtm', name: "LG's C1 OLED (2021) model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-lgr.glb', to: 'tv-lgr.vtm', name: "LG's Rollable, the Signature OLED R (2020) model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-r95h.glb', to: 'tv-r95h.vtm', name: "Samsung's Micro RGB R95H, 75-inch (2026) model", keepAttributes: true, textureSize: 2048 },
  { from: 'models/tvs/tv-tcl6.glb', to: 'tv-tcl6.vtm', name: "TCL's 6-Series 65R635 (2020) model", keepAttributes: true, textureSize: 2048 },
  // Two for the website's model pages only.
  { from: 'models/tvs/tv-bvm.glb', to: 'tv-bvm.vtm', name: 'Sony BVM-D24 monitor model', keepAttributes: true, textureSize: 2048, shelf: true },
  { from: 'models/tvs/tv-kv16.glb', to: 'tv-kv16.vtm', name: 'Sony KV-16WT1 TV model', keepAttributes: true, textureSize: 2048, shelf: true },
  // The arcade folders' Neo Geo games' MVS cabinet (neogeomvs_build/SOURCES.md).
  { from: 'models/neogeomvs.glb', to: 'neogeomvs.vtm', name: 'Neo Geo MVS cabinet model', keepAttributes: true, textureSize: 2048 },
  // The classic arcade games' wood-sided upright, our own design (uprightcab_build/SOURCES.md).
  { from: 'models/uprightcab.glb', to: 'uprightcab.vtm', name: 'Upright arcade cabinet model', keepAttributes: true, textureSize: 2048 },
  // The same cabinet with LASERDISC on its sign (upright/swap_sign.py).
  { from: 'models/laserdisccab.glb', to: 'laserdisccab.vtm', name: 'LaserDisc arcade cabinet model', keepAttributes: true, textureSize: 2048 },
  { from: 'models/vewlix.glb', to: 'vewlix.vtm', name: 'Taito Vewlix cabinet model', keepAttributes: true, textureSize: 2048 },
  // keepAttributes: its screen has no texture, so prune would drop the UVs its picture's drawn through (as the Vectrex's).
  { from: 'models/gameboy.glb', to: 'gameboy.vtm', name: 'Game Boy model', keepAttributes: true },
  { from: 'models/gameboycolor.glb', to: 'gameboycolor.vtm', name: 'Game Boy Color model', keepAttributes: true },
  { from: 'models/gba.glb', to: 'gba.vtm', name: 'Game Boy Advance model', keepAttributes: true },
  { from: 'models/ps4.glb', to: 'ps4.vtm', name: 'PS4 model' },
  { from: 'models/psvita.glb', to: 'psvita.vtm', name: 'PS Vita model', keepAttributes: true },
  { from: 'models/lynx.glb', to: 'lynx.vtm', name: 'Atari Lynx model', keepAttributes: true },
  { from: 'models/nds.glb', to: 'nds.vtm', name: 'Nintendo DS Lite model', keepAttributes: true },
  { from: 'models/atari7800.glb', to: 'atari7800.vtm', name: 'Atari 7800 model' },
  // keepAttributes: its LCD has no texture, and prune would drop the UVs its clips are drawn through.
  // The PICO-8 and WASM-4 tabs' handheld, an Anbernic RG Rotate: pico8.blend, pico8_build/_rot.py.
  { from: 'models/pico8.glb', to: 'pico8.vtm', name: 'RG Rotate model', keepAttributes: true },
  // The TIC-80 tab's handheld, an AYANEO Pocket Micro: pmicro.blend, pmicro_build/_pmicro.py.
  { from: 'models/pocketmicro.glb', to: 'pocketmicro.vtm', name: 'Pocket Micro model', keepAttributes: true },
  { from: 'models/ngage.glb', to: 'ngage.vtm', name: 'N-Gage model', keepAttributes: true },
  { from: 'models/cdimono1.glb', to: 'cdimono1.vtm', name: 'CD-i model' },
  // The MSX computers: msx1/msx2/msxturbor.blend, their _build folders (kb.py: the keyboards).
  { from: 'models/msx1.glb', to: 'msx1.vtm', name: 'Yamaha CX5MII/128 model' },
  { from: 'models/msx2.glb', to: 'msx2.vtm', name: 'Sony HB-F1XD model' },
  { from: 'models/msxturbor.glb', to: 'msxturbor.vtm', name: 'Panasonic FS-A1ST model' },
  { from: 'models/colecovision.glb', to: 'colecovision.vtm', name: 'ColecoVision model' },
  { from: 'models/intellivision.glb', to: 'intellivision.vtm', name: 'Intellivision model' },
  { from: 'models/odyssey2.glb', to: 'odyssey2.vtm', name: 'Odyssey 2 model' },
  { from: 'models/gameandwatch.glb', to: 'gameandwatch.vtm', name: 'Game & Watch model' },
  { from: 'models/pokemini.glb', to: 'pokemini.vtm', name: 'Pokémon Mini model', keepAttributes: true },
  { from: 'models/megaduck.glb', to: 'megaduck.vtm', name: 'Mega Duck model', keepAttributes: true },
  { from: 'models/supervision.glb', to: 'supervision.vtm', name: 'Watara Supervision model', keepAttributes: true },
  { from: 'models/arduboy.glb', to: 'arduboy.vtm', name: 'Arduboy model', keepAttributes: true },
  { from: 'models/gamecom.glb', to: 'gamecom.vtm', name: 'Game.com model', keepAttributes: true },
  { from: 'models/gamate.glb', to: 'gamate.vtm', name: 'Gamate model', keepAttributes: true },
  { from: 'models/gmaster.glb', to: 'gmaster.vtm', name: 'Game Master model', keepAttributes: true },
  { from: 'models/pinball.glb', to: 'pinball.vtm', name: 'Pinball machine model', keepAttributes: true, textureSize: 2048 },
  { from: 'models/pet.glb', to: 'pet.vtm', name: 'Commodore PET model', keepAttributes: true },
  { from: 'models/trs80.glb', to: 'trs80.vtm', name: 'TRS-80 model', keepAttributes: true },
  { from: 'models/bbcmicro.glb', to: 'bbcmicro.vtm', name: 'BBC Micro model', keepAttributes: true },
  { from: 'models/astrocade.glb', to: 'astrocade.vtm', name: 'Bally Astrocade model', keepAttributes: true },
  { from: 'models/atom.glb', to: 'atom.vtm', name: 'Acorn Atom model', keepAttributes: true },
  { from: 'models/palmv.glb', to: 'palmv.vtm', name: 'Palm V model', keepAttributes: true },
  { from: 'models/cpc464.glb', to: 'cpc464.vtm', name: 'Amstrad CPC 464 model', keepAttributes: true },
  { from: 'models/macbook.glb', to: 'macbook.vtm', name: 'MacBook model', keepAttributes: true },
  { from: 'models/nokia3650.glb', to: 'nokia3650.vtm', name: 'Nokia 3650 model', keepAttributes: true },
  { from: 'models/creativision.glb', to: 'creativision.vtm', name: 'CreatiVision model', keepAttributes: true },
  { from: 'models/vsmile.glb', to: 'vsmile.vtm', name: 'V.Smile model', keepAttributes: true },
  { from: 'models/ti994a.glb', to: 'ti994a.vtm', name: 'TI-99/4A model', keepAttributes: true },
  { from: 'models/vmu.glb', to: 'vmu.vtm', name: 'Dreamcast VMU model', keepAttributes: true },
  { from: 'models/xegs.glb', to: 'xegs.vtm', name: 'Atari XEGS model', keepAttributes: true },
  { from: 'models/zx81.glb', to: 'zx81.vtm', name: 'ZX81 model', keepAttributes: true },
  { from: 'models/mo5.glb', to: 'mo5.vtm', name: 'Thomson MO5 model', keepAttributes: true },
  { from: 'models/dragon32.glb', to: 'dragon32.vtm', name: 'Dragon 32 model', keepAttributes: true },
  { from: 'models/pocketstation.glb', to: 'pocketstation.vtm', name: 'PocketStation model', keepAttributes: true },
  { from: 'models/adam.glb', to: 'adam.vtm', name: 'Coleco Adam model', keepAttributes: true },
  { from: 'models/plus4.glb', to: 'plus4.vtm', name: 'Commodore Plus/4 model', keepAttributes: true },
  { from: 'models/oricatmos.glb', to: 'oricatmos.vtm', name: 'Oric Atmos model', keepAttributes: true },
  // No tab shows these two either: Android handhelds, in the Console Museum (nova/build/_nova.py, thor/build/_thor.py).
  { from: 'models/retroidnova.glb', to: 'retroidnova.vtm', name: 'Retroid Pocket Nova model', keepAttributes: true },
  { from: 'models/aynthor.glb', to: 'aynthor.vtm', name: 'AYN Thor model', keepAttributes: true },
  // Nor these three, each plugged into its console: add-ons, in the Console Museum (dd64, sft, sgb: build/).
  { from: 'models/n64dd.glb', to: 'n64dd.vtm', name: 'Nintendo 64 + 64DD model', keepAttributes: true },
  { from: 'models/sufami.glb', to: 'sufami.vtm', name: 'Super Famicom + SuFami Turbo model', keepAttributes: true },
  { from: 'models/supergameboy.glb', to: 'supergameboy.vtm', name: 'SNES + Super Game Boy model', keepAttributes: true },
  // No tab shows these two (nothing plays the Odyssey's games; the System II's are the Channel F's): they're in the Console Museum
  // screensaver (background/museum/exhibits.ts).
  { from: 'models/odyssey.glb', to: 'odyssey.vtm', name: 'Magnavox Odyssey model', keepAttributes: true },
  { from: 'models/channelf2.glb', to: 'channelf2.vtm', name: 'Channel F System II model', keepAttributes: true },
  { from: 'models/wonderswan.glb', to: 'wonderswan.vtm', name: 'WonderSwan model', keepAttributes: true },
  { from: 'models/guncab.glb', to: 'guncab.vtm', name: 'Twin gun arcade cabinet model', keepAttributes: true, textureSize: 2048 },
  { from: 'models/bikecab.glb', to: 'bikecab.vtm', name: 'Twin motorcycle arcade cabinet model', keepAttributes: true, textureSize: 2048 },
  { from: 'models/fourcab.glb', to: 'fourcab.vtm', name: 'Four-player arcade cabinet model', keepAttributes: true, textureSize: 2048 },
  { from: 'models/cocktail.glb', to: 'cocktail.vtm', name: 'Cocktail table arcade model', keepAttributes: true, textureSize: 2048 },
  { from: 'models/racecab.glb', to: 'racecab.vtm', name: 'Racing arcade cabinet model', keepAttributes: true, textureSize: 2048 },
  { from: 'models/vic20.glb', to: 'vic20.vtm', name: 'VIC-20 model', keepAttributes: true },
  { from: 'models/atari5200.glb', to: 'atari5200.vtm', name: 'Atari 5200 model', keepAttributes: true },
  { from: 'models/pv1000.glb', to: 'pv1000.vtm', name: 'PV-1000 model', keepAttributes: true },
  { from: 'models/supracan.glb', to: 'supracan.vtm', name: "Super A'Can model", keepAttributes: true },
  { from: 'models/channelf.glb', to: 'channelf.vtm', name: 'Channel F model', keepAttributes: true },
  { from: 'models/arcadia.glb', to: 'arcadia.vtm', name: 'Arcadia 2001 model', keepAttributes: true },
  { from: 'models/laseractive.glb', to: 'laseractive.vtm', name: 'LaserActive model', keepAttributes: true },
  { from: 'models/scv.glb', to: 'scv.vtm', name: 'Super Cassette Vision model', keepAttributes: true },
  { from: 'models/cdtv.glb', to: 'cdtv.vtm', name: 'Commodore CDTV model', keepAttributes: true },
  { from: 'models/archimedes.glb', to: 'archimedes.vtm', name: 'Acorn Archimedes model', keepAttributes: true },
  { from: 'models/atarijaguarcd.glb', to: 'atarijaguarcd.vtm', name: 'Jaguar CD model', keepAttributes: true },
  { from: 'models/supergrafx.glb', to: 'supergrafx.vtm', name: 'SuperGrafx model', keepAttributes: true },
  { from: 'models/atari2600.glb', to: 'atari2600.vtm', name: 'Atari 2600 model' },
  { from: 'models/virtualboy.glb', to: 'virtualboy.vtm', name: 'Virtual Boy model' },
  // keepAttributes: its LCD has no texture, and prune would drop the UVs its clips are drawn through.
  { from: 'models/ngpc.glb', to: 'ngpc.vtm', name: 'Neo Geo Pocket Color model', keepAttributes: true },
  // Its and the WonderSwan's and GX4000's photos are public domain; the Switch 2's (CC BY) were only measured (each *_build/SOURCES.md).
  { from: 'models/ngp.glb', to: 'ngp.vtm', name: 'Neo Geo Pocket model', keepAttributes: true },
  { from: 'models/wonderswancolor.glb', to: 'wonderswancolor.vtm', name: 'WonderSwan Color model', keepAttributes: true },
  { from: 'models/gx4000.glb', to: 'gx4000.vtm', name: 'GX4000 model' },
  { from: 'models/switch2.glb', to: 'switch2.vtm', name: 'Switch 2 model', keepAttributes: true },
  { from: 'models/3ds.glb', to: '3ds.vtm', name: 'Nintendo 3DS model', keepAttributes: true },
  { from: 'models/gamegear.glb', to: 'gamegear.vtm', name: 'Game Gear model', keepAttributes: true },
  { from: 'models/sega32x.glb', to: 'sega32x.vtm', name: 'Genesis + 32X model', keepAttributes: true },
  { from: 'models/segacd.glb', to: 'segacd.vtm', name: 'Genesis + Sega CD model', keepAttributes: true },
  { from: 'models/tg16.glb', to: 'tg16.vtm', name: 'TurboGrafx-16 model' },
  { from: 'models/pcengine.glb', to: 'pcengine.vtm', name: 'PC Engine model' },
  // The NEC TurboDuo, built from photos (turboduo.blend, turboduo_build/turboduo_build.py).
  { from: 'models/turboduo.glb', to: 'turboduo.vtm', name: 'TurboDuo model' },
  { from: 'models/mastersystem.glb', to: 'mastersystem.vtm', name: 'Master System model' },
  { from: 'models/jaguar.glb', to: 'jaguar.vtm', name: 'Atari Jaguar model' },
  // The Claude app's four talking robots, our own design (~/pistontv-models/robothead: Piston's tron2/live.sh; omni/go.sh live green;
  // Robo Pal's john/go.sh "gold on live"; B.U.D.D.Y.'s blue/go.sh "off live").
  // (models/claude-head.glb, the helmet before them, isn't used.)
  { from: 'models/claude-chrome.glb', to: 'claude-chrome.vtm', name: 'Claude Piston robot', keepAttributes: true },
  { from: 'models/claude-dome.glb', to: 'claude-dome.vtm', name: 'Claude dome robot', keepAttributes: true },
  { from: 'models/claude-pal.glb', to: 'claude-pal.vtm', name: 'Claude Robo Pal', keepAttributes: true },
  { from: 'models/claude-blue.glb', to: 'claude-blue.vtm', name: 'Claude B.U.D.D.Y.', keepAttributes: true },
  { from: 'models/vhs-pile.glb', to: 'vhs-pile.vtm', name: 'VHS tapes model', keepAttributes: true },
  { from: 'models/planar3.glb', to: 'planar3.vtm', name: 'Turntable model', keepAttributes: true },
  // What the handhelds' screens show (their home screens), laid on the models' screens.
  { from: 'screens/arcade-43.jpg', to: 'screen-arcade.jpg', name: 'Arcade cabinet screen' },
  { from: 'screens/apps.jpg', to: 'screen-apps.jpg', name: 'Apps TV screen' },
  { from: 'screens/apps-pistontv.jpg', to: 'screen-apps-pistontv.jpg', name: 'Apps TV screen (pistonTV logo, on the Sony PVM)' },
  { from: 'screens/3ds-bottom.jpg', to: 'screen-3ds-bottom.jpg', name: 'Nintendo 3DS bottom screen' },
]

/** Not built by us, so never in the repo: the downloaded props, cases and TVs. (Henry's Steam Machine is in it: his say, 2026-12-23.) */
const NOT_OURS = new Set(['joystick', 'apps-tv', 'apps-crt', 'apps', 'music'].map((name) => `${name}.vtm`))
const OURS = (asset) => asset.to.endsWith('.vtm') && !asset.mine && !NOT_OURS.has(asset.to)
const REPO_MODELS = 'models'

const KEY_FILE = join(SOURCE, 'model-key')

/** The models' key (32 bytes, as hex), made the first time there are models to encrypt. */
async function modelKey() {
  if (!existsSync(KEY_FILE)) await writeFile(KEY_FILE, randomBytes(32).toString('hex') + '\n', { mode: 0o600 })
  return Buffer.from((await readFile(KEY_FILE, 'utf8')).trim(), 'hex')
}

async function encrypt(data, to, key) {
  // From the model itself: the same model gives the same file (git sees a change only when there is one), and two
  // models never share one.
  const iv = createHmac('sha256', key).update(data).digest().subarray(0, 12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const body = Buffer.concat([cipher.update(data), cipher.final()])
  await writeFile(to, Buffer.concat([iv, body, cipher.getAuthTag()]))
}

/** Change to optimise every model again (new settings below). */
const OPTIMISE_VERSION = 3
const CACHE = join(homedir(), '.cache', 'vaportv', 'models')

/**
 * `from` (a .glb) optimised: textures that are copies of another merged, and those of one colour made that
 * colour (the Wii had 41 textures, 17 different); textures to WebP at their own resolution (normal maps at quality 95,
 * the baked shadows at 60, the rest at the encoder's default), geometry meshopt-compressed with finer than default
 * positions and normals, so curved surfaces' highlights don't band. Nothing simplified.
 */
/** `textureSize`: its textures no bigger than this square (a model with 4K maps, small on screen). */
async function optimiseModel(from, keepAttributes = false, textureSize = 0) {
  const source = await readFile(from)
  const hash = createHash('sha256').update(source).update(`v${OPTIMISE_VERSION}${keepAttributes ? '+attributes+names' : ''}${textureSize ? `+${textureSize}` : ''}`).digest('hex').slice(0, 16)
  const cached = join(CACHE, `${hash}.glb`)
  if (existsSync(cached)) return readFile(cached)
  const [{ NodeIO }, { ALL_EXTENSIONS }, { dedup, prune, textureCompress, meshopt }, { MeshoptEncoder, MeshoptDecoder }, { default: sharp }] = await Promise.all([
    import('@gltf-transform/core'),
    import('@gltf-transform/extensions'),
    import('@gltf-transform/functions'),
    import('meshoptimizer'),
    import('sharp')
  ])
  await MeshoptEncoder.ready
  await MeshoptDecoder.ready
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
  const doc = await io.readBinary(new Uint8Array(source))
  await doc.transform(
    dedup({ keepUniqueNames: keepAttributes }),
    prune({ keepSolidTextures: false, keepAttributes }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^(?!(normal|occlusion)Texture$)/, ...(textureSize && { resize: [textureSize, textureSize] }) }),
    // The baked soft shadows (~/pistontv-models/bake_glb.py): smooth greys.
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^occlusionTexture$/, quality: 60 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^normalTexture$/, quality: 95, ...(textureSize && { resize: [textureSize, textureSize] }) }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 12 })
  )
  const out = Buffer.from(await io.writeBinary(doc))
  await mkdir(CACHE, { recursive: true })
  await writeFile(cached, out)
  return out
}

if (process.argv.includes('--repo')) {
  await mkdir(REPO_MODELS, { recursive: true })
  const ours = ASSETS.filter((asset) => OURS(asset) && existsSync(join(SOURCE, asset.from)))
  const key = await modelKey()
  for (const asset of ours) await encrypt(await optimiseModel(join(SOURCE, asset.from), asset.keepAttributes, asset.textureSize), join(REPO_MODELS, asset.to), key)
  console.log(`${ours.length} models in ${REPO_MODELS}/`)
  process.exit(0)
}

await rm(OUT, { recursive: true, force: true })
const found = ASSETS.filter((asset) => !asset.shelf && existsSync(join(SOURCE, asset.from)) && !(asset.mine && process.env.VAPORTV_PUBLIC === '1'))
if (found.length) await mkdir(OUT, { recursive: true })
const key = found.some((asset) => asset.to.endsWith('.vtm')) ? await modelKey() : null
for (const asset of found) {
  if (asset.to.endsWith('.vtm')) await encrypt(await optimiseModel(join(SOURCE, asset.from), asset.keepAttributes, asset.textureSize), join(OUT, asset.to), key)
  else await copyFile(join(SOURCE, asset.from), join(OUT, asset.to))
}
// Ours from the repo, where there's the key to open them but not the .glb.
if (existsSync(KEY_FILE)) {
  for (const asset of ASSETS.filter((a) => OURS(a) && !a.shelf && !found.includes(a) && existsSync(join(REPO_MODELS, a.to)))) {
    await mkdir(OUT, { recursive: true })
    await copyFile(join(REPO_MODELS, asset.to), join(OUT, asset.to))
    found.push(asset)
  }
}
// The cover sleeves: whichever are there, and a list of them for the app to choose from. Not
// in the public release (VAPORTV_PUBLIC=1): their licence is for using them, not handing them out.
const sleevesDir = join(SOURCE, 'sleeves')
const sleeves = process.env.VAPORTV_PUBLIC !== '1' && existsSync(sleevesDir) ? (await readdir(sleevesDir)).filter((f) => f.endsWith('.webp')).sort() : []
if (sleeves.length) {
  await mkdir(join(OUT, 'sleeves'), { recursive: true })
  for (const f of sleeves) await copyFile(join(SOURCE, 'sleeves', f), join(OUT, 'sleeves', f))
  await writeFile(join(OUT, 'sleeves.json'), JSON.stringify(sleeves.map((f) => `sleeves/${f}`)) + '\n')
  found.push({ name: `${sleeves.length} cover sleeves` })
}
// Blank cases' looks (Henry 2026-12-12), for a game or film with no cover, each folder listed for the app to pick from (by title):
//   vhs-blanks: four of the stock prints from the VHS model (vaportv-site's vhs.glb: real tape brands' sleeves, and one
//     unbranded), baked into the list view's sleeve layout (back | spine | front | inside).
//   box-papers: Henry's black card texture (henry-texture.png, cut to 1600 px), a cartridge game's plain black box.
//   record-blanks: Henry's worn black LP jacket (vinyl-1.png, 1024 px, its torn edges see-through), an album's.
//   jewel-spines: Henry's prints behind a clear jewel case spine bar (2026-12-13; game\textures): PlayStation's, and
//     Dreamcast's white and black (picked by the cover), by name.
//   stickers: Henry's stickers for the blank cases (2026-12-13; game\stickers): badge-*, price-*, no-box-* (stickers.ts).
// None in the public release (VAPORTV_PUBLIC=1).
for (const [dir, name] of [['vhs-blanks', 'blank VHS sleeves'], ['box-papers', 'black box papers'], ['record-blanks', 'blank record jackets'], ['jewel-spines', 'jewel case spine prints'], ['stickers', 'blank case stickers']]) {
  const from = join(SOURCE, dir)
  const files = process.env.VAPORTV_PUBLIC !== '1' && existsSync(from) ? (await readdir(from)).filter((f) => f.endsWith('.webp')).sort() : []
  if (!files.length) continue
  await mkdir(join(OUT, dir), { recursive: true })
  for (const f of files) await copyFile(join(from, f), join(OUT, dir, f))
  await writeFile(join(OUT, `${dir}.json`), JSON.stringify(files.map((f) => `${dir}/${f}`)) + '\n')
  found.push({ name: `${files.length} ${name}` })
}
console.log(`private assets: ${found.map((asset) => asset.name).join(', ') || 'none (free fonts only)'}`)
