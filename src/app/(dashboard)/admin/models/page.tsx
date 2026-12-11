"use client";

import { OptimizedImage } from "@/components/ui/image";
import AdminEntityPage from "@/components/admin/AdminEntityPage";
import FabricSwatch from "@/components/catalog/FabricSwatch";
import { useCurtainCategories, allCategorySelectOptions } from "@/hooks/useCurtainCategories";

export default function AdminModelsPage() {
  const { categories } = useCurtainCategories();

  const fields = [
    { key: "image", label: "عکس پارچه", type: "image", required: true, help: "بعد از افزودن عکس، جنس و رنگ پارچه به‌صورت خودکار تحلیل و در فیلدها پر می‌شود." },
    { key: "code", label: "کد پارچه", required: true, placeholder: "ZB-001", help: "کد یکتای مدل که در سایت نمایش داده می‌شود؛ مثل ZB-001" },
    { key: "name", label: "نام (اختیاری)", placeholder: "خالی = همان کد" },
    {
      key: "category_slug",
      label: "دسته",
      required: true,
      type: "select",
      help: "دسته‌ای که این مدل در کاتالوگ زیر آن نمایش داده می‌شود.",
    },
    { key: "description", label: "یادداشت (اختیاری)", type: "textarea" },
  ];

  const columns = [
    {
      key: "image",
      label: "نمایش",
      render: (_v: unknown, r: Record<string, unknown>) => (
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-secondary/60 sm:aspect-auto sm:h-14 sm:w-20">
          {r.install_image ? (
            <OptimizedImage
              src={String(r.install_image)}
              alt=""
              fill
              sizes="(max-width: 640px) 100vw, 80px"
              className="h-full w-full object-cover"
              priority
            />
          ) : (
            <FabricSwatch fabric={r} />
          )}
        </div>
      ),
    },
    {
      key: "code",
      label: "کد",
      render: (v: unknown, r: Record<string, unknown>) => <span className="font-display font-bold text-primary">{String(v || r.name)}</span>,
    },
    {
      key: "category_slug",
      label: "دسته",
      render: (v: unknown) => {
        const cat = categories.find((c) => c.slug === String(v));
        return cat?.name || String(v || "—");
      },
    },
    {
      key: "install_status",
      label: "نصب",
      render: (_v: unknown, r: Record<string, unknown>) => {
        if (r.install_pending === "rendering")
          return <span className="text-xs text-primary">رندر…</span>;
        if (r.install_image)
          return (
            <span className="text-xs text-primary">
              آماده{r.install_score != null ? ` · ${r.install_score}` : ""}
            </span>
          );
        return <span className="text-xs text-muted-foreground">—</span>;
      },
    },
  ];

  return (
    <AdminEntityPage
      title="پارچه‌های کاتالوگ"
      description="مدل‌ها و پارچه‌هایی که در صفحه کاتالوگ سایت نمایش داده می‌شوند؛ افزودن پارچه جدید، ویرایش کد، دسته و عکس آن از همین‌جا انجام می‌شود."
      addLabel="افزودن پارچه جدید"
      entity="CurtainModel"
      fields={fields}
      columns={columns}
      autoAnalyzeFabric
      serverPagination
      pageSize={24}
      filters={[
        {
          key: "category_slug",
          label: "دسته",
          options: allCategorySelectOptions(categories),
        },
        {
          key: "install_status",
          label: "وضعیت نمای نصب",
          options: [
            { value: "approved", label: "تأییدشده" },
            { value: "pending", label: "در انتظار بازبینی" },
            { value: "rejected", label: "ردشده" },
          ],
        },
      ]}
      options={{
        category_slug: allCategorySelectOptions(categories),
      }}
    />
  );
}
