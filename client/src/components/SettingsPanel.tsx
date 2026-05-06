import React from 'react';
import socket from '../socket';
import { GameSettings } from '../types';

interface SettingsPanelProps {
  settings: GameSettings;
  playerCount: number;
}

interface ToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

function Toggle({ label, description, checked, onChange }: ToggleProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-slate-700/50 last:border-0">
      <div className="flex-1">
        <div className="font-medium text-slate-200 text-sm">{label}</div>
        {description && <div className="text-xs text-slate-500 mt-0.5">{description}</div>}
      </div>
      <label className="toggle-switch flex-shrink-0">
        <input
          type="checkbox"
          checked={checked}
          onChange={e => onChange(e.target.checked)}
        />
        <span className="toggle-slider" />
      </label>
    </div>
  );
}

export default function SettingsPanel({ settings, playerCount }: SettingsPanelProps) {
  const maxMafia = Math.max(1, Math.floor(playerCount / 2) - 1);

  const update = (partial: Partial<GameSettings>) => {
    socket.emit('update_settings', partial);
  };

  return (
    <div className="card space-y-1">
      <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-3">
        Game Settings
      </h3>

      {/* Mafia Count */}
      <div className="py-3 border-b border-slate-700/50">
        <div className="flex items-center justify-between mb-2">
          <div>
            <div className="font-medium text-slate-200 text-sm">Mafia Count</div>
            <div className="text-xs text-slate-500">Players assigned as Mafia</div>
          </div>
          <span className="text-red-400 font-bold text-lg min-w-[2rem] text-right">
            {settings.mafiaCount}
          </span>
        </div>
        <input
          type="range"
          min={1}
          max={maxMafia}
          value={settings.mafiaCount}
          onChange={e => update({ mafiaCount: Number(e.target.value) })}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-slate-600 mt-1">
          <span>1</span>
          <span>{maxMafia}</span>
        </div>
      </div>

      {/* Discussion Time */}
      <div className="py-3 border-b border-slate-700/50">
        <div className="flex items-center justify-between mb-2">
          <div>
            <div className="font-medium text-slate-200 text-sm">Discussion Time</div>
            <div className="text-xs text-slate-500">Day discussion duration</div>
          </div>
          <span className="text-slate-300 font-bold text-sm min-w-[3rem] text-right">
            {settings.discussionTime}s
          </span>
        </div>
        <input
          type="range"
          min={30}
          max={300}
          step={15}
          value={settings.discussionTime}
          onChange={e => update({ discussionTime: Number(e.target.value) })}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-slate-600 mt-1">
          <span>30s</span>
          <span>300s</span>
        </div>
      </div>

      {/* Voting Time */}
      <div className="py-3 border-b border-slate-700/50">
        <div className="flex items-center justify-between mb-2">
          <div>
            <div className="font-medium text-slate-200 text-sm">Voting Time</div>
            <div className="text-xs text-slate-500">Time to cast votes</div>
          </div>
          <span className="text-slate-300 font-bold text-sm min-w-[3rem] text-right">
            {settings.votingTime}s
          </span>
        </div>
        <input
          type="range"
          min={30}
          max={120}
          step={15}
          value={settings.votingTime}
          onChange={e => update({ votingTime: Number(e.target.value) })}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-slate-600 mt-1">
          <span>30s</span>
          <span>120s</span>
        </div>
      </div>

      {/* Toggles */}
      <Toggle
        label="Enable Doctor"
        description="One player can protect someone each night"
        checked={settings.enableDoctor}
        onChange={v => update({ enableDoctor: v })}
      />
      <Toggle
        label="Enable Detective"
        description="One player can investigate someone each night"
        checked={settings.enableDetective}
        onChange={v => update({ enableDetective: v })}
      />
      <Toggle
        label="Enable Moderator"
        description="Assign a non-playing moderator role"
        checked={settings.enableModerator}
        onChange={v => update({ enableModerator: v })}
      />
      <Toggle
        label="Reveal Eliminated Role"
        description="Show eliminated player's role"
        checked={settings.revealRole}
        onChange={v => update({ revealRole: v })}
      />
      <Toggle
        label="Allow Skip Vote"
        description="Players can vote to skip elimination"
        checked={settings.allowSkipVote}
        onChange={v => update({ allowSkipVote: v })}
      />
      <Toggle
        label="Auto-Advance Phases"
        description="Phases advance automatically on timer"
        checked={settings.autoAdvance}
        onChange={v => update({ autoAdvance: v })}
      />
    </div>
  );
}
