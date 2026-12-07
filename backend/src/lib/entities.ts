import { prisma } from "./prisma.js";
import { ENTITY_ACCESS_POLICY } from "./entity-policy.js";

export const ENTITY_MAP = {
  CurtainModel: {
    model: prisma.curtainModel,
    ...ENTITY_ACCESS_POLICY.CurtainModel,
  },
  CurtainCategory: {
    model: prisma.curtainCategory,
    ...ENTITY_ACCESS_POLICY.CurtainCategory,
  },
  PortfolioCategory: {
    model: prisma.portfolioCategory,
    ...ENTITY_ACCESS_POLICY.PortfolioCategory,
  },
  Project: {
    model: prisma.project,
    ...ENTITY_ACCESS_POLICY.Project,
  },
  Collection: {
    model: prisma.collection,
    ...ENTITY_ACCESS_POLICY.Collection,
  },
  ConsultationRequest: {
    model: prisma.consultationRequest,
    ...ENTITY_ACCESS_POLICY.ConsultationRequest,
  },
  RenderTemplate: {
    model: prisma.renderTemplate,
    ...ENTITY_ACCESS_POLICY.RenderTemplate,
  },
  InstallReference: {
    model: prisma.installReference,
    ...ENTITY_ACCESS_POLICY.InstallReference,
  },
  SavedDesign: {
    model: prisma.savedDesign,
    ...ENTITY_ACCESS_POLICY.SavedDesign,
  },
  VirtualWindowSetting: {
    model: prisma.virtualWindowSetting,
    ...ENTITY_ACCESS_POLICY.VirtualWindowSetting,
  },
  SiteSetting: {
    model: prisma.siteSetting,
    ...ENTITY_ACCESS_POLICY.SiteSetting,
  },
  User: {
    model: prisma.user,
    ...ENTITY_ACCESS_POLICY.User,
  },
} as const satisfies Record<
  keyof typeof ENTITY_ACCESS_POLICY,
  { model: unknown; publicRead: boolean; publicCreate: boolean }
>;

export type EntityName = keyof typeof ENTITY_MAP;

export function isEntityName(name: string): name is EntityName {
  return name in ENTITY_MAP;
}

const SORTABLE: Record<string, true> = {
  createdAt: true,
  updatedAt: true,
  name: true,
  title: true,
  order: true,
  code: true,
  slug: true,
  categorySlug: true,
  status: true,
  style: true,
  email: true,
  key: true,
};

export function parseSort(sortBy?: string): Record<string, "asc" | "desc"> {
  if (!sortBy) return { createdAt: "desc" };
  const desc = sortBy.startsWith("-");
  let key = desc ? sortBy.slice(1) : sortBy;
  const map: Record<string, string> = {
    created_date: "createdAt",
    updated_date: "updatedAt",
    category_slug: "categorySlug",
    cover_image: "coverImage",
    full_name: "fullName",
    order: "order",
  };
  key = map[key] || key;
  if (!SORTABLE[key]) return { createdAt: "desc" };
  return { [key]: desc ? "desc" : "asc" };
}

export function parseFilter(filter: Record<string, unknown> = {}) {
  const map: Record<string, string> = {
    category_slug: "categorySlug",
    install_status: "installStatus",
    curtain_model_id: "curtainModelId",
  };
  const where: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(filter)) {
    if (v === undefined || v === null || v === "") continue;
    if (typeof v === "object") continue;
    where[map[k] || k] = v;
  }
  return where;
}
