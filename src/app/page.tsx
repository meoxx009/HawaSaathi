import { Suspense } from 'react';
import { connection } from 'next/server';
import { HawaSaathiApp } from '@/components/HawaSaathiApp';
import { getAqiStatus } from '@/lib/aqi';
import { getServerConfig } from '@/lib/env';
import { buildDailyPlan, calculateTravelEmissions } from '@/lib/rules';
import { DEFAULT_USER_PREFERENCES } from '@/lib/defaults';
import { DataMode } from '@/types/hawasaathi';

async function LiveHawaSaathiLoader() {
  await connection();
  const cfg = getServerConfig();
  const initialDataMode: DataMode = cfg.sampleDataEnabled
    ? 'sample_severe'
    : 'live';
  const initialStatus = await getAqiStatus('anand-vihar', initialDataMode);
  const initialActions = buildDailyPlan(initialStatus, DEFAULT_USER_PREFERENCES);
  const initialEmissions = calculateTravelEmissions(
    DEFAULT_USER_PREFERENCES.commuteMode,
    DEFAULT_USER_PREFERENCES.commuteDistanceKm
  );

  return (
    <HawaSaathiApp
      initialStatus={initialStatus}
      initialActions={initialActions}
      initialEmissions={initialEmissions}
      initialDataMode={initialDataMode}
    />
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--background)] p-6 text-sm text-[var(--text-secondary)]">
          Loading HawaSaathi…
        </div>
      }
    >
      <LiveHawaSaathiLoader />
    </Suspense>
  );
}
