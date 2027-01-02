# Emulators

Play your console games from pistonTV's tabs: how pistonTV finds the games and the emulators, and what each tab needs.

## How it works

pistonTV doesn't emulate anything itself. It finds the emulators and games that [EmuDeck](https://www.emudeck.com/) sets up, shows each console as a tab, and opens a game in the right emulator when you press A.

A console's tab appears once two things are there:

1. **Its emulator**, installed where EmuDeck puts it.
2. **Its games**, in that console's folder.

If either is missing, the tab stays hidden. Nothing breaks.

## 1. Install EmuDeck

1. Switch to **Desktop Mode** (Steam button → Power → Switch to Desktop).
2. Open the **pistonTV AppImage**, tick **Get EmuDeck** under **Console games**, and choose **Install** (or **Update**). pistonTV downloads EmuDeck and opens it when it's done. Or get it yourself from [emudeck.com](https://www.emudeck.com/).
3. Choose where your games go (the box itself, or an SD card or drive), and pick the emulators you want. **Easy Mode** installs everything pistonTV uses.

EmuDeck creates an **Emulation/roms** folder with a folder for each console inside. pistonTV reads EmuDeck's settings to find it, wherever you put it. Without EmuDeck's settings it looks for an Emulation/roms folder in your home folder, then on each drive. To choose the folder yourself, open **Settings → Library** and pick **Games folder**. That page also lists each console you have games for, and any that still needs its emulator.

**You don't need ES-DE.** pistonTV shows and opens your games itself. ES-DE is another app for browsing them that comes with EmuDeck: if it's there, you can open it from pistonTV, and until then setup lists it with no box to tick. You don't need EmuDeck's Steam ROM Manager either.

## 2. Add your games

Copy each game into its console's folder under **Emulation/roms**. You can copy from another computer over the network, or from a USB drive with the **Files** app in pistonTV's Apps tab (A on a file, then **Copy**, then **Paste** in the folder).

New games show up the next time you open their tab, or when you come back to pistonTV from a game.

