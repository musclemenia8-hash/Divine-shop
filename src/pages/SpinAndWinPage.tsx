import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Gift } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface WheelReward {
  id: string;
  label: string;
  discountPercent: number;
  minOrderAmount: number;
}

interface SpinResult {
  won: boolean;
  segmentIndex: number;
  reward: WheelReward;
  coupon?: {
    code: string;
    discountPercent: number;
    minOrderAmount: number;
    expiresAt: string;
  };
  message?: string;
}

const SLICE_COLORS = ['#263D2B', '#F5E3D8', '#A66A3F', '#ECD4C5', '#1D3021', '#F5E3D8'];
const SLICE_TEXT = ['#F5E3D8', '#263D2B', '#F5E3D8', '#263D2B', '#F5E3D8', '#263D2B'];

export const SpinAndWinPage: React.FC = () => {
  const { spinWin, setAppliedCoupon, showToast } = useStore();
  const [rewards, setRewards] = useState<WheelReward[]>(
    spinWin.rewards.map(({ id, label, discountPercent, minOrderAmount }) => ({
      id,
      label,
      discountPercent,
      minOrderAmount,
    }))
  );
  const [enabled, setEnabled] = useState(spinWin.enabled);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<SpinResult | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    document.title = 'Spin & Win | DIVINE ORGANICS';
    window.scrollTo({ top: 0 });
    fetch('/api/spin/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { enabled?: boolean; rewards?: WheelReward[] } | null) => {
        if (data && Array.isArray(data.rewards) && data.rewards.length >= 2) {
          setRewards(data.rewards);
          setEnabled(data.enabled !== false);
        }
      })
      .catch(() => {});
  }, []);

  const sliceAngle = 360 / Math.max(2, rewards.length);

  const handleSpin = async () => {
    if (spinning || !enabled) return;
    setErrorMsg('');
    setResult(null);
    setSpinning(true);

    try {
      let sessionId = sessionStorage.getItem('divine_spin_sid');
      if (!sessionId) {
        sessionId = `sid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        sessionStorage.setItem('divine_spin_sid', sessionId);
      }

      const res = await fetch('/api/spin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      });

      const data = (await res.json()) as SpinResult & { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to spin right now. Please wait a moment.');
        setSpinning(false);
        return;
      }

      // Compute final angle so the winning slice lands cleanly under the top pointer (0 deg)
      const targetCenter = data.segmentIndex * sliceAngle + sliceAngle / 2;
      const desiredMod = (360 - targetCenter) % 360;
      const currentMod = rotation % 360;
      const delta = (desiredMod - currentMod + 360) % 360;
      const nextRotation = rotation + 360 * 5 + delta;
      setRotation(nextRotation);

      window.setTimeout(() => {
        setResult(data);
        setSpinning(false);
      }, 3600);
    } catch {
      setErrorMsg('Connection interrupted while validating reward.');
      setSpinning(false);
    }
  };

  const applyRewardToCart = () => {
    if (!result?.coupon) return;
    setAppliedCoupon({
      code: result.coupon.code,
      discountPercent: result.coupon.discountPercent,
      minOrderAmount: result.coupon.minOrderAmount,
      expiresAt: result.coupon.expiresAt,
    });
    showToast(`Coupon ${result.coupon.code} applied to your shopping bag`);
  };

  const copyCode = async () => {
    if (!result?.coupon) return;
    try {
      await navigator.clipboard.writeText(result.coupon.code);
      setCopied(true);
      showToast('Coupon code copied');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <main className="min-h-[72vh] bg-[#F5E3D8] py-10 sm:py-14">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-xl mx-auto mb-8">
          <p className="text-xs font-medium text-[#A66A3F] tracking-[0.08em]">
            DIVINE ORGANICS PRIVILEGE WHEEL
          </p>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-medium text-[#263D2B]">
            {spinWin.heading}
          </h1>
          <p className="mt-2.5 text-sm text-[#263D2B]/75 leading-relaxed">{spinWin.subheading}</p>
        </div>

        {!enabled ? (
          <div className="max-w-lg mx-auto bg-[#263D2B] text-[#F5E3D8] border border-[#263D2B]/25 rounded-xl p-8 text-center">
            <p className="font-serif text-xl text-[#F5E3D8]">Spin &amp; Win is Currently Paused</p>
            <p className="mt-2 text-sm text-[#F5E3D8]/75">
              Check back soon for seasonal courtesy privileges from Divine Organics.
            </p>
            <Link
              to="/products"
              className="inline-block mt-5 px-5 py-2.5 rounded-lg bg-[#A66A3F] text-[#F5E3D8] text-sm font-medium hover:bg-[#8C5630]"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="bg-[#263D2B] text-[#F5E3D8] border border-[#263D2B]/25 rounded-2xl p-6 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center shadow-md">
            {/* Refined Botanical Wheel */}
            <div className="md:col-span-6 flex flex-col items-center">
              <div className="relative w-[270px] h-[270px] sm:w-[310px] sm:h-[310px]">
                {/* Top Pointer */}
                <div
                  className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[11px] border-l-transparent border-r-[11px] border-r-transparent border-t-[20px] border-t-[#A66A3F]"
                  aria-hidden="true"
                />

                <div
                  className="w-full h-full rounded-full border-4 border-[#A66A3F] shadow-md overflow-hidden"
                  style={{
                    transform: `rotate(${rotation}deg)`,
                    transition: spinning ? 'transform 3.5s cubic-bezier(0.15, 0.85, 0.2, 1)' : 'none',
                  }}
                >
                  <svg viewBox="0 0 200 200" className="w-full h-full">
                    {rewards.map((reward, idx) => {
                      const startDeg = idx * sliceAngle - 90;
                      const endDeg = startDeg + sliceAngle;
                      const startRad = (startDeg * Math.PI) / 180;
                      const endRad = (endDeg * Math.PI) / 180;
                      const x1 = 100 + 100 * Math.cos(startRad);
                      const y1 = 100 + 100 * Math.sin(startRad);
                      const x2 = 100 + 100 * Math.cos(endRad);
                      const y2 = 100 + 100 * Math.sin(endRad);
                      const largeArc = sliceAngle > 180 ? 1 : 0;
                      const midDeg = startDeg + sliceAngle / 2;
                      const midRad = (midDeg * Math.PI) / 180;
                      const tx = 100 + 62 * Math.cos(midRad);
                      const ty = 100 + 62 * Math.sin(midRad);

                      return (
                        <g key={reward.id}>
                          <path
                            d={`M 100 100 L ${x1} ${y1} A 100 100 0 ${largeArc} 1 ${x2} ${y2} Z`}
                            fill={SLICE_COLORS[idx % SLICE_COLORS.length]}
                            stroke="#A66A3F"
                            strokeWidth="0.8"
                          />
                          <text
                            x={tx}
                            y={ty}
                            fill={SLICE_TEXT[idx % SLICE_TEXT.length]}
                            fontSize="9.5"
                            fontWeight="600"
                            textAnchor="middle"
                            dominantBaseline="middle"
                            transform={`rotate(${midDeg + 90}, ${tx}, ${ty})`}
                          >
                            {reward.label}
                          </text>
                        </g>
                      );
                    })}
                    <circle cx="100" cy="100" r="19" fill="#F5E3D8" stroke="#A66A3F" strokeWidth="2" />
                    <text
                      x="100"
                      y="101"
                      fill="#263D2B"
                      fontSize="7"
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="middle"
                    >
                      DO
                    </text>
                  </svg>
                </div>
              </div>
            </div>

            {/* Right Controls & Verified Result */}
            <div className="md:col-span-6 space-y-5">
              <div>
                <h2 className="font-serif text-2xl text-[#F5E3D8]">Test Your Fortune</h2>
                <p className="mt-1.5 text-sm text-[#F5E3D8]/80 leading-relaxed">
                  Every spin is drawn and signed on our backend server. Validated coupons apply cleanly during Cart or WhatsApp Checkout.
                </p>
              </div>

              <button
                type="button"
                disabled={spinning}
                onClick={handleSpin}
                className="w-full sm:w-auto px-7 py-3 rounded-lg bg-[#A66A3F] text-[#F5E3D8] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#8C5630] disabled:opacity-50 transition-colors"
              >
                <Gift className="w-4 h-4" />
                <span>{spinning ? 'Drawing Verified Reward...' : 'Spin the Wheel'}</span>
              </button>

              {errorMsg && <p className="text-xs text-[#F5E3D8] bg-[#A66A3F]/35 px-3 py-2 rounded-lg">{errorMsg}</p>}

              {result && (
                <div className="p-4 rounded-xl bg-[#1D3021] border border-[#F5E3D8]/20 space-y-3">
                  {result.won && result.coupon ? (
                    <>
                      <p className="font-serif text-lg text-[#F5E3D8]">
                        You unlocked {result.reward.label}
                      </p>
                      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#F5E3D8] border border-[#A66A3F]/40">
                        <span className="font-mono text-sm font-semibold text-[#263D2B]">
                          {result.coupon.code}
                        </span>
                        <button
                          type="button"
                          onClick={copyCode}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#A66A3F] hover:text-[#8C5630]"
                        >
                          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copied ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <p className="text-xs text-[#F5E3D8]/75">
                        Valid until {new Date(result.coupon.expiresAt).toLocaleDateString('en-IN')}
                        {result.coupon.minOrderAmount > 0
                          ? ` · Min. order ₹${result.coupon.minOrderAmount}`
                          : ''}
                        {' · Single use'}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={applyRewardToCart}
                          className="px-4 py-2 rounded-lg bg-[#A66A3F] text-[#F5E3D8] text-xs font-medium hover:bg-[#8C5630]"
                        >
                          Apply to Cart
                        </button>
                        <Link
                          to="/products"
                          className="px-4 py-2 rounded-lg border border-[#F5E3D8]/35 text-[#F5E3D8] text-xs font-medium hover:bg-[#263D2B]"
                        >
                          Shop Now
                        </Link>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="font-serif text-lg text-[#F5E3D8]">{result.reward.label}</p>
                      <p className="text-xs text-[#F5E3D8]/75">
                        {result.message || 'No prize this time. Thank you for exploring Divine Organics.'}
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
