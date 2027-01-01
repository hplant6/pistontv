# Streaming apps

Set up Netflix, Disney+, YouTube, Plex, Kodi, Stremio and the other apps so they open from pistonTV's Apps tab.

## Two kinds of app

pistonTV opens apps in two ways, and that changes how they're set up:

- **Streaming websites** (Netflix, Disney+, Prime Video, Max, Hulu, Paramount+, Peacock, Tubi and Twitch) open in Google Chrome, full screen. Each one is a Steam shortcut, so that Steam can turn your controller into a mouse and keyboard for the site.
- **Apps of their own** (YouTube, Emby, Jellyfin, Plex, Kodi and Stremio) are real programs made for a TV. pistonTV installs them from Flathub and opens them directly, with no Steam shortcut. YouTube opens in VacuumTube, a YouTube app made for TVs.

**Picture quality:** expect HD at best from the streaming websites, and often 720p, whatever your plan. Netflix, Disney+ and the like don't offer 4K or HDR in a browser on Linux, which SteamOS is. It's their copy protection, so pistonTV can't change it. For those in 4K HDR, use your TV's own apps or a streaming box. Films on your own Emby or Jellyfin server aren't limited this way: see [The Video tab](video.md).

You don't need the Emby or Jellyfin app to watch your own server: pistonTV's **Video** tab plays its films and shows itself, with the controller, and videos in your own folders too. See [The Video tab](video.md). Music from your server, and anywhere else, plays in the **Music** tab: see [Music](music.md).

**Files**, **Web Browser** and **Terminal** are part of pistonTV, so they need no setting up. **Piston AI** is too, but needs Claude, Codex or a model of its own: see [Piston AI](piston-ai.md).

## The quickest way: at install

When you first run pistonTV's setup in Desktop Mode, tick the apps you want under **Apps**. Setup installs what they need and adds the Steam shortcuts in one go. If you've done this already, skip to **Signing in**.

## From the Apps tab

Anything not set up yet is dimmed in the **Apps** tab, with a **Set up** label.

1. Open the **Apps** tab (L1 / R1 to switch tabs) and pick the app.
2. Press **A**. pistonTV says what it needs.
3. For an app of its own, choose **Install**. It downloads from Flathub (you'll see its progress) and opens from then on. There's nothing else to do.
4. For a streaming website, choose **Set up**. pistonTV installs Google Chrome if it isn't there yet, then asks to add the app to Steam.
5. Choose **Add**, or **Add all streaming apps** to set up every website at once. Steam only reads new shortcuts as it starts, so it closes and opens again: this takes about a minute, and pistonTV comes back by itself.

> **Tip:** add every streaming site you might use in one go. Each time you add one, Steam has to restart.

## The controller in a streaming website

Streaming websites are made for a mouse and keyboard, so Steam turns the controller into one. The first time you open each site:

1. Press the **Steam** button (the Xbox button on an Xbox controller) and open the **Controller** settings.
2. Choose **Browse layouts**, then **Templates**, then **Web Browser**, and apply it.

Steam remembers the layout for that app from then on. Netflix and Twitch work differently: see [The Netflix and Twitch extension](netflix-extension.md).

The apps of their own (YouTube, Jellyfin, Plex, Kodi) work with the controller as it is. Emby and Stremio are driven by Steam's keyboard keys (arrows, Enter and Escape), so give them a layout that sends those if the controller does nothing in them.

## Signing in

Each app asks you to sign in the first time. Choose a text box and Steam's keyboard comes up. If it doesn't, press **Steam + X** (Xbox + X on an Xbox controller). A USB or Bluetooth keyboard also works.

Many apps also let you sign in from your phone with a code: that's usually quicker.

## Closing an app

- **Hold Select and Start** for a second to close the app and come back to pistonTV.
- On a TV remote, **Home** does the same.

## Putting an app on Home

Home shows your favourite apps. In the **Apps** tab, pick an app and press **Y** to put it on Home or take it off.

Press **Start** on an app to see what it opens in, when you last used it and how much space it takes. **Show on Home** puts it on Home or takes it off there too, and for the apps from Flathub there's also **Update**.

## Tiles without pictures

pistonTV doesn't ship logos for the apps. Their tiles show the app's name until you add a free SteamGridDB key in **Settings → Scraping**. pistonTV then downloads tile art for them.

## If an app won't open

- **It's still dimmed after setup:** for a website, Steam may not have restarted. Restart the box, or switch to Desktop Mode and back.
- **A website opens but the controller does nothing:** it has no controller layout yet. See **The controller in a streaming website** above.
- **An app opens to a black screen or keeps loading:** close it (hold Select and Start) and open it again. If it keeps happening, use **Settings → Help → Report a problem**.
