import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { formatCurrency } from '../../lib/format';
import { ParkSmartLogo } from '../ui/ParkSmartLogo';

export type DemoPaymentMethod = 'simulated_upi' | 'simulated_card' | 'simulated_wallet';

interface DemoPaymentGatewayProps {
  locationName: string;
  slotNumber: string;
  dateLabel: string;
  windowLabel: string;
  billableHours: number;
  amount: number;
  initialMethod?: DemoPaymentMethod;
  onBack: () => void;
  /** Called only when user chooses Simulate Success. Should commit booking & return error if any. */
  onApprovePayment: (method: DemoPaymentMethod) => Promise<{ error: string | null }>;
}

const DEMO_WALLET_BALANCE = 2500;

export const DemoPaymentGateway: React.FC<DemoPaymentGatewayProps> = ({
  locationName,
  slotNumber,
  dateLabel,
  windowLabel,
  billableHours,
  amount,
  initialMethod = 'simulated_upi',
  onBack,
  onApprovePayment,
}) => {
  const [method, setMethod] = useState<DemoPaymentMethod>(initialMethod);
  const [upiId, setUpiId] = useState('demo.driver@okaxis');
  const [processing, setProcessing] = useState(false);
  const [gatewayError, setGatewayError] = useState<string | null>(null);

  const handlePaySuccess = async () => {
    setGatewayError(null);
    setProcessing(true);
    // Brief simulated gateway handshake delay so the checkout step feels authentic
    await new Promise((r) => window.setTimeout(r, 950));
    const res = await onApprovePayment(method);
    setProcessing(false);
    if (res.error) {
      setGatewayError(res.error);
    }
  };

  const handleSimulateFailure = async () => {
    setGatewayError(null);
    setProcessing(true);
    await new Promise((r) => window.setTimeout(r, 650));
    setProcessing(false);
    setGatewayError(
      'Simulated payment declined by test bank (DEMO-DECLINE-01). No booking was created and no amount was charged.'
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Honest Demo Banner */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2 text-[11px] font-medium text-amber-900">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-amber-700" />
          <strong>DEMO PAYMENT GATEWAY</strong> — Simulated checkout. No real money is charged.
        </span>
        <span className="hidden rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 sm:inline">
          Sandbox Mode
        </span>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
        {/* Merchant + Order Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-[#F7F7F8] p-4">
          <div className="space-y-1">
            <ParkSmartLogo size="sm" />
            <p className="text-xs font-medium text-[#171717]">
              {locationName} · <span className="font-semibold">Bay {slotNumber}</span>
            </p>
            <p className="text-[11px] text-[#737373]">
              {dateLabel} · {windowLabel} ({billableHours} hr billable)
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-[#737373]">Payable (Simulated)</p>
            <p className="text-2xl font-bold tracking-[-0.02em] text-[#171717]">
              {formatCurrency(amount, true)}
            </p>
          </div>
        </div>

        {/* Method Selection Tabs */}
        <div>
          <p className="mb-2 text-xs font-semibold text-[#171717]">
            Choose a simulated payment method
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'simulated_upi', label: 'UPI', icon: Smartphone },
                { id: 'simulated_card', label: 'Card', icon: CreditCard },
                { id: 'simulated_wallet', label: 'Wallet', icon: Wallet },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = method === id;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={processing}
                  onClick={() => {
                    setMethod(id);
                    setGatewayError(null);
                  }}
                  className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-all ${
                    active
                      ? 'border-[#171717] bg-[#171717] text-white shadow-xs'
                      : 'border-neutral-200 bg-white text-[#737373] hover:border-neutral-300 hover:text-[#171717]'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'text-[#FF7900]' : ''}`} />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Method-specific demo panel */}
        {method === 'simulated_upi' && (
          <div className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#171717]">Simulated UPI ID</span>
              <div className="flex gap-1.5 text-[10px] font-semibold text-[#737373]">
                {['GPay', 'PhonePe', 'Paytm'].map((app) => (
                  <span
                    key={app}
                    className="rounded-md border border-neutral-200 bg-[#F7F7F8] px-2 py-0.5"
                  >
                    {app}
                  </span>
                ))}
              </div>
            </div>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              disabled={processing}
              placeholder="name@okaxis"
              className="h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
            />
            <p className="text-[11px] text-[#737373]">
              Simulated UPI collect request — no real app prompt will be sent.
            </p>
          </div>
        )}

        {method === 'simulated_card' && (
          <div className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#171717]">Test Card (Read-only Demo)</span>
              <span className="rounded-md bg-neutral-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-neutral-600">
                VISA · TEST
              </span>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-[#F7F7F8] px-3 py-2.5 font-mono text-sm tracking-wider text-[#171717]">
              4242 •••• •••• 4242
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-neutral-200 bg-[#F7F7F8] px-3 py-2 font-mono text-[#737373]">
                EXP: 12 / 29
              </div>
              <div className="rounded-lg border border-neutral-200 bg-[#F7F7F8] px-3 py-2 font-mono text-[#737373]">
                CVV: •••
              </div>
            </div>
            <p className="text-[11px] text-[#737373]">
              Do <strong>not</strong> enter real card details. This sandbox uses a fake test card.
            </p>
          </div>
        )}

        {method === 'simulated_wallet' && (
          <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-4">
            <div>
              <p className="text-xs font-semibold text-[#171717]">ParkSmart Demo Wallet</p>
              <p className="mt-0.5 text-[11px] text-[#737373]">
                Virtual credit for testing reservations
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10.5px] text-[#737373]">Available balance</p>
              <p className="text-base font-bold text-[#16A34A]">
                {formatCurrency(DEMO_WALLET_BALANCE, true)}
              </p>
            </div>
          </div>
        )}

        {gatewayError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{gatewayError}</span>
          </div>
        )}

        <div className="flex items-center gap-2 text-[11px] text-[#737373]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
          <span>
            Once simulated payment succeeds, the bay is locked atomically in Supabase PostgreSQL.
          </span>
        </div>
      </div>

      {/* Checkout actions */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-neutral-200 bg-[#F7F7F8] px-5 py-4">
        <button
          type="button"
          disabled={processing}
          onClick={onBack}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 text-xs font-medium text-[#171717] hover:bg-neutral-50 disabled:opacity-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>

        <div className="flex flex-1 flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={processing}
            onClick={() => void handleSimulateFailure()}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-red-200 bg-white px-3.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
          >
            Simulate Decline
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={() => void handlePaySuccess()}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-5 text-sm font-semibold text-white transition-colors hover:bg-green-700 disabled:opacity-60"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Pay {formatCurrency(amount, true)} (Demo)
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
