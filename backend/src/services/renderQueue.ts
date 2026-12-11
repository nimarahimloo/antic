import { prisma } from "../lib/prisma.js";
import { renderInstallImage, styleFromModel, guessMaterial } from "./installEngine.js";
import path from "path";

const uploadDir = process.env.UPLOAD_DIR || "./uploads";

function autoApproveThreshold() {
  const n = Number(process.env.RENDER_AUTO_APPROVE_SCORE ?? "7");
  return Number.isFinite(n) ? n : 7;
}

type FailedModel = {
  id: string;
  code?: string | null;
  name?: string | null;
  error: string;
};

type JobState = {
  running: boolean;
  processed: number;
  failed: number;
  total: number;
  lastError?: string;
  currentModelId?: string;
  startedAt?: number;
  avgScore?: number;
  failedModels: FailedModel[];
};

const state: JobState = {
  running: false,
  processed: 0,
  failed: 0,
  total: 0,
  failedModels: [],
};

export function getQueueState() {
  return { ...state };
}

type ResolvedTemplate = {
  image: string;
  source: "render_template";
  key: string;
  mode: "chroma";
};

async function resolveTemplateCandidates(opts: {
  categorySlug?: string | null;
  style: string;
}): Promise<ResolvedTemplate[]> {
  const keys = [opts.categorySlug, opts.style]
    .filter((k): k is string => Boolean(k && String(k).trim()))
    .map((k) => k.trim().toLowerCase());
  const unique = [...new Set(keys)];
  const out: ResolvedTemplate[] = [];
  const seen = new Set<string>();

  for (const k of unique) {
    const tpl = await prisma.renderTemplate.findFirst({
      where: { style: k },
      orderBy: { updatedAt: "desc" },
    });
    if (tpl?.image) {
      const id = `tpl:${k}:${tpl.image}`;
      if (!seen.has(id)) {
        seen.add(id);
        out.push({
          image: tpl.image,
          source: "render_template",
          key: k,
          mode: "chroma",
        });
      }
    }
  }
  return out;
}

export async function listCategoryTemplateCoverage() {
  const [categories, templates] = await Promise.all([
    prisma.curtainCategory.findMany({ orderBy: { order: "asc" } }),
    prisma.renderTemplate.findMany({ select: { style: true, image: true, updatedAt: true } }),
  ]);
  const tplBy = new Map(templates.map((t) => [t.style.toLowerCase(), t]));

  return categories.map((c) => {
    const slug = c.slug.toLowerCase();
    const tpl = tplBy.get(slug);
    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      hasChromaTemplate: Boolean(tpl?.image),
      hasRealReference: false,
      templateImage: tpl?.image || null,
      referenceImage: null,
      referenceNote: null,
    };
  });
}

