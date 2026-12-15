// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AdminDashboard } from '@/features/admin/AdminDashboard';
import { RequireAdmin } from '@/features/admin/RequireAdmin';
import type { AggregateDto } from '@/lib/types';
import { aggregate, createMockApi, renderApp } from '../support/mock-api';

const finalized = (counts: AggregateDto['counts']): AggregateDto =>
  aggregate({ status: 'FINALIZED', totalVotes: counts.FAVOURITE + counts.DARK_MODE + counts.SHARE, counts });

const dashboard = (session: AggregateDto | null) =>
  renderApp(
    <AdminDashboard />,
    createMockApi({
      getVotingResults: vi.fn(async () => session ?? aggregate()),
      admin: { listVotingSessions: vi.fn(async () => (session ? [session] : [])) },
    }),
  );

describe('RequireAdmin', () => {
  it('denies access to users outside the Admin group', () => {
    renderApp(
      <RequireAdmin groups={['Staff']}>
        <p>secret controls</p>
      </RequireAdmin>,
      createMockApi(),
    );
    expect(screen.getByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    expect(screen.queryByText('secret controls')).not.toBeInTheDocument();
  });

  it('denies access when the user has no groups', () => {
    renderApp(<RequireAdmin groups={[]}>x</RequireAdmin>, createMockApi());
    expect(screen.getByRole('alert')).toHaveTextContent('Access denied');
  });

  it('shows the dashboard to administrators', () => {
    renderApp(
      <RequireAdmin groups={['Admin']}>
        <p>controls</p>
      </RequireAdmin>,
      createMockApi(),
    );
    expect(screen.getByText('controls')).toBeInTheDocument();
  });
});

describe('administrator dashboard', () => {
  it('creates a session with a name, an ID and a duration preset', async () => {
    const api = createMockApi();
    renderApp(<AdminDashboard />, api);
    await userEvent.type(screen.getByLabelText('Session name'), 'Launch vote');
    await userEvent.type(screen.getByLabelText('Session ID (optional)'), 'demo-001');
    await userEvent.click(screen.getByRole('button', { name: '2 minutes' }));
    await userEvent.click(screen.getByRole('button', { name: /Create session/ }));
    expect(api.admin.createVotingSession).toHaveBeenCalledWith({ sessionId: 'demo-001', sessionName: 'Launch vote', durationMinutes: 2 });
  });

  it('rejects a custom duration above 60 minutes', async () => {
    const api = createMockApi();
    renderApp(<AdminDashboard />, api);
    await userEvent.type(screen.getByLabelText('Session name'), 'Launch vote');
    await userEvent.click(screen.getByRole('button', { name: 'Custom' }));
    await userEvent.type(screen.getByLabelText('Custom duration in minutes'), '61');
    await userEvent.click(screen.getByRole('button', { name: /Create session/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/from 1 to 60 minutes/);
    expect(api.admin.createVotingSession).not.toHaveBeenCalled();
  });

  it('shows the Kiro Crew panel for a finalized winner', async () => {
    dashboard(finalized({ FAVOURITE: 1, DARK_MODE: 3, SHARE: 0 }));
    const panel = await screen.findByRole('region', { name: 'Ready for Kiro Crew' });
    expect(within(panel).getByText('demo-001')).toBeInTheDocument();
    expect(within(panel).getByText('DARK_MODE')).toBeInTheDocument();
    expect(within(panel).getByText('Add Dark Mode')).toBeInTheDocument();
    expect(within(panel).getByText('75%')).toBeInTheDocument();
  });

  it.each([
    ['an open session', aggregate({ status: 'OPEN', totalVotes: 3, counts: { FAVOURITE: 0, DARK_MODE: 3, SHARE: 0 } })],
    ['a closed session', aggregate({ status: 'CLOSED', totalVotes: 3, counts: { FAVOURITE: 0, DARK_MODE: 3, SHARE: 0 } })],
    ['a tie', finalized({ FAVOURITE: 2, DARK_MODE: 2, SHARE: 0 })],
    ['no votes', finalized({ FAVOURITE: 0, DARK_MODE: 0, SHARE: 0 })],
  ])('hides the Kiro Crew panel for %s', async (_name, session) => {
    dashboard(session);
    await screen.findByRole('region', { name: 'Current session' });
    expect(screen.queryByRole('region', { name: 'Ready for Kiro Crew' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy Kiro Crew prompt' })).not.toBeInTheDocument();
  });

  it('copies a prompt with the session ID and retrieval instructions but no credentials', async () => {
    const user = userEvent.setup();
    dashboard(finalized({ FAVOURITE: 1, DARK_MODE: 3, SHARE: 0 }));
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    await user.click(await screen.findByRole('button', { name: 'Copy Kiro Crew prompt' }));
    const prompt = write.mock.calls[0][0];
    expect(prompt).toContain('demo-001');
    expect(prompt).toContain('npm run get-winner -- demo-001');
    expect(prompt).not.toMatch(/AKIA[A-Z0-9]{16}|aws_secret_access_key|aws_session_token/i);
  });

  it('lists previous sessions with winner and percentage', async () => {
    dashboard(finalized({ FAVOURITE: 1, DARK_MODE: 3, SHARE: 0 }));
    const table = await screen.findByRole('table');
    expect(within(table).getByText('demo-001')).toBeInTheDocument();
    expect(within(table).getByText('Add Dark Mode')).toBeInTheDocument();
    expect(within(table).getByText('75%')).toBeInTheDocument();
    expect(within(table).getByText('WINNER')).toBeInTheDocument();
  });

  it('starts voting for a scheduled session', async () => {
    const session = aggregate({ status: 'SCHEDULED' });
    const api = createMockApi({
      getVotingResults: vi.fn(async () => session),
      admin: { listVotingSessions: vi.fn(async () => [session]) },
    });
    renderApp(<AdminDashboard />, api);
    await userEvent.click(await screen.findByRole('button', { name: /Start voting/ }));
    expect(api.admin.startVoting).toHaveBeenCalledWith('demo-001');
  });
});
