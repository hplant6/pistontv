# When an update breaks something

What to do when a SteamOS or pistonTV update leaves something not working, and how to keep pistonTV up to date.

## SteamOS updates

SteamOS replaces the whole system when it updates, and throws away system settings it doesn't know about. Two parts of pistonTV's setup live there:

- **Wake from sleep:** the setting that lets a controller or remote wake the box.
- **Netflix and Twitch remote control:** the setting that installs the extension for Netflix and Twitch.

pistonTV adds both to the list of settings SteamOS keeps, so they normally survive. If an update does take them (SteamOS 3.9.5 removed them before pistonTV added that), pistonTV notices as it starts:

1. A **Repair pistonTV** window says what went missing.
2. Choose **Repair** and type your admin password on pistonTV's keyboard.
3. For Netflix, close and reopen it afterwards.

Choose **Later** to skip it. pistonTV then stops asking about that problem, so to repair it afterwards, run the pistonTV AppImage again in Desktop Mode: setup puts back whatever is missing.

> **Tip:** if the window says no admin password is set, switch to Desktop Mode, open **Konsole**, type `passwd`, press Enter and choose one. Then come back to Gaming Mode and restart pistonTV.

## pistonTV doesn't open after an update

If Gaming Mode starts in Steam instead of pistonTV:

1. Open **pistonTV** from your Steam library (it's under Non-Steam).
2. If that doesn't work, switch to Desktop Mode and run the pistonTV AppImage again. Setup puts back anything that's missing, including opening pistonTV when Gaming Mode starts.

## Apps and emulators after an update

- **A streaming website shows as not set up:** Steam may have lost its shortcut. Pick it in the Apps tab and press A to set it up again.
- **An app from Flathub won't open:** press **Start** on it and choose **Update**. Flathub apps sometimes need an update to run on a new SteamOS.
- **An emulator shows a pop-up** (an update, or a missing file): the left stick or D-pad moves a pointer, **A** clicks, and **B** closes most of them. On a remote, use the arrows, **OK** and **Back**.
- **An emulator's tab disappeared:** EmuDeck may need updating too. Open EmuDeck in Desktop Mode and let it update the emulators.

## Updating pistonTV

pistonTV checks GitHub for new versions every six hours, and soon after the box wakes if it's been longer. When there is one, a window shows what's new, once you're done with your game or film:

- **Update now** downloads the new version, swaps it in and restarts pistonTV on its own.
- **Later** asks again in three days.
- **Skip this version** doesn't ask again until the version after it.

The update is always in **Settings → General → Updates** too, even one you skipped.

**Count this box**, in the same place, adds one to a daily count of how many boxes run pistonTV. It says nothing about you ([Privacy](privacy.md) has the details), and you can switch it off.

You can also update by hand: download the new **vaporTV.AppImage** from the [releases page](https://github.com/hplant6/pistontv/releases/latest) in Desktop Mode and run it.

## Still stuck?

Use **Settings → Help → Report a problem**. It makes a QR code that opens a bug report on your phone, with pistonTV's version, your system and recent log lines filled in. Say what you were doing and what happened.
