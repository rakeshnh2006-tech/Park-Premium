import React, { useEffect, useState } from 'react';
import { Car, Save, Shield, User as UserIcon } from 'lucide-react';
import { useToast } from '../components/ui/ToastProvider';
import { useAuth } from '../context/AuthContext';
import { VEHICLE_TYPE_LABELS } from '../lib/format';
import type { VehicleType } from '../types/parking';

interface ProfilePageProps {
  onOpenAuth: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ onOpenAuth }) => {
  const { user, profile, updateProfile } = useAuth();
  const { toast } = useToast();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [vehicleType, setVehicleType] = useState<VehicleType>(
    profile?.default_vehicle_type ?? 'car'
  );
  const [plate, setPlate] = useState(profile?.default_vehicle_plate ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? '');
    setPhone(profile.phone ?? '');
    setVehicleType(profile.default_vehicle_type ?? 'car');
    setPlate(profile.default_vehicle_plate ?? '');
  }, [profile]);

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <UserIcon className="mx-auto h-10 w-10 text-neutral-300" />
        <h1 className="mt-4 text-xl font-bold text-[#171717]">Sign in to manage your account</h1>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-5 inline-flex h-10 items-center rounded-xl bg-[#171717] px-6 text-sm font-semibold text-white"
        >
          Sign in
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await updateProfile({
      full_name: fullName.trim(),
      phone: phone.trim() || undefined,
      default_vehicle_type: vehicleType,
      default_vehicle_plate: plate.trim().toUpperCase() || undefined,
    });
    setSaving(false);
    if (res.error) {
      toast('Failed to save profile', { description: res.error, type: 'error' });
    } else {
      toast('Profile updated', { type: 'success' });
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#171717]">
        Account & Vehicle
      </h1>
      <p className="mt-1 text-sm text-[#737373]">
        Save your default vehicle to speed up parking bay reservations.
      </p>

      <form
        onSubmit={handleSave}
        className="mt-6 space-y-5 rounded-2xl border border-neutral-200 bg-white p-6"
      >
        <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
          <div>
            <p className="text-sm font-semibold text-[#171717]">{user.email || user.phone}</p>
            <p className="text-xs text-[#737373]">Authenticated account</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium uppercase tracking-wide text-[#171717]">
            <Shield className="h-3.5 w-3.5 text-[#FF7900]" />
            {profile?.role ?? 'driver'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#171717]">Full name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#171717]">Phone number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98450 12345"
              className="h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
            />
          </div>
        </div>

        <div className="border-t border-neutral-100 pt-4">
          <p className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-[#171717]">
            <Car className="h-4 w-4 text-[#737373]" />
            Default vehicle
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#171717]">Vehicle type</label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                className="h-10 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
              >
                {Object.entries(VEHICLE_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#171717]">License plate</label>
              <input
                type="text"
                value={plate}
                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                placeholder="KA01MJ4820"
                className="h-10 w-full rounded-lg border border-neutral-200 px-3 font-mono text-sm uppercase text-[#171717] focus:border-[#171717] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#171717] px-5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
};
