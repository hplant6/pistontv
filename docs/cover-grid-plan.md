# Cover grid (List view's grid)

Henry, 2026-12-13: a grid in List view like ES-DE's Alpha theme (3DO screenshot), limited to poster art: three
columns of covers in place of the names, the case and TV scene on the right unchanged.

## Built (step 1)

- **Where it's chosen:** a third layout, **Cover grid**, beside Sections and List: Settings → Theme → Layout (the
  default), Settings → Tabs → View (A cycles Default → Sections → List → Cover grid), the tab's Customize → View, and
  List's Filters → View.
- **Which tabs:** the game tabs (every console, Steam, Arcade) and Video. Music, Apps, Home and More have no poster
  art, so Cover grid shows them as List (`hasGrid` in theme.ts).
- **Layout:** the title and facts take one line each; the line moves up to 420px; two rows of covers (168×252, three
  columns) sit between it and the count. The selected cover is lit and 6% larger, the rest dimmed to 40%, as Alpha's.
- **Moving:** left/right go along the row and bring out the Lists/Filters only from its ends; up/down go a row (up
  from the first row goes to the top bar). The cursor's row stays in the top two; rows slide a row at a time.
- **Covers:** the tab's own (a game's ES-DE box art, else its cover; a film's poster). Missing: the title on a plain
  card. A favourite has a gold star in its corner.

## To decide (Henry)

1. **Size.** The grid is ~650px wide in a ~920px column. Options: spread the columns out to fill it (Alpha's wide
   spacing), or bigger covers by making the title smaller in Cover grid (e.g. 64px), at the cost of fewer rows.
2. **Missing posters.** A plain title card now. Could be a blank case's front (the VHS stock sleeves, black box paper)
   to match the right side.
3. **Favourite star** sits on the cover's corner, over the PlayStation 2 logo strip; or move it under the cover.
4. **Motion.** Rows slide 260ms; the selected cover grows. Tune on the TV.

## Later

- Steam's covers are 600×900 portraits; check they fill the cells on the box.
- Video's episodes (landscape stills) in a poster grid: use the show's poster instead.
