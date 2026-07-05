"use client";

import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { api } from "@/lib/api";
import type { Analytics } from "@/lib/types";
import { Card, Spinner, StatCard, SectionTitle } from "@/components/ui";
import { PageHeader } from "@/components/PageHeader";
import { compact } from "@/lib/utils";
import { TrendingUp, CheckCircle2, Zap, Clock } from "lucide-react";

const ACCENT = "#6d4aff";

export default function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);

  useEffect(() => {
    api.getAnalytics().then(setData);
  }, []);

  if (!data) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner className="text-accent" />
      </div>
    );
  }

  const { kpis } = data;

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" subtitle="How your brand is compounding." />

      {/* KPI grid */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label="Engagement growth"
          value={`+${kpis.engagementGrowth}%`}
          hint="vs previous period"
          icon={<TrendingUp size={16} />}
        />
        <StatCard
          label="Approval rate"
          value={`${kpis.approvalRate}%`}
          icon={<CheckCircle2 size={16} />}
        />
        <StatCard
          label="Autopilot adoption"
          value={`${kpis.autopilotAdoption}%`}
          icon={<Zap size={16} />}
        />
        <StatCard
          label="Time saved"
          value={`${kpis.timeSavedHours}h`}
          hint="this month"
          icon={<Clock size={16} />}
        />
      </div>

      {/* Engagement growth */}
      <Card className="p-5">
        <SectionTitle title="Engagement (impressions / week)" />
        <ChartFrame>
          <AreaChart data={data.engagementGrowth}>
            <defs>
              <linearGradient id="eng" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={ACCENT} stopOpacity={0.35} />
                <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--border))" vertical={false} />
            <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={(v) => compact(v as number)} tick={axisTick} axisLine={false} tickLine={false} width={36} />
            <Tooltip content={<TipBox suffix=" impressions" />} />
            <Area type="monotone" dataKey="value" stroke={ACCENT} strokeWidth={2.5} fill="url(#eng)" />
          </AreaChart>
        </ChartFrame>
      </Card>

      {/* Posting consistency */}
      <Card className="p-5">
        <SectionTitle title="Posting consistency (posts / week)" />
        <ChartFrame>
          <BarChart data={data.postingConsistency}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--border))" vertical={false} />
            <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis tick={axisTick} axisLine={false} tickLine={false} width={24} allowDecimals={false} />
            <Tooltip content={<TipBox suffix=" posts" />} cursor={{ fill: "rgb(var(--accent-soft))" }} />
            <Bar dataKey="value" fill={ACCENT} radius={[6, 6, 0, 0]} />
          </BarChart>
        </ChartFrame>
      </Card>

      {/* Confidence trend */}
      <Card className="p-5">
        <SectionTitle title="Brand Confidence trend" />
        <ChartFrame>
          <LineChart data={data.confidenceTrend}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--border))" vertical={false} />
            <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis domain={[0, 100]} tick={axisTick} axisLine={false} tickLine={false} width={28} />
            <Tooltip content={<TipBox suffix=" / 100" />} />
            <Line type="monotone" dataKey="value" stroke={ACCENT} strokeWidth={2.5} dot={{ r: 3, fill: ACCENT }} />
          </LineChart>
        </ChartFrame>
      </Card>

      {/* Status breakdown */}
      <Card className="p-5">
        <SectionTitle title="Content pipeline" />
        <div className="space-y-2">
          {data.statusBreakdown.map((s) => {
            const max = Math.max(...data.statusBreakdown.map((x) => x.count), 1);
            return (
              <div key={s.status} className="flex items-center gap-3">
                <span className="w-20 text-xs capitalize text-muted">{s.status}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${(s.count / max) * 100}%` }}
                  />
                </div>
                <span className="w-6 text-right text-xs font-semibold tabular-nums">{s.count}</span>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

const axisTick = { fontSize: 11, fill: "rgb(var(--muted))" };

function ChartFrame({ children }: { children: React.ReactElement }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

function TipBox({
  active,
  payload,
  label,
  suffix,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
  suffix?: string;
}) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-soft">
      <div className="font-semibold">{label}</div>
      <div className="text-accent">
        {compact(payload[0].value)}
        {suffix}
      </div>
    </div>
  );
}
