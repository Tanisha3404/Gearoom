import { useEffect, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../../api/client.js';
import { formatPrice } from '../../utils/format.js';
import { getErrorMessage } from '../../utils/errors.js';

// One series per chart, so a single brand colour (no legend needed - the chart title says what is plotted).
const SERIES = '#168a47';
const GRID = '#e5e7eb';
const TEXT_MUTED = '#6b7280';
const SURFACE = '#ffffff';
const RANGES = [[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days']];

const shortDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const longDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const axisMoney = (v) => (v >= 10000 ? `${v / 1000}K` : String(v));
const truncate = (s, n = 24) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// Hover readout: the value leads, the label follows.
function Readout({ active, payload, title, rows }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm shadow">
      <p className="text-xs text-gray-500">{title(d)}</p>
      {rows(d).map(([value, label, key]) => (
        <p key={label} className="mt-1 flex items-center gap-2">
          {key && <span className="inline-block h-0.5 w-3" style={{ background: SERIES }} />}
          <b>{value}</b> <span className="text-gray-500">{label}</span>
        </p>
      ))}
    </div>
  );
}

export default function SalesCharts() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [table, setTable] = useState(false);

  useEffect(() => {
    setLoading(true);
    api.get('/admin/stats/sales', { params: { days } })
      .then((r) => { setData(r.data); setError(''); })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [days]);

  if (error) return <p role="alert" className="mt-8 text-red-600">{error}</p>;
  if (!data) return <div className="mt-8 h-72 animate-pulse rounded-xl bg-gray-200" />;

  const total = data.daily.reduce((s, d) => s + d.revenue, 0);
  const orders = data.daily.reduce((s, d) => s + d.orders, 0);
  const noSales = orders === 0;

  return (
    <section className="mt-8">
      {/* filters: one row above the charts they control */}
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-xl font-extrabold">Sales</h2>
        <select aria-label="Date range" className="input !w-auto" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <button className="btn-outline !py-1.5" aria-pressed={table} onClick={() => setTable((t) => !t)}>{table ? 'Show charts' : 'View as table'}</button>
      </div>

      {/* while new data loads, the old charts stay in place, slightly faded */}
      <div className={`mt-4 grid gap-6 transition-opacity lg:grid-cols-5 ${loading ? 'opacity-60' : ''}`}>
        <div className="rounded-xl border border-gray-200 bg-white p-4 lg:col-span-3">
          <h3 className="font-bold">Revenue per day</h3>
          <p className="text-sm text-gray-500">{formatPrice(total)} from {orders} paid order{orders === 1 ? '' : 's'}</p>
          {table ? (
            <div className="mt-3 max-h-72 overflow-y-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-white text-gray-500"><tr><th className="py-1">Date</th><th>Orders</th><th className="text-right">Revenue</th></tr></thead>
                <tbody>{data.daily.map((d) => <tr key={d.date} className="border-t border-gray-100"><td className="py-1">{longDate(d.date)}</td><td>{d.orders}</td><td className="text-right">{formatPrice(d.revenue)}</td></tr>)}</tbody>
              </table>
            </div>
          ) : (
            <div className="mt-3 h-64" role="img" aria-label={`Revenue per day for the last ${days} days: ${formatPrice(total)} in total`}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.daily} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fill: TEXT_MUTED, fontSize: 12 }} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={28} />
                  <YAxis tickFormatter={axisMoney} tick={{ fill: TEXT_MUTED, fontSize: 12 }} tickLine={false} axisLine={false} width={44} allowDecimals={false} />
                  <Tooltip
                    cursor={{ stroke: TEXT_MUTED, strokeWidth: 1 }}
                    content={(p) => <Readout {...p} title={(d) => longDate(d.date)} rows={(d) => [[formatPrice(d.revenue), 'revenue', true], [d.orders, d.orders === 1 ? 'order' : 'orders']]} />}
                  />
                  <Area
                    type="linear" dataKey="revenue" stroke={SERIES} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
                    fill={SERIES} fillOpacity={0.1}
                    /* an end-dot on the latest day only, with a 2px surface ring */
                    dot={({ cx, cy, index, key }) => (index === data.daily.length - 1
                      ? <circle key={key} cx={cx} cy={cy} r={5} fill={SERIES} stroke={SURFACE} strokeWidth={2} />
                      : <g key={key} />)}
                    activeDot={{ r: 5, fill: SERIES, stroke: SURFACE, strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
          {noSales && !table && <p className="mt-1 text-sm text-gray-500">No paid orders in this period yet.</p>}
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 lg:col-span-2">
          <h3 className="font-bold">Top products by units sold</h3>
          <p className="text-sm text-gray-500">{RANGES.find(([v]) => v === days)[1]}</p>
          {data.top.length === 0 ? (
            <p className="mt-6 text-sm text-gray-500">Nothing sold in this period yet.</p>
          ) : table ? (
            <table className="mt-3 w-full text-left text-sm">
              <thead className="text-gray-500"><tr><th className="py-1">Product</th><th>Units</th><th className="text-right">Revenue</th></tr></thead>
              <tbody>{data.top.map((t) => <tr key={t.name} className="border-t border-gray-100"><td className="py-1">{t.name}</td><td>{t.units}</td><td className="text-right">{formatPrice(t.revenue)}</td></tr>)}</tbody>
            </table>
          ) : (
            <div className="mt-3 h-64" role="img" aria-label={`Top products: ${data.top.map((t) => `${t.name} ${t.units}`).join(', ')}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.top} layout="vertical" margin={{ top: 4, right: 36, bottom: 0, left: 0 }}>
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="name" width={150} tickFormatter={(v) => truncate(v)} tick={{ fill: '#374151', fontSize: 12 }} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(0,0,0,0.04)' }}
                    content={(p) => <Readout {...p} title={(d) => d.name} rows={(d) => [[d.units, d.units === 1 ? 'unit sold' : 'units sold'], [formatPrice(d.revenue), 'revenue']]} />}
                  />
                  <Bar dataKey="units" fill={SERIES} barSize={20} radius={[0, 4, 4, 0]}>
                    <LabelList dataKey="units" position="right" style={{ fill: '#374151', fontSize: 12, fontWeight: 700 }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}