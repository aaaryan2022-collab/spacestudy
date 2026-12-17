'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { api, type Spaceship, type PatchCustomizationInput, type Unlock, EnvironmentTheme } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { RocketLaunchIcon, PaintBrushIcon, CubeIcon, SparklesIcon, LockClosedIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';

const THEMES: { id: EnvironmentTheme; name: string; description: string; preview: string }[] = [
  {
    id: 'starter',
    name: 'Starter Pod',
    description: 'Your first vessel — compact and cozy',
    preview: '🛰️',
  },
  {
    id: 'commander',
    name: 'Commander Bridge',
    description: 'Spacious command center with panoramic views',
    preview: '🚀',
  },
  {
    id: 'explorer',
    name: 'Explorer Class',
    description: 'Built for long journeys into deep focus',
    preview: '🛸',
  },
];

const CUSTOMIZATION_OPTIONS = {
  starter: [
    { key: 'wallColor', label: 'Wall Color', type: 'color' as const, options: ['#1a1a2e', '#16213e', '#0f3460', '#e94560'] },
    { key: 'floorType', label: 'Floor', type: 'select' as const, options: ['metal', 'carpet', 'wood'] },
    { key: 'deskStyle', label: 'Desk', type: 'select' as const, options: ['basic', 'ergonomic', 'standing'] },
  ],
  commander: [
    { key: 'wallColor', label: 'Wall Color', type: 'color' as const, options: ['#0d1b2a', '#1b263b', '#415a77', '#778da9'] },
    { key: 'floorType', label: 'Floor', type: 'select' as const, options: ['metal', 'carpet', 'wood', 'holographic'] },
    { key: 'deskStyle', label: 'Desk', type: 'select' as const, options: ['command', 'tactical', 'standing', 'floating'] },
    { key: 'chairType', label: 'Chair', type: 'select' as const, options: ['standard', 'captain', 'ergonomic', 'zero-g'] },
    { key: 'lighting', label: 'Lighting', type: 'select' as const, options: ['standard', 'ambient', 'tactical', 'circadian'] },
  ],
  explorer: [
    { key: 'wallColor', label: 'Wall Color', type: 'color' as const, options: ['#1b1b2f', '#16213e', '#0f3460', '#533483'] },
    { key: 'floorType', label: 'Floor', type: 'select' as const, options: ['metal', 'grated', 'holographic', 'organic'] },
    { key: 'deskStyle', label: 'Desk', type: 'select' as const, options: ['modular', 'holographic', 'floating', 'adaptive'] },
    { key: 'chairType', label: 'Chair', type: 'select' as const, options: ['zero-g', 'adaptive', 'suspended'] },
    { key: 'lighting', label: 'Lighting', type: 'select' as const, options: ['bioluminescent', 'starlight', 'nebula', 'adaptive'] },
    { key: 'windowView', label: 'Window View', type: 'select' as const, options: ['stars', 'nebula', 'planet', 'warp'] },
  ],
};

