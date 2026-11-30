# Campaign maps

The layouts a campaign's map starts from (William, 30 Nov 2026), read in place by
`apps/campaigns/services/map_layout.py`. A campaign switching its map on (Settings → Features, or a preset that
dictates `enable_map`) gets `mordheim.json` copied in once, and edits it freely from then on; nothing here is read
again for that campaign, unless a manager resets its map to this layout.

```json
{
  "name": "The city of Mordheim",
  "background": "mordheim",
  "districts": [
    {
      "name": "Middle Bridge",
      "x": 46.7,
      "y": 51.1,
      "rules": [{ "title": "Advantage", "text": "…" }]
    }
  ],
  "connections": [["Middle Bridge", "The Rock"]]
}
```

| Field | Meaning |
| --- | --- |
| `background` | `mordheim` (the app's own drawing of the city), or `plain` (bare parchment). |
| `districts[].name` | Unique in the file; what a connection names it by. |
| `districts[].x`, `y` | Its place, as percentages of the picture's width (from the left) and height (from the top). |
| `districts[].rules` | Its rules as titled lines the player reads, in order; empty until written. |
| `connections` | The roads between districts, by name, either way; each pair once. |

`mordheim.json`'s districts and roads follow the city map William pointed to (its places read off his screenshot, onto
the app's own art); only Middle Bridge's rules are known, and the others are left blank for him to write. The roads
to Sigmar Haven (from River Gate) and to Brigandsburg (from East Gate) are the drawn roads, not red lines.
