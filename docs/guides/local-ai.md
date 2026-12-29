# Local AI on pistonTV

Run Piston AI on a model of its own, on the box itself, in place of Claude or Codex. There's no account and no usage limit, it doesn't need another computer, and what you say to it stays on the box.

## Set it up

1. Open **Apps → Piston AI**, then its settings (the button with two sliders), and choose **Local AI** under **Runs on**.
2. Under **Models we've tested**, choose one that says **Fits this box**.

pistonTV downloads it and switches to it when it's ready. The first time, it also gets [Ollama](https://ollama.com), the free program that runs the models (a 1.8 GB download, most of which isn't kept unless you have an NVIDIA card). You can leave the screen while it downloads. To stop, press the model again; choose it later and the model carries on from where it was.

Everything goes in your home folder. It needs no password and changes nothing in SteamOS.

## Which model

We gave each the same 22 requests and 10 voice searches, three times over:

| Model | Requests right | Voice searches right | Graphics card | Download |
|---|---|---|---|---|
| `gemma4:12b` | **100%** | 100% | 12 GB | 8.0 GB |
| `qwen3.5:4b` | **95%** | 80% | 8 GB | 3.3 GB |
| `gemma4:e4b` | **89%** | 93% | 8 GB | 6.6 GB |
| `gpt-oss:20b` | **88%** | 97% | 16 GB | 13.8 GB |
| `qwen3.5:9b` | 61% | 93% | 10 GB | Not recommended |

- **12 GB or more:** `gemma4:12b`.
- **8 GB:** `qwen3.5:4b`, or `gemma4:e4b` if you mostly use voice search.
- **Less than that, or a Steam Deck:** we don't recommend local AI. The models need more graphics memory than there is to spare.

On a Radeon RX 9070 XT, the first three usually answered in about two seconds.

## Games come first

A model takes 5 to 13 GB of graphics memory while it's loaded. When you start a game from pistonTV, the model gives that back straight away. It loads again, in a few seconds, the next time you ask for something.

## Using another model or computer

Under **Other models**, **Find models at home** lists models in Ollama or LM Studio on this box or your network, and **Type an address** takes one that isn't found, such as `192.168.1.20` (add `:1234` for LM Studio). pistonTV only looks when you ask it to. The other computer has to be awake, with its program open to your network (Ollama: **Expose Ollama to the network**; LM Studio: **Serve on Local Network**). Allow that on your **private** network only.

## Removing a model

Models you aren't using have a **Remove** button under the list. To remove everything, delete `~/.local/share/pistontv-ollama` in Desktop Mode.

## What it can do

- **Talk**, and remember the conversation.
- **Suggest, start and make playlists** from your games, films, shows and music.
- **Voice search** by description ("the blue hedgehog one"), and **music** by kind. With a very big library this takes longer, often 5 to 15 seconds, as the model first works out what to look for.
- **Change pistonTV**: its tabs, looks, sound, controller buttons, playlists and favorites, and save configurations by name.
- **Find out why a game won't start**, and try another emulator for it.

It can't search the web, so it doesn't know the news or the weather. It can't run commands on the box or change pistonTV's code: that needs Claude or Codex. And smaller models make more mistakes, so check facts that matter.

## If something's wrong

- **"Not enough room":** free some space on the box's own drive. Models can't go on an SD card or another drive yet.
- **The first answer is slow:** the model is loading. It stays ready for 15 minutes after you last used it, unless you start a game.
- **"Nothing answers at…":** a model on another computer: it's asleep or off, or isn't open to your network.
- **It talks, but can't see your library:** pick a model without **talks only** beside it, and check **Your library** in the settings.
