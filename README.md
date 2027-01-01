<p align="center">
  <img src="build/library-art/header.png" alt="pistonTV" width="640">
</p>

<p align="center">
  <b>An Android TV–style home screen for SteamOS.</b><br>
  Your Steam library, emulated consoles, films, music and streaming apps in one place, run entirely from the couch with a controller.
</p>

<p align="center">
  <a href="https://github.com/hplant6/pistontv/releases/latest"><b>Download</b></a> ·
  <a href="#before-you-start">Before you start</a> ·
  <a href="#install">Install</a> ·
  <a href="#features">Features</a> ·
  <a href="#controller">Controller</a> ·
  <a href="#guides">Guides</a> ·
  <a href="CHANGELOG.md">What's new</a>
</p>

![pistonTV's Home screen: Recents and Favorite Apps over a backdrop](docs/screenshots/home.jpg)

> **Status: early.** pistonTV runs daily on its author's living-room box. Expect rough edges, and please [report them](https://github.com/hplant6/pistontv/issues): **Settings → Help → Report a problem** fills in the details for you.

## Before you start

pistonTV is a front end: it shows and opens what's already on your box. Here's what each part needs.

| You want | You need |
|---|---|
| **pistonTV itself** | SteamOS 3.7 or later, in Gaming Mode, on a TV. **Bazzite** (the edition with Gaming Mode) is **experimental**: we haven't tested it on a real one yet, so [tell us how it goes](https://github.com/hplant6/pistontv/issues). A Steam Deck works docked to a TV; in your hands it's **experimental** (it runs and shows the battery, but it's laid out for a TV). Installing it takes one visit to **Desktop Mode**. |
| **Your Steam games** | Nothing more: pistonTV reads your Steam library and collections. |
| **Emulated console games** | **[EmuDeck](https://www.emudeck.com/)**, with its emulators installed and your games in its `Emulation/roms` folders. pistonTV doesn't emulate anything itself, but its setup can download EmuDeck and open it for you. You don't need ES-DE. A console's tab appears once its emulator and its games are there. The [emulators guide](docs/guides/emulators.md) lists every console's folder, emulator and file types. |
| **Cover art and app tiles** | A free **[SteamGridDB](https://www.steamgriddb.com/) API key** (sign in there, then Preferences → API), added in **Settings → Scraping**. Console games also get box art from RetroArch's thumbnails without one. Until art arrives, a card shows its name. |
| **Streaming apps** | Internet, and the setup's app picks: Netflix, Disney+ and the other services open in Google Chrome (setup installs it from Flathub); YouTube, Emby, Jellyfin, Plex and Kodi install their own apps. **No 4K or HDR from the streaming websites**: Netflix, Disney+ and the like limit browsers on Linux to HD, often 720p. See the [streaming apps guide](docs/guides/streaming-apps.md). |
| **Controller or remote wake; Netflix with a controller or remote** (optional) | An admin password, which SteamOS doesn't have until you set one: open Konsole in Desktop Mode and run `passwd`. Without it, setup skips just these steps. |
| **Voice search** (optional) | A microphone (a remote's, or a headset's). The speech model (about 150 MB) downloads the first time you use it; after that, speech is understood on the box, with nothing sent anywhere. |
| **[Piston AI](docs/guides/piston-ai.md)** (optional) | Claude or Codex on the box, signed in with your own account. Or [Local AI](docs/guides/local-ai.md), a model on the box itself with no account: that needs a graphics card with 8 GB or more, so we don't recommend it on a Steam Deck. |

A controller is all you need to use it; a TV remote (such as a Sofabaton) or a keyboard works too. The download is about 370 MB.

## Install

1. In **Desktop Mode**, download `vaporTV.AppImage` from the [latest release](https://github.com/hplant6/pistontv/releases/latest).
2. Open it from Dolphin (your Downloads folder). If Plasma asks whether to run it, allow it; if nothing happens, right-click it → **Properties** → **Permissions** → tick **Is executable**, then open it again.
3. The **pistonTV setup** window opens. Choose:
   - **Open pistonTV when Gaming Mode starts** (recommended)
   - **Let my controller wake the box from sleep**: needs the admin password (see above).
   - **Apps** to set up: streaming services, media apps and Kodi.
   - **Get EmuDeck**, for console games: it installs the emulators. pistonTV opens it when setup is done, and you follow its steps.
4. Click **Install**. Steam closes for a moment while pistonTV is added to your library.
5. Click **Return to Gaming Mode**. A short welcome tour shows the buttons.

After that, pistonTV updates itself: it checks for new versions, shows what changed, and installs them from the couch (**Settings → General → Updates**). Updates are signed, so it installs only ones that came from pistonTV. To remove pistonTV, open the AppImage in Desktop Mode and click **Uninstall**. Apps can also be set up later from the **Apps** tab: anything not set up yet is dimmed with a **Set up** label.

## A look around

| | |
|---|---|
| ![The Arcade tab: Recents and Atomiswave games with their cover art, and its Sort and Genre menus](docs/screenshots/arcade.jpg) | ![Settings: categories on the left, the Home backdrop choices on the right](docs/screenshots/settings.jpg) |
| **Arcade:** Atomiswave, NAOMI, CPS and MAME sets, named and with cover art | **Settings:** everything from the controller, in two columns |
| ![Home](docs/screenshots/home-drift.jpg) | ![Piston AI: a robot with green terminals for eyes, thinking, beside three suggested games](docs/screenshots/piston-ai.jpg) |
| **Home** | **Piston AI:** ask what to play, or tell it what to change |
| ![The N64 tab: Beetle Adventure Racing's box with its cartridge in front](docs/screenshots/physical-media.jpg) | ![The Console Museum: a Commodore PET on bright yellow, with its story](docs/screenshots/console-museum.jpg) |
| **Physical media:** each game's box with the cartridge or disc it came on | **The Console Museum:** a screensaver of over 100 machines, each with its story |
| ![Game options for Ghost of Tsushima: its cover, playtime, achievements, last played and size, with Playlists, Open in Steam, Verify files and Remove from Recents](docs/screenshots/game-options.jpg) | ![The Consoles screensaver: a Super Nintendo lit in neon, with the time and date in the corner](docs/screenshots/screensaver-consoles.jpg) |
| **Game options** (Start on any game): its cover, playtime and size. Steam games open in Steam or verify their files; console games can be renamed, moved to another emulator, given new art, or deleted | **The Consoles screensaver:** each of your consoles in turn, with the clock where you want it |
| ![The welcome tour's button guide](docs/screenshots/welcome.jpg) | |
| **A welcome tour** on the first start, showing the buttons | |

### Consoles in 3D

Each console's tab shows that console turning slowly at the top of its list on the left (the Steam tab a Steam Machine, or a Steam Deck on a Deck, Arcade a Taito Egret 29 cabinet). The Consoles screensaver shows them full screen on a mirror floor, as below. These are a few of them: [see every model](https://pistontv.org/models/) and turn it around.

| ![Steam Machine](docs/screenshots/console-steam.jpg) | ![Switch](docs/screenshots/console-switch.jpg) | ![PS3](docs/screenshots/console-ps3.jpg) | ![Xbox](docs/screenshots/console-xbox.jpg) | ![PS2](docs/screenshots/console-ps2.jpg) |
|:--:|:--:|:--:|:--:|:--:|
| **Steam** | **Switch** | **PS3** | **Xbox** | **PS2** |
| ![GameCube](docs/screenshots/console-gamecube.jpg) | ![Wii](docs/screenshots/console-wii.jpg) | ![Dreamcast](docs/screenshots/console-dreamcast.jpg) | ![Genesis](docs/screenshots/console-genesis.jpg) | ![Arcade stick](docs/screenshots/console-arcade.jpg) |
| **GameCube** | **Wii** | **Dreamcast** | **Genesis** | **Arcade** |
| ![Neo Geo](docs/screenshots/console-neogeo.jpg) | | | | |
| **Neo Geo** | | | | |

### Backdrops

| ![Sea](docs/screenshots/backdrop-sea.jpg) | ![City Rain](docs/screenshots/backdrop-cityrain.jpg) | ![Chromatic Waves](docs/screenshots/backdrop-waves.jpg) | ![Star Tunnel](docs/screenshots/backdrop-tunnel.jpg) |
|:--:|:--:|:--:|:--:|
| **Sea**, following the time of day | **City Rain**, a wet street at night | **Chromatic Waves** | **Star Tunnel**, four colourings |

## Features

**Home and tabs**
- **Home:** Recents (Steam games, emulated games and apps, by when you last played), Favorite Apps, Continue watching, and any playlists you put there
- **Steam:** your Steam collections, including dynamic ones, and recently played
- **More than 120 systems:** consoles, handhelds, home computers and arcade boards, from the Atari 2600 to the Switch 2, each opening its games in the right emulator. A tab only shows when its emulator and games are there. The [emulators guide](docs/guides/emulators.md) lists them all
- **Arcade:** every board in one tab, or split into a tab for each, such as Model 2, NAOMI and CPS2
- **Tabs of your own:** gather any systems in one, such as all your Sega consoles or every handheld (**Settings → Tabs → New tab**)
- **The top bar:** Home and up to nine tabs, with the rest on the **More** screen. **Settings → Tabs** puts each where you want it, or switches it off

**Games**
- **Three layouts:** Sections, a List with each game's facts, or a Cover grid, set for every tab or one at a time
- **Game art:** a game's clip on a TV of its era beside its box, its box with the disc, cartridge, tape or card it came on (**Physical media**), and more
- **Game options** (Start on any game): its cover, how long and when you last played, and its size. Rename it, choose its emulator, replace its art, or delete it from the drive
- **When a game won't start**, pistonTV says what's wrong if it can tell
- Steam games show their playtime, achievements and size from Steam's own records, with **Open in Steam** and **Verify files**
- **Playlists** of games, films and shows together, on Home, a tab or both
- **Search** across every tab and app, typed or spoken: **voice search** understands "Metroid Prime" or "play Halo 2" (which starts it straight away)

**Piston AI** (optional: **Settings → General → Show Piston AI** hides it completely)
- **Ask it things:** what to play, what a game's like, or for a playlist of short co-op games. It answers out loud, with one of two robots for a face
- **Change pistonTV by asking:** "only show consoles from the 90s", "make it feel like 1985", and "put it back" to undo it
- **Find out why a game won't start**, or have it try another emulator
- It runs on Claude, Codex or a model of your own. **Local AI** runs on the box: private, with no account

**Video and music**
- **Video:** your Emby and Jellyfin libraries, played full screen in pistonTV, with a choice of audio and subtitles, and your place saved back to the server (**Settings → Library → Emby & Jellyfin**)
- **Music:** one library from the box, USB drives, network shares, your phone and your media server, with a visualizer on Now playing. **Ambient** (Chris Zabriskie) and **Retro** (chiptunes from OpenGameArt) come with it
- **Background music**, with **ambience** under it (rain, crickets, ocean waves, birdsong), each with its own volume

**Apps**
- Streaming services and media apps, with setup for anything missing. **Netflix** and **Twitch** work with a controller or a TV remote through pistonTV's own extension
- **Files**, for browsing folders, USB drives and network shares, and copying games onto the box
- A **web browser** you steer with the controller, and a **Terminal**

**Make it yours**
- **Seven themes:** pistonTV's own; **Slate**, clean and modern, in your colors and type; **Ink**, black with huge names; **Stripes**, bright and flat; **Signal**, a red terminal; **Iron Dude**, blue wireframes; and **Toybox**, a cartoon
- **Ten live backdrops:** Sea, City Rain, Dot Wave, Hex Field, Diamond, Northern Lights, Gradient Drift, Chromatic Waves, Star Tunnel and Studio; or **your own videos and pictures**. Home and each tab can have their own
- **Saved configurations:** save your tabs, looks and sound under a name, and switch between them
- **Screensavers:** a slideshow, the backdrop with a big clock, your own consoles (two ways), the **Console Museum**, or a clock with the weather
- **Performance:** one choice for a fast, average or slow computer, or set each thing yourself

**Art**
- Covers from [SteamGridDB](https://www.steamgriddb.com/) (with a free API key) and the libretro thumbnails, and what [ES-DE](https://es-de.org/) has scraped, if you use it
- Every console game's story, year, players and rating, with its box, logo, fanart, screenshots and gameplay clip, from [ScreenScraper](https://www.screenscraper.fr/) (with your own free account, in **Settings → Scraping**)
- Pick any game's art by hand: SteamGridDB, RetroArch's box art, or a web image search (with a free [Brave Search API](https://brave.com/search/api/) key, added in **Settings → Scraping**)

**Around the room**
- **Select + Start** (held) closes whatever is running and comes back to pistonTV
- Switching the controller off puts the box to sleep; switching it on wakes it. TV remotes work too: see the [remotes guide](docs/guides/remotes.md)
- Weather for your area, Wi-Fi and Bluetooth settings, a power menu, an intro video, and a welcome tour
- **Settings → Help:** the guides, readable full screen or on your phone by QR code, and **Report a problem**, which opens a bug report on your phone with pistonTV's details filled in (and what's personal taken out)

## Controller

| Button | Does |
|---|---|
| D-pad / left stick | Move |
| A | Open what's highlighted |
| B | Back |
| L1 / R1 | Previous / next tab |
| Y | Add to Favorites, or take off |
| X | Add a game to a playlist, or take it out |
| Start | Game options: rename, emulator, art or delete (on an app: its details) |
| L2 | Show or hide a tab's list of games (the left bar) |
| R2 | Show what each button does, along the bottom |
| Select | Settings |
| L3 | Voice search |
| R3 | Music controls: then A for the next song |
| L3 + R3 (both sticks in) | Sound off, or back on |
| Select + Start (hold) | Close the game or app and return to pistonTV |
| R3 + RT (hold) | Report a problem |

All but the D-pad and sticks can be moved, two-button presses included, in **Settings → Controls**. The [controller guide](docs/guides/controller.md) has the rest.

## Guides

The same guides are built into pistonTV, under **Settings → Help → Guides**.

- [Streaming apps](docs/guides/streaming-apps.md): Netflix, Disney+, YouTube, Plex, Kodi and the rest
- [The Video tab](docs/guides/video.md): Your Emby or Jellyfin films and shows, and adding your own
- [The Music tab](docs/guides/music.md): Your music from this TV, drives, shares, your phone or your server; playlists, radio and background music
- [Finding and organising your games](docs/guides/games.md): The top bar and More, each tab's list, sorting, favourites, playlists and search
- [Emulators](docs/guides/emulators.md): EmuDeck, where games go, and each console's tab
- [GOG, Epic and other PC games](docs/guides/pc-games.md): Heroic Games Launcher, and games added to Steam
- [The controller](docs/guides/controller.md): Every button, the on-screen keyboard, and moving buttons
- [The Netflix and Twitch extension](docs/guides/netflix-extension.md): Moving around Netflix and Twitch with a remote or D-pad
- [TV remotes](docs/guides/remotes.md): Pairing, the buttons, and waking the box
- [Piston AI on pistonTV](docs/guides/piston-ai.md): Talking to Piston AI on the TV, signing in, and the voice search and music it powers
- [Local AI on pistonTV](docs/guides/local-ai.md): Running a model on the box itself in place of Claude
- [Making it yours](docs/guides/look-and-feel.md): Backdrops, your own videos, the screensaver, Home's corners and background sounds
- [The Files app](docs/guides/files.md): Browse the box, USB drives and SD cards; open pictures, videos and songs; copy and move files
- [The web browser](docs/guides/web-browser.md): Browse the web with the controller: the cursor, links on the D-pad, typing, and what it can't do
- [The Terminal](docs/guides/terminal.md): A command line on the TV with the controller: typing, passwords, the keys, and keeping it running
- [When an update breaks something](docs/guides/updates.md): Repairs, and updating pistonTV
- [Privacy](docs/guides/privacy.md): What pistonTV sends where, what it keeps, and clearing it
- [Support pistonTV](docs/guides/support.md): Tipping on Ko-fi, and what's coming next

## Building

```sh
npm install
npm run dev          # run it on a desktop for development
npm run typecheck && npm test
npm run dist         # build the AppImage (dist/vaporTV.AppImage)
```

`npm run dist` builds with the author's extras (a Google Photos add-on and an unofficial DuckDuckGo image search); `VAPORTV_PUBLIC=1 npm run dist` builds the public release without them. `scripts/release.sh` builds that and publishes it as a GitHub release. The console models are in `models/`, encrypted: they show only in builds made with pistonTV's key (see `models/README.md`). The display font isn't in this repository. A build without them shows the usual backdrop on the console tabs and uses free fonts.

## Licence

pistonTV is free to use, change and share for anything noncommercial, under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). Versions up to 1.5.0, and source published before this licence, were released under the GNU GPL v3.0 or later and stay available under it. Third-party fonts, sounds, artwork and code it includes, and their licences, are listed in [NOTICE.md](NOTICE.md).

pistonTV ships no service logos: app tiles are downloaded from SteamGridDB on your box, and show the app's name until then. Service, console and game names belong to their owners; pistonTV is not affiliated with them. Privacy policy: https://itshenry.me/vaportv/privacy/
