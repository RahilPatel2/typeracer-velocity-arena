import React from 'react';
import { motion } from 'framer-motion';
import { Check, Wrench, Gauge, Shield, Wind, Volume2, Keyboard } from 'lucide-react';
import { CarSvg } from './CarSvg';
import { ACCENT_SWATCHES, CAR_SPECS, PAINT_SWATCHES } from '../data/cars';
import type { PlayerSettings } from '../types';

interface GaragePageProps {
  settings: PlayerSettings;
  onUpdateSettings: (partial: Partial<PlayerSettings>) => void;
}

export const GaragePage: React.FC<GaragePageProps> = ({ settings, onUpdateSettings }) => {
  const activeCar = CAR_SPECS.find((c) => c.id === settings.car.modelId) || CAR_SPECS[0];

  const selectModel = (modelId: typeof activeCar.id) => {
    const spec = CAR_SPECS.find((c) => c.id === modelId);
    if (!spec) return;
    onUpdateSettings({
      car: {
        modelId: spec.id,
        bodyColor: spec.defaultBody,
        accentColor: spec.defaultAccent,
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <Wrench className="h-6 w-6 text-[#00e5ff]" />
            Garage & Livery Studio
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Select from 8 custom top-down machines and paint your signature livery. Saved locally.
          </p>
        </div>
      </div>

      {/* Live Preview Bay */}
      <div className="panel relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div
          className="pointer-events-none absolute right-0 top-0 h-72 w-72 rounded-full blur-3xl opacity-20"
          style={{ backgroundColor: settings.car.bodyColor }}
        />

        <div className="relative grid gap-8 lg:grid-cols-12 items-center">
          {/* Showroom stage */}
          <div className="lg:col-span-7">
            <div className="relative flex h-56 sm:h-64 flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0a0c12]">
              <div className="road-dash-anim absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 opacity-35" />
              <div className="absolute left-4 top-4 text-[10px] font-mono-telemetry uppercase tracking-[0.2em] text-zinc-500">
                Bay 01 · Live Aero Preview
              </div>
              <div
                className="absolute right-4 top-4 rounded-full border border-white/10 px-2.5 py-0.5 text-[10px] font-mono-telemetry uppercase"
                style={{ color: settings.car.bodyColor }}
              >
                {activeCar.category}
              </div>

              <motion.div
                key={`${settings.car.modelId}-${settings.car.bodyColor}-${settings.car.accentColor}`}
                initial={{ opacity: 0.4, scale: 0.92, x: -16 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                transition={{ duration: 0.28, ease: 'easeOut' }}
              >
                <CarSvg
                  modelId={settings.car.modelId}
                  bodyColor={settings.car.bodyColor}
                  accentColor={settings.car.accentColor}
                  speedRatio={0.8}
                  className="h-32 w-64 sm:h-36 sm:w-80"
                />
              </motion.div>

              <div className="absolute bottom-4 inset-x-5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-display text-lg font-bold text-white">{activeCar.name}</span>
                  <span className="ml-2 hidden sm:inline text-zinc-500">{activeCar.tagline}</span>
                </div>
                <span className="font-mono-telemetry text-zinc-400 shrink-0">
                  {activeCar.topSpeedLabel}
                </span>
              </div>
            </div>
          </div>

          {/* Paint & Stats Controls */}
          <div className="lg:col-span-5 space-y-5">
            {/* Spec bars */}
            <div className="space-y-2.5">
              {[
                { label: 'Acceleration', value: activeCar.accel, icon: Gauge },
                { label: 'Handling', value: activeCar.handling, icon: Shield },
                { label: 'Aerodynamics', value: activeCar.aero, icon: Wind },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <div key={s.label}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="flex items-center gap-1.5 text-zinc-400">
                        <Icon className="h-3.5 w-3.5 text-zinc-500" />
                        {s.label}
                      </span>
                      <span className="font-mono-telemetry font-semibold text-zinc-200">{s.value}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${s.value}%`,
                          backgroundColor: settings.car.bodyColor,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Body Paint */}
            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-300">Body Paint</span>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-mono-telemetry text-zinc-500 cursor-pointer">
                  Custom
                  <input
                    type="color"
                    value={settings.car.bodyColor}
                    onChange={(e) =>
                      onUpdateSettings({ car: { ...settings.car, bodyColor: e.target.value } })
                    }
                    className="h-5 w-6 rounded border-0 bg-transparent cursor-pointer"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                {PAINT_SWATCHES.map((sw) => {
                  const selected = settings.car.bodyColor.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.hex}
                      title={sw.name}
                      onClick={() =>
                        onUpdateSettings({ car: { ...settings.car, bodyColor: sw.hex } })
                      }
                      className={`relative flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                        selected
                          ? 'scale-110 border-white shadow-[0_0_12px_rgba(255,255,255,0.35)]'
                          : 'border-white/10 hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    >
                      {selected && <Check className="h-3.5 w-3.5 text-black drop-shadow" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Trim / Accent Paint */}
            <div>
              <div className="mb-2 text-xs font-medium text-zinc-300">Trim & Stripe Accent</div>
              <div className="flex flex-wrap gap-2">
                {ACCENT_SWATCHES.map((hex) => {
                  const selected = settings.car.accentColor.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      onClick={() =>
                        onUpdateSettings({ car: { ...settings.car, accentColor: hex } })
                      }
                      className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                        selected ? 'scale-110 border-[#00e5ff] ring-2 ring-[#00e5ff]/40' : 'border-white/15'
                      }`}
                      style={{ backgroundColor: hex }}
                    >
                      {selected && (
                        <Check
                          className={`h-3.5 w-3.5 ${
                            hex === '#111827' ? 'text-white' : 'text-black'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 8-Car Grid Selector */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {CAR_SPECS.map((car) => {
          const isSelected = car.id === settings.car.modelId;
          return (
            <button
              key={car.id}
              onClick={() => selectModel(car.id)}
              className={`panel panel-hover relative flex flex-col rounded-2xl p-4 text-left ${
                isSelected
                  ? 'border-[#00e5ff]/60 bg-[#0d1c26]/80 shadow-[0_0_0_1px_rgba(0,229,255,0.28)]'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono-telemetry uppercase tracking-wider text-zinc-500">
                  {car.category}
                </span>
                {isSelected && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#00e5ff]/20 px-2 py-0.5 text-[10px] font-semibold text-[#00e5ff]">
                    <Check className="h-2.5 w-2.5" /> Active
                  </span>
                )}
              </div>

              <div className="my-4 flex h-16 items-center justify-center">
                <CarSvg
                  modelId={car.id}
                  bodyColor={isSelected ? settings.car.bodyColor : car.defaultBody}
                  accentColor={isSelected ? settings.car.accentColor : car.defaultAccent}
                  speedRatio={isSelected ? 0.55 : 0}
                  className="h-14 w-32"
                />
              </div>

              <div className="font-display text-sm font-bold text-white">{car.name}</div>
              <div className="mt-0.5 text-[11px] font-mono-telemetry text-zinc-500">
                {car.topSpeedLabel}
              </div>
            </button>
          );
        })}
      </div>

      {/* Audio Preferences */}
      <div className="panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-bold text-white">Audio & Telemetry Feedback</h3>
          <p className="text-xs text-zinc-500">
            Subtle synthesized Web Audio effects. Zero external sound files needed.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
              settings.soundEnabled
                ? 'border-[#00e5ff]/40 bg-[#00e5ff]/10 text-[#00e5ff]'
                : 'border-white/10 bg-white/[0.03] text-zinc-400'
            }`}
          >
            <Volume2 className="h-4 w-4" />
            Race SFX: {settings.soundEnabled ? 'ON' : 'OFF'}
          </button>

          <button
            onClick={() => onUpdateSettings({ typingSoundEnabled: !settings.typingSoundEnabled })}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
              settings.typingSoundEnabled
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                : 'border-white/10 bg-white/[0.03] text-zinc-400'
            }`}
          >
            <Keyboard className="h-4 w-4" />
            Key Clicks: {settings.typingSoundEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>
    </div>
  );
};
