# XCharter — the font the RenderCV Engineering Resumes template uses

The second template is set in **XCharter**, Michael Sharpe's extension of
Bitstream Charter with small caps, old-style figures and superior figures. The
files live in `public/fonts/xcharter/` and are served from this app's own
origin.

| File | Size | SHA-256 |
|---|---|---|
| `XCharter-Roman.ttf` | 210,092 B | `dd2ea7b8dc8d6e3a4d4c4f51f5cb50eebb34425cbf4761fd050d8eaccc940ec5` |
| `XCharter-Bold.ttf` | 188,576 B | `9719be92ced84335c026d9ae4cb8cc7e2c5b14ab831e5dc119d25d78e5a12ed0` |
| `XCharter-Italic.ttf` | 196,052 B | `c6cfd003014ddc23d4aefed9547a0b101df457b047dab23fed400a5cc0f777a6` |

| | |
|---|---|
| Family | XCharter (Version 1.221) |
| Designer / maintainer | Michael Sharpe (extension), Bitstream Inc. (original Charter) |
| Upstream | <https://ctan.org/tex-archive/fonts/xcharter/> |
| Files obtained from | <https://github.com/deltecent/altairsim> (`docs/fonts/XCharter-*.ttf`), retrieved 2026-11-27 |
| Embedded copyright strings | intact — verified with `fontTools` (family `XCharter`, version `1.221`, `fsType 0`, “installable”) |
| Font licence | **Bitstream Charter free licence** (free to use, copy, modify, sublicense, sell and redistribute) |
| Support files | none shipped. XCharter's own LaTeX/map files are LPPL-1.3, but we bundle only the three outline files |
| Licence text | [`xcharter/LICENSE-XCharter.txt`](xcharter/LICENSE-XCharter.txt) — reproduced verbatim, including the Bitstream notice and trademark line |

## What the licence requires, and how it is met

The Bitstream terms grant use, copying, modification, sublicensing, sale and
redistribution “for any purpose and without restriction”, on two conditions:

1. **the notice is left intact on all copies of the fonts** — the copyright and
   licence strings inside every `.ttf` are untouched (checked with `fontTools`),
   and the full notice is kept in this repository at
   [`xcharter/LICENSE-XCharter.txt`](xcharter/LICENSE-XCharter.txt);
2. **Bitstream's trademark is acknowledged** — “BITSTREAM CHARTER is a
   registered trademark of Bitstream Inc.” is part of that same file and is
   repeated here, in `THIRD_PARTY_NOTICES.md`, and in the app's footer credit
   line.

The condition applies to “unmodified copies of the 4 Charter Type 1 fonts”. We do
not modify the outlines: the three `.ttf` files are byte-for-byte what upstream
published (see the hashes above). Typst subsets a font when it embeds it in a
PDF, which is normal embedding rather than a modification of the font we ship.

## Why these files and not others

- The reference PDF (`examples/John_Doe_EngineeringresumesTheme_CV.pdf`) embeds
  exactly `XCharter-Roman`, `XCharter-Bold` and `XCharter-Italic` — no fourth
  style, so neither do we. `BoldItalic` exists upstream but nothing in this
  template can ask for it (bold + italic at once never occurs in the data model).
- Other public copies of XCharter were checked and rejected: `orlp/xcharter` and
  `gzquse/resume` hold Git LFS *pointers* rather than fonts, and
  `melisgl/mgl-pax` publishes version 1.24 OTFs, older than the 1.221 we use.
- No font is fetched from a CDN, a package registry or a font service at any
  point. These three files are the only XCharter requests the app ever makes,
  and only after this template is selected.
