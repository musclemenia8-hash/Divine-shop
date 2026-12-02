import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Maximize2,
  Minus,
  Plus,
  ShoppingBag,
  X,
  Zap,
} from 'lucide-react';
import { getPrimaryProductImage, useStore } from '../context/StoreContext';
import { formatINR, isSafeMediaUrl } from '../lib/validation';
import { PRODUCT_IMAGE_SLOTS, ProductVariant } from '../types';
import { MediaSlotVisual } from '../components/MediaSlotVisual';
import { CustomerReviewsSection } from '../components/CustomerReviewsSection';
import { ProductCard } from '../components/ProductCard';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { products, addToCart, setBuyNowItem, isWishlisted, toggleWishlist } = useStore();

  const product = useMemo(
    () => products.find((p) => p.slug === slug || p.sku.toLowerCase() === slug?.toLowerCase()),
    [products, slug]
  );

  const variants: ProductVariant[] = useMemo(() => {
    if (product?.variants && product.variants.length > 0) return product.variants;
    return [
      {
        id: 'var-default',
        name: 'Standard Pack',
        weight: 'Standard',
        price: null,
        salePrice: null,
        variantSku: product ? `${product.sku}-STD` : '',
        inventory: null,
        available: true,
      },
    ];
  }, [product]);

  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [activeSlotIndex, setActiveSlotIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setSelectedVariantId(variants[0]?.id || '');
    setQuantity(1);
    setActiveSlotIndex(0);
    window.scrollTo({ top: 0 });
  }, [product?.id, variants]);

  const selectedVariant =
    variants.find((v) => v.id === selectedVariantId) || variants[0];

  const effectiveUnitPrice =
    selectedVariant?.salePrice && selectedVariant.salePrice > 0
      ? selectedVariant.salePrice
      : selectedVariant?.price ?? null;

  // Truthful Product JSON-LD Structured Data (Section 16 — zero fabricated reviews or claims)
  useEffect(() => {
    if (!product) return;
    document.title = product.seoTitle || `${product.name} (${product.sku}) | DIVINE ORGANICS`;

    const primaryImg = getPrimaryProductImage(product);
    const jsonLd: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      sku: product.sku,
      brand: {
        '@type': 'Brand',
        name: 'DIVINE ORGANICS',
      },
      category: product.categoryName || 'Natural Products',
      description: product.seoDescription || product.description || `${product.name} from DIVINE ORGANICS.`,
    };
    if (primaryImg && isSafeMediaUrl(primaryImg)) {
      jsonLd.image = [primaryImg];
    }
    if (typeof effectiveUnitPrice === 'number' && effectiveUnitPrice > 0) {
      jsonLd.offers = {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: effectiveUnitPrice,
        availability:
          product.availability === 'out_of_stock'
            ? 'https://schema.org/OutOfStock'
            : 'https://schema.org/InStock',
      };
    }

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'divine-product-jsonld';
    script.textContent = JSON.stringify(jsonLd);
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [product, effectiveUnitPrice]);

  const gallerySlots = useMemo(() => {
    if (!product) return [];
    const filled = PRODUCT_IMAGE_SLOTS.filter((slot) => isSafeMediaUrl(product.images?.[slot.key]));
    const source = filled.length > 0 ? filled : PRODUCT_IMAGE_SLOTS;
    return source.map((slot) => ({
      key: slot.key,
      label: slot.label,
      hint: slot.hint,
      url: product.images?.[slot.key] || '',
    }));
  }, [product]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return products
      .filter(
        (p) =>
          p.status === 'active' &&
          p.id !== product.id &&
          (p.categoryId === product.categoryId || p.categorySlug === product.categorySlug)
      )
      .slice(0, 4);
  }, [products, product]);

  if (!product) {
    return (
      <main className="min-h-[60vh] flex items-center justify-center p-6 bg-[#F5E3D8]">
        <div className="max-w-md w-full text-center bg-[#263D2B] text-[#F5E3D8] rounded-xl p-8">
          <h1 className="font-serif text-2xl text-[#F5E3D8]">Product Not Found</h1>
          <p className="mt-2 text-sm text-[#F5E3D8]/80">
            We could not find the requested product record in our catalogue.
          </p>
          <Link
            to="/products"
            className="inline-block mt-5 px-5 py-2.5 rounded-lg bg-[#A66A3F] hover:bg-[#8C5630] text-[#F5E3D8] text-sm font-semibold"
          >
            Browse All Products
          </Link>
        </div>
      </main>
    );
  }

  const activeSlot = gallerySlots[activeSlotIndex] || gallerySlots[0];
  const hasActiveImage = isSafeMediaUrl(activeSlot?.url);
  const outOfStock = product.availability === 'out_of_stock' || !selectedVariant.available;
  const wishlisted = isWishlisted(product.id);

  const handleBuyNow = () => {
    setBuyNowItem({
      key: `${product.id}::${selectedVariant.id}`,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      sku: product.sku,
      variantId: selectedVariant.id,
      variantName: selectedVariant.name,
      weight: selectedVariant.weight,
      variantSku: selectedVariant.variantSku,
      unitPrice: effectiveUnitPrice ?? null,
      quantity,
      imageUrl: getPrimaryProductImage(product),
    });
    navigate('/checkout?mode=buy-now');
  };

  const handleSwipeStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const handleSwipeEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    if (Math.abs(delta) > 40) {
      if (delta > 0) {
        setActiveSlotIndex((prev) => (prev - 1 + gallerySlots.length) % gallerySlots.length);
      } else {
        setActiveSlotIndex((prev) => (prev + 1) % gallerySlots.length);
      }
    }
    touchStartX.current = null;
  };

  const specEntries = Object.entries(product.specifications || {}).filter(
    ([k, v]) => k.trim() && v.trim()
  );

  return (
    <main className="bg-[#F5E3D8] text-[#263D2B]">
      {/* Breadcrumb Bar */}
      <div className="bg-[#ECD4C5] border-b border-[#263D2B]/15 py-3">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-xs text-[#263D2B]/80 flex flex-wrap items-center gap-1.5">
          <Link to="/" className="hover:text-[#A66A3F] hover:underline">Home</Link>
          <span>/</span>
          <Link to={`/categories/${product.categorySlug}`} className="hover:text-[#A66A3F] hover:underline">
            {product.categoryName || 'Catalogue'}
          </Link>
          <span>/</span>
          <span className="text-[#263D2B] font-semibold truncate">{product.name}</span>
        </div>
      </div>

      {/* Main PDP Contiguous Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-7 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left: 5-Slot Product Gallery */}
          <div className="lg:col-span-6 lg:sticky lg:top-20 space-y-3">
            <div
              className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[#263D2B]/20 bg-[#ECD4C5]"
              onTouchStart={handleSwipeStart}
              onTouchEnd={handleSwipeEnd}
            >
              <MediaSlotVisual
                src={activeSlot?.url}
                alt={`${product.name} — ${activeSlot?.label}`}
                title={product.name}
                subtitle={activeSlot?.hint}
                slotTag={`${product.sku} · ${activeSlot?.label}`}
                variant="product"
                className="w-full h-full"
              />

              {gallerySlots.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveSlotIndex((prev) => (prev - 1 + gallerySlots.length) % gallerySlots.length)
                    }
                    aria-label="Previous image"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#A66A3F] hover:bg-[#8C5630] text-[#F5E3D8] flex items-center justify-center shadow-xs"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSlotIndex((prev) => (prev + 1) % gallerySlots.length)}
                    aria-label="Next image"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#A66A3F] hover:bg-[#8C5630] text-[#F5E3D8] flex items-center justify-center shadow-xs"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}

              {hasActiveImage && (
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Open full-size image view"
                  className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-lg bg-[#263D2B] text-[#F5E3D8] text-xs inline-flex items-center gap-1.5 hover:bg-[#1D3021]"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Zoom</span>
                </button>
              )}
            </div>

            {/* Thumbnail Strip */}
            <div className="grid grid-cols-5 gap-2">
              {gallerySlots.map((slot, idx) => (
                <button
                  key={slot.key}
                  type="button"
                  onClick={() => setActiveSlotIndex(idx)}
                  aria-label={`View ${slot.label}`}
                  className={`aspect-square rounded-lg overflow-hidden border transition-all ${
                    idx === activeSlotIndex
                      ? 'border-[#A66A3F] ring-2 ring-[#A66A3F]'
                      : 'border-[#263D2B]/20 opacity-80 hover:opacity-100'
                  }`}
                >
                  {isSafeMediaUrl(slot.url) ? (
                    <img
                      src={slot.url}
                      alt={`${product.name} ${slot.label}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#ECD4C5] flex flex-col items-center justify-center p-1 text-center">
                      <span className="font-mono text-[9px] text-[#263D2B] leading-tight">
                        {slot.key.replace('IMG-', '')}
                      </span>
                    </div>
                  )}
                </button>
              ))}
            </div>

            {isSafeMediaUrl(product.videoUrl) && (
              <div className="pt-2">
                <p className="text-xs font-semibold text-[#263D2B] mb-2">Product Video</p>
                <video
                  src={product.videoUrl}
                  controls
                  muted
                  playsInline
                  preload="metadata"
                  className="w-full aspect-video rounded-xl border border-[#263D2B]/20 bg-[#263D2B]"
                />
              </div>
            )}
          </div>

          {/* Right: Purchase Module — Forest Green (#263D2B) Structured Product Panel */}
          <div className="lg:col-span-6 space-y-6">
            <div className="rounded-xl bg-[#263D2B] text-[#F5E3D8] p-5 sm:p-7 space-y-6 border border-[#263D2B]/20">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#F5E3D8]/75">
                  <Link to={`/categories/${product.categorySlug}`} className="hover:underline">
                    {product.categoryName}
                  </Link>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">SKU: {product.sku}</span>
                  {product.isBestSeller && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#A66A3F]">
                        {product.bestSellerBadgeText || 'Best Seller'}
                      </span>
                    </>
                  )}
                </div>

                <h1 className="mt-2 font-serif text-2xl sm:text-3xl lg:text-4xl font-medium text-[#F5E3D8] leading-tight">
                  {product.name}
                </h1>

                {/* Dynamic Variant Pricing */}
                <div className="mt-4 flex flex-wrap items-baseline gap-3">
                  <p className="text-2xl font-semibold text-[#F5E3D8] tabular-nums">
                    {formatINR(effectiveUnitPrice)}
                  </p>
                  {selectedVariant.salePrice &&
                    selectedVariant.price &&
                    selectedVariant.salePrice < selectedVariant.price && (
                      <span className="text-sm text-[#F5E3D8]/60 line-through tabular-nums">
                        {formatINR(selectedVariant.price)}
                      </span>
                    )}
                  <span className="text-xs font-medium text-[#F5E3D8]/85">
                    {outOfStock
                      ? 'Currently Unavailable'
                      : product.availability === 'enquiry_only'
                        ? 'Available on Enquiry'
                        : 'In Stock · Pan India Delivery'}
                  </span>
                </div>

                {effectiveUnitPrice === null && (
                  <p className="mt-1.5 text-xs text-[#F5E3D8]/75">
                    Current harvest price will be confirmed directly on WhatsApp when you place your request.
                  </p>
                )}
              </div>

              {/* Weight Variant Selector */}
              <div className="pt-4 border-t border-[#F5E3D8]/15">
                <div className="flex items-center justify-between mb-2.5">
                  <label className="text-xs font-medium text-[#F5E3D8]">
                    Select Weight / Pack:{' '}
                    <span className="font-semibold text-[#F5E3D8]">{selectedVariant.weight}</span>
                  </label>
                  {selectedVariant.variantSku && (
                    <span className="font-mono text-[11px] text-[#F5E3D8]/70">
                      {selectedVariant.variantSku}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {variants.map((variant) => {
                    const isSelected = variant.id === selectedVariant.id;
                    const vPrice =
                      variant.salePrice && variant.salePrice > 0 ? variant.salePrice : variant.price;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        disabled={!variant.available}
                        onClick={() => setSelectedVariantId(variant.id)}
                        className={`px-4 py-2.5 rounded-lg border text-left transition-all ${
                          isSelected
                            ? 'border-[#A66A3F] bg-[#A66A3F] text-[#F5E3D8]'
                            : 'border-[#F5E3D8]/25 bg-[#1D3021] text-[#F5E3D8] hover:border-[#A66A3F]'
                        } ${!variant.available ? 'opacity-45 cursor-not-allowed' : ''}`}
                      >
                        <span className="block text-xs font-semibold whitespace-nowrap">
                          {variant.weight}
                        </span>
                        <span className="block text-[11px] tabular-nums mt-0.5 text-[#F5E3D8]/85">
                          {vPrice !== null ? formatINR(vPrice) : 'On request'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quantity & Primary Purchase Actions — Nut Brown (#A66A3F) Primary CTAs */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center rounded-lg border border-[#F5E3D8]/25 bg-[#1D3021]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="w-10 h-11 flex items-center justify-center text-[#F5E3D8] hover:bg-[#A66A3F] rounded-l-lg transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-11 text-center text-sm font-medium tabular-nums text-[#F5E3D8]">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                      aria-label="Increase quantity"
                      className="w-10 h-11 flex items-center justify-center text-[#F5E3D8] hover:bg-[#A66A3F] rounded-r-lg transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addToCart(product, selectedVariant, quantity)}
                    className="flex-1 h-11 px-5 rounded-lg bg-[#A66A3F] hover:bg-[#8C5630] text-[#F5E3D8] text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-45 transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Add to Cart</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleWishlist(product)}
                    aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                    className={`w-11 h-11 rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
                      wishlisted
                        ? 'border-[#A66A3F] bg-[#A66A3F] text-[#F5E3D8]'
                        : 'border-[#F5E3D8]/30 bg-[#1D3021] text-[#F5E3D8] hover:border-[#A66A3F]'
                    }`}
                  >
                    <Heart className="w-4 h-4" fill={wishlisted ? 'currentColor' : 'none'} />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={handleBuyNow}
                  className="w-full h-11 px-5 rounded-lg bg-[#A66A3F] hover:bg-[#8C5630] text-[#F5E3D8] text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-45 transition-colors border border-[#F5E3D8]/20"
                >
                  <Zap className="w-4 h-4" />
                  <span>Buy Now via WhatsApp Checkout</span>
                </button>
              </div>
            </div>

            {/* Authentic Product Details (Strictly Supplied Info — No Fabricated Claims) */}
            <div className="pt-2 space-y-5 text-sm text-[#263D2B] leading-relaxed">
              {product.description ? (
                <div>
                  <h2 className="font-serif text-lg text-[#263D2B] mb-2">Description</h2>
                  <p className="whitespace-pre-line text-[#263D2B]/85">{product.description}</p>
                </div>
              ) : (
                <div className="rounded-lg bg-[#ECD4C5] border border-[#263D2B]/15 p-4 text-xs text-[#263D2B]/85">
                  Detailed product notes for <span className="font-semibold text-[#263D2B]">{product.name}</span> ({product.sku}) can be added directly from Admin Dashboard → Products.
                </div>
              )}

              {product.highlights && product.highlights.length > 0 && (
                <div>
                  <h2 className="font-serif text-lg text-[#263D2B] mb-2">Highlights</h2>
                  <ul className="list-disc pl-5 space-y-1.5 text-[#263D2B]/85">
                    {product.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(product.origin || product.ingredients || specEntries.length > 0) && (
                <div>
                  <h2 className="font-serif text-lg text-[#263D2B] mb-2.5">Product Information</h2>
                  <dl className="divide-y divide-[#263D2B]/15 border-y border-[#263D2B]/15 text-xs sm:text-sm">
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-[#A66A3F] font-medium">Product SKU</dt>
                      <dd className="font-mono text-[#263D2B]">{product.sku}</dd>
                    </div>
                    {product.origin && (
                      <div className="py-2.5 flex justify-between gap-4">
                        <dt className="text-[#A66A3F] font-medium">Origin</dt>
                        <dd className="text-[#263D2B]">{product.origin}</dd>
                      </div>
                    )}
                    {product.ingredients && (
                      <div className="py-2.5 flex justify-between gap-4">
                        <dt className="text-[#A66A3F] font-medium">Ingredients</dt>
                        <dd className="text-[#263D2B] text-right">{product.ingredients}</dd>
                      </div>
                    )}
                    {specEntries.map(([key, val]) => (
                      <div key={key} className="py-2.5 flex justify-between gap-4">
                        <dt className="text-[#A66A3F] font-medium">{key}</dt>
                        <dd className="text-[#263D2B] text-right">{val}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Product-Specific Customer Reviews */}
      <CustomerReviewsSection
        productId={product.id}
        productSku={product.sku}
        productName={product.name}
        heading={`Reviews for ${product.name}`}
      />

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="w-full py-10 sm:py-14 bg-[#F5E3D8] border-t border-[#263D2B]/15">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex items-end justify-between mb-6">
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#263D2B]">
                  Related Products
                </h2>
                <p className="mt-1 text-sm text-[#263D2B]/75">
                  More selections from {product.categoryName}.
                </p>
              </div>
              <Link
                to={`/categories/${product.categorySlug}`}
                className="text-sm font-semibold text-[#A66A3F] hover:underline whitespace-nowrap"
              >
                View Category
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-5">
              {relatedProducts.map((rel) => (
                <ProductCard key={rel.id} product={rel} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Full-Size Zoom Lightbox */}
      {zoomOpen && hasActiveImage && activeSlot && (
        <div
          className="fixed inset-0 z-50 bg-[#263D2B]/92 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Close zoom view"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#A66A3F] text-[#F5E3D8] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={activeSlot.url}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[88vh] object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </main>
  );
};
