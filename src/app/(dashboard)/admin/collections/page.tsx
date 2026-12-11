"use client";

import { OptimizedImage } from "@/components/ui/image";
import AdminEntityPage from "@/components/admin/AdminEntityPage";

export default function AdminCollectionsPage() {
  const fields = [
    { key: "title", label: "عنوان", required: true, placeholder: "مثلاً: آشپزخانه" },
    {
      key: "slug",
      label: "شناسه انگلیسی",
      required: true,
      placeholder: "kitchen",
    },
    { key: "description", label: "توضیح کوتاه", type: "textarea" },
    { key: "coverImage", label: "تصویر کاور", type: "image" },
    { key: "order", label: "ترتیب نمایش", type: "number", placeholder: "1" },
    {
      key: "active",
      label: "فعال",
      type: "boolean",
      default: true,
      placeholder: "نمایش در صفحه اصلی",
    },
  ];

  const columns = [
    {
      key: "coverImage",
      label: "کاور",
      render: (v: unknown) =>
        v ? (
          <div className="relative aspect-square w-full overflow-hidden rounded-lg sm:aspect-auto sm:h-8 sm:w-8">
            <OptimizedImage src={String(v)} alt="" fill className="object-cover" priority sizes="(max-width: 640px) 100vw, 40px" />
          </div>
        ) : "—",
    },
    {
      key: "title",
      label: "عنوان",
      render: (v: unknown) => <span className="font-display font-bold text-foreground">{String(v)}</span>,
    },
    { key: "slug", label: "شناسه" },
    {
      key: "active",
      label: "وضعیت",
      render: (v: unknown) =>
        v === false || v === 0 || v === "false" ? (
          <span className="text-muted-foreground">غیرفعال</span>
        ) : (
          <span className="font-bold text-primary">فعال</span>
        ),
    },
    { key: "order", label: "ترتیب" },
  ];

  return (
    <AdminEntityPage
      title="مجموعه‌ها"
      addLabel="افزودن مجموعه جدید"
      entity="Collection"
      serverPagination
      fields={fields}
      columns={columns}
      sortBy="order"
    />
  );
}
