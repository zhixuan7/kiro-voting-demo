import { useSearchParams } from 'react-router-dom';
import { MobileVoting } from '@/features/voting/MobileVoting';

export function VotePage() {
  const [params] = useSearchParams();
  return <MobileVoting sessionId={params.get('session')} />;
}
