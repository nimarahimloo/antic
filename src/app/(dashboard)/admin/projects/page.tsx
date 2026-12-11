"use client";

import { OptimizedImage } from "@/components/ui/image";
import { useEffect, useState } from "react";
import AdminEntityPage from "@/components/admin/AdminEntityPage";
import ProjectInstallGenerator from "@/components/admin/ProjectInstallGenerator";
import { useCurtainCategories, allCategorySelectOptions } from "@/hooks/useCurtainCategories";
import { api } from "@/api";

export default function AdminProjectsPage() {
  const { categories } = useCurtainCategories();
  const [collectionOptions, setCollectionOptions] = useState<Array<{ value: string; label: string }>>([]);

  useEffect(() => {
    api.entities.Collection.list("order", 500)
      .then((data) => setCollectionOptions(
        (data as Array<{ id: string; title: string }> || []).map((c) => ({ value: c.id, label: c.title }))
      ))
      .catch(console.error);
  }, []);

  const fields = [
    { key: "title", label: "عنوان", required: true },
    { key: "cover_image", label: "کاور", type: "image", required: true },
    {
      key: "category_slug",
      label: "دسته",
      type: "select",
      required: true,
    },
    { key: "description", label: "توضیح", type: "textarea" },
    {
      key: "images",
      label: "گالری (اختیاری)",
      type: "gallery",
      help: "مانند کاور — تا ۲۰ تصویر، انتخاب چندتایی از دستگاه",
    },
    {
      key: "collectionIds",
      label: "مجموعه‌ها",
      type: "multiselect",
      required: true,
      placeholder: "مجموعه‌ها را انتخاب کنید",
      options: collectionOptions,
    },
  ];

  const columns = [
    {
      key: "cover_image",
      label: "کاور",
      render: (v: unknown) =>
        v ? (
          <div className="relative aspect-square w-full overflow-hidden rounded-lg sm:aspect-auto sm:h-10 sm:w-10">
            <OptimizedImage src={String(v)} alt="" fill className="object-cover" priority sizes="(max-width: 640px) 100vw, 40px" />
          </div>
        ) : "—",
    },
    {
      key: "title",
      label: "عنوان",
      render: (v: unknown) => <span className="font-display font-bold text-foreground">{String(v)}</span>,
    },
    {
      key: "category_slug",
      label: "دسته",
      render: (v: unknown) => {
        const cat = categories.find((c) => c.slug === String(v));
        return cat?.name || String(v || "—");
      },
    },
  ];

  return (
    <>
      <ProjectInstallGenerator />
      <AdminEntityPage
        title="نمونه‌های اجرا"
        description="نمونه‌کارهای اجراشده که در صفحه نمونه‌ها نمایش داده می‌شوند؛ کاور، گالری و دسته هر نمونه از همین‌جا مدیریت می‌شود."
        addLabel="افزودن نمونه جدید"
        entity="Project"
        serverPagination
        fields={fields}
        columns={columns}
        options={{ 
          category_slug: allCategorySelectOptions(categories),
          collectionIds: collectionOptions,
        }}
      />
    </>
  );
}
