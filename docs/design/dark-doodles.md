# Dark-mode doodles

Dark mode uses separate transparent illustrations with cream fills and dark pen lines. Light mode keeps the original PNG assets. The edited variants are saved as `images/*-dark.webp`; their filenames are mapped to the originals in `js/doodle-themes.js`.

The built-in image-generation tool edited each source separately. The edit brief was to preserve every character, pose, expression, object, original text, framing and scene position; fill people, clothing and props with warm cream `#eee8dc`; retain dark charcoal `#302b27` ink; and make the exterior genuinely transparent without a rectangular backing, inverted outlines, shadows or glow. Tall strips also retained their original scene spacing so existing SVG crops still align. The community group received an additional pass to remove exterior halos and preserve crisp silhouette edges.

The sixteen assets cover the community group, two story strips, six addition strips, six small conversation scenes, and the closing camera illustration. Generated PNGs were encoded as lossless WebP without changing their dimensions.

Dark-mode rendering removes the old inversion and ink-extraction filters. A body-class observer switches image sources when the existing theme toggle changes. Rebuilt margin illustrations are initialized with the active theme.

Browser checks covered all sixteen asset sources, switching back to every original source, margin rebuilds, saved dark-mode reloads, and mobile layout. Original light-mode image files were not modified.
