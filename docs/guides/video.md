# The Video tab

Watch your own films and shows from pistonTV: from folders on this TV or a drive, or from your Emby or Jellyfin server. See what you're part way through, what's new, and every library, played full screen with the controller.

## Two places for your films

| What to know | Folders | A media server |
|---|---|---|
| **What it is** | Videos on this TV, a USB drive, an SD card or a network share | Emby or Jellyfin, free apps that run on a computer or NAS at home |
| **What you see** | The file's name, and a still from the video or your own poster | Posters, summaries, cast and ratings, found for you |
| **Best for** | A few videos, or trying it out | A big collection, watched in more than one room |

You can use either, or both at once. Both are set up in the Video tab's **Customize → Sources**, and in **Settings → Library**.

## Add a folder

**Videos on this TV** is always there: copy videos into `~/Videos` and they show up by themselves. To add another folder:

1. Open the Video tab's **Customize → Sources**, or **Settings → Library**, and choose **Add a folder**.
2. Open the folder you want, then choose **Add** at the top. Folders inside it are included.

pistonTV looks for new videos every minute or so. **Look for new videos now** does it straight away.

- **Films** take their name from the file or its folder, such as `Blade Runner (1982).mkv`.
- **Episodes** are put together into shows when they're named like `Twin Peaks S01E01.mkv`, or sit in a `Season 1` folder.
- **Posters:** put a `poster.jpg` beside a video to use it. Otherwise pistonTV takes a still from the video.

To stop showing a folder, choose it and press **A** twice. The videos stay where they are.

## Connect your server

1. Open **Settings → Library → Emby & Jellyfin**.
2. pistonTV looks for Emby and Jellyfin servers on your network and lists them. Pick yours. If it isn't there (it's somewhere else, or your network hides it), choose **Add a server by its address** and type its address, such as `192.168.1.38` (port 8096 unless you add another).
3. Type your user name, then your password, on pistonTV's keyboard.

pistonTV keeps only the sign-in the server gives back, never your password. You can sign in to several servers: they're shown together. **Sign out** is beside each one in the same place.

The **Video** tab is in the top bar, after Apps, once there's something to watch. (Move it, or put it under More, in **Settings → Tabs**.)

## Adding videos to your server

You add films and shows to the **server**, and they turn up in pistonTV by themselves. Fixing a wrong poster or a show's episode order is done there too.

1. Copy the video files into a folder your server's library points at (set up in the server's dashboard, under **Libraries**).
2. Name them the way the server expects, so it can tell what they are:
   - **Films:** a folder per film, named with its year: `Movies/Blade Runner (1982)/Blade Runner (1982).mkv`
   - **Shows:** a folder per show, then one per season, and the episode number in each file's name: `Shows/Twin Peaks/Season 01/Twin Peaks S01E01.mkv`
3. The server scans its folders now and then. To see them straight away, use **Scan Library Files** (Emby) or **Scan All Libraries** (Jellyfin) in its dashboard.

The server then matches each file to the film or show it is, online, and downloads its art and details. That's what you see in pistonTV.

> **Tip:** if a film comes up with the wrong poster or name, fix it in the server's web app: open the film and choose **Identify** to pick the right one. pistonTV shows the change the next time the tab loads.

**Rotten Tomatoes scores** come from your server too, where it has them: Emby and Jellyfin fetch them from OMDb along with the rest of a film's details.

## The Video tab

The list down the left (**L2** hides it, for a bigger grid) has:

| List | What's in it |
|---|---|
| **Continue watching** | Films and episodes you're part way through, newest first |
| **Next up** | The next episode of each show you're watching |
| **Recently added** | The newest on your server |
| **Favorites** | What you've starred |
| **Libraries** | Your folders' and your server's films and shows. With several servers, each says which it's on |
| **Playlists** | Your Video playlists, if you've made any |

Big libraries load a page at a time as you scroll, so thousands of films stay quick.

- **Sort** orders Favorites and the libraries by **Name**, **Date added**, **Release date**, **Last played** or **Rating**.
- **Show unwatched only** leaves out what you've finished.
- Rest on a poster and its name, length and score slide up over it. A gold line shows how far into it you are, a tick that you've watched it, and a number how many episodes of a show are left.

**Continue watching** is on Home too, so you can carry on with one press.

## Shows

**A** on a show opens its page: its backdrop, years and summary, its seasons along the top, and that season's episodes. It opens on the next episode to watch, with the cursor on it.

