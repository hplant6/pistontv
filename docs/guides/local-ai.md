# Local AI on pistonTV

Use an AI model running on a computer of your own in place of Claude or Codex. There's no account and no usage limit, and what you say to it stays in your home.

## What you need

- **Ollama** or **LM Studio** (or another program with an OpenAI-style API, such as llama.cpp's server) on the box itself or on another computer at home. That computer has to be awake when you use it.
- **A model that can use tools**, so it can look through your library. We tested several with the kinds of things people ask Piston AI, and recommend two:

| Model | Graphics card | How it did |
|---|---|---|
| `gemma4:12b` | 12 GB of memory | **The one to pick.** It got everything right in our tests, usually in about a second |
| `gemma4:e4b` | 8 GB of memory | Right about 9 times in 10, usually in one to three seconds. It struggles with bigger requests, such as "only show consoles from the 90s". Use it with Ollama, where pistonTV has it think first: without that it does much worse |

  With Ollama, get one by typing `ollama pull gemma4:12b` on that computer. Smaller models start the wrong thing, or say they've done something when they haven't. Models that can't use tools can still talk.

A model that doesn't fit in the graphics card's memory still works, but answers very slowly.

## Set it up

1. On the computer with the model, let other computers reach it:
   - **Ollama:** in its settings, turn on **Expose Ollama to the network**. (Running it as a service on Linux: set `OLLAMA_HOST=0.0.0.0`.)
   - **LM Studio:** in its server settings, turn on **Serve on Local Network**, and start the server.
   - If its firewall asks, allow it on your **private** network only. Anyone on that network can then use the model, so don't open it to the internet.
2. On the TV, open **Apps → Piston AI**, then its settings (the button with two sliders), and choose **Local AI** under **Runs on**.
3. Choose **Find models at home**, then pick a model. If yours isn't found, choose **Type an address** and type the computer's address, such as `192.168.1.20`. Add `:1234` for LM Studio.

Piston AI now says **Using your own model** under its name, and voice search and music use the model too.

## What it can do

- **Talk**, and remember the conversation.
- **Suggest, start and make playlists** from your games, films, shows and music.
- **Voice search** by description ("the blue hedgehog one"), and **music** by kind. With a very big library this takes longer, often 5 to 15 seconds, as the model first works out what to look for.
- **Change pistonTV**: its tabs, looks, sound, controller buttons, playlists and favorites, and save setups by name.
- **Find out why a game won't start**, and try another emulator for it.

It can't search the web, so it doesn't know the news or the weather. It can't run commands on the box or change pistonTV's code: that needs Claude or Codex. And smaller models make more mistakes, so check facts that matter.

## If something's wrong

- **"Nothing answers at…":** the computer is asleep or off, its model program isn't running, or it isn't open to your network (step 1).
- **The first answer is slow:** the model is loading. It stays ready for 15 minutes after you last used it.
- **Every answer is slow:** the model is too big for its computer. Try a smaller one.
- **It talks, but can't see your library:** pick a model without **talks only** beside it, and check **Your library** in the settings.