| Tab | Folder | Emulator | Files |
|---|---|---|---|
| Switch | switch | Ryujinx | .nsp, .nsz, .xci, .xcz |
| Switch 2 | switch2 | Eglantine, Eden-NX2 or Lichii, as an AppImage in ~/Applications (early days: few games run) | .nsp, .nsz, .xci, .xcz |
| PS3 | (in RPCS3) | RPCS3 | installed games and disc folders |
| PS4 | ps4 | ShadPS4 | game folders (eboot.bin and sce_sys inside) |
| Xbox | xbox | xemu | .iso |
| Xbox 360 | xbox360/roms | Xenia | .iso, .xex, .zar |
| PS2 | ps2 | PCSX2 | .iso, .chd, .cso, .zso, .gz, .cue, .bin |
| PSX | psx | DuckStation | .cue, .ccd, .chd, .pbp, .ecm |
| PSP | psp | PPSSPP | .iso, .cso, .chd, .pbp |
| PS Vita | (in Vita3K) | Vita3K | games installed in Vita3K (.pkg or .zip, from Desktop Mode) |
| GameCube | gc | Dolphin | .rvz, .iso, .gcm, .gcz, .ciso, .wia |
| Wii | wii | Dolphin | .rvz, .wbfs, .iso, .wia, .gcz, .ciso |
| Wii U | wiiu | Cemu | game folders (with a .rpx inside) |
| Dreamcast | dreamcast | RetroArch (Flycast) | .gdi, .cue, .chd, .cdi |
| Saturn | saturn | RetroArch (Kronos) | .cue, .chd, .ccd, .zip |
| Saturn (Japan) | saturnjp | RetroArch (Kronos) | .cue, .chd, .ccd, .zip |
| N64 | n64 | RetroArch (Mupen64Plus-Next) | .z64, .n64, .v64, .zip, .7z |
| NES | nes | RetroArch (Mesen) | .nes, .fds, .unf, .zip, .7z |
| Famicom | famicom | RetroArch (Mesen) | .nes, .unf, .zip, .7z |
| Famicom Disk System | fds | RetroArch (Mesen; needs disksys.rom in RetroArch's system folder) | .fds, .zip, .7z |
| SNES | snes | RetroArch (Snes9x) | .sfc, .smc, .fig, .swc, .bs, .zip, .7z |
| Super Famicom | sfc | RetroArch (Snes9x) | .sfc, .smc, .fig, .swc, .bs, .zip, .7z |
| SG-1000 | sg-1000 | RetroArch (Genesis Plus GX) | .sg, .zip, .7z |
| Master System | mastersystem | RetroArch (Genesis Plus GX) | .sms, .zip, .7z |
| Genesis | genesis | RetroArch (Genesis Plus GX) | .md, .gen, .smd, .bin, .zip, .7z |
| Mega Drive | megadrive, megadrivejp (Japan's, a tab of its own) | RetroArch (Genesis Plus GX) | .md, .gen, .smd, .bin, .zip, .7z |
| 32X | sega32x | RetroArch (PicoDrive) | .32x, .bin, .zip, .7z |
| Sega CD | segacd | RetroArch (Genesis Plus GX; needs bios_CD_U.bin / _E / _J in RetroArch's system folder) | .chd, .cue, .iso |
| TurboGrafx-16 | tg16 (HuCards), tg-cd (CDs) | RetroArch (Beetle PCE, else Beetle PCE Fast; CDs need syscard3.pce in RetroArch's system folder) | .pce, .sgx, .zip, .7z; .chd, .cue, .ccd |
| PC Engine | pcengine (HuCards), pcenginecd (CDs) | RetroArch (Beetle PCE, as the TurboGrafx-16) | .pce, .sgx, .zip, .7z; .chd, .cue, .ccd |
| PC-FX | pcfx | RetroArch (Beetle PC-FX), with pcfx.rom in RetroArch's system folder | .chd, .cue, .ccd |
| SuperGrafx | supergrafx | RetroArch (Beetle SuperGrafx, else Beetle PCE) | .pce, .sgx, .chd, .cue, .ccd, .zip, .7z |
| 3DO | 3do | RetroArch (Opera; needs a 3DO BIOS, such as panafz1.bin or panafz10.bin, in RetroArch's system folder) | .chd, .cue, .iso, .zip |
| Amiga | amiga | RetroArch (PUAE; needs kick34005.A500, and kick40068.A1200 for AGA games, in RetroArch's system folder) | .adf, .adz, .ipf, .dms, .fdi, .hdf, .hdz, .lha, .m3u, .zip, .7z |
| Amiga CD32 | amigacd32 | RetroArch (PUAE; needs kick40060.CD32 and kick40060.CD32.ext in RetroArch's system folder) | .chd, .cue, .iso, .ccd, .mds, .nrg, .m3u, .zip, .7z |
| Vectrex | vectrex | RetroArch (vecx) | .vec, .bin, .zip, .7z |
| DOS | dos | RetroArch (DOSBox Pure; it asks which program to start the first time) | .zip, .dosz (a game's folder, zipped), .cue, .iso, .chd, .img, .ima, .vhd, .conf, .m3u |
| Commodore 64 | c64 | RetroArch (VICE x64sc) | .d64, .d71, .d81, .g64, .nib, .t64, .tap, .crt, .prg, .p00, .m3u, .zip, .7z |
| VIC-20 | vic20 | RetroArch (VICE xvic) | .prg, .crt, .a0, .b0, .20, .40, .60, .70, .rom, .bin, .d64, .d71, .d81, .g64, .nib, .t64, .tap, .p00, .m3u, .zip, .7z |
| Atari 7800 | atari7800 | RetroArch (ProSystem) | .a78, .bin, .zip, .7z |
| PICO-8 | pico8 | PICO-8 itself, if it's in ~/Applications/pico-8; else RetroArch (Retro8) | .p8.png, .png, .p8 |
| WASM-4 | wasm4 | RetroArch (WASM-4) | .wasm, .zip, .7z |
| N-Gage | ngage | EKA2L1, with the N-Gage's ROM installed in it. Name each file as the game is named on the phone | .ngage, .zip |
| CD-i | cdimono1 | RetroArch (SAME CDi, else CDi 2015), with cdimono1.zip | .chd, .cue, .iso |
| ColecoVision | colecovision | RetroArch (Gearcoleco, else blueMSX), with colecovision.rom | .col, .cv, .bin, .rom, .zip, .7z |
| Intellivision | intellivision | RetroArch (FreeIntv), with exec.bin and grom.bin | .int, .itv, .bin, .rom, .zip, .7z |
| Odyssey 2 | odyssey2 | RetroArch (O2EM), with o2rom.bin | .bin, .zip, .7z |
| Game & Watch | gameandwatch (or lcdgames) | RetroArch (GW) | .mgw, .zip, .7z |
| Pokémon Mini | pokemini | RetroArch (PokeMini) | .min, .zip, .7z |
| Mega Duck | megaduck | RetroArch (SameDuck) | .bin, .duck, .zip, .7z |
| Watara Supervision | supervision | RetroArch (Potator) | .sv, .bin, .zip, .7z |
| Arduboy | arduboy | RetroArch (Arduous, or Ardens for .arduboy files) | .hex, .arduboy, .zip, .7z |
| Game.com | gamecom | RetroArch (MAME), which needs the handheld's two ROMs in the same folder: MAME's `gamecom.zip`, or the `[BIOS] Tiger Game.com` (Internal) and (External) dumps | .tgc, .bin, .zip, .7z |
| MSX | msx1, msx | RetroArch (blueMSX), with blueMSX's Machines and Databases folders in RetroArch's system folder | .rom, .mx1, .mx2, .dsk, .cas, .zip, .7z |
| MSX2 | msx2 | As the MSX | .rom, .mx1, .mx2, .dsk, .cas, .zip, .7z |
| MSX turbo R | msxturbor | As the MSX, on a turbo R machine | .rom, .mx1, .mx2, .dsk, .cas, .zip, .7z |
| X68000 | x68000 | RetroArch (PX68k), with iplrom.dat and cgrom.dat in a keropi folder in RetroArch's system folder | .dim, .hdm, .xdf, .d88, .2hd, .img, .hdf, .m3u, .zip |
| FM Towns | fmtowns | RetroArch (Geartowns) + FMT_SYS.ROM, FMT_DOS.ROM, FMT_FNT.ROM and FMT_DIC.ROM (or fmtowns.zip) in a geartowns folder in RetroArch's system folder | .cue, .chd, .iso, .d77, .d88, .hdm, .xdf, .hdd, .zip |
| PC-88 | pc88 | RetroArch (QUASI88) + the PC-8801's ROMs (n88.rom, n88_0.rom, disk.rom...) in a quasi88 folder in RetroArch's system folder | .d88, .u88, .t88, .cmt, .m3u, .zip |
| PC-98 | pc98 | RetroArch (Neko Project II Kai); font.rom and the PC-98's other ROMs in an np2kai folder in RetroArch's system folder are optional | .d98, .98d, .fdi, .fdd, .2hd, .tfd, .d88, .88d, .hdm, .xdf, .dup, .hdi, .thd, .nhd, .hdd, .hdn, .zip |
| Apple II | apple2 | RetroArch (AppleWin) | .do, .dsk, .nib, .po, .gz, .woz, .2mg, .2img, .hdv, .m3u, .zip |
| ZX Spectrum | zxspectrum | RetroArch (Fuse) | .tzx, .tap, .z80, .rzx, .scl, .trd, .dsk, .dck, .sna, .szx, .ipf, .m3u, .zip |
| Apple IIGS | apple2gs | RetroArch (MAME), which needs MAME's `apple2gs.zip` (the computer's own ROMs) in the same folder | .2mg, .po, .dsk, .do, .nib, .woz, .dc42, .img, .a2r (3.5" disks that aren't copy-protected), .zip, .7z |
| Macintosh | macintosh | RetroArch (Mini vMac), which needs `MacII.ROM` in RetroArch's system folder | .dsk, .img, .hvf, .zip |
| Atari ST | atarist | RetroArch (Hatari), which needs `tos.img` (the computer's TOS) in RetroArch's system folder | .st, .msa, .stx, .dim, .ipf, .m3u, .zip |
| Sharp X1 | x1 | RetroArch (X1); IPLROM.X1 and IPLROM.X1T in an xmil folder in RetroArch's system folder are optional | .dx1, .2d, .2hd, .d88, .hdm, .xdf, .tap, .zip |
| Atari 800 | atari800 | RetroArch (Atari800) | .atr, .atx, .xfd, .dcm, .cas, .car, .rom, .bin, .com, .xex, .zip, .7z |
| Atari XEGS | atarixe | RetroArch (Atari800) | .atr, .atx, .xfd, .dcm, .cas, .car, .rom, .bin, .com, .xex, .zip, .7z |
| Atari 2600 | atari2600 | RetroArch (Stella) | .a26, .bin, .zip, .7z |
| Atari 5200 | atari5200 | RetroArch (a5200) | .a52, .bin, .car, .rom, .zip, .7z |
| PV-1000 | pv1000 | RetroArch (MAME), no BIOS needed | .bin, .zip, .7z |
| Super A'Can | supracan | RetroArch (MAME); newer versions need the console's own ROMs, MAME's `supracan.zip`, in the same folder | .bin, .zip, .7z |
| Channel F | channelf | RetroArch (FreeChaF), with sl31253.bin (or sl90025.bin) and sl31254.bin in RetroArch's system folder | .chf, .bin, .zip, .7z |
| Arcadia 2001 | arcadia | RetroArch (MAME), no BIOS needed | .bin, .zip, .7z |
| LaserActive | laseractive | ares (146 or newer), for Mega LD games; choose the Mega LD BIOS in ares's own firmware settings first | .mmi |
| Super Cassette Vision | scv | RetroArch (MAME), which needs the console's own ROMs, MAME's `scv.zip`, in the same folder | .bin, .zip, .7z |
| TIC-80 | tic80 | RetroArch (TIC-80), no BIOS needed | .tic, .zip, .7z |
| Commodore CDTV | cdtv | RetroArch (PUAE), with kick34005.A500 and kick34005.CDTV in RetroArch's system folder | .chd, .cue, .iso, .ccd, .mds, .nrg, .m3u, .zip, .7z |
| Acorn Archimedes | archimedes | RetroArch (MAME), which needs the computer's own ROMs, MAME's `aa3000.zip` and `aa310.zip`, in the same folder. MAME counts the Archimedes as unfinished, so some games may not run | .adf, .jfd, .apd, .hfe, .zip, .7z |
| Jaguar CD | atarijaguarcd | BigPEmu, in Applications/BigPEmu | .cue, .ccd (with its .img), .cdi, .bigpimg |
| Gamate | gamate | RetroArch (MAME), which needs the handheld's own ROMs, MAME's `gamate.zip`, in the same folder | .bin, .zip, .7z |
| Game Master | gmaster | RetroArch (MAME), which needs the handheld's own ROM in the same folder: MAME's `gmaster.zip`, or the usual `[BIOS] Hartung Game Master (Germany).zip` | .bin, .zip, .7z |
| LaserDisc Arcade | laserdisc or daphne | Hypseus Singe, unpacked in Applications/hypseus-singe. Most games also need the machine's own ROMs (`lair.zip` and so on) in .hypseus/roms in your home folder | A folder for each game, `lair.daphne`, with its film and `lair.txt` in it |
| Pinball | vpinball | Visual Pinball's Linux build, unpacked in Applications/VPinballX. Many tables also need their machine's own ROM, which Visual Pinball looks for itself | .vpx, .vpt |
| Taito Type X | type-x | Proton (Steam's "Proton - Experimental"), as the games are Windows programs. One that needs a loader or its settings changed: put a script (.sh) that starts it in its folder | A folder for each game with its program in it, or .exe, .sh or .AppImage files |
| Commodore PET | pet | RetroArch (VICE xpet), no ROMs needed | .d64, .d71, .d80, .d81, .d82, .g64, .p00, .prg, .t64, .tap, .m3u, .zip, .7z |
| TRS-80 | trs-80 | RetroArch (MAME), which needs the computer's own ROMs, MAME's `trs80l2.zip`, in the same folder. MAME counts this model as unfinished, so some games may not run | .cmd, .dsk, .dmk, .jv1, .zip |
| BBC Micro | bbcmicro | RetroArch (B2), no ROMs needed | .ssd, .dsd, .zip |
| Bally Astrocade | astrocde | RetroArch (MAME), which needs the console's own ROM, MAME's `astrocde.zip`, in the same folder | .bin, .zip, .7z |
| Acorn Atom | atom | RetroArch (MAME), which needs the computer's own ROMs, MAME's `atom.zip` and `atom_discpack.zip`, in the same folder. A game that comes as several files is listed once, its disk first; pistonTV starts it for you | .dsk, .atm, .tap, .uef, .zip |
| Palm | palm | RetroArch (Mu), which needs `palmos41-en-m515.rom` in RetroArch's system folder. Zips of Pocket PC games (.cab, .exe), which a Palm can't open, are left out | .prc, .pqa, .img, .zip (a .bin inside is taken for a memory card) |
| Amstrad CPC | amstradcpc | RetroArch (Caprice32). A game on several disks or sides is listed once | .dsk, .cdt, .tap, .tzx, .voc, .sna, .kcr, .zip |
| Flash | flash | Ruffle (the Flatpak `rs.ruffle.Ruffle`). The D-pad is the arrow keys, **A** the space bar, **B** X, **X** Z, **Y** C, **Start** Enter; many games want a mouse, so use one or a Steam controller layout with one. Links to web sites do nothing | .swf |
| Symbian | symbian | EKA2L1 (AppImage), which needs a phone's ROM installed in it first (Install, then Device), an S60 one such as the Nokia 3650's. pistonTV puts the game on the phone and starts it. It plays on the phone last used there, which an N-Gage game makes the N-Gage; to always use another, set `symbianDevice` to its code in pistonTV's config | .sis, .sisx |
| CreatiVision | crvision | RetroArch (JollyCV), which needs the console's BIOS, `bioscv.rom`, in RetroArch's `system` folder | .rom, .bin, .zip, .7z |
| V.Smile | vsmile | RetroArch (MAME), which needs the console's own ROM, MAME's `vsmile.zip`, in the same folder. MAME's V.Smile still has faults in its picture and sound | .bin, .zip, .7z |
| TI-99/4A | ti99 | RetroArch (MAME), which needs the computer's own ROMs, MAME's `ti99_4a.zip`, in the same folder. It starts at the computer's title screen: press a key, then the game's number, so have a keyboard at hand | .rpk, .zip |
| Dreamcast VMU | vmu | RetroArch (VeMUlator), no BIOS needed | .vms, .dci, .bin, .zip, .7z |
| ZX81 | zx81 | RetroArch (EightyOne), no BIOS needed | .p, .tzx, .t81, .zip, .7z |
| Thomson MO5 | moto | RetroArch (Theodore), no BIOS needed. It picks the computer (MO5, MO6, TO7, TO8...) by the file's name | .fd, .sap, .k7, .m7, .m5, .rom, .zip, .7z |
| Dragon 32 | dragon32 | RetroArch (MAME), which needs the computer's own ROMs, MAME's `dragon32.zip` and, for its disk controller, `dragon_fdc.zip`, in the same folder. pistonTV types the command that starts a tape | .cas, .wav, .ccc, .rom, .zip |
| PocketStation | pocketstation | RetroArch (MAME), which needs the PocketStation's own ROM, MAME's `pockstat.zip`, in the same folder | .gme |
| Coleco Adam | adam | RetroArch (MAME), which needs the computer's own ROMs in the same folder: MAME's `adam.zip`, and `adam_kb.zip`, `adam_ddp.zip`, `adam_fdc.zip` and `adam_prn.zip` for its keyboard, tape drive, disk drive and printer | .ddp, .dsk, .col, .rom, .bin, .zip |
| Commodore Plus/4 | plus4 | RetroArch (VICE), no BIOS needed. Games of several disks are one tile | .d64, .d71, .d81, .g64, .nib, .prg, .p00, .t64, .tap, .crt, .bin, .zip, .7z |
| Oric | oric | RetroArch (MAME), which needs the Atmos's own ROM, MAME's `orica.zip` and, for disks, `oric_microdisc.zip`, in the same folder. pistonTV types the command that loads a tape | .tap, .dsk, .wav, .zip |
| Virtual Boy | virtualboy | RetroArch (Beetle VB) | .vb, .vboy, .bin, .zip, .7z |
| Neo Geo Pocket Color | ngpc | RetroArch (Beetle NeoPop) | .ngc, .ngp, .ngpc, .npc, .bin, .zip, .7z |
| Neo Geo Pocket | ngp | RetroArch (Beetle NeoPop) | .ngp, .ngc, .bin, .zip, .7z |
| WonderSwan Color | wonderswancolor, wonderswan | RetroArch (Beetle Cygne) | .wsc, .ws, .bin, .zip, .7z |
| GX4000 | gx4000 | RetroArch (Caprice32; pistonTV sets it to the 6128+ model, which cartridges need) | .cpr, .bin, .zip, .7z |
| Atari Jaguar | atarijaguar | BigPEmu (else RetroArch's Virtual Jaguar) | .j64, .jag, .rom, .abs, .cof, .bin, .zip |
| Game Boy | gb | RetroArch (Gambatte, else SameBoy or mGBA) | .gb, .gbc, .sgb, .zip, .7z |
| Game Boy Color | gbc | RetroArch (Gambatte, else SameBoy or mGBA) | .gbc, .gb, .zip, .7z |
| Game Boy Advance | gba | RetroArch (mGBA) | .gba, .zip, .7z |
| Nintendo DS | nds | melonDS | .nds, .dsi, .zip, .7z |
| Nintendo 3DS | n3ds | Azahar (else Lime3DS or Citra) | decrypted .3ds, .cci, .cxi, .3dsx (install .cia files in Azahar) |
| Game Gear | gamegear | RetroArch (Genesis Plus GX) | .gg, .zip, .7z |
| Atari Lynx | atarilynx | RetroArch (Handy, else Beetle Lynx; both need lynxboot.img in RetroArch's system folder) | .lnx, .lyx, .o, .zip, .7z |
| Neo Geo CD | neogeocd | RetroArch (NeoCD), with the console's BIOS (neocd_z.rom, neocd_f.rom or neocd_t.rom) and 000-lo.lo in a neocd folder in RetroArch's system folder | .chd, .cue |
| Neo Geo | neogeo | RetroArch (FinalBurn Neo, MAME) | .zip, .7z |
| Arcade | atomiswave, naomi, naomigd, naomi2, stv, cps, cps1–3, arcade, mame, fbneo | RetroArch (Flycast, FinalBurn Neo, MAME) | .zip, .7z |
| Arcade: Sega Model 2 | model2 (or model2/roms) | Model 2 Emulator, under Proton | .zip |
| Arcade: Sega Model 3 | model3 | Supermodel | .zip |

On a TV, this table is easier to read on your phone: scan the QR code beside this guide.

## Console notes

**Switch.** Ryujinx needs your own console's keys and firmware before games start. Put them in through Ryujinx in Desktop Mode (EmuDeck's guide explains where they go). A game can be a single file, or a folder holding the game with its updates and DLC.

**PS3.** pistonTV lists the games RPCS3 already knows about: games installed into RPCS3 (from .pkg files), and disc games in RPCS3's games folder. Install and add them in RPCS3 in Desktop Mode, along with the PS3 firmware.

**Xbox.** xemu needs the Xbox BIOS and hard-drive image; EmuDeck sets these up once you add the files it asks for. Keep each game in a folder of its own: pistonTV names games after their folders.

**Xbox 360.** Xenia is a Windows program, so pistonTV runs it through Proton. Install **Proton Experimental** from Steam's library (Tools) if the tab doesn't appear.

**PS2, PSX and Saturn.** PS2 and PSX games need their console's BIOS files in EmuDeck's bios folder. For Saturn, Kronos needs the Saturn BIOS too.

**Games on several discs.** Keep all of a game's discs in one folder named after the game. pistonTV shows it once and hands the emulator the whole set, so you can change discs from the emulator's menu.

**Arcade.** pistonTV names arcade games from MAME's list, so keep the original set names (sf2.zip, not Street Fighter II.zip). Each board family opens in the RetroArch core that suits it; press **Start** on a game, then **Change emulator**, to choose a different one. The Arcade tab lists each board on its own under **Systems** (Model 2, Model 3, Atomiswave, NAOMI, NAOMI 2, ST-V, CPS1, CPS2, CPS3 and MAME), and Capcom's games are sorted by the board they ran on, whatever folder they're in. Neo Geo sets go in the neogeo folder and get a tab of their own.

## Playing

- **A** starts the game.
- **Hold Select and Start** for a second to close the emulator and come back to pistonTV.
- Your progress saves the way the emulator saves it: in-game saves always work, and most emulators also have save states in their own menus.

## Game options

Press **Start** on a console game for its options:

- **Playlists:** add it to a playlist or take it out.
- **Change name:** rename it, if the file name reads badly.
- **Change emulator:** open it in a different emulator or RetroArch core, where there's more than one installed.
- **Change artwork:** pick its cover from SteamGridDB, RetroArch's box art, or a web image search.
- **Fix its details:** choose the right game on ScreenScraper, if you're signed in to it.
- **Delete files:** remove it from the drive. Press A twice; it can't be undone.

## Covers

pistonTV finds covers on its own: from RetroArch's thumbnail collection, and from [SteamGridDB](https://www.steamgriddb.com/) once you add a free SteamGridDB key in **Settings → Scraping**. A game without a cover shows its name until it has one.

For each game's story, year, players and rating, with its box, logo, screenshots and cartridge or disc, sign in to [ScreenScraper](https://www.screenscraper.fr/) in **Settings → Scraping**. It's free, with an account of your own.

Nothing is looked up until you say so:

1. Under **What to scrape**, switch off anything you don't need. A game's story, facts and rating take one lookup together, and each kind of picture is one more. **Gameplay clips** are off to begin with, at about 5 MB a game.
2. Open **Choose consoles to scrape** to pick which ones it's for. For just a few, choose **None**, then switch those on.
3. Choose **Start scraping**. It says how many games there are, and the most lookups they could take. Or switch on **Automatic scraping**: it starts straight away, and looks up new games as you add them.

pistonTV works through them in the background, up to your account's daily limit, and carries on the next day with any that are left. The bar at the top shows how many of today's lookups you have left, when they start over, and how much the next run could take. While pistonTV scrapes, the corner of the screen shows how far it's got, with the lookups left in a ring at the end: **83k** is 83,000 and something.

To scrape just one tab, open **Customize** on it, then **Scraping**, and choose **Scrape these games**. It goes through that tab's games once, whichever consoles you've chosen in Settings.

**Stop scraping**, or switching **Automatic scraping** off, stops it after the game it's on. What it's fetched stays.

To see how much room it all takes, look under **Storage** in **Settings → Scraping**. Choose a kind, such as **Fanart**, to delete all of it: that also switches it off under **What to scrape**, so it doesn't come back. **Fanart** may offer **Shrink** as well: it saves the largest pictures as JPEGs, just as big on screen, so you keep them all in far less room. To delete for one console, open **By console**, or that tab's **Customize → Scraping**. Those pictures aren't fetched again unless you choose them there and then **Get these again**, which takes up to two lookups a game. Stories, facts and ratings stay, and your games, ES-DE's files and covers you picked yourself are never touched.

If it takes a game for another one, press Start on the game and choose **Fix its details**.

## Finding your games

Each console's tab has a list down the left: **All games**, **Recents**, **Favorites** and your playlists, with **Sort by** at the top and **L2** to hide the list. **Y** on a game makes it a favourite and **X** puts it in a playlist. The **Arcade** tab also lists each board under **Systems**; hide any you don't want in the tab's **Customize**. Neo Geo games have a tab of their own. See [Finding and organising your games](games.md) for all of it.

## Arranging the tabs

With many consoles, the top bar fills up: past Home and nine more, the rest go on the **More** screen (the last tab in the bar), as tiles with room for any number. Rest on a tile and its console turns; B from a console you opened there takes you back to More. In **Settings → Tabs** you can choose which tabs sit in the **Top bar** and which go in **More**, put them in any order, or move the ones you don't use to **Off**. Each console's tab sets out its own lists in **Customize**, at the bottom of its list. See [Finding and organising your games](games.md).

## If something's wrong

- **A tab doesn't appear:** check that the emulator is installed (open it once in Desktop Mode) and that its folder has at least one game in a format from the table above. If both are there, it may be on the **More** screen, or under **Hidden tabs** in **Settings → Tabs**.
- **A game is missing:** check its file type against the table. Files in an unusual format, or still compressed in a way the emulator can't open, are skipped.
- **A game closes as soon as it starts:** pistonTV says so, with the reason if it can see one, such as a missing BIOS or a damaged file. **Ask Piston AI** looks further.
- **A game opens behind pistonTV:** update pistonTV, which now brings such a game to the front within a few seconds. Until then, press the **Steam** button and pick the game's window (in Desktop Mode, **Alt + Tab**). If it still happens, use **Settings → Help → Report a problem** right after.
- **A game opens to a black screen or an error:** open the same game in the emulator in Desktop Mode. If it fails there too, the emulator needs setting up (BIOS, firmware or keys). If it only fails from pistonTV, use **Settings → Help → Report a problem**.
