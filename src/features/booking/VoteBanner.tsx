import { Vote } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export function VoteBanner() {
  const navigate = useNavigate();
  return (
    <section aria-labelledby="vote-banner-heading" className="mx-auto max-w-page px-2 pb-6 md:px-3">
      <div className="flex flex-col items-start justify-between gap-2 rounded-xl bg-brand-600 p-4 text-white md:flex-row md:items-center">
        <div>
          <h2 id="vote-banner-heading" className="text-2xl font-bold">
            Help us build what&apos;s next.
          </h2>
          <p className="mt-0.5">Vote for the feature you would love to see in BookSpace.</p>
        </div>
        <Button variant="secondary" size="lg" onClick={() => navigate('/voting')}>
          <Vote size={20} aria-hidden="true" />
          Vote for a Feature
        </Button>
      </div>
    </section>
  );
}
