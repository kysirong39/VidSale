import { useState } from "react";
import { ArrowRight, Star, TrendingUp } from "lucide-react";
import type { IdeaCategory, IdeaProduct } from "../types";
import { IDEA_PRODUCTS, getVideoFormatSpec, isEditorialFormat } from "../data/mockData";
import { ProductVisual } from "./VisualAsset";
import { useLanguage } from "../i18n/LanguageContext";
import {
  localizeCategory,
  localizeFormat,
  localizeIdeaProduct,
} from "../i18n/localizedLabels";

interface IdeaLibraryProps {
  onUseProduct: (idea: IdeaProduct) => void;
}

const CATEGORIES: IdeaCategory[] = [
  "Tất cả",
  "Tin Tức",
  "Tóm Tắt",
  "Bán Hàng",
  "Thời Trang",
  "Gia Dụng",
  "Làm Đẹp",
  "Điện Tử",
  "Mẹ & Bé",
];

export function IdeaLibrary({ onUseProduct }: IdeaLibraryProps) {
  const { lang, tr } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<IdeaCategory>("Tất cả");

  const filteredProducts =
    selectedCategory === "Tất cả"
      ? IDEA_PRODUCTS
      : IDEA_PRODUCTS.filter((p) => p.category === selectedCategory);

  return (
    <div className="space-y-8">
      {/* Page Header & Category Filter */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <p className="text-sm font-semibold text-[#EC4899]">
            {tr("Thư Viện Ý Tưởng Đa Định Dạng", "Multi-Format Idea Library")}
          </p>
          <h1
            className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-white"
            style={{ textWrap: "balance" }}
          >
            {tr("Chủ đề & sản phẩm dễ lên xu hướng hôm nay", "Trending topics & products ready to go viral")}
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            {tr(
              "Chọn nhanh ý tưởng Tin tức, Tóm tắt, Bán hàng, Review hoặc Affiliate để VidSale điền sẵn toàn bộ dữ kiện ở Bước 1.",
              "Pick a News, Summary, Sales, Review, or Affiliate idea to auto-fill Step 1 instantly."
            )}
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div
          className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-[#252532] bg-[#14141A] p-1"
          role="tablist"
          aria-label={tr("Lọc danh mục ý tưởng", "Filter idea categories")}
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? "bg-[#7C3AED] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {localizeCategory(cat, lang)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Idea Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filteredProducts.map((item) => {
          const formatSpec = getVideoFormatSpec(item.format || "affiliate");
          const locFmt = localizeFormat(formatSpec, lang);
          const locIdea = localizeIdeaProduct(item, lang);
          const editorial = isEditorialFormat(item.format || "affiliate");
          return (
            <article
              key={item.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#252532] bg-[#16161C] transition-colors hover:border-[#7C3AED]/70"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#101016]">
                <ProductVisual
                  imageUrl={item.imageUrl}
                  artVariant={item.artVariant}
                  accentHex={item.accentHex}
                  alt={locIdea.name}
                  label={locFmt.shortName}
                  className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                />
              </div>

              <div className="flex flex-1 flex-col justify-between p-4 space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                    <span className="truncate">
                      {locFmt.shortName} · {localizeCategory(item.category, lang)}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-zinc-300 shrink-0">
                      <Star className="h-3.5 w-3.5 fill-[#FACC15] text-[#FACC15]" />
                      {item.rating}
                    </span>
                  </div>

                  <h2 className="mt-1.5 text-sm font-bold leading-snug text-white line-clamp-2">
                    {locIdea.name}
                  </h2>

                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="font-mono text-sm font-bold text-[#FACC15] tabular-nums">
                      {locIdea.price}
                    </span>
                    {item.originalPrice && (
                      <span className="font-mono text-xs text-zinc-500 line-through tabular-nums">
                        {item.originalPrice}
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-400 tabular-nums">
                      <TrendingUp className="h-3.5 w-3.5" />
                      {editorial
                        ? `${locIdea.commissionRate} · ${locIdea.commissionAmount}`
                        : `${tr("Hoa hồng", "Comm.")} ${locIdea.commissionRate} (${locIdea.commissionAmount})`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {editorial ? locIdea.soldCount : `${tr("Đã bán", "Sold")} ${locIdea.soldCount}`}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onUseProduct(item)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-3.5 py-2.5 text-xs font-bold text-white transition-all hover:brightness-110 active:scale-[0.98] cursor-pointer"
                >
                  <span>
                    {editorial
                      ? tr("Dựng Video Chủ Đề Này", "Create Video From Topic")
                      : tr("Làm Video Sản Phẩm Này", "Create Product Video")}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
