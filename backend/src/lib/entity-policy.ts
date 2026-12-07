/**
 * Shared entity access policy.
 *
 * This is the single source of truth consumed by the backend entity router and
 * the Cloudflare Edge Worker. Only entities explicitly marked publicRead may
 * have anonymous collection GET responses cached at the edge.
 */
export const ENTITY_ACCESS_POLICY = {
  CurtainModel: { publicRead: true, publicCreate: false },
  CurtainCategory: { publicRead: true, publicCreate: false },
  PortfolioCategory: { publicRead: true, publicCreate: false },
  Project: { publicRead: true, publicCreate: false },
  Collection: { publicRead: true, publicCreate: false },
  ConsultationRequest: { publicRead: false, publicCreate: true },
  RenderTemplate: { publicRead: true, publicCreate: false },
  InstallReference: { publicRead: true, publicCreate: false },
  SavedDesign: { publicRead: true, publicCreate: true },
  VirtualWindowSetting: { publicRead: true, publicCreate: false },
  SiteSetting: { publicRead: true, publicCreate: false },
  User: { publicRead: false, publicCreate: false },
} as const;

export type EntityAccessPolicyName = keyof typeof ENTITY_ACCESS_POLICY;

export const PUBLIC_READ_ENTITY_NAMES: ReadonlySet<string> = new Set(
  (Object.keys(ENTITY_ACCESS_POLICY) as EntityAccessPolicyName[]).filter(
    (name) => ENTITY_ACCESS_POLICY[name].publicRead,
  ),
);
