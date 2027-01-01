# Piston AI on pistonTV

Piston AI is pistonTV's assistant. Talk to it through your TV, and let it make voice search and your music smarter.

It runs on Claude, on Codex, or on a model of your own, and shows which under its name. This guide sets it up with Claude, through Claude Code on the box. For Codex, install OpenAI's Codex command-line app instead, choose **Codex** under **Runs on** in Piston AI's settings, and sign in with your ChatGPT account on your phone.

## What you need

- **Claude Code**, Anthropic's Claude app for the command line, installed on the box.
- A **Claude account** whose plan includes Claude Code. Everything below uses that plan's usage.

Without Claude Code, pistonTV works as it always has: **Piston AI** says it isn't installed, and voice search and music search go by names alone.

Don't want it at all? Switch off **Settings → General → Show Piston AI**. It's then hidden everywhere in pistonTV, and nothing is sent to an assistant. What you'd set up is kept, for if you switch it back on.

Would you rather use a model that runs on the box itself? See [Local AI on pistonTV](local-ai.md).

## 1. Install Claude Code

1. Switch to Desktop Mode and open **Konsole**.
2. Run Anthropic's installer:

   ```
   curl -fsSL https://claude.ai/install.sh | bash
   ```

3. Go back to Gaming Mode.

It installs to `~/.local/bin/claude`, where pistonTV looks for it. Over SSH works just as well.

## 2. Sign in with your phone

1. Open the **Apps** tab and pick **Piston AI**.
2. If Claude Code isn't signed in yet, a QR code comes up under **Sign in to Claude**. Scan it with your phone (on the same Wi-Fi as the TV).
3. On your phone, tap **Sign in to Claude**, sign in with your Claude account, and copy the code it shows.
4. Go back to the first page, paste the code and tap **Finish**.

The TV says **Signed in.** and starts listening. The page is only on your home network, and stops after 15 minutes.

## Piston AI

**Apps → Piston AI** opens a conversation. It starts listening straight away: wait for **Listening · talk now**, then talk. Press the button to send: a chime, a tick and a burst from the button say it's gone. (Pausing doesn't send, so take your time.) Piston AI answers in a sentence or two, out loud and in large type.

The ring round the button rises and falls with the voice, yours and Piston AI's, and the conversation runs down the right. On a slower box it's drawn more simply, or not at all, as **Settings → Performance** has the music visualizer.

When it's done, it listens again, so you can carry on talking. If you say nothing for a while, it stops and shows **Press to talk**.

| Button | What it does |
|---|---|
| **A** on the big button, **R3**, or a remote's **Menu** | Talk. While it's listening, send. While it answers, talk over it |
| **X** | While you're talking, clear what you've said and start again. While Piston AI's talking, stop speaking this reply (it's still written out) |
| **D-pad up / down** | Scroll the conversation, and move through suggestions |
| **D-pad left / right** | Move between the talk button, the speaker button, the stop (or clear) button, the settings button, **Type** and **New chat** |
| **B** | Close (or **Deny**, when Piston AI is asking) |

- The **speaker button** turns speaking on and off. Off, replies are only written. pistonTV remembers your choice.
- **New chat** starts a fresh conversation. Otherwise the conversation is kept while pistonTV runs, even if you close the app.
- Background music pauses while the app is open, and the screensaver stays away.

### Settings

The button with two sliders opens the app's settings, in place of the conversation. Up and down move through it, left and right jump from one heading to the next. Choices are kept, and take effect at once:

- **Runs on**: Claude, Codex or Local AI.
- **Voice**: eight robots (Bolt, an old-school robot; Cyborg, almost human; Trio, three voices in a chord; Aria, who sings; Baron, a deep, echoing villain; Dot, low and buzzy; Diesel, all gravel and engine; and Sprocket, tiny and bouncy) and 28 people, British and American. Pick one and it says hello.
- **Your library**: whether Piston AI can see it, for voice search and suggestions.
- **When Piston AI speaks**: what moves on the left while Piston AI thinks and talks: **Piston** (two cameras for eyes, on a turntable, with a voice meter for a mouth), the **Dome robot** (red eyes under a smoked dome, a row of green bulbs for a mouth), **Robo Pal** (stoplights for eyes behind a red visor, gold ears that turn while he thinks), **B.U.D.D.Y.** (ringed lamps behind a blue visor that ripple while he thinks), **Orb**, **Wave** or **Scope**. The robots' mouths follow the words.

### The voice

