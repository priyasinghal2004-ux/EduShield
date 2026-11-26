import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PredictionRecord } from '../types/index.ts';

interface ShapChartProps {
  prediction: PredictionRecord;
}

export function ShapChart({ prediction }: ShapChartProps) {
  const { contributions, summary, baseValue, modelSource } = prediction.shapExplanation;

  const chartData = contributions.map((item) => ({
    ...item,
    shortLabel: item.label.replace(' (%)', ''),
    signedValue: Number(item.shapValue.toFixed(4)),
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF3FB] pb-3">
        <div>
          <h4 className="text-sm font-bold text-[#0F2454]">
            SHAP Feature Attribution (Risk Impact)
          </h4>
          <p className="text-xs text-[#64789C] mt-0.5">
            Positive values (red) increase predicted academic risk; negative values (blue) act as protective factors.
          </p>
        </div>
        <div className="text-xs text-[#64789C] font-mono-tabular">
          Base Risk Value: {baseValue.toFixed(3)} · Source:{' '}
          {modelSource === 'synthetic_demonstration_dataset'
            ? 'Demonstration RF Model'
            : 'Pretrained RF Artifacts'}
        </div>
      </div>

      <div className="bg-[#F8FAFF] border border-[#E2EAF8] rounded-xl px-4 py-3 text-sm text-[#0F2454]">
        {summary}
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 8, right: 24, left: 24, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#EEF3FB" horizontal={false} />
            <XAxis
              type="number"
              tick={{ fontSize: 11, fill: '#64789C' }}
              tickFormatter={(v) => Number(v).toFixed(2)}
              stroke="#CBD5E1"
            />
            <YAxis
              type="category"
              dataKey="shortLabel"
              width={145}
              tick={{ fontSize: 12, fill: '#0F2454', fontWeight: 500 }}
              stroke="#CBD5E1"
            />
            <ReferenceLine x={0} stroke="#0F2454" strokeWidth={1.25} />
            <Tooltip
              formatter={(value) => {
                const n = Number(value);
                return [`${n >= 0 ? '+' : ''}${n.toFixed(4)}`, 'SHAP Risk Impact'];
              }}
              contentStyle={{
                backgroundColor: '#ffffff',
                borderColor: '#E2EAF8',
                color: '#0F2454',
                borderRadius: '10px',
                fontSize: '12px',
                boxShadow: '0 4px 12px rgba(15, 36, 84, 0.12)',
              }}
            />
            <Bar dataKey="signedValue" radius={[4, 4, 4, 4]} barSize={20}>
              {chartData.map((entry) => (
                <Cell
                  key={entry.feature}
                  fill={entry.signedValue >= 0 ? '#EF4444' : '#1D6FF2'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="overflow-x-auto border border-[#E5ECF8] rounded-xl">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#F8FAFF] border-b border-[#EEF3FB] text-[#64789C]">
              <th className="py-2.5 px-3 font-semibold">Feature</th>
              <th className="py-2.5 px-3 font-semibold text-right">Raw Value</th>
              <th className="py-2.5 px-3 font-semibold text-right">Scaled (Z)</th>
              <th className="py-2.5 px-3 font-semibold text-right">SHAP Risk Impact</th>
              <th className="py-2.5 px-3 font-semibold">Effect on Risk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF3FB] bg-white">
            {contributions.map((item) => (
              <tr key={item.feature} className="hover:bg-[#F7FAFF]">
                <td className="py-2 px-3 font-medium text-[#0F2454]">{item.label}</td>
                <td className="py-2 px-3 text-right font-mono-tabular text-[#35507D]">
                  {item.value}
                </td>
                <td className="py-2 px-3 text-right font-mono-tabular text-[#64789C]">
                  {item.scaledValue >= 0 ? '+' : ''}
                  {item.scaledValue.toFixed(2)}
                </td>
                <td
                  className={`py-2 px-3 text-right font-mono-tabular font-semibold ${
                    item.shapValue >= 0 ? 'text-[#DC2626]' : 'text-[#1D6FF2]'
                  }`}
                >
                  {item.shapValue >= 0 ? '+' : ''}
                  {item.shapValue.toFixed(4)}
                </td>
                <td className="py-2 px-3 text-[#35507D]">
                  {item.direction === 'increases_risk' ? 'Increases Risk' : 'Reduces Risk'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
