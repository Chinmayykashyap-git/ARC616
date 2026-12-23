import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { PlateLoaderSVG } from '../components/diagrams/PlateLoaderSVG';

export const PlatesPage: React.FC = () => {
  const { profile, updateProfile } = useApp();
  const [targetWeight, setTargetWeight] = useState(100);

  const presets = [40, 60, 80, 100, 120, 140];

  return (
    <div className="space-y-4">
      <div className="arc-panel rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono uppercase text-arc-cyan">OLYMPIC BARBELL SETUP</div>
            <h2 className="font-display font-bold text-xl text-white">Target Working Load</h2>
          </div>
          <div className="flex gap-1.5">
            {[20, 15, 10].map((bar) => (
              <button
                key={bar}
                onClick={() => updateProfile({ barbellWeightKg: bar })}
                className={`min-h-[38px] px-2.5 rounded-xl font-mono text-xs font-bold border ${
                  profile.barbellWeightKg === bar
                    ? 'bg-asgard-gold text-obsidian border-asgard-gold'
                    : 'bg-obsidian border-armour-green text-titanium'
                }`}
              >
                {bar}kg Bar
              </button>
            ))}
          </div>
        </div>

        <input
          type="number"
          step="2.5"
          min={profile.barbellWeightKg}
          value={targetWeight}
          onChange={(e) => setTargetWeight(Math.max(profile.barbellWeightKg, parseFloat(e.target.value) || profile.barbellWeightKg))}
          className="w-full min-h-[54px] rounded-2xl bg-obsidian border border-arc-cyan/60 text-center font-mono font-bold text-2xl text-white"
        />

        <div className="grid grid-cols-6 gap-1.5">
          {presets.map((p) => (
            <button
              key={p}
              onClick={() => setTargetWeight(p)}
              className={`min-h-[42px] rounded-xl font-mono text-xs font-bold border ${
                targetWeight === p
                  ? 'bg-arc-cyan text-obsidian border-arc-cyan'
                  : 'bg-obsidian border-armour-green/70 text-titanium'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <PlateLoaderSVG
        targetWeightKg={targetWeight}
        barbellWeightKg={profile.barbellWeightKg}
        onChangeWeight={setTargetWeight}
      />
    </div>
  );
};
