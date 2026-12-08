import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/axe';
import { renderUi } from '@/test/render';
import { ColorPicker } from '@/shared/ui/molecules/color-picker';
import { DayPicker } from '@/shared/ui/molecules/day-picker';
import { SegmentedControl } from '@/shared/ui/molecules/segmented-control';
import { Stepper } from '@/shared/ui/molecules/stepper';
import { PasswordField, TextField } from '@/shared/ui/molecules/text-field';
import { habitFixtures, heatWeeks } from '@/shared/ui/organisms/fixtures';
import { FocusTimer } from '@/shared/ui/organisms/focus-timer';
import { formatClock } from '@/shared/ui/organisms/format-clock';
import { HabitCard } from '@/shared/ui/organisms/habit-card';
import { heatLevel } from '@/shared/ui/organisms/heat-level';
import { Heatmap } from '@/shared/ui/organisms/heatmap';
import { StreakShieldCard } from '@/shared/ui/organisms/streak-shield-card';

describe('HabitCard', () => {
  it('logs quantities with labelled steppers and quick adds', async () => {
    const onLog = vi.fn();
    const { user, container } = renderUi(
      <HabitCard
        habit={habitFixtures.quantity!}
        status="in-progress"
        step={0.25}
        detailsHref="/habits/h2"
        onLog={onLog}
        pendingSync
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Sumar 0,25 L' }));
    await user.click(screen.getByRole('button', { name: 'Restar 0,25 L' }));
    await user.click(screen.getByRole('button', { name: 'Sumar 0,5 L' }));
    expect(onLog.mock.calls).toEqual([[0.25], [-0.25], [0.5]]);
    expect(screen.getByRole('progressbar', { name: 'Agua' })).toHaveAttribute('aria-valuemax', '2');
    expect(screen.getByText('Sin sincronizar')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Agua' })).toHaveAttribute('href', '/habits/h2');
    await expectNoAxeViolations(container);
  });

  it('toggles a check habit and exposes the pressed state', async () => {
    const onLog = vi.fn();
    const { user, rerender } = renderUi(
      <HabitCard habit={habitFixtures.check!} status="pending" detailsHref="#" onLog={onLog} />,
    );
    const control = screen.getByRole('button', { name: 'Marcar Lectura como hecho' });
    expect(control).toHaveAttribute('aria-pressed', 'false');
    await user.click(control);
    expect(onLog).toHaveBeenCalledWith(1);
    rerender(
      <HabitCard
        habit={{ ...habitFixtures.check!, value: 1 }}
        status="min-met"
        detailsHref="#"
        onLog={onLog}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Marcar Lectura como hecho' }));
    expect(onLog).toHaveBeenLastCalledWith(-1);
  });

  it('offers clean day and relapse on negative habits and segments on multi habits', async () => {
    const onCleanDay = vi.fn();
    const onRelapse = vi.fn();
    const onToggleSegment = vi.fn();
    const { user, container } = renderUi(
      <>
        <HabitCard
          habit={habitFixtures.negative!}
          status="pending"
          detailsHref="#"
          onLog={vi.fn()}
          onCleanDay={onCleanDay}
          onRelapse={onRelapse}
        />
        <HabitCard
          habit={habitFixtures.multi!}
          status="in-progress"
          detailsHref="#"
          onLog={vi.fn()}
          onToggleSegment={onToggleSegment}
        />
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Día limpio' }));
    await user.click(screen.getByRole('button', { name: 'Registrar recaída' }));
    await user.click(screen.getByRole('button', { name: 'Tarde' }));
    expect(onCleanDay).toHaveBeenCalled();
    expect(onRelapse).toHaveBeenCalled();
    expect(onToggleSegment).toHaveBeenCalledWith(1);
    expect(screen.getByRole('button', { name: 'Mañana' })).toHaveAttribute('aria-pressed', 'true');
    await expectNoAxeViolations(container);
  });

  it('starts or opens a session on calendar habits', async () => {
    const onStart = vi.fn();
    const { user, rerender } = renderUi(
      <HabitCard
        habit={habitFixtures.calendar!}
        status="in-progress"
        detailsHref="#"
        onLog={vi.fn()}
        onStartSession={onStart}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(onStart).toHaveBeenCalled();
    rerender(
      <HabitCard
        habit={habitFixtures.calendar!}
        status="in-progress"
        inSession
        detailsHref="#"
        onLog={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Ver sesión en curso' })).toBeInTheDocument();
  });
});

describe('FocusTimer', () => {
  it('formats the clock and toggles pause with Space outside inputs', () => {
    expect(formatClock(1878)).toBe('31:18');
    expect(formatClock(-3)).toBe('00:00');
    const onPause = vi.fn();
    renderUi(
      <FocusTimer
        phase="focus"
        paused={false}
        remainingSec={1878}
        phaseLengthSec={3000}
        cycle={2}
        cycles={4}
        onPause={onPause}
        onResume={vi.fn()}
        onSkipBreak={vi.fn()}
        onEnd={vi.fn()}
      />,
    );
    expect(screen.getByRole('timer')).toHaveAccessibleName(
      'Enfoque, quedan 31 minutos 18 segundos, ciclo 2 de 4',
    );
    fireEvent.keyDown(window, { code: 'Space' });
    expect(onPause).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Saltar descanso' })).not.toBeInTheDocument();
  });

  it('shows skip break during a break and resume when paused', async () => {
    const onResume = vi.fn();
    const onSkip = vi.fn();
    const { user } = renderUi(
      <FocusTimer
        phase="break"
        paused
        remainingSec={120}
        phaseLengthSec={300}
        cycle={1}
        cycles={4}
        onPause={vi.fn()}
        onResume={onResume}
        onSkipBreak={onSkip}
        onEnd={vi.fn()}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Reanudar' }));
    await user.click(screen.getByRole('button', { name: 'Saltar descanso' }));
    expect(onResume).toHaveBeenCalled();
    expect(onSkip).toHaveBeenCalled();
  });
});

describe('Heatmap', () => {
  it('maps ratios to levels and moves focus with the arrow keys', async () => {
    expect([null, 0, 0.2, 0.5, 0.8, 1].map(heatLevel)).toEqual([0, 0, 1, 2, 3, 4]);
    const weeks = heatWeeks(3, 11).map((week) =>
      week.map((cell) => (cell ? { ...cell, level: cell.level ?? 1 } : cell)),
    );
    const { user, container } = renderUi(<Heatmap label="Mapa de calor" weeks={weeks} />);
    const cells = screen.getAllByRole('gridcell');
    expect(cells.filter((cell) => cell.tabIndex === 0)).toHaveLength(1);
    await user.tab();
    const start = document.activeElement;
    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).not.toBe(start);
    await user.keyboard('{Home}');
    expect(document.activeElement).toHaveAttribute(
      'aria-label',
      expect.stringContaining('Semana 1'),
    );
    await expectNoAxeViolations(container);
  });
});

describe('form molecules', () => {
  it('links errors to fields and toggles password visibility', async () => {
    const { user, container } = renderUi(
      <>
        <TextField label="Título corto" error="Ponle un nombre al hábito." />
        <PasswordField label="Contraseña" />
      </>,
    );
    expect(screen.getByLabelText('Título corto')).toHaveAccessibleDescription(
      'Ponle un nombre al hábito.',
    );
    expect(screen.getByLabelText('Título corto')).toHaveAttribute('aria-invalid', 'true');
    const toggle = screen.getByRole('button', { name: 'Mostrar contraseña' });
    await user.click(toggle);
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Ocultar contraseña' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expectNoAxeViolations(container);
  });

  it('moves segmented, color and day selections with the keyboard and steps in cents', async () => {
    const onPeriod = vi.fn();
    const onColor = vi.fn();
    const onDays = vi.fn();
    const onStep = vi.fn();
    const { user } = renderUi(
      <>
        <SegmentedControl
          label="Periodo"
          value="week"
          onChange={onPeriod}
          options={[
            { value: 'week', label: 'Semana' },
            { value: 'month', label: 'Mes' },
          ]}
        />
        <ColorPicker label="Color" value="blue" onChange={onColor} />
        <DayPicker label="Días" value={[1]} onChange={onDays} />
        <Stepper
          value={0.1}
          step={0.2}
          decreaseLabel="Restar"
          increaseLabel="Sumar"
          onChange={onStep}
        />
      </>,
    );
    screen.getByRole('radio', { name: 'Semana' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(onPeriod).toHaveBeenCalledWith('month');
    screen.getByRole('radio', { name: 'Azul' }).focus();
    await user.keyboard('{ArrowDown}');
    expect(onColor).toHaveBeenCalledWith('amber');
    await user.click(screen.getByRole('button', { name: 'Miércoles' }));
    expect(onDays).toHaveBeenCalledWith([1, 3]);
    await user.click(screen.getByRole('button', { name: 'Sumar' }));
    expect(onStep).toHaveBeenCalledWith(0.3);
  });
});

describe('StreakShieldCard', () => {
  it('explains why a purchase is not possible', () => {
    const { rerender } = renderUi(
      <StreakShieldCard owned={0} price={100} balance={40} online body="x" onBuy={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Comprar por 100' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByText('Te faltan 60 monedas.')).toBeInTheDocument();
    rerender(
      <StreakShieldCard
        owned={1}
        price={100}
        balance={400}
        online={false}
        body="x"
        onBuy={vi.fn()}
      />,
    );
    expect(screen.getByText('Necesita conexión a internet.')).toBeInTheDocument();
  });

  it('R19: shows the maximum and disables the purchase when it is reached', () => {
    renderUi(
      <StreakShieldCard
        owned={3}
        max={3}
        price={100}
        balance={400}
        online
        body="x"
        onBuy={vi.fn()}
      />,
    );
    expect(screen.getAllByText('Tienes 3 de 3').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Comprar otro · 100' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(
      screen.getByText('Ya tienes el máximo de protectores (3). Usa uno para poder comprar otro.'),
    ).toBeInTheDocument();
  });
});
