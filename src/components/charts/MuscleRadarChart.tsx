import React, { useMemo } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { Exercise, RoutineDay, WorkoutSession, WorkoutSet } from '../../types';
import { computeCycleStats } from '../../services/calculations';

interface Props {
  routines: RoutineDay[];
  workouts: WorkoutSession[];
  sets: WorkoutSet[];
  exercises: Exercise[];
}

export const MuscleRadarChart: React.FC<Props> = ({ routines, workouts, sets, exercises }) => {
  const data = useMemo(() => {
    const exMap = new Map(exercises.map((e) => [e.id, e]));
    const planned: Record<string, number> = {
      Chest: 0,
      Back: 0,
      Quads: 0,
      Hamstrings: 0,
      Delts: 0,
      Arms: 0,
      Core: 0,
    };

    for (const r of routines) {
      for (const cfg of r.exercises) {
        const ex = exMap.get(cfg.exerciseId);
        if (!ex) continue;
        const p = ex.primaryMuscles;
        if (p.includes('chest')) planned.Chest += cfg.targetSets;
        if (p.includes('back')) planned.Back += cfg.targetSets;
        if (p.includes('quads')) planned.Quads += cfg.targetSets;
        if (p.includes('hamstrings') || p.includes('glutes')) planned.Hamstrings += cfg.targetSets;
        if (p.includes('front_delts') || p.includes('lateral_delts') || p.includes('rear_delts')) planned.Delts += cfg.targetSets;
        if (p.includes('biceps') || p.includes('triceps') || p.includes('brachialis') || p.includes('forearms')) planned.Arms += cfg.targetSets;
        if (p.includes('abs') || p.includes('obliques')) planned.Core += cfg.targetSets;
      }
    }

    const latestCycle = Math.max(1, ...workouts.filter((w) => !w.deleted).map((w) => w.cycleNumber));
    const loggedStats = computeCycleStats(latestCycle, workouts, sets, exercises);

    return Object.keys(planned).map((group) => ({
      group,
      planned: planned[group],
      logged: loggedStats.muscleSets[group] || 0,
    }));
  }, [exercises, routines, sets, workouts]);

  return (
    <div className="arc-panel rounded-2xl p-3.5 space-y-2">
      <div>
        <div className="text-[10px] font-mono uppercase text-asgard-gold tracking-widest">SYMMETRY RADAR</div>
        <h3 className="font-display font-bold text-lg text-white">Muscle Group Distribution (Sets / Cycle)</h3>
      </div>

      <div className="h-[245px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data} outerRadius="72%">
            <PolarGrid stroke="#1B5545" strokeOpacity={0.55} />
            <PolarAngleAxis dataKey="group" tick={{ fill: '#E2E8EC', fontSize: 11, fontFamily: 'Inter' }} />
            <PolarRadiusAxis tick={{ fill: '#AAB2B7', fontSize: 9 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#111B1C',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: 12,
                fontSize: 11,
                fontFamily: 'Inter',
              }}
            />
            <Radar name="ARC 616 Plan" dataKey="planned" stroke="#5F877B" fill="#5F877B" fillOpacity={0.22} />
            <Radar name="Logged Sets" dataKey="logged" stroke="#8CE6AE" fill="#8CE6AE" fillOpacity={0.32} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