export default function SpaceshipPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [spaceship, setSpaceship] = useState<Spaceship | null>(null);
  const [unlocks, setUnlocks] = useState<Unlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'customize' | 'unlocks'>('customize');
  const [customizationModal, setCustomizationModal] = useState<{ open: boolean; key: string }>({ open: false, key: '' });
  const [customizationValue, setCustomizationValue] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [shipData, unlocksData] = await Promise.all([
        api.spaceship.getMine(),
        api.spaceship.getUnlocks(),
      ]);
      setSpaceship(shipData);
      setUnlocks(unlocksData.unlocks);
    } catch (err) {
      console.error('Failed to load spaceship data:', err);
      addToast({ type: 'error', title: 'Failed to load spaceship', message: 'Please try again later.' });
    } finally {
      setLoading(false);
    }
  };

  const handleCustomizationChange = async (key: string, value: string) => {
    if (!spaceship) return;

    setSaving(true);
    try {
      const currentCustomization = (spaceship.customization as Record<string, string>) || {};
      const updated = await api.spaceship.patchCustomization({
        customization: { ...currentCustomization, [key]: value },
        objectStates: spaceship.objectStates as Record<string, unknown> | undefined,
      });
      setSpaceship(updated);
      addToast({ type: 'success', title: 'Updated!', message: `${key} has been changed.` });
    } catch (err) {
      addToast({ type: 'error', title: 'Failed to update', message: 'Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const handleThemeChange = async (theme: EnvironmentTheme) => {
    if (!spaceship) return;

    setSaving(true);
    try {
      const currentCustomization = (spaceship.customization as Record<string, string>) || {};
      const updated = await api.spaceship.patchCustomization({
        customization: { ...currentCustomization, environmentTheme: theme },
        objectStates: spaceship.objectStates as Record<string, unknown> | undefined,
      });
      setSpaceship(updated);
      addToast({ type: 'success', title: 'Theme changed!', message: `Now using ${THEMES.find(t => t.id === theme)?.name}.` });
    } catch (err) {
      addToast({ type: 'error', title: 'Failed to change theme', message: 'Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const openCustomizationModal = (key: string) => {
    const currentValue = (spaceship?.customization as Record<string, string>)?.[key] || '';
    setCustomizationValue(currentValue);
    setCustomizationModal({ open: true, key });
  };

  const saveCustomization = async () => {
    if (!customizationModal.key) return;
    await handleCustomizationChange(customizationModal.key, customizationValue);
    setCustomizationModal({ open: false, key: '' });
  };

  const isUnlocked = (itemKey: string) => {
    return unlocks.some(u => u.itemKey === itemKey) || itemKey === 'starter';
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <Card className="h-64" />
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="h-48" />
          <Card className="h-48" />
          <Card className="h-48" />
        </div>
      </div>
    );
  }

  const spaceshipTheme = spaceship?.environmentTheme ?? 'starter';
  const theme = THEMES.find(t => t.id === spaceshipTheme)!;
  const availableOptions = CUSTOMIZATION_OPTIONS[spaceshipTheme];
  const currentCustomization = (spaceship?.customization as Record<string, string>) || {};

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-space-900 dark:text-white">Your Spaceship</h1>
          <p className="text-space-500 dark:text-space-400">Customize your personal focus vessel</p>
        </div>
        {spaceship && (
          <Badge variant="info" className="text-sm">
            {theme.name}
          </Badge>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Ship Preview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="aspect-video rounded-xl bg-gradient-to-br from-space-800 via-space-900 to-space-950 relative overflow-hidden">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <div className="text-8xl mb-4 animate-float">{theme.preview}</div>
                  <p className="text-xl font-medium text-white">{theme.name}</p>
                  <p className="text-space-400 mt-1">{theme.description}</p>
                </div>
              </div>

              <div className="absolute bottom-4 left-4 right-4 flex flex-wrap gap-2 justify-center">
                {THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    onClick={() => handleThemeChange(theme.id)}
                    disabled={saving || spaceship?.environmentTheme === theme.id}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 flex items-center gap-1',
                      spaceship?.environmentTheme === theme.id
                        ? 'bg-accent-500 text-white shadow-glow'
                        : 'bg-white/10 text-space-300 hover:bg-white/20 disabled:opacity-50'
                    )}
                  >
                    {theme.preview} {theme.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {availableOptions.map((option) => (
                <CustomizationControl
                  key={option.key}
                  option={option}
                  value={currentCustomization[option.key] || ''}
                  onChange={() => openCustomizationModal(option.key)}
                  disabled={saving}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Unlocks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {unlocks.length > 0 ? (
              unlocks.map((unlock) => (
                <div key={unlock.itemKey} className="flex items-center gap-3 p-3 rounded-lg bg-success-50 dark:bg-success-900/20">
                  <div className="h-10 w-10 rounded-lg bg-success-100 dark:bg-success-900/30 flex items-center justify-center">
                    <SparklesIcon className="h-5 w-5 text-success-600 dark:text-success-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-space-900 dark:text-white">{unlock.itemKey}</p>
                    <p className="text-sm text-space-500 dark:text-space-400">Unlocked {new Date(unlock.unlockedAt).toLocaleDateString()}</p>
                  </div>
                  <CheckIcon className="h-5 w-5 text-success-500" />
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <LockClosedIcon className="h-12 w-12 text-space-300 dark:text-space-600 mx-auto mb-3" />
                <p className="text-space-500 dark:text-space-400">Complete focus sessions to unlock customizations</p>
                <p className="text-sm text-space-400 dark:text-space-500 mt-1">Your first unlocks appear here</p>
              </div>
            )}

            <div className="pt-4 border-t border-space-200 dark:border-space-700">
              <h4 className="font-medium text-space-900 dark:text-white mb-3">Available to Unlock</h4>
              <div className="space-y-2">
                {['holographic-floor', 'zero-g-chair', 'nebula-lighting', 'warp-window', 'captain-desk', 'adaptive-desk'].map((item) => (
                  <div
                    key={item}
                    className={cn(
                      'flex items-center gap-3 p-3 rounded-lg transition-colors',
                      isUnlocked(item)
                        ? 'bg-success-50 dark:bg-success-900/20'
                        : 'bg-space-50 dark:bg-space-800/50 opacity-60'
                    )}
                  >
                    <div className="h-8 w-8 rounded-lg bg-space-100 dark:bg-space-700 flex items-center justify-center flex-shrink-0">
                      <CubeIcon className="h-4 w-4 text-space-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-space-900 dark:text-white">{item.replace(/-/g, ' ')}</p>
                      <p className="text-xs text-space-500 dark:text-space-400">
                        {isUnlocked(item) ? 'Unlocked' : 'Complete more sessions to unlock'}
                      </p>
                    </div>
                    {isUnlocked(item) && <CheckIcon className="h-4 w-4 text-success-500" />}
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Modal
        isOpen={customizationModal.open}
        onClose={() => setCustomizationModal({ open: false, key: '' })}
        title={`Customize ${availableOptions.find(o => o.key === customizationModal.key)?.label}`}
        size="sm"
      >
        <div className="space-y-4">
          {availableOptions.find(o => o.key === customizationModal.key)?.type === 'color' ? (
            <div className="grid grid-cols-4 gap-2">
              {availableOptions.find(o => o.key === customizationModal.key)?.options.map((color) => (
                <button
                  key={color}
                  onClick={() => setCustomizationValue(color)}
                  className={cn(
                    'h-10 w-10 rounded-lg border-2 transition-all',
                    customizationValue === color
                      ? 'border-accent-500 scale-105 shadow-glow'
                      : 'border-transparent hover:border-space-300'
                  )}
                  style={{ backgroundColor: color }}
                  aria-label={color}
                  aria-pressed={customizationValue === color}
                />
              ))}
            </div>
          ) : (
            <select
              value={customizationValue}
              onChange={(e) => setCustomizationValue(e.target.value)}
              className="w-full rounded-lg border border-space-300 bg-white px-4 py-2.5 text-sm text-space-900 focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/20 dark:border-space-600 dark:bg-space-800 dark:text-space-100"
            >
              {availableOptions.find(o => o.key === customizationModal.key)?.options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt.charAt(0).toUpperCase() + opt.slice(1)}
                </option>
              ))}
            </select>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setCustomizationModal({ open: false, key: '' })}>
              Cancel
            </Button>
            <Button onClick={saveCustomization} loading={saving}>
              Save
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function CustomizationControl({
  option,
  value,
  onChange,
  disabled,
}: {
  option: { key: string; label: string; type: 'color' | 'select'; options: string[] };
  value: string;
  onChange: () => void;
  disabled: boolean;
}) {
  const displayValue = value || 'Not set';

  return (
    <button
      onClick={onChange}
      disabled={disabled}
      className="w-full text-left p-4 rounded-lg border border-space-200 hover:border-accent-300 hover:bg-accent-50 transition-all dark:border-space-700 dark:hover:border-accent-700 dark:hover:bg-accent-900/20 disabled:opacity-50"
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-space-500 dark:text-space-400">{option.label}</p>
          <p className="font-medium text-space-900 dark:text-white truncate max-w-[150px]">{displayValue}</p>
        </div>
        <ChevronRightIcon className="h-5 w-5 text-space-400" />
      </div>
    </button>
  );
}