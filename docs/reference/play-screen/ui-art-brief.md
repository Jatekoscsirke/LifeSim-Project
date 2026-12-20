# Play screen UI art brief: worn materials, painted

Dave's pick (2026-12-18): the play screen's frames and buttons should look like worn, painted materials, not thin gold lines. This is the list of art pieces the code needs. Everything is a PNG with a transparent background, painted (not pixel art), and lit from the top left.

## Style

- Materials: blackened and rusted iron, cracked dark stone, old stained parchment, dark leather, dried-blood red wax seals. Gold only as worn gilding on edges, never shiny.
- Mood: grim, used, hand-made. Scratches, chips, rust bleed, soot.
- Palette: near-black, bruised purple-brown, rust, bone, dull gold, deep blood red (matches the Bellwake art).
- No text painted into any piece; the game draws all text.

## Pieces

| # | Piece | Used for | Size (px) | Notes |
| --- | --- | --- | --- | --- |
| 1 | Dialogue panel | The big story box at the bottom | 1800 x 360 | Stretchable: corners and edges must work when cut into 9 pieces. Dark parchment or leather middle, iron frame with rivets |
| 2 | Name plaque | The gold name tag on the dialogue box | 600 x 90 | Iron or stone plaque, stretchable sideways |
| 3 | Choice plate | Each choice button | 1000 x 110 | Stretchable sideways. Torn banner or iron strap; a hover version, slightly lit (ember glow) |
| 4 | Small tag | Attribute and odds tags | 220 x 50 | Stamped metal or wax strip |
| 5 | Icon seal | Behind each choice icon | 120 x 120 | Red wax seal or iron medallion, empty middle for the icon |
| 6 | Rail medallion | The menu icons on the right | 140 x 140 | Iron diamond or rivet plate, plus a lit version |
| 7 | Hourglass medallion | Let the year pass | 300 x 300 | Round iron or stone dial with an empty centre |
| 8 | Portrait frames | Player ring (round) and speaker arch | 400 x 400, 420 x 540 | Iron or bone frames with empty middles |
| 9 | Place banner | Behind the place name, top right | 900 x 220 | Torn cloth banner or stone lintel |
| 10 | Window frame | Character, Inventory, Life Log windows | 1400 x 900 | Stretchable like piece 1 |
| 11 | Divider | Thin lines between sections | 800 x 24 | Iron bar or thorny vine |

## How it gets built

Dave approves the sheet first (creative content is his call). Then the code swaps the current CSS lines for these pieces using stretchable image borders. Nothing else on the screen changes.
