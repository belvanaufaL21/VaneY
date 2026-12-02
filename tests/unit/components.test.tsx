import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { destroyUserDb, openUserDb } from '@/data/db';
import { MoneyInput, PixelProgressBar, StatusBadge } from '@/components/pixel';

const USER = 'c0ffee00-0000-4000-8000-00000000test';

beforeAll(() => {
  openUserDb(USER); // components read display preferences from the local DB
});
afterAll(async () => {
  await destroyUserDb(USER);
});

describe('StatusBadge', () => {
  it.each([
    ['healthy', 'Sehat'],
    ['attention', 'Perhatian'],
    ['warning', 'Waspada'],
    ['limit', 'Batas Tercapai'],
    ['over', 'Melebihi Budget'],
  ] as const)('%s → %s (text, not color only)', (status, label) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});

describe('PixelProgressBar', () => {
  it('exposes an accessible progressbar clamped to 0–100', () => {
    render(<PixelProgressBar label="Budget" value={150} max={100} status="over" />);
    const bar = screen.getByRole('progressbar', { name: 'Budget' });
    expect(bar).toHaveAttribute('aria-valuenow', '100');
  });

  it('handles a zero max without dividing by zero', () => {
    render(<PixelProgressBar label="Kosong" value={10} max={0} />);
    expect(screen.getByRole('progressbar', { name: 'Kosong' })).toHaveAttribute('aria-valuenow', '0');
  });
});

describe('MoneyInput', () => {
  function Harness() {
    const [v, setV] = useState<number | null>(null);
    return (
      <>
        <MoneyInput label="Nominal" value={v} onChange={setV} />
        <output data-testid="out">{v ?? 'null'}</output>
      </>
    );
  }

  it('formats Indonesian thousands and emits an integer', async () => {
    render(<Harness />);
    const input = screen.getByLabelText(/Nominal/);
    await userEvent.type(input, '25000');
    expect(input).toHaveValue('25.000');
    expect(screen.getByTestId('out')).toHaveTextContent('25000');
    expect(input).toHaveAttribute('inputmode', 'numeric');
  });

  it('ignores non-digits and empties to null', async () => {
    render(<Harness />);
    const input = screen.getAllByLabelText(/Nominal/).at(-1)!;
    await userEvent.type(input, 'ab-1');
    expect(screen.getAllByTestId('out').at(-1)).toHaveTextContent('1');
    await userEvent.clear(input);
    expect(screen.getAllByTestId('out').at(-1)).toHaveTextContent('null');
  });
});
