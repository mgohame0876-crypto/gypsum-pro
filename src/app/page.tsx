'use client';

import React, { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/store/appStore';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { ActiveViewTab, Navbar } from '@/components/layout/Navbar';
import { UnifiedCalculatorView } from '@/components/calculator/UnifiedCalculatorView';
import { JobsDirectoryView } from '@/components/jobs/JobsDirectoryView';
import { JobCalculationRecord } from '@/types';

export default function HomePage() {
  const { currentUser, isLoadingSession } = useAppStore();
  const [activeTab, setActiveTab] = useState<ActiveViewTab>('calculator');
  const [editingJob, setEditingJob] = useState<JobCalculationRecord | null>(null);

  // Ensure workers can never remain on shared_hub if role changes
  useEffect(() => {
    if (currentUser && currentUser.role === 'worker' && activeTab === 'shared_hub') {
      setActiveTab('calculator');
    }
  }, [currentUser, activeTab]);

  if (isLoadingSession) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white text-sm font-bold">
        جاري تحميل حاسبة GYPSUM PRO...
      </div>
    );
  }

  if (!currentUser) {
    return <AuthScreen />;
  }

  const handleOpenInCalculator = (job: JobCalculationRecord) => {
    setEditingJob(job);
    setActiveTab('calculator');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">
          {activeTab === 'calculator' && (
            <UnifiedCalculatorView
              editingJobId={editingJob?.id || null}
              initialDraft={editingJob?.input || null}
              initialResult={editingJob?.result || null}
              onClearDraft={() => setEditingJob(null)}
              onGoToMyJobs={() => setActiveTab('my_jobs')}
              onGoToSharedHub={() => setActiveTab('shared_hub')}
            />
          )}

          {activeTab === 'my_jobs' && (
            <JobsDirectoryView
              mode="my_jobs"
              onGoToCalculator={() => setActiveTab('calculator')}
              onOpenInCalculator={handleOpenInCalculator}
            />
          )}

          {activeTab === 'shared_hub' && (
            <JobsDirectoryView
              mode="shared_hub"
              onGoToCalculator={() => setActiveTab('calculator')}
              onOpenInCalculator={handleOpenInCalculator}
            />
          )}
        </div>
      </main>
    </div>
  );
}
