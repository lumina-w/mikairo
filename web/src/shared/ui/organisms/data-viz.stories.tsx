import type { Meta, StoryObj } from '@storybook/react-vite';
import { BarList } from '@/shared/ui/organisms/bar-list';
import { ChartCard } from '@/shared/ui/organisms/chart-card';
import { DonutChart } from '@/shared/ui/organisms/charts/donut-chart';
import { TrendLine } from '@/shared/ui/organisms/charts/trend-line';
import { heatWeeks } from '@/shared/ui/organisms/fixtures';
import { Heatmap } from '@/shared/ui/organisms/heatmap';
import { PlannedVsLogged } from '@/shared/ui/organisms/planned-vs-logged';

const meta = {
  title: 'Organisms/Data viz',
  component: Heatmap,
  args: { label: 'Mapa de calor', weeks: heatWeeks(26) },
} satisfies Meta<typeof Heatmap>;
export default meta;
type Story = StoryObj<typeof meta>;

export const HeatmapDesktop: Story = {
  args: { size: 'lg', legend: { less: 'Menos', more: 'Más' } },
};
export const HeatmapYearMobile: Story = {
  args: { size: 'sm', weeks: heatWeeks(52), legend: { less: 'Menos', more: 'Más' } },
};

export const Charts: Story = {
  render: () => (
    <div className="grid max-w-4xl gap-4 md:grid-cols-2">
      <ChartCard
        title="Cumplimiento por hábito"
        table={{
          caption: 'Cumplimiento por hábito',
          columns: ['Hábito', '%'],
          rows: [
            ['Agua', '86 %'],
            ['Lectura', '57 %'],
          ],
        }}
      >
        <BarList
          items={[
            { id: '1', name: 'Agua', ratio: 1, valueLabel: '100 %' },
            { id: '2', name: 'Lectura', ratio: 0.86, valueLabel: '86 %' },
            {
              id: '3',
              name: 'Estiramientos',
              ratio: 0.43,
              valueLabel: '43 %',
              atRisk: true,
              atRiskLabel: 'En riesgo',
            },
          ]}
        />
      </ChartCard>
      <ChartCard
        title="Por categoría"
        table={{ caption: 'Por categoría', columns: ['Categoría', '%'], rows: [['Salud', '80 %']] }}
      >
        <DonutChart
          centerValue="78 %"
          centerLabel="global"
          segments={[
            { id: '1', name: 'Salud', color: 'green', value: 45, valueLabel: '80 %' },
            { id: '2', name: 'Trabajo', color: 'orange', value: 30, valueLabel: '72 %' },
            { id: '3', name: 'Aprendizaje', color: 'violet', value: 25, valueLabel: '65 %' },
          ]}
        />
      </ChartCard>
      <ChartCard
        title="Tendencia semanal"
        table={{ caption: 'Tendencia', columns: ['Semana', '%'], rows: [['S45', '78 %']] }}
      >
        <TrendLine
          points={['S38', 'S39', 'S40', 'S41', 'S42', 'S43', 'S44', 'S45'].map((label, i) => ({
            label,
            value: 0.5 + i * 0.04,
          }))}
        />
      </ChartCard>
      <ChartCard
        title="Planeado vs. registrado"
        table={{
          caption: 'Planeado',
          columns: ['Hábito', 'Registrado'],
          rows: [['Socia invisible', '17 h de 20 h']],
        }}
      >
        <PlannedVsLogged
          legend={{ planned: 'Planeado', session: 'Sesión', manual: 'Manual' }}
          items={[
            {
              id: '1',
              name: 'Socia invisible',
              plannedMinutes: 1200,
              sessionMinutes: 840,
              manualMinutes: 180,
              valueLabel: '17 h de 20 h',
              caption: '14 h sesión · 3 h manual',
            },
          ]}
        />
      </ChartCard>
    </div>
  ),
};
