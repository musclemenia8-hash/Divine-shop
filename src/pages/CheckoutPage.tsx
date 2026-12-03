import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  ShieldCheck,
  Tag,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { createOrderRecord } from '../lib/storeService';
import { formatINR, validateIndianMobile, validateIndianPinCode } from '../lib/validation';
import { buildWhatsAppDeepLink, buildWhatsAppOrderMessage } from '../lib/whatsapp';
import { Order, OrderItem, PaymentMethod } from '../types';
import { LOCAL_RECENT_ORDERS_KEY } from './MyOrdersPage';

const COD_DELIVERY_CHARGE_INR = 100;

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

interface ConfirmedCheckoutState {
  orderNumber: string;
  whatsappUrl: string;
  messagePreview: string;
  savedToDatabase: boolean;
}

export const CheckoutPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const isBuyNowMode = searchParams.get('mode') === 'buy-now';

  const {
    cart,
    buyNowItem,
    setBuyNowItem,
    clearCart,
    appliedCoupon,
    setAppliedCoupon,
    storefront,
    user,
    showToast,
  } = useStore();

  const checkoutItems = useMemo(() => {
    if (isBuyNowMode && buyNowItem) return [buyNowItem];
    return cart;
  }, [isBuyNowMode, buyNowItem, cart]);

  const [verifiedPriceOverrides, setVerifiedPriceOverrides] = useState<Record<string, number | null>>({});
  const [priceChangeNotice, setPriceChangeNotice] = useState<string>('');

  const [fullName, setFullName] = useState(user?.displayName || '');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('prepaid');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [couponInput, setCouponInput] = useState(appliedCoupon?.code || '');
  const [couponError, setCouponError] = useState('');
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<ConfirmedCheckoutState | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    document.title = 'WhatsApp Checkout | DIVINE ORGANICS';
    window.scrollTo({ top: 0 });
  }, []);

  const resolvedCheckoutItems = useMemo(
    () =>
      checkoutItems.map((item) => {
        if (item.key in verifiedPriceOverrides) {
          return { ...item, unitPrice: verifiedPriceOverrides[item.key] };
        }
        return item;
      }),
    [checkoutItems, verifiedPriceOverrides]
  );

  const subtotal = useMemo(
    () =>
      resolvedCheckoutItems.reduce((sum, item) => {
        if (item.unitPrice === null) return sum;
        return sum + item.unitPrice * item.quantity;
      }, 0),
    [resolvedCheckoutItems]
  );

  const hasPendingPricing = useMemo(
    () => resolvedCheckoutItems.some((item) => item.unitPrice === null),
    [resolvedCheckoutItems]
  );

  const discountAmount = useMemo(() => {
    if (!appliedCoupon || subtotal <= 0) return 0;
    if (appliedCoupon.minOrderAmount > 0 && subtotal < appliedCoupon.minOrderAmount) return 0;
    return Math.round((subtotal * appliedCoupon.discountPercent) / 100);
  }, [appliedCoupon, subtotal]);

  const codFee = paymentMethod === 'cod' ? COD_DELIVERY_CHARGE_INR : 0;
  const total = Math.max(0, subtotal - discountAmount) + codFee;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setValidatingCoupon(true);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotal }),
      });
      const json = (await res.json()) as {
        valid?: boolean;
        code?: string;
        discountPercent?: number;
        minOrderAmount?: number;
        expiresAt?: string;
        error?: string;
      };
      if (!res.ok || !json.valid || !json.code) {
        setCouponError(json.error || 'Invalid coupon code.');
        return;
      }
      setAppliedCoupon({
        code: json.code,
        discountPercent: json.discountPercent || 0,
        minOrderAmount: json.minOrderAmount || 0,
        expiresAt: json.expiresAt,
      });
      showToast(`Coupon ${json.code} applied`);
    } catch {
      setCouponError('Unable to validate coupon right now.');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const validateForm = (): boolean => {
    const next: Record<string, string> = {};
    if (fullName.trim().length < 2) next.fullName = 'Enter your full name.';
    if (!validateIndianMobile(mobile)) {
      next.mobile = 'Enter a valid 10-digit Indian mobile number (optional +91).';
    }
    if (address.trim().length < 5) next.address = 'Enter your complete street / house address.';
    if (city.trim().length < 2) next.city = 'Enter your city or town.';
    if (stateName.trim().length < 2) next.stateName = 'Select or enter your state.';
    if (!validateIndianPinCode(pinCode)) next.pinCode = 'Enter a valid 6-digit Indian PIN code.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm() || resolvedCheckoutItems.length === 0) return;

    setSubmitting(true);
    setPriceChangeNotice('');

    // Server-Side Live Price & COD Fee Validation: never rely blindly on frontend totals
    let activeItems = resolvedCheckoutItems;
    let verifiedCodFee = paymentMethod === 'cod' ? COD_DELIVERY_CHARGE_INR : 0;
    try {
      const valRes = await fetch('/api/checkout/validate-prices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentMethod,
          items: resolvedCheckoutItems.map((item) => ({
            productId: item.productId,
            sku: item.sku,
            variantId: item.variantId,
            weight: item.weight,
            unitPrice: item.unitPrice,
            quantity: item.quantity,
          })),
        }),
      });

      if (valRes.ok) {
        const valJson = (await valRes.json()) as {
          valid?: boolean;
          priceChanged?: boolean;
          codFee?: number;
          items?: Array<{
            productId: string;
            variantId: string;
            verifiedPrice: number | null;
            priceChanged: boolean;
            available: boolean;
          }>;
        };

        if (typeof valJson.codFee === 'number') {
          verifiedCodFee = valJson.codFee;
        }

        if (valJson.valid === false) {
          setPriceChangeNotice(
            'One or more items in your bag are currently unavailable. Please review your bag before proceeding.'
          );
          setSubmitting(false);
          return;
        }

        if (valJson.priceChanged && Array.isArray(valJson.items)) {
          const nextOverrides: Record<string, number | null> = { ...verifiedPriceOverrides };
          valJson.items.forEach((vItem, idx) => {
            const match = resolvedCheckoutItems[idx];
            if (match && vItem.priceChanged) {
              nextOverrides[match.key] = vItem.verifiedPrice;
            }
          });
          setVerifiedPriceOverrides(nextOverrides);
          setPriceChangeNotice(
            'Live store pricing was updated for one or more items. Please review the refreshed Order Summary and click Confirm again to proceed.'
          );
          showToast('Order summary refreshed with latest live pricing.');
          setSubmitting(false);
          return;
        }

        if (Array.isArray(valJson.items)) {
          activeItems = resolvedCheckoutItems.map((item, idx) => ({
            ...item,
            unitPrice: valJson.items?.[idx]?.verifiedPrice ?? item.unitPrice,
          }));
        }
      }
    } catch {
      // Proceed gracefully if network validation times out
    }

    const finalSubtotal = activeItems.reduce(
      (sum, item) => (item.unitPrice === null ? sum : sum + item.unitPrice * item.quantity),
      0
    );
    const finalPending = activeItems.some((item) => item.unitPrice === null);
    const finalDiscount =
      appliedCoupon &&
      finalSubtotal > 0 &&
      (appliedCoupon.minOrderAmount <= 0 || finalSubtotal >= appliedCoupon.minOrderAmount)
        ? Math.round((finalSubtotal * appliedCoupon.discountPercent) / 100)
        : 0;
    const finalTotal = Math.max(0, finalSubtotal - finalDiscount) + verifiedCodFee;

    const orderNumber = `DO-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const orderItems: OrderItem[] = activeItems.map((item) => ({
      productId: item.productId,
      productName: item.productName,
      sku: item.sku,
      variantName: item.variantName,
      weight: item.weight,
      variantSku: item.variantSku,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.unitPrice !== null ? item.unitPrice * item.quantity : null,
    }));

    const orderPayload: Omit<Order, 'id' | 'createdAt' | 'updatedAt'> = {
      orderNumber,
      userId: user?.emailVerified ? user.uid : undefined,
      customerName: fullName.trim(),
      mobile: mobile.trim(),
      address: address.trim(),
      city: city.trim(),
      state: stateName.trim(),
      pinCode: pinCode.trim(),
      items: orderItems,
      subtotal: finalSubtotal,
      discountAmount: finalDiscount,
      couponCode: appliedCoupon?.code,
      paymentMethod,
      codFee: verifiedCodFee,
      total: finalTotal,
      hasPendingPricing: finalPending,
      status: 'pending_whatsapp',
      channel: isBuyNowMode ? 'whatsapp_buy_now' : 'whatsapp_cart',
    };

    let savedToDatabase = false;
    try {
      await createOrderRecord(orderPayload);
      savedToDatabase = true;
    } catch {
      savedToDatabase = false;
    }

    // Store lightweight receipt locally so guest shoppers can also view recent orders in My Orders
    try {
      const existingRaw = localStorage.getItem(LOCAL_RECENT_ORDERS_KEY);
      const existingList = existingRaw ? (JSON.parse(existingRaw) as Order[]) : [];
      const receipt: Order = {
        ...orderPayload,
        id: `local-${orderNumber}`,
        createdAt: new Date().toISOString(),
      };
      localStorage.setItem(
        LOCAL_RECENT_ORDERS_KEY,
        JSON.stringify([receipt, ...existingList.slice(0, 14)])
      );
    } catch {
      // Ignore storage errors
    }

    if (appliedCoupon?.code) {
      void fetch('/api/coupons/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: appliedCoupon.code }),
      }).catch(() => {});
    }

    const whatsappPayload = {
      orderNumber,
      customerName: fullName.trim(),
      mobile: mobile.trim(),
      address: address.trim(),
      city: city.trim(),
      state: stateName.trim(),
      pinCode: pinCode.trim(),
      items: orderItems,
      subtotal: finalSubtotal,
      discountAmount: finalDiscount,
      couponCode: appliedCoupon?.code,
      paymentMethod,
      codFee: verifiedCodFee,
      total: finalTotal,
      hasPendingPricing: finalPending,
      whatsappNumber: storefront.whatsappNumber || '+91 7006804849',
    };

    const whatsappUrl = buildWhatsAppDeepLink(whatsappPayload);
    const messagePreview = buildWhatsAppOrderMessage(whatsappPayload);

    setConfirmed({
      orderNumber,
      whatsappUrl,
      messagePreview,
      savedToDatabase,
    });

    if (isBuyNowMode) {
      setBuyNowItem(null);
    } else {
      clearCart();
    }
    setSubmitting(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyMessage = async () => {
    if (!confirmed) return;
    try {
      await navigator.clipboard.writeText(confirmed.messagePreview);
      setCopied(true);
      showToast('Order message copied to clipboard');
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast('Please select and copy the message text manually', 'error');
    }
  };

  // Post-Submission Verified Order Summary & WhatsApp Deep Link
  if (confirmed) {
    return (
      <main className="min-h-[70vh] bg-[#F5E3D8] py-8 sm:py-12">
        <div className="max-w-2xl mx-auto px-4 sm:px-6">
          <div className="bg-[#263D2B] text-[#F5E3D8] border border-[#263D2B]/25 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#A66A3F] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {confirmed.savedToDatabase
                    ? 'Order Request Recorded — Awaiting WhatsApp Confirmation'
                    : 'Order Summary Ready for WhatsApp'}
                </span>
              </p>
              <h1 className="font-serif text-2xl sm:text-3xl text-[#F5E3D8]">
                Reference {confirmed.orderNumber}
              </h1>
              <p className="text-sm text-[#F5E3D8]/80 leading-relaxed">
                Your order details are prepared below. Tap <strong>Open in WhatsApp</strong> to
                review and send the pre-filled message to Divine Organics ({storefront.whatsappNumber}).
                Your order is confirmed once you send the WhatsApp message — no online payment has been charged.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <a
                href={confirmed.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-3 px-5 rounded-lg bg-[#A66A3F] hover:bg-[#8C5630] text-[#F5E3D8] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Open in WhatsApp to Send Order</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-85" />
              </a>

              <button
                type="button"
                onClick={handleCopyMessage}
                className="py-3 px-4 rounded-lg border border-[#F5E3D8]/40 text-[#F5E3D8] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#F5E3D8]/10 transition-colors"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied' : 'Copy Text'}</span>
              </button>
            </div>

            <div>
              <p className="text-xs font-medium text-[#F5E3D8]/75 mb-2">
                Prepared WhatsApp Message Preview
              </p>
              <pre className="p-4 rounded-lg bg-[#1D3021] border border-[#F5E3D8]/15 text-xs font-mono text-[#F5E3D8] whitespace-pre-wrap leading-relaxed overflow-x-auto">
                {confirmed.messagePreview}
              </pre>
            </div>

            <div className="pt-2 border-t border-[#F5E3D8]/15 flex items-center justify-between text-sm">
              <Link to="/my-orders" className="text-[#F5E3D8] font-medium underline underline-offset-4">
                View My Orders
              </Link>
              <Link to="/products" className="text-[#F5E3D8]/85 hover:text-[#F5E3D8]">
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (resolvedCheckoutItems.length === 0) {
    return (
      <main className="min-h-[65vh] flex items-center justify-center p-6 bg-[#F5E3D8]">
        <div className="max-w-md w-full bg-[#263D2B] text-[#F5E3D8] rounded-xl p-8 text-center">
          <h1 className="font-serif text-2xl text-[#F5E3D8]">No Items Selected for Checkout</h1>
          <p className="mt-2 text-sm text-[#F5E3D8]/80">
            Add a product to your bag or click Buy Now on any product page.
          </p>
          <Link
            to="/products"
            className="inline-block mt-5 px-6 py-2.5 rounded-lg bg-[#A66A3F] hover:bg-[#8C5630] text-[#F5E3D8] text-sm font-semibold"
          >
            Browse Products
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[70vh] bg-[#F5E3D8] text-[#263D2B] py-8 sm:py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="mb-6">
          <h1 className="font-serif text-3xl font-medium text-[#263D2B]">
            {isBuyNowMode ? 'Express WhatsApp Checkout' : 'WhatsApp Checkout'}
          </h1>
          <p className="mt-1 text-sm text-[#263D2B]/80">
            Complete your Indian shipping details to generate your verified WhatsApp order message for{' '}
            <span className="font-semibold text-[#263D2B]">{storefront.whatsappNumber}</span>.
          </p>
        </div>

        {priceChangeNotice && (
          <div className="mb-6 rounded-xl bg-[#263D2B] text-[#F5E3D8] border border-[#A66A3F] p-4 flex items-start gap-3 text-xs sm:text-sm">
            <AlertTriangle className="w-5 h-5 text-[#A66A3F] shrink-0 mt-0.5" />
            <span>{priceChangeNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Customer Delivery Details Form */}
          <form
            onSubmit={handleSubmitOrder}
            noValidate
            className="lg:col-span-7 bg-[#ECD4C5] border border-[#263D2B]/20 rounded-xl p-5 sm:p-7 space-y-5"
          >
            <h2 className="font-serif text-xl text-[#263D2B]">Delivery Details</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#263D2B] mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Recipient's full name"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F5E3D8] text-[#263D2B] border border-[#263D2B]/25 focus:outline-none focus:border-[#A66A3F]"
                />
                {errors.fullName && <p className="mt-1 text-xs text-[#A66A3F] font-medium">{errors.fullName}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#263D2B] mb-1.5">
                  Mobile Number (India) *
                </label>
                <input
                  type="tel"
                  required
                  maxLength={16}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F5E3D8] text-[#263D2B] border border-[#263D2B]/25 focus:outline-none focus:border-[#A66A3F]"
                />
                {errors.mobile && <p className="mt-1 text-xs text-[#A66A3F] font-medium">{errors.mobile}</p>}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#263D2B] mb-1.5">
                Full Address *
              </label>
              <textarea
                required
                rows={3}
                maxLength={500}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House / Flat No., Building, Street, Locality, Landmark"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F5E3D8] text-[#263D2B] border border-[#263D2B]/25 focus:outline-none focus:border-[#A66A3F]"
              />
              {errors.address && <p className="mt-1 text-xs text-[#A66A3F] font-medium">{errors.address}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#263D2B] mb-1.5">City *</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City / Town"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F5E3D8] text-[#263D2B] border border-[#263D2B]/25 focus:outline-none focus:border-[#A66A3F]"
                />
                {errors.city && <p className="mt-1 text-xs text-[#A66A3F] font-medium">{errors.city}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#263D2B] mb-1.5">State *</label>
                <select
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F5E3D8] text-[#263D2B] border border-[#263D2B]/25 focus:outline-none focus:border-[#A66A3F]"
                >
                  <option value="">Select State</option>
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                {errors.stateName && (
                  <p className="mt-1 text-xs text-[#A66A3F] font-medium">{errors.stateName}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#263D2B] mb-1.5">
                  PIN Code (6 digits) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                  placeholder="190001"
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg bg-[#F5E3D8] text-[#263D2B] border border-[#263D2B]/25 focus:outline-none focus:border-[#A66A3F]"
                />
                {errors.pinCode && <p className="mt-1 text-xs text-[#A66A3F] font-medium">{errors.pinCode}</p>}
              </div>
            </div>

            {/* Payment Method Selection (Prepaid vs Cash on Delivery with ₹100 COD Delivery Charge) */}
            <div className="pt-2 border-t border-[#263D2B]/15 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-lg text-[#263D2B]">Payment Method</h3>
                <span className="text-xs text-[#263D2B]/75">Confirmed on WhatsApp</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Payment method">
                <button
                  type="button"
                  role="radio"
                  aria-checked={paymentMethod === 'prepaid'}
                  onClick={() => setPaymentMethod('prepaid')}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    paymentMethod === 'prepaid'
                      ? 'bg-[#263D2B] text-[#F5E3D8] border-[#263D2B] shadow-xs'
                      : 'bg-[#F5E3D8] text-[#263D2B] border-[#263D2B]/25 hover:border-[#A66A3F]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">Online / Prepaid</span>
                    <span
                      className={`text-xs font-medium ${
                        paymentMethod === 'prepaid' ? 'text-[#F5E3D8]/90' : 'text-[#A66A3F]'
                      }`}
                    >
                      No COD Fee
                    </span>
                  </div>
                  <p
                    className={`mt-1 text-xs leading-relaxed ${
                      paymentMethod === 'prepaid' ? 'text-[#F5E3D8]/80' : 'text-[#263D2B]/75'
                    }`}
                  >
                    Pay via UPI or Bank Transfer once your order is confirmed on WhatsApp.
                  </p>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={paymentMethod === 'cod'}
                  onClick={() => setPaymentMethod('cod')}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    paymentMethod === 'cod'
                      ? 'bg-[#263D2B] text-[#F5E3D8] border-[#263D2B] shadow-xs'
                      : 'bg-[#F5E3D8] text-[#263D2B] border-[#263D2B]/25 hover:border-[#A66A3F]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">Cash on Delivery</span>
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        paymentMethod === 'cod' ? 'text-[#F5E3D8]' : 'text-[#A66A3F]'
                      }`}
                    >
                      +{formatINR(COD_DELIVERY_CHARGE_INR)}
                    </span>
                  </div>
                  <p
                    className={`mt-1 text-xs leading-relaxed ${
                      paymentMethod === 'cod' ? 'text-[#F5E3D8]/80' : 'text-[#263D2B]/75'
                    }`}
                  >
                    Pay in cash upon delivery. Includes ₹100 COD delivery handling charge.
                  </p>
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-5 rounded-lg bg-[#A66A3F] hover:bg-[#8C5630] text-[#F5E3D8] text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{submitting ? 'Validating Live Prices & Preparing...' : 'Confirm & Prepare WhatsApp Order'}</span>
              </button>
              <p className="mt-2 text-xs text-[#263D2B]/75 text-center">
                Prices and delivery charges are verified against live store records before generating your WhatsApp order message.
              </p>
            </div>
          </form>

          {/* Order Summary Sidebar — Forest Green (#263D2B) Surface */}
          <aside className="lg:col-span-5 bg-[#263D2B] text-[#F5E3D8] border border-[#263D2B]/20 rounded-xl p-5 sm:p-6 space-y-5">
            <h2 className="font-serif text-xl text-[#F5E3D8]">Order Summary</h2>

            <div className="divide-y divide-[#F5E3D8]/15">
              {resolvedCheckoutItems.map((item) => (
                <div key={item.key} className="py-3 first:pt-0 flex justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-[#F5E3D8] leading-snug">{item.productName}</p>
                    <p className="text-xs text-[#F5E3D8]/70 mt-0.5">
                      {item.weight} · Qty {item.quantity} · <span className="font-mono">{item.sku}</span>
                      {item.variantSku ? ` (${item.variantSku})` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="font-semibold text-[#F5E3D8]">
                      {item.unitPrice !== null
                        ? formatINR(item.unitPrice * item.quantity)
                        : 'On request'}
                    </p>
                    {item.unitPrice !== null && (
                      <p className="text-[11px] text-[#F5E3D8]/70">{formatINR(item.unitPrice)} / unit</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Coupon Code */}
            <form onSubmit={handleApplyCoupon} className="pt-3 border-t border-[#F5E3D8]/15 space-y-2">
              <label className="text-xs font-medium text-[#F5E3D8]/85 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#A66A3F]" />
                <span>Have a Spin &amp; Win Coupon?</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Enter code"
                  className="flex-1 px-3 py-2 text-xs font-mono uppercase rounded-lg bg-[#F5E3D8] text-[#263D2B] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={validatingCoupon}
                  className="px-4 py-2 rounded-lg bg-[#A66A3F] hover:bg-[#8C5630] text-[#F5E3D8] text-xs font-semibold transition-colors"
                >
                  {validatingCoupon ? '...' : 'Apply'}
                </button>
              </div>
              {couponError && <p className="text-xs text-[#F5E3D8] bg-[#A66A3F]/30 px-2.5 py-1 rounded">{couponError}</p>}
              {appliedCoupon && (
                <div className="flex items-center justify-between text-xs text-[#F5E3D8] bg-[#1D3021] px-3 py-1.5 rounded-lg">
                  <span>
                    <strong className="font-mono">{appliedCoupon.code}</strong> ({appliedCoupon.discountPercent}% off)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponInput('');
                    }}
                    aria-label="Remove coupon"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </form>

            <div className="space-y-2 text-sm border-t border-[#F5E3D8]/15 pt-4">
              <div className="flex justify-between text-[#F5E3D8]/80">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium text-[#F5E3D8]">
                  {subtotal > 0 ? formatINR(subtotal) : 'On confirmation'}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#F5E3D8]">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatINR(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#F5E3D8]/85">
                <span>
                  {paymentMethod === 'cod' ? 'COD Delivery Charge' : 'Payment Mode'}
                </span>
                <span className="tabular-nums font-medium text-[#F5E3D8]">
                  {paymentMethod === 'cod' ? `+${formatINR(codFee)}` : 'Prepaid (₹0 COD Fee)'}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#F5E3D8] pt-2 border-t border-[#F5E3D8]/15">
                <span>Total Payable</span>
                <span className="tabular-nums">
                  {subtotal > 0 ? formatINR(total) : paymentMethod === 'cod' ? `${formatINR(codFee)} + Product Price` : 'Confirmed on WhatsApp'}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
};