Piston AI speaks with **Kokoro**, a natural-sounding voice that runs on the box itself. It downloads the first time something is spoken (about 350 MB), so the first reply takes a little longer. Speaking Japanese works too: it hears English or Japanese by itself, and answers Japanese in a Japanese voice (in kana; ask it to translate and it will pass your words to someone else and theirs back). Speech recognition downloads the first time too: you'll see **Getting speech recognition ready (first time only)…**.

## What it can do

- **Answer questions.** It searches the web when the answer depends on current or specific facts.
- **Suggest what to play or watch.** See **What should I play?** below.
- **Look into problems on the box.** It can read pistonTV's log and settings, check what's running, and fix things in your home folder.
- **Change pistonTV itself.** See **Changing pistonTV** below.

While it works, the launch spinner turns with a line saying what it's doing, such as **Searching the web…** or **Reading input.log…**.

### What should I play?

Ask Piston AI for something to play or watch, as you'd ask a friend: "I've got half an hour and I'm tired", "four of us, nothing too hard", "something like Hades", "a film we haven't seen". A new conversation also shows a few questions to pick instead of talking.

You don't have to open Piston AI first: press the voice button (**L3**, or a remote's **Menu**) anywhere outside the Music tab and ask.

The first time, it asks to look through your library (unless you've already answered in voice search: it's one answer for both). Choose **Allow**, and it picks from the games, films and shows you have, going by what you've played most and lately. Up to five cards come up, each with the reason. Press **down** or **right** to reach them, and **A** to start one (a show opens its seasons).

You can also ask it to:

- **Start something**: "play the second one", "put on Elf". The conversation closes and it opens.
- **Make a playlist**: "make a playlist of short co-op games". It's saved as a row on Home.

Games with details from ScreenScraper or ES-DE have their genre and number of players, which helps. For the rest, Piston AI goes by what it knows of the game.

To turn it off, open the app's settings and choose **Off** under **Your library**.

### Rearrange your tabs

Ask for the tabs you want, and Piston AI works out which they are:

- "Only show consoles from the 90s"
- "Put Super Nintendo and Genesis first"
- "Put all the Sega ones together in one tab"
- "Hide the computers"
- "Tidy up my tabs" (it offers a few ways to do it)

A bigger change comes up as a card with the new top bar on it. Press **Apply**, or say yes. Hiding or moving a tab or two is done at once. Either way, **Undo** on the card puts things back, or say "put it back": it remembers your last 20 changes, even after a restart.

Hiding a tab never touches its games, and Piston AI can't delete a tab you've made. **Settings → Tabs** still has everything too.

### Change the look and sound

Ask for exactly what you want, and it's done:

- "Use the Northern Lights backdrop"
- "Show my SNES games as a list"
- "Turn the music down a bit"
- "Start the screensaver after five minutes"

Or say what you're in the mood for, and pick from two or three looks:

- "Make it feel like 1985"
- "Something calmer for tonight"

When something on screen changes, the conversation steps aside for a few seconds so you can see it. **Undo** and "put it back" work here too.

It can change the theme, backdrops, how tabs are laid out, the screensaver, background music, ambience and their volumes. It can't change the TV's own volume, or do something at a set time.

### Say "this"

Piston AI knows which tab and which game, film or album you were last on, and the song playing:

- "What's this game like?"
- "More like this one"
- "Hide this tab"

It looks only when you ask something like that.

### Save a configuration

Get pistonTV how you like it, then give it a name: "save this as 90s night". It keeps your tabs, theme, backdrops, screensaver and background music.

- **Go back to it**: say "90s night" to Piston AI, or press the microphone anywhere and say the name.
- **Go back to normal**: "back to normal" puts things as they were before you switched to a configuration.
- **See them all**: **Settings → Theme** has each one, under **Saved configurations**, to switch to, rename, save over or delete. This works without Piston AI too.

### Change your playlists and favorites

- "Add this game to Co-op Night"
- "Take the long ones out of Weekend"
- "Make this a favorite"

A few changes are done at once, with **Undo**. More, or ones Piston AI chose, come up as a card first. pistonTV doesn't know which games you've finished, only when and how long you've played. Piston AI can't delete a playlist.

### Move your buttons

"Swap the favorite and playlist buttons" does it straight away, then gives you 20 seconds to try them. Choose **Keep**, or say "keep it". If you don't, they go back by themselves, so a bad choice can't leave you stuck.

Each button does one thing, so moving one swaps the two. Holding a button to do something else isn't possible.

### Find out what's wrong

When a game closes as soon as it starts, pistonTV tells you, with the reason if it can see one. Choose **Ask Piston AI** to look further, or ask any time:

