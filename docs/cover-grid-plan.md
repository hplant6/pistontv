# Cover grid (List view's grid)

Henry, 2026-12-13: a grid in List view like ES-DE's Alpha theme (3DO screenshot), limited to poster art: four
columns of covers in place of the names, the case and TV scene on the right unchanged.

## Built (step 1)

- **Where it's chosen:** a third layout, **Cover grid**, beside Sections and List: Settings → Theme → Layout (the
  default), Settings → Tabs → View (A cycles Default → Sections → List → Cover grid), the tab's Customize → View, and
  List's Filters → View.
- **Which tabs:** the game tabs (every console, Steam, Arcade), Video and Home. Music, Apps and More have no poster
  art, so Cover grid shows them as List (`hasGrid` in theme.ts).
- **Home (2026-12-28):** as Home in List (the selected game's art behind), but each list is a row of covers of its own,
  two in view: left and right along the row, up and down between lists, each where it was left. The names across the
  top (tabs) were tried first: with covers needing left and right too, changing lists took up to four presses. Posters
  five to a row, albums four, app tiles three. The right stick goes a rowful.
- **Layout:** the title and facts take one line each; the line moves up to 420px; two rows of covers (168×252, four
  columns, 240px apart: Henry, after the first cut had three) sit between it and the count. The selected cover is lit and 6% larger, the rest dimmed to 40%, as Alpha's.
- **Moving:** left/right go along the row and bring out the Lists/Filters only from its ends; up/down go a row (up
  from the first row goes to the top bar). The cursor's row stays in the top two; rows slide a row at a time.
- **Covers:** the tab's own (a game's ES-DE box art, else its cover; a film's poster), each **whole, in its own
  shape**, standing on the row's floor and lined up on the left: a poster 168×252, a square jewel case 184 square, a
  wide SNES/N64 box 184 wide (the fourth column ends at 1000px, clear of the SNES scene's console). Missing: the title
  on a plain card. A favourite has a gold star in its bottom-right corner.
- **Jumping (the right stick, List and Cover grid):** up/down a page (two rows of covers; six names in List),
  left/right the next letter's first title or back to this letter's first (#: titles starting with a number; "The"
  files under T, as the lists sort). The letter shows big for a moment. L1/R1 stay the tab switch.

## To decide (Henry)

1. **Size.** Four columns now fill the ~920px column. Bigger covers would need a smaller title in Cover grid.
2. **Missing posters.** A plain title card now. Could be a blank case's front (the VHS stock sleeves, black box paper)
   to match the right side.
3. **Favourite star** now on the bottom-right corner (it covered the PS2 logo strip at the top).
4. **Motion.** Rows slide 260ms; the selected cover grows. Tune on the TV.

## Later

- Steam's covers are 600×900 portraits; check they fill the cells on the box.
- Video's episodes (landscape stills) in a poster grid: use the show's poster instead.
