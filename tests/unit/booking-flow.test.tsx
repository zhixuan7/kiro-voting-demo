// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MyBookingsDrawer } from '@/features/booking/MyBookingsDrawer';
import { ROOMS } from '@/features/booking/rooms';
import { ApiError } from '@/lib/errors';
import { HomePage } from '@/pages/HomePage';
import { BookingPage } from '@/pages/BookingPage';
import { Route, Routes } from 'react-router-dom';
import { booking, createMockApi, ROOM_DTOS, renderApp } from '../support/mock-api';

// 2030-06-03 08:00 in Kuala Lumpur. A fixed, future clock makes the default search deterministic.
const NOW = new Date('2030-06-03T00:00:00Z');

async function openBooking(roomName: string) {
  await screen.findByRole('heading', { name: roomName });
  await userEvent.click(screen.getByRole('button', { name: `Book ${roomName}` }));
  return screen.findByRole('dialog');
}

async function fillForm(dialog: HTMLElement, email = 'ada@example.com') {
  await userEvent.type(within(dialog).getByLabelText('Full name'), 'Ada Lovelace');
  await userEvent.type(within(dialog).getByLabelText('Email address'), email);
  await userEvent.type(within(dialog).getByLabelText('Meeting title'), 'Planning');
}

describe('booking flow', () => {
  it('displays the six rooms', async () => {
    renderApp(<HomePage now={NOW} />, createMockApi());
    for (const room of ROOMS) expect(await screen.findByRole('heading', { name: room.name })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Book / })).toHaveLength(6);
  });

  it('filters rooms by capacity and availability', async () => {
    const api = createMockApi({
      getRoomAvailability: vi.fn(async ({ attendees }) =>
        ROOM_DTOS.map((r) => ({
          roomId: r.id,
          available: r.capacity >= attendees && r.id !== 'forest-room',
          reason: r.capacity < attendees ? 'CAPACITY' : r.id === 'forest-room' ? 'BOOKED' : null,
        })),
      ),
    });
    renderApp(<HomePage now={NOW} />, api);
    await screen.findByRole('heading', { name: 'Ocean Room' });
    const attendees = screen.getByLabelText('Attendees');
    await userEvent.clear(attendees);
    await userEvent.type(attendees, '8');
    await userEvent.click(screen.getByRole('button', { name: /Find Rooms/ }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Book Ocean Room' })).toBeDisabled());
    expect(api.getRoomAvailability).toHaveBeenCalledWith({ date: '2030-06-03', startTime: '08:00', durationMin: 60, attendees: 8 });
    expect(screen.getByRole('button', { name: 'Book Sky Lounge' })).toBeDisabled(); // capacity 4
    expect(screen.getByRole('button', { name: 'Book Forest Room' })).toBeDisabled(); // booked
    expect(screen.getByRole('button', { name: 'Book Horizon Room' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Book Executive Suite' })).toBeEnabled();
  });

  it('creates a valid booking and shows the reference', async () => {
    const api = createMockApi();
    renderApp(<HomePage now={NOW} />, api);
    const dialog = await openBooking('Ocean Room');
    expect(within(dialog).getByRole('img', { name: /Ocean Room/ })).toBeInTheDocument();
    await fillForm(dialog);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm Booking' }));
    expect(await screen.findByText('BS-ABCD2345')).toBeInTheDocument();
    expect(api.createBooking).toHaveBeenCalledTimes(1);
    expect(api.createBooking).toHaveBeenCalledWith(
      expect.objectContaining({
        roomId: 'ocean-room',
        startTime: '2030-06-03T00:00:00.000Z',
        durationMin: 60,
        attendees: 2,
        customerName: 'Ada Lovelace',
        customerEmail: 'ada@example.com',
        meetingTitle: 'Planning',
        idempotencyKey: expect.any(String),
      }),
    );
    await userEvent.click(screen.getAllByRole('button', { name: 'Close' })[0]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('disables Confirm Booking while the request is pending', async () => {
    let release: (b: ReturnType<typeof booking>) => void = () => {};
    const api = createMockApi({ createBooking: vi.fn(() => new Promise<ReturnType<typeof booking>>((resolve) => (release = resolve))) });
    renderApp(<HomePage now={NOW} />, api);
    const dialog = await openBooking('Ocean Room');
    await fillForm(dialog);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm Booking' }));
    expect(await within(dialog).findByRole('button', { name: /Booking/ })).toBeDisabled();
    release(booking());
    expect(await screen.findByText('BS-ABCD2345')).toBeInTheDocument();
  });

  it('rejects invalid input before calling the service', async () => {
    const api = createMockApi();
    renderApp(<HomePage now={NOW} />, api);
    const dialog = await openBooking('Ocean Room');
    await fillForm(dialog, 'not-an-email');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm Booking' }));
    expect(await within(dialog).findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(api.createBooking).not.toHaveBeenCalled();
  });

  it('shows an overlap error and keeps the entered values', async () => {
    const api = createMockApi({ createBooking: vi.fn(async () => Promise.reject(new ApiError('SLOT_TAKEN'))) });
    renderApp(<HomePage now={NOW} />, api);
    const dialog = await openBooking('Ocean Room');
    await fillForm(dialog);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm Booking' }));
    expect(await within(dialog).findByText(/already booked/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Full name')).toHaveValue('Ada Lovelace');
    expect(within(dialog).getByLabelText('Email address')).toHaveValue('ada@example.com');
    expect(within(dialog).getByRole('button', { name: 'Confirm Booking' })).toBeEnabled();
  });
});

describe('My Bookings and confirmation', () => {
  it('shows an empty state when there are no bookings', async () => {
    renderApp(<MyBookingsDrawer />, createMockApi());
    await userEvent.click(screen.getByRole('button', { name: /My Bookings/ }));
    expect(await screen.findByText(/You have no bookings yet/)).toBeInTheDocument();
  });

  it('lists the caller bookings', async () => {
    renderApp(<MyBookingsDrawer />, createMockApi({ getMyBookings: vi.fn(async () => [booking()]) }));
    await userEvent.click(screen.getByRole('button', { name: /My Bookings/ }));
    expect(await screen.findByText('BS-ABCD2345')).toBeInTheDocument();
  });

  it('shows not-found for a booking the caller does not own', async () => {
    const api = createMockApi({ getBookingConfirmation: vi.fn(async () => Promise.reject(new ApiError('NOT_FOUND'))) });
    renderApp(
      <Routes>
        <Route path="/booking/:id" element={<BookingPage />} />
      </Routes>,
      api,
      '/booking/someone-elses',
    );
    expect(await screen.findByRole('heading', { name: 'Booking not found' })).toBeInTheDocument();
  });
});