- "Why won't this game start?"
- "This keeps closing by itself"
- "Why is there no music?"

It checks the game's files, whether its emulator is installed, the console files (BIOS) it needs, how the last tries went and what the emulator said. Then it tells you the likeliest cause and what to do.

It can open the game in another emulator you have, with **Undo**, or have Steam check a Steam game's files. It can't supply a BIOS, keys or a game: those have to come from your own console, and it tells you which file goes where.

Steam starts its own games, so pistonTV can't see why one of those closed. It only knows what Steam's records say about the install.

### When it asks first

Searching the web, and reading pistonTV's own code and log, go ahead without asking. Running on Claude, it always asks before it opens a web page, reads any other file, or runs a command that clearly sends something out or looks in private folders. Running on Codex, its commands can't go online without asking, and its web search can be a little behind the news. Ordinary commands and edits go ahead too: Claude Code's own safety check stops anything risky.

Anything Claude Code still wants your OK for comes up on the TV under **Piston AI wants to**, with what it would do and the command or file underneath. It also asks out loud: "Can I go ahead?"

- **Allow** lets it carry on.
- **Deny** (or **B**) says no. Piston AI doesn't try another way: it asks what you'd like instead.

### Changing pistonTV

Piston AI can fix and change pistonTV's own code. This is for tinkerers: it needs a copy of pistonTV's code at `~/Projects/vaportv` (from GitHub, with `git`), and the tools to build it. Without that copy, Piston AI tells you it can't change code.

- At the start of each conversation, the copy is brought up to date from GitHub, so a change is made to the latest code. If it has unfinished changes from an earlier conversation, it isn't updated, and Piston AI asks whether to keep them.
- Piston AI builds and installs the new version itself. This takes several minutes.
- The new version starts the next time pistonTV starts, so restart pistonTV when Piston AI says it's done.
- Piston AI saves its changes in the copy on the box (git commits), but never sends them to GitHub.

## Piston AI elsewhere in pistonTV

Once Claude Code is installed and signed in, it helps in other places too:

- **Voice search** (**L3**, or a remote's **Menu**) is one button for both. Name a game and say "play", and it starts at once, without Piston AI. Ask a question or for a suggestion, and Piston AI opens with it already asked. For anything else, it asks Piston AI which game or app you meant: a half-heard title, a game described ("the blue hedgehog one"), or a kind of thing ("something co-op"). If Piston AI doesn't answer within a few seconds, you get the usual results by name.
- **Music** voice search, on the Music tab: ask for music by kind as well as by name ("play all my vintage Japanese music").
- **Radio:** **Start radio (Piston AI picks songs like it)** in a song's menu, or Now playing's radio button, plays a station of songs like it from your library. **Thumbs down** keeps a song off stations for good, and each new station hears what you've liked and turned down.
- **Playlists** made from a spoken request: "make me a playlist of late-night city pop". Piston AI chooses the songs and names it.
- **Background music** can be **A station from your likes**, in **Settings → Audio**.

The music guide, [The Music tab](music.md), has the details.

## What Piston AI sees

What you say, and what Piston AI reads on the box to answer, goes to Anthropic through Claude Code, under your Claude account (or to OpenAI, with Codex; with Local AI it stays at home). For voice search and music, that includes the names of your games and apps and the albums in your music library. Voice search sends those names only once you've allowed it. For suggestions, it also includes your games, films and shows, and when and how long you've played them. [Privacy](privacy.md) lists exactly what goes where.

## If something's wrong

- **"Claude Code isn't installed on this box":** install it (see **Install Claude Code**), then open the app again. pistonTV looks in `~/.local/bin`.
- **The phone can't open the sign-in page:** the phone has to be on the same Wi-Fi as the TV. **This box isn't on a network** means the box itself isn't connected.
- **"That code didn't work":** each code works once. Tap **Sign in to Claude** again on your phone for a new code, and paste that one.
- **"Sign-in timed out":** the page stops after 15 minutes. Choose **Try again** for a new QR code.
- **"Claude Code isn't signed in on this box":** the sign-in has expired. The QR code comes up again: sign in as before.
- **"Claude is busy or the usage limit was reached":** try again in a little while.
- **It doesn't hear you:** wait for **Listening · talk now** before you speak. **Starting the mic… wait a moment** means it isn't recording yet.
- **Replies aren't spoken:** check the speaker button isn't struck through.
- **No Start radio in a song's menu:** radio needs Claude Code on the box and some music of your own.
- **A change Piston AI made isn't showing:** restart pistonTV.
- **Anything else:** use **Settings → Help → Report a problem**.
