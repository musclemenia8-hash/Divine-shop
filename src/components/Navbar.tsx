import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Heart, Menu, Search, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isSafeMediaUrl } from '../lib/validation';

const DRAWER_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'All Products', to: '/products' },
  { label: 'Shop by Category', to: '/#shop-by-category' },
  { label: 'Best Sellers', to: '/best-sellers' },
  { label: 'My Orders', to: '/my-orders' },
  { label: 'About Us', to: '/about' },
  { label: 'Contact Us', to: '/contact' },
  { label: 'FAQs', to: '/faq' },
  { label: 'Shipping & Policies', to: '/policies/shipping-policy' },
  { label: 'Privacy Policy', to: '/policies/privacy-policy' },
  { label: 'Returns & Refunds', to: '/policies/returns-refunds' },
  { label: 'Terms & Conditions', to: '/terms-and-conditions' },
  { label: 'Spin & Win', to: '/spin-and-win' },
  { label: 'Admin Login', to: '/admin' },
];

export const Navbar: React.FC = () => {
  const {
    storefront,
    cartCount,
    wishlistIds,
    menuOpen,
    setMenuOpen,
    setSearchOpen,
    setCartOpen,
  } = useStore();
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash, setMenuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen, setMenuOpen]);

  const hasLogo = isSafeMediaUrl(storefront.logoUrl);

  return (
    <>
      {/* Mandatory Nut Brown (#A66A3F) Navigation Bar with crisp Cream (#F5E3D8) icons and typography */}
      <header className="sticky top-0 z-40 w-full bg-[#A66A3F] text-[#F5E3D8] border-b border-[#263D2B]/20 shadow-xs">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-[62px] sm:h-[72px] flex items-center justify-between gap-2 sm:gap-4">
          {/* Left group: 1. Hamburger menu icon -> 2. Brand logo -> 3. Compact brand name */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              className="w-10 h-10 -ml-1.5 flex items-center justify-center rounded-lg text-[#F5E3D8] hover:bg-[#8C5630] transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" strokeWidth={1.8} />
            </button>

            <Link
              to="/"
              className="flex items-center gap-3 py-1 min-w-0 group focus-visible:outline-2 focus-visible:outline-[#F5E3D8] rounded"
            >
              {hasLogo && (
                <img
                  src={storefront.logoUrl}
                  alt="DIVINE ORGANICS Logo"
                  decoding="sync"
                  referrerPolicy="no-referrer"
                  className="h-[42px] sm:h-[50px] md:h-[52px] w-auto max-w-[164px] sm:max-w-[192px] object-contain shrink-0 [image-rendering:-webkit-optimize-contrast] contrast-[1.04] saturate-[1.03] drop-shadow-[0_1px_1.5px_rgba(29,48,33,0.45)]"
                />
              )}
              <span className="font-serif text-sm sm:text-base font-semibold tracking-[0.06em] text-[#F5E3D8] whitespace-nowrap truncate hidden sm:inline">
                {storefront.brandName || 'DIVINE ORGANICS'}
              </span>
            </Link>
          </div>

          {/* Right group: 4. Wishlist/heart -> 5. Search -> 6. Shopping bag/cart */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            <Link
              to="/wishlist"
              aria-label={`Wishlist (${wishlistIds.length} saved)`}
              className="relative w-10 h-10 flex items-center justify-center rounded-lg text-[#F5E3D8] hover:bg-[#8C5630] transition-colors"
            >
              <Heart className="w-[19px] h-[19px]" strokeWidth={1.8} />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#263D2B] text-[#F5E3D8] text-[10px] font-medium tabular-nums flex items-center justify-center">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search products and SKUs"
              className="w-10 h-10 flex items-center justify-center rounded-lg text-[#F5E3D8] hover:bg-[#8C5630] transition-colors"
            >
              <Search className="w-[19px] h-[19px]" strokeWidth={1.8} />
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Shopping bag (${cartCount} items)`}
              className="relative w-10 h-10 flex items-center justify-center rounded-lg text-[#F5E3D8] hover:bg-[#8C5630] transition-colors"
            >
              <ShoppingBag className="w-[19px] h-[19px]" strokeWidth={1.8} />
              {cartCount > 0 && (
                <span className="absolute top-1.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#263D2B] text-[#F5E3D8] text-[10px] font-medium tabular-nums flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Full-Height Smooth Side Drawer */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
        >
          <div
            className="fixed inset-0 bg-[#263D2B]/55 backdrop-blur-[2px] transition-opacity"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative z-10 w-[84vw] max-w-xs sm:max-w-sm h-full bg-[#F5E3D8] border-r border-[#263D2B]/20 flex flex-col shadow-xl">
            <div className="px-5 h-[68px] bg-[#A66A3F] text-[#F5E3D8] flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                {hasLogo && (
                  <img
                    src={storefront.logoUrl}
                    alt="DIVINE ORGANICS"
                    decoding="sync"
                    referrerPolicy="no-referrer"
                    className="h-[42px] w-auto max-w-[152px] object-contain shrink-0 [image-rendering:-webkit-optimize-contrast] contrast-[1.04] saturate-[1.03] drop-shadow-[0_1px_1.5px_rgba(29,48,33,0.45)]"
                  />
                )}
                <span className="font-serif text-sm font-semibold tracking-[0.06em] text-[#F5E3D8] truncate">
                  {storefront.brandName || 'DIVINE ORGANICS'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation menu"
                className="w-9 h-9 flex items-center justify-center rounded-lg text-[#F5E3D8] hover:bg-[#8C5630]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-4 py-5 space-y-0.5">
              {DRAWER_LINKS.map((item) => {
                const isAdminLink = item.to === '/admin';
                const isSpin = item.to === '/spin-and-win';
                const isMyOrders = item.to === '/my-orders';
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMenuOpen(false)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-colors ${
                      isAdminLink
                        ? 'mt-4 border-t border-[#263D2B]/15 pt-4 text-[#A66A3F] font-semibold hover:bg-[#ECD4C5]'
                        : isSpin || isMyOrders
                          ? 'text-[#263D2B] font-semibold hover:bg-[#ECD4C5]'
                          : 'text-[#263D2B] hover:bg-[#ECD4C5]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isSpin && (
                      <span className="text-[11px] text-[#A66A3F] font-medium">Courtesy Wheel</span>
                    )}
                    {isMyOrders && (
                      <span className="text-[11px] text-[#A66A3F] font-medium">History</span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="px-5 py-4 border-t border-[#263D2B]/15 bg-[#263D2B] text-xs text-[#F5E3D8]/85 space-y-1">
              <p className="font-medium text-[#F5E3D8]">{storefront.businessMobile}</p>
              <p>{storefront.businessEmail}</p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
