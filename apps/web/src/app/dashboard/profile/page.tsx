'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { api, type AuthUser, type Astronaut, type PatchAstronautInput, type PublicProfile } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { UserIcon, RocketLaunchIcon, PaintBrushIcon, Cog6ToothIcon, LinkIcon, CheckIcon, CameraIcon, FireIcon, GlobeAltIcon, Bars3Icon, XMarkIcon } from '@heroicons/react/24/outline';
import { useToast } from '@/components/ui/Toast';
import { cn, getInitials, getColorFromString } from '@/lib/utils';

const CHARACTER_MODELS = [
  { id: 'default', name: 'Explorer', preview: '🧑‍🚀' },
  { id: 'commander', name: 'Commander', preview: '👨‍🚀' },
  { id: 'pilot', name: 'Pilot', preview: '👩‍🚀' },
  { id: 'scientist', name: 'Scientist', preview: '🧑‍🔬' },
  { id: 'engineer', name: 'Engineer', preview: '👨‍🔧' },
  { id: 'navigator', name: 'Navigator', preview: '👩‍✈️' },
];

const OUTFITS = [
  { id: 'standard', name: 'Standard Suit', preview: '👕' },
  { id: 'flight', name: 'Flight Suit', preview: '🧥' },
  { id: 'evo', name: 'EVO Suit', preview: '🦸' },
  { id: 'casual', name: 'Casual Wear', preview: '👔' },
];

