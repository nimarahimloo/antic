# Curtain Installation Render Engine

The render engine creates an installation preview for a curtain model, fabric, and installation style. It uses server-side image processing with Sharp and browser-side WebGL for interactive previews; it does not call a paid external image-generation API.

```text
RenderTemplate (green-screen installation image for a style)
        +
CurtainModel fabric image
        ↓
Sharp on the server or WebGL in the browser
        ↓
install_image on CurtainModel → admin review → approved public result
```

## Rendering paths

| Path | Implementation | Use |
| --- | --- | --- |
| Live WebGL | Browser renderer and shaders | Interactive, high-fidelity preview |
| Server batch | `backend/src/services/installEngine.ts` and Sharp | Catalog generation and repeatable batch jobs |

## Prerequisites

1. Create a `RenderTemplate` for each supported installation style (`drape`, `zebra`, `roman`, and so on) with the required green-screen source image.
2. Ensure each `CurtainModel` has a fabric image in its `image` field.
3. Install backend dependencies so Sharp is available.
4. Review generated images in the admin interface before making them public.

## API

```text
GET  /api/render/install/:modelId
GET  /api/render/styles
POST /api/render/one
POST /api/render/batch
GET  /api/render/batch/status
GET  /api/render/stats
GET  /api/render/categories-coverage
POST /api/render/template/from-category
POST /api/render/template/all-categories
```

Administrative endpoints require admin authorization. The install read path applies the public approval rules implemented by the backend.

The legacy compatibility function is still exposed through the allowlisted functions route when enabled:

```text
POST /api/functions/generateInstallImage
{ "model_id": "...", "regenerate": true }
```

## CLI

```bash
cd backend
bun run render:batch -- --limit=1000
bun run render:batch -- --limit=5000 --regenerate
```

The batch script is operational work. Run it against the intended environment and confirm storage capacity before starting a large regeneration.

## Operational guidance

Start with a small batch, review the outputs, approve valid results, then scale up. Lazy generation on first access may be preferable when the catalog is large. Exact throughput depends on image dimensions, CPU, disk, and concurrent requests; do not use historical estimates as a capacity guarantee.

Possible future improvements include a durable multi-machine queue, browser/WebGL parity for server output, and additional worker isolation. LLMs are not part of the pixel-rendering path.
