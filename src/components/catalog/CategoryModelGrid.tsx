import CatalogCard from "@/components/catalog/CatalogCard";

/**
 * Server-rendered model grid for a dedicated category page. Unlike the
 * interactive catalog, every card navigates to the model's own detail page so
 * the category URL stays a real, linkable landing page.
 */
export default function CategoryModelGrid({
  models,
}: {
  models: Record<string, unknown>[];
}) {
  const items = models
    .map((item) => ({
      id: String(item.id ?? ""),
      code: String(item.code ?? ""),
      name: String(item.name ?? ""),
      install_image: item.install_image as string | undefined,
      image: item.image as string | undefined,
      color_code: item.color_code as string | undefined,
      fabric: item.fabric as string | undefined,
      color: item.color as string | undefined,
    }))
    .filter((item) => item.id);

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((item) => (
        <CatalogCard
          key={item.id}
          model={item}
          href={`/curtain/${encodeURIComponent(item.id)}/`}
        />
      ))}
    </div>
  );
}