const COLOR_SCHEMES = [
  { id: 'cosmic', name: 'Cosmic Blue', preview: '#1e3a8a' },
  { id: 'nebula', name: 'Nebula Purple', preview: '#6d28d9' },
  { id: 'solar', name: 'Solar Orange', preview: '#ea580c' },
  { id: 'aurora', name: 'Aurora Green', preview: '#166534' },
  { id: 'mars', name: 'Mars Red', preview: '#991b1b' },
  { id: 'void', name: 'Void Black', preview: '#111827' },
];

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { addToast } = useToast();
  const [astronaut, setAstronaut] = useState<Astronaut | null>(null);
  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'astronaut' | 'settings'>('profile');
  const [editModal, setEditModal] = useState<{ open: boolean; field: keyof PatchAstronautInput }>({ open: false, field: 'characterModel' });
  const [editValue, setEditValue] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [astronautData, profileData] = await Promise.all([
        api.astronaut.getMine().catch(() => null),
        api.user.getPublicProfile(user!.id).catch(() => null),
      ]);
      setAstronaut(astronautData);
      setPublicProfile(profileData);
    } catch (err) {
      console.error('Failed to load profile data:', err);
      addToast({ type: 'error', title: 'Failed to load', message: 'Could not load profile data.' });
    } finally {
      setLoading(false);
    }
  };

  const handleAstronautUpdate = async (field: keyof PatchAstronautInput, value: string | null) => {
    if (!astronaut) return;
    setSaving(true);
    try {
      const updated = await api.astronaut.patch({ [field]: value });
      setAstronaut(updated);
      addToast({ type: 'success', title: 'Updated!', message: `Your ${field} has been changed.` });
      setEditModal({ open: false, field: 'characterModel' });
    } catch (err) {
      addToast({ type: 'error', title: 'Failed to update', message: 'Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (field: keyof PatchAstronautInput) => {
    const currentValue = astronaut?.[field];
    // Only set string values, skip animationPreferences which is Record<string, unknown>
    if (typeof currentValue === 'string') {
      setEditValue(currentValue);
      setEditModal({ open: true, field });
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <Card className="h-48" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="h-64" />
          <Card className="lg:col-span-2 h-64" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-space-900 dark:text-white">Profile</h1>
          <p className="text-space-500 dark:text-space-400">Manage your astronaut and public profile</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="info">Public: @{user?.username}</Badge>
        </div>
      </div>

      <div className="flex gap-2 border-b border-space-200 dark:border-space-700 mb-6">
        {(['profile', 'astronaut', 'settings'] as const).map((tab) => (
          <Button
            key={tab}
            variant={activeTab === tab ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </Button>
        ))}
      </div>

      {activeTab === 'profile' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardContent className="p-6 text-center space-y-4">
              <Avatar
                src={null}
                fallback={user?.displayName}
                size="2xl"
                className={cn('mx-auto', getColorFromString(user?.username || ''))}
              />
              <div>
                <h3 className="text-xl font-bold text-space-900 dark:text-white">{user?.displayName}</h3>
                <p className="text-space-500 dark:text-space-400">@{user?.username}</p>
              </div>
              <div className="pt-4 border-t border-space-200 dark:border-space-700 space-y-2 text-sm">
                <p className="text-space-500 dark:text-space-400">Member since</p>
                <p className="font-medium text-space-900 dark:text-white">
                  {user?.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Unknown'}
                </p>
              </div>
              <div className="pt-4 border-t border-space-200 dark:border-space-700 space-y-2 text-sm">
                <p className="text-space-500 dark:text-space-400">Timezone</p>
                <p className="font-medium text-space-900 dark:text-white">{user?.timezone}</p>
              </div>
              <div className="pt-4 border-t border-space-200 dark:border-space-700 space-y-2 text-sm">
                <p className="text-space-500 dark:text-space-400">Focus Defaults</p>
                <p className="font-medium text-space-900 dark:text-white">
                  {user?.focusDefaults.focusMinutes}min focus / {user?.focusDefaults.breakMinutes}min break
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2 space-y-6">
            <CardHeader>
              <CardTitle className="text-lg">Public Profile Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="p-6 rounded-xl bg-space-50 dark:bg-space-800/50 border border-space-200 dark:border-space-700">
                <div className="flex items-center gap-4">
                  <Avatar
                    src={null}
                    fallback={user?.displayName}
                    size="xl"
                    className={getColorFromString(user?.username || '')}
                  />
                  <div>
                    <h4 className="font-bold text-space-900 dark:text-white">{user?.displayName}</h4>
                    <p className="text-space-500 dark:text-space-400">@{user?.username}</p>
                  </div>
                </div>
                {astronaut && (
                  <div className="mt-4 flex items-center gap-4">
                    <div className="h-16 w-16 rounded-xl bg-space-100 dark:bg-space-800 flex items-center justify-center text-3xl">
                      {CHARACTER_MODELS.find(c => c.id === astronaut.characterModel)?.preview || '🧑‍🚀'}
                    </div>
                    <div>
                      <p className="text-sm text-space-500 dark:text-space-400">Astronaut</p>
                      <p className="font-medium text-space-900 dark:text-white">
                        {CHARACTER_MODELS.find(c => c.id === astronaut.characterModel)?.name || astronaut.characterModel}
                      </p>
                      {astronaut.outfit && (
                        <p className="text-sm text-space-500 dark:text-space-400">
                          Outfit: {OUTFITS.find(o => o.id === astronaut.outfit)?.name || astronaut.outfit}
                        </p>
                      )}
                    </div>
                  </div>
                )}
                <div className="mt-4 pt-4 border-t border-space-200 dark:border-space-700 flex items-center gap-2 text-sm text-space-500 dark:text-space-400">
                  <LinkIcon className="h-4 w-4" />
                  <span>/u/{user?.username}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'astronaut' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="text-lg">Your Astronaut</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center">
                <div className="h-32 w-32 rounded-2xl bg-gradient-to-br from-space-800 to-space-900 flex items-center justify-center mx-auto mb-4 text-6xl">
                  {CHARACTER_MODELS.find(c => c.id === astronaut?.characterModel)?.preview || '🧑‍🚀'}
                </div>
                <h4 className="font-bold text-space-900 dark:text-white">
                  {CHARACTER_MODELS.find(c => c.id === astronaut?.characterModel)?.name || 'Explorer'}
                </h4>
                {astronaut?.outfit && (
                  <p className="text-sm text-space-500 dark:text-space-400">
                    {OUTFITS.find(o => o.id === astronaut?.outfit)?.name || astronaut.outfit}
                  </p>
                )}
              </div>

              <AstronautCustomizer
                field="characterModel"
                label="Character"
                value={astronaut?.characterModel || 'default'}
                options={CHARACTER_MODELS}
                onChange={() => openEditModal('characterModel')}
              />

              <AstronautCustomizer
                field="outfit"
                label="Outfit"
                value={astronaut?.outfit || 'standard'}
                options={OUTFITS}
                onChange={() => openEditModal('outfit')}
              />

              <AstronautCustomizer
                field="colorScheme"
                label="Color Scheme"
                value={astronaut?.colorScheme || 'cosmic'}
                options={COLOR_SCHEMES}
                isColor={true}
                onChange={() => openEditModal('colorScheme')}
              />
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg">Customization Options</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <CustomizationSection
                  title="Character Model"
                  description="Choose your astronaut's base appearance"
                  items={CHARACTER_MODELS}
                  selected={astronaut?.characterModel || 'default'}
                  renderItem={(item) => item.preview}
                  onSelect={(id) => handleAstronautUpdate('characterModel', id)}
                />

                <CustomizationSection
                  title="Outfit"
                  description="Dress your astronaut for the mission"
                  items={OUTFITS}
                  selected={astronaut?.outfit || 'standard'}
                  renderItem={(item) => item.preview}
                  onSelect={(id) => handleAstronautUpdate('outfit', id)}
                />

                <CustomizationSection
                  title="Color Scheme"
                  description="Pick your signature color palette"
                  items={COLOR_SCHEMES}
                  selected={astronaut?.colorScheme || 'cosmic'}
                  renderItem={(item) => (
                    <div className="h-10 w-10 rounded-lg" style={{ backgroundColor: item.preview }} />
                  )}
                  isColor={true}
                  onSelect={(id) => handleAstronautUpdate('colorScheme', id)}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="text-lg">Account</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 rounded-lg bg-space-50 dark:bg-space-800/50 border border-space-200 dark:border-space-700">
                <p className="font-medium text-space-900 dark:text-white">{user?.displayName}</p>
                <p className="text-sm text-space-500 dark:text-space-400">@{user?.username}</p>
                <p className="text-sm text-space-500 dark:text-space-400">{user?.email}</p>
              </div>
              <Button variant="outline" className="w-full">
                <a href="/dashboard/profile?edit=true">Edit Profile</a>
              </Button>
              <Button variant="outline" className="w-full">
                <a href="/dashboard/profile?security=true">Security Settings</a>
              </Button>
              <Button variant="danger" className="w-full">
                <a href="/api/auth/logout">Sign Out Everywhere</a>
              </Button>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Preferences</CardTitle>
              </CardHeader>
              <CardContent>
                <PreferencesForm user={user!} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Danger Zone</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="p-4 rounded-lg border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20">
                  <p className="text-red-700 dark:text-red-300">
                    Irreversible actions. Please be careful.
                  </p>
                  <div className="mt-4 flex gap-2">
                    <Button variant="danger">
                      <a href="/api/auth/revoke-all" onClick={(e) => {
                        e.preventDefault();
                        if (confirm('Revoke all refresh tokens? This will sign you out everywhere.')) {
                          fetch('/api/auth/revoke-all', { method: 'POST', credentials: 'include' });
                        }
                      }}>
                        Revoke All Sessions
                      </a>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Card>
        </div>
      )}
    </div>
  );
}

function AstronautCustomizer({
  field,
  label,
  value,
  options,
  onChange,
  isColor = false,
}: {
  field: string;
  label: string;
  value: string;
  options: Array<{ id: string; name: string; preview: string }>;
  onChange: () => void;
  isColor?: boolean;
}) {
  const selected = options.find(o => o.id === value) || options[0];
  if (!selected) return null;

  return (
    <button
      onClick={onChange}
      className="w-full text-left p-4 rounded-lg border border-space-200 hover:border-accent-300 hover:bg-accent-50 transition-all dark:border-space-700 dark:hover:border-accent-700 dark:hover:bg-accent-900/20"
    >
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-space-100 dark:bg-space-800 flex items-center justify-center">
          {isColor ? (
            <div className="h-6 w-6 rounded" style={{ backgroundColor: selected.preview }} />
          ) : (
            <span className="text-xl">{selected.preview}</span>
          )}
        </div>
        <div className="flex-1">
          <p className="text-sm text-space-500 dark:text-space-400">{label}</p>
          <p className="font-medium text-space-900 dark:text-white">{selected.name}</p>
        </div>
        <svg className="h-5 w-5 text-space-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
        </svg>
      </div>
    </button>
  );
}

function CustomizationSection<T extends { id: string; name: string; preview: string }>({
  title,
  description,
  items,
  selected,
  renderItem,
  onSelect,
  isColor = false,
}: {
  title: string;
  description: string;
  items: T[];
  selected: string;
  renderItem: (item: T) => React.ReactNode;
  onSelect: (id: string) => void;
  isColor?: boolean;
}) {
  return (
    <div>
      <div className="mb-4">
        <h4 className="font-medium text-space-900 dark:text-white">{title}</h4>
        <p className="text-sm text-space-500 dark:text-space-400">{description}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {items.map((item) => (
          <button
            key={item.id}
            onClick={() => onSelect(item.id)}
            className={cn(
              'p-4 rounded-xl border-2 transition-all text-center',
              selected === item.id
                ? 'border-accent-500 bg-accent-50 dark:bg-accent-900/30 shadow-glow'
                : 'border-space-200 hover:border-accent-300 hover:bg-space-50 dark:border-space-700 dark:hover:bg-space-800'
            )}
          >
            <div className="text-3xl mb-2">{renderItem(item)}</div>
            <p className="text-sm font-medium text-space-900 dark:text-white">{item.name}</p>
            {selected === item.id && (
              <CheckIcon className="h-5 w-5 text-accent-500 mx-auto mt-2" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

function PreferencesForm({ user }: { user: AuthUser }) {
  const [formData, setFormData] = useState({
    displayName: user.displayName,
    timezone: user.timezone,
    focusMinutes: user.focusDefaults.focusMinutes,
    breakMinutes: user.focusDefaults.breakMinutes,
  });
  const [saving, setSaving] = useState(false);
  const { addToast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.user.patchPreferences({
        displayName: formData.displayName,
        timezone: formData.timezone,
        focusMinutes: formData.focusMinutes,
        breakMinutes: formData.breakMinutes,
      });
      addToast({ type: 'success', title: 'Preferences saved!' });
    } catch (err) {
      addToast({ type: 'error', title: 'Failed to save', message: 'Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        label="Display Name"
        value={formData.displayName}
        onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
      />
      <Input
        label="Timezone"
        value={formData.timezone}
        onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Input
          label="Focus Minutes"
          type="number"
          min="5"
          max="120"
          value={formData.focusMinutes}
          onChange={(e) => setFormData({ ...formData, focusMinutes: parseInt(e.target.value) || 25 })}
        />
        <Input
          label="Break Minutes"
          type="number"
          min="0"
          max="60"
          value={formData.breakMinutes}
          onChange={(e) => setFormData({ ...formData, breakMinutes: parseInt(e.target.value) || 5 })}
        />
      </div>
      <Button type="submit" loading={saving}>
        Save Preferences
      </Button>
    </form>
  );
}

