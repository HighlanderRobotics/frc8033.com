# Robot season blueprint

From the repository root:

```sh
npm run robot:new -- 2027 "Robot name" "Game name"
```

This creates a hidden draft entry in `src/data/robots.json` and a media folder in
`public/assets/robots/2027/`. The command refuses to overwrite an existing year.

## What to hand over

**Required:** year, robot name, official game name, a two-sentence season summary,
a landscape catalog photo, a hero photo/render, and the ordered subsystem
headings with short write-ups. One photo can serve as both the catalog and hero
image: set both paths to the same file (or remove `hero` to use the catalog image).
Add meaningful alt text where the image conveys details beyond the subsystem name.

**Optional:** subsystem CAD stills/photos, verified stats with labels, a wide
closing photo, and a public reveal or match-video URL. For a Selkie-style scroll
sequence, also provide an ordered square render sequence: first frame is the hero;
subsystems should have recognizable poses at evenly spaced points. Export it as a
silent, fast-start MP4 with frequent keyframes and keep the hero still as its poster.
The standard layout scrubs on desktop only. The full-bleed layout also scrubs
on phones. Both stay static with Reduce Motion, and the story and photos do not
depend on the video loading.

The catalog's `showcase` object controls the template:
- `hero`, `heroAlt`, `seasonNote`: optional opening content.
- `subsystems`: ordered items with `title`, optional `image`/`imageAlt`, and
  `blocks` containing `{ "text": "..." }`, `{ "heading": "..." }`, or
  `{ "items": ["...", "..."] }`. Use asterisks around short phrases to emphasize
  them. Omit empty optional fields instead of adding placeholders.
- `metrics`: optional objects with `value`, `label`, and optional `prefix`.
- `layout: "full-bleed"`: Selkie’s original viewport-wide stage and oversized title, including a bottom-pinned stage on narrow screens. It still respects Reduce Motion.
- `sceneMotion: "crossfade"`: optional Selkie-style pinned desktop stage that fades between subsystem renders on scroll when no frame sequence exists. Each subsystem needs an image. Mobile, reduced-motion, and no-JS visitors see in-flow illustrations.
- `sources`: optional links to the public CAD and original release post.
- `endingImage`, `videoUrl`, `videoLabel`, `animation`: optional closing or motion assets.

Use paths starting at `/assets/` for local media. When the draft is ready, remove
`hidden` on a preview branch and run `npm run check`. The year URL, robot menu,
catalog card, sitemap, and search entry are generated from the catalog; there is no new
page component to copy. Keep unfinished drafts hidden on the release branch.

## Historical source

The showcase follows [robots-page](https://github.com/HighlanderRobotics/robots-page/tree/66d664a90785c45c2bdc42ddb75f02c93afc36a7):
the source supplies the 2020–22 hero renders and the complete Selkie animation,
subsystem story, and stats. Whirlpool and Nessie had only first frames, so their
existing site write-ups accompany those renders. The upstream repository stops
at 2022; 2023–25 use the shared layout with their existing write-ups and images.
The old page data is retained as an archive. Wisp (2026) remains hidden, with
its previous viewer preserved.

Banshee’s hero and subsystem images are resized copies of the renders in [8033’s public 2024 CAD release](https://www.chiefdelphi.com/t/8033-public-cad-release-2024/469484). The showcase links to the public assembly, rather than embedding a copy of a private workspace or raw CAD.

Banshee’s scroll sequence was rendered from the public `8033-000-2024C` assembly using a download-only coarse GLB export. The camera moves around the robot and briefly separates the named subassemblies for an illustrative exploded view; it does not simulate real mechanism travel. The desktop sequence uses 144 native 1200 × 1200 frames in a seek-friendly MP4; only this web video is checked in. The color pass brings the bumper purple forward, keeps the aluminum neutral, and adds a soft contact shadow like Selkie’s render. The public stills remain the fallback.

Kelpie uses the full-bleed layout with an approved team-assembly render. Only the encoded videos are in the repository. The competition photo, subsystem illustrations, and FIRST results remain available with Reduce Motion.
