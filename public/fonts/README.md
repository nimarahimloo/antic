# Local fonts

The frontend loads local Persian typefaces from this directory through `src/styles/fonts.css`.

```text
public/fonts/
  yekan-bakh/   body font
  kalameh/      display font
  peyda/        heading font
```

To restore a prepared font archive:

```bash
unzip antic-fonts-organized.zip -d public/fonts
```

If the repository contains the encoded font payload expected by the maintenance script, decode it with:

```bash
bash scripts/decode-fonts.sh
```

Do not commit unlicensed font files or replace these assets with external CDN URLs without an explicit licensing and deployment decision.