export async function renderOneModel(modelId: string, opts?: { regenerate?: boolean }) {
  const model = await prisma.curtainModel.findUnique({ where: { id: modelId } });
  if (!model) throw new Error("Model not found");
  if (!model.image) throw new Error("مدل تصویر پارچه ندارد");

  if (
    model.installImage &&
    !opts?.regenerate &&
    model.installStatus === "approved" &&
    (model.installScore == null || model.installScore >= autoApproveThreshold())
  ) {
    return {
      skipped: true,
      install_image: model.installImage,
      style: styleFromModel(model),
      score: model.installScore,
    };
  }

  const style = styleFromModel(model);
  const material = guessMaterial(model);
  const categorySlug = model.categorySlug || null;
  const candidates = await resolveTemplateCandidates({ categorySlug, style });
  if (!candidates.length) {
    throw new Error(
      `برای دسته «${categorySlug || style}» قالب سبز آپلود نشده. ` +
        `در بخش قالب سبز (chroma) یک عکس با ناحیه پارچه سبز آپلود کنید.`
    );
  }

  await prisma.curtainModel.update({
    where: { id: modelId },
    data: { installPending: "rendering" },
  });

  let lastErr: unknown;
  for (const resolved of candidates) {
    try {
      const result = await renderInstallImage({
        templatePathOrUrl: resolved.image,
        fabricPathOrUrl: model.image,
        outDir: path.resolve(uploadDir),
        material,
        style,
      });

      const threshold = autoApproveThreshold();
      const autoOk = result.qualityScore >= threshold;
      const status = autoOk ? "approved" : "pending";
      const review = autoOk
        ? `قالب سبز · امتیاز ${result.qualityScore}/10 · تأیید خودکار · ${resolved.key}`
        : `قالب سبز · امتیاز ${result.qualityScore}/10 · پوشش ${Math.round(result.coverage * 100)}٪ · ${resolved.key}`;

      await prisma.curtainModel.update({
        where: { id: modelId },
        data: {
          installImage: result.publicPath,
          installStatus: status,
          installPending: null,
          installReview: review,
          installScore: result.qualityScore,
        },
      });

      return {
        skipped: false,
        install_image: result.publicPath,
        style,
        category_slug: categorySlug,
        template_key: resolved.key,
        template_source: resolved.source,
        mode: resolved.mode,
        material,
        score: result.qualityScore,
        auto_approved: autoOk,
      };
    } catch (e) {
      lastErr = e;
      console.warn("[render] candidate failed", resolved.key, e);
    }
  }

  await prisma.curtainModel.update({
    where: { id: modelId },
    data: {
      installPending: null,
      installReview: lastErr instanceof Error ? lastErr.message : String(lastErr),
    },
  });
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

export async function runBatch(opts?: {
  regenerate?: boolean;
  limit?: number;
  modelIds?: string[];
}) {
  if (state.running) throw new Error("یک صف تولید از قبل در حال اجراست");

  const regenerate = !!opts?.regenerate;
  const limit = Math.min(opts?.limit || 200, 2000);
  const requestedIds = [
    ...new Set(
      (opts?.modelIds || [])
        .map((id) => String(id || "").trim())
        .filter(Boolean),
    ),
  ].slice(0, 500);

  const all = await prisma.curtainModel.findMany({
    where: requestedIds.length ? { id: { in: requestedIds } } : undefined,
    orderBy: { updatedAt: "desc" },
    take: requestedIds.length ? requestedIds.length : Math.min(limit * 4, 20000),
  });

  // Keep the admin's picker order when specific fabrics were selected.
  const byId = new Map(all.map((m) => [m.id, m]));
  const candidates = requestedIds.length
    ? requestedIds.map((id) => byId.get(id)).filter((m): m is (typeof all)[number] => Boolean(m))
    : all;

  const threshold = autoApproveThreshold();
  const targets = candidates
    .filter((m) => {
      if (!m.image) return false;
      if (requestedIds.length) return true;
      if (regenerate) return true;
      if (!m.installImage) return true;
      if (m.installStatus === "rejected") return true;
      if (!m.installStatus || m.installStatus === "pending") return true;
      if (m.installStatus === "approved" && m.installScore != null && m.installScore < threshold - 1)
        return true;
      return false;
    })
    .slice(0, requestedIds.length || limit);

  state.running = true;
  state.processed = 0;
  state.failed = 0;
  state.total = targets.length;
  state.lastError = undefined;
  state.startedAt = Date.now();
  state.avgScore = 0;

  (async () => {
    let scoreSum = 0;
    let scoreN = 0;
    state.failedModels = [];
    for (const m of targets) {
      state.currentModelId = m.id;
      try {
        // Explicitly selected fabrics are always re-rendered; the picker is an
        // explicit admin action, not a background queue sweep.
        const r = await renderOneModel(m.id, { regenerate: regenerate || requestedIds.length > 0 });
        state.processed++;
        if (typeof r.score === "number") {
          scoreSum += r.score;
          scoreN++;
          state.avgScore = Math.round((scoreSum / scoreN) * 10) / 10;
        }
      } catch (e) {
        state.failed++;
        const msg = e instanceof Error ? e.message : String(e);
        state.lastError = msg;
        state.failedModels.push({
          id: m.id,
          code: m.code ?? null,
          name: m.name ?? null,
          error: msg,
        });
        console.error("[render-batch]", m.id, msg);
      }
    }
    state.running = false;
    state.currentModelId = undefined;
  })();

  return { queued: targets.length };
}