- **L1 / R1** step through the seasons.
- **A** plays an episode from where you stopped.
- **B** goes back to the tab.

## Details, favourites and playlists

- **Start** on any film, show or episode (on the Video tab, a show's page, or Home) opens its details: year, length, rating, genres and summary, then **Resume**, **Play from the start**, **Mark as watched** (for a show, every episode) and **Add to favorites**.
- **Y** stars or unstars it straight away.
- **X** puts it in a playlist: a **Home** playlist (which can mix films and episodes with games) or a **Video** playlist, which gets its own list on the Video tab.

For a server's films, favourites and what you've watched are saved on the server, so its own apps see them too.

## Playing

**A** plays a film or episode from where you stopped. pistonTV plays it in **mpv**, a video player it installs from Flathub the first time (you'll see it download). mpv plays the server's file as it is, with the box's graphics chip doing the work, so your server doesn't have to convert anything, even 4K and H.265 films.

pistonTV draws its own controls over the picture:

| Button | What it does |
|---|---|
| **A** | Play / pause |
| **D-pad left / right** | Scrub along the seek bar (faster the longer you hold); it jumps there when you let go |
| **D-pad down** | The buttons under the bar: Stop, back 10 seconds, play/pause, on 10 seconds, Audio & subtitles, Subtitle style (the T), Controller shortcuts |
| **L2 / R2** | 10 seconds back / on |
| **Y** | Audio & subtitles |
| **B** | Stop (or close an open menu) |
| **Hold Select + Start** | Stop, and back to pistonTV |

**Audio & subtitles** picks another language or turns subtitles on, carrying on from the same moment. **Subtitle style** (the T button) has seven fonts, each shown as itself, and **Black bar**: switched off, the words have a shadow instead. They change on the film as you pick, and stay that way for every film. **Controller shortcuts** shows this list with your own controller's buttons.

A TV remote works too: OK plays and pauses, left and right scrub, Back stops, and a remote's play, pause, stop, rewind and fast-forward keys do what they say.

**HDR (experimental):** switch on **Settings → Library → HDR** to see your own HDR films in HDR. Your TV needs HDR, and **Enable HDR** has to be on in Steam's **Settings → Display**. The first time, pistonTV downloads a small add-on for mpv. Dolby Vision films play, but not in Dolby Vision. If a film looks wrong, switch it off again and please tell us which TV and graphics chip you have.

**Surround sound (experimental):** switch on **Settings → Audio → Surround sound** for 5.1 from films with DTS or Dolby sound (and from games). pistonTV decodes them itself and sends plain 5.1, so a receiver shows **PCM** or **Multichannel** rather than DTS or Dolby, and there are no Atmos or DTS:X height effects (for those, see Passthrough below). Through a TV, a soundbar may still get stereo, depending on the TV.

**Passthrough (experimental):** switch on **Settings → Audio → Passthrough** to send a film's DTS or Dolby sound to your receiver, soundbar or TV untouched, so it does the decoding, with Atmos or DTS:X where the film and your equipment have them. pistonTV lists the formats yours takes. While a film plays this way, use the TV or receiver's remote for the volume, and nothing else on the box makes a sound. If another sound is playing when a film starts, its sound changes over a few seconds in. It's for your own films, not Netflix and the other streaming apps. If you get silence or a loud hiss, switch it off and please tell us which TV and receiver you have.

When you stop a server's film, pistonTV tells the server where you got to, so Continue watching (and the server's own apps) pick up from there.

## If something's wrong

- **The Video tab isn't in the top bar:** there's nothing to watch yet (see **Add a folder** and **Connect your server**), or it's under **More** or switched off in **Settings → Tabs**.
- **Your server isn't found:** add it by its address. On the server's computer, its dashboard shows the address; check the box and the server are on the same network.
- **A video in a folder is missing:** choose **Look for new videos now**. If the folder says **Can't find it now**, plug its drive back in.
- **A server's film is missing:** check it's in a folder one of the server's libraries points at, then scan the library on the server.
- **Wrong poster, name or year:** for a server's film, fix it there with **Identify** (see **Adding videos to your server**). For a folder's, rename the file, or put a `poster.jpg` beside it.
- **A film won't play:** if mpv can't start, pistonTV plays it in its own player instead, with the server converting what the TV can't play. If nothing plays at all, use **Settings → Help → Report a problem**.
