"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import axios from "axios";

import {
    Chart as ChartJS,
    ArcElement,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    BarElement,
} from "chart.js";
import { Doughnut, Bar } from "react-chartjs-2";
import type { ChartOptions } from "chart.js";

ChartJS.register(
    ArcElement,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    BarElement
);

const API_BASE_URL = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

interface Drive {
    Server: string;
    Drive_Letter: string;
    TotalSpace: number;
    FreeSpace: number;
    FreePct: number;
}

interface GroupedServer {
    server: string;
    drives: Drive[];
}

interface ServerSummary {
    server: string;
    drives: number;
    total: number;
    used: number;
    free: number;
    usedPct: number;
}

function formatStorage(mb: number): string {
    if (!Number.isFinite(mb)) return "—";
    if (mb >= 1024 * 1024) return `${(mb / (1024 * 1024)).toFixed(1)} TB`;
    if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
    return `${mb.toFixed(0)} MB`;
}

function getNumbers(drive: Drive) {
    const total = Math.max(0, Number(drive.TotalSpace) || 0);
    const free = Math.min(total, Math.max(0, Number(drive.FreeSpace) || 0));
    const used = total - free;
    const freePct = total > 0 ? (free / total) * 100 : 0;
    const usedPct = total > 0 ? (used / total) * 100 : 0;
    return { total, free, used, freePct, usedPct };
}

function getHealthColor(freePct: number) {
    if (freePct < 10) {
        return { bar: "#a83232", bg: "#f2dada", text: "#8b2525", label: "CRITICAL" };
    }
    if (freePct < 20) {
        return { bar: "#b78319", bg: "#f5e9c9", text: "#89620d", label: "WARNING" };
    }
    return { bar: "#397747", bg: "#dcebdd", text: "#32663d", label: "HEALTHY" };
}

function getHealth(freePct: number) {
    if (freePct < 10) return { label: "Critical", className: "bg-red-100 text-red-700" };
    if (freePct < 20) return { label: "Warning", className: "bg-amber-100 text-amber-800" };
    return { label: "Healthy", className: "bg-green-100 text-green-800" };
}

function getApiErrorMessage(error: unknown): string {
    if (axios.isAxiosError(error)) {
        if (error.code === "ECONNABORTED") return "The request timed out. Please try again.";
        if (error.response) {
            const detail = error.response.data?.detail;
            return typeof detail === "string" ? detail : `API Error: ${error.response.status}`;
        }
        if (error.request) return "Cannot connect to the backend. Check whether FastAPI is running.";
    }
    return error instanceof Error ? error.message : "An unexpected error occurred.";
}

function Icon({ name, className = "" }: { name: "search" | "refresh" | "storage" | "server" | "data" | "warning"; className?: string }) {
    const paths: Record<string, ReactNode> = {
        search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
        refresh: <><path d="M20 7v5h-5" /><path d="M4.9 9a7.5 7.5 0 0 1 12.4-2L20 12M4 17v-5h5" /><path d="M19.1 15a7.5 7.5 0 0 1-12.4 2L4 12" /></>,
        storage: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></>,
        server: <><rect x="3" y="3" width="18" height="8" rx="1.5" /><rect x="3" y="13" width="18" height="8" rx="1.5" /><path d="M7 7h.01M7 17h.01M11 7h6M11 17h6" /></>,
        data: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-5 3 2 5-7" /></>,
        warning: <><path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4m0 4h.01" /></>,
    };

    return (
        <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className={className}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            {paths[name]}
        </svg>
    );
}

function ProgressBar({ value, color, track = "#e5e9ed", height = 4 }: { value: number; color: string; track?: string; height?: number }) {
    return (
        <div className="w-full overflow-hidden rounded-[4px]" style={{ height, minHeight: height, maxHeight: height, backgroundColor: track }}>
            <div className="h-full rounded-[4px] transition-[width] duration-300" style={{ width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: color }} />
        </div>
    );
}

function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
    return <section className={`rounded border border-[#dce1e7] bg-white p-4 shadow-none ${className}`}>{children}</section>;
}

function StorageExplorer({
    servers,
    searchTerm,
    setSearchTerm,
    loading,
    error,
    onRefresh,
    totalServers,
}: {
    servers: GroupedServer[];
    searchTerm: string;
    setSearchTerm: (value: string) => void;
    loading: boolean;
    error: string | null;
    onRefresh: () => void;
    totalServers: number;
}) {
    const filteredServers = useMemo(() => {
        const term = searchTerm.toLowerCase().trim();
        return servers.filter((server) => server.server.toLowerCase().includes(term));
    }, [servers, searchTerm]);

    return (
        <div className="w-full min-w-0">
            <section className="mb-4 overflow-hidden rounded-[6px] border border-[#c5ced8] bg-white shadow-none">
                <div className="border-b border-[#aebbc9] bg-[#d6e5ef] px-4 py-[9.6px]">
                    <h2 className="text-[13px] font-bold text-[#172d46]">Server Search</h2>
                </div>
                <div className="p-4">
                    <div className="relative w-full sm:w-[300px]">
                        <Icon name="search" className="absolute left-2.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#647386]" />
                        <input
                            type="text"
                            placeholder="Search server..."
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                            className="h-[34px] w-full rounded-[6px] border border-gray-300 bg-white pl-8 pr-3 text-[11px] text-gray-800 outline-none focus:border-[#315b86] focus:ring-1 focus:ring-[#315b86]"
                        />
                    </div>
                    <p className="mt-1 text-[11px] text-[#647386]">Showing {filteredServers.length} of {totalServers} servers</p>
                </div>
            </section>

            {loading && (
                <div className="rounded-[2px] border border-gray-200 bg-white p-6">
                    <p className="mb-2 text-[13px]">Loading storage information...</p>
                    <div className="h-1 w-full overflow-hidden rounded bg-gray-200"><div className="h-full w-1/2 animate-pulse bg-[#315b86]" /></div>
                </div>
            )}

            {!loading && error && (
                <div className="mb-4 flex items-center justify-between gap-3 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                    <span>{error}</span>
                    <button onClick={onRefresh} className="rounded px-3 py-1 text-xs font-semibold hover:bg-red-100">Retry</button>
                </div>
            )}

            {!loading && !error && filteredServers.length === 0 && (
                <div className="rounded-[2px] border border-[#c5ced8] bg-white px-4 py-12 text-center">
                    <Icon name="storage" className="mx-auto mb-2 h-[42px] w-[42px] text-[#8295a9]" />
                    <p className="font-bold text-[#172d46]">{servers.length === 0 ? "No storage records available" : "No matching servers found"}</p>
                    <p className="mt-0.5 text-xs text-[#647386]">{servers.length === 0 ? "The API returned no drive information." : "Try searching with a different server name."}</p>
                </div>
            )}

            {!loading && !error && filteredServers.length > 0 && (
                <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {filteredServers.map((server) => {
                        const totalCapacity = server.drives.reduce((sum, drive) => sum + Number(drive.TotalSpace || 0), 0);
                        const criticalCount = server.drives.filter((drive) => Number(drive.FreePct) < 10).length;
                        return (
                            <article key={server.server} className="h-full overflow-hidden rounded-[6px] border border-[#b8c5d2] bg-white shadow-none">
                                <div className="flex items-center justify-between gap-2 border-b border-[#aebbc9] bg-[#d6e5ef] px-[9.6px] py-[5.6px]">
                                    <div className="min-w-0">
                                        <h3 className="break-words text-[13px] font-bold text-[#172d46]">{server.server}</h3>
                                        <p className="mt-[3px] text-[10px] text-[#647386]">{server.drives.length} Drives | {formatStorage(totalCapacity)} Total</p>
                                    </div>
                                    <span className={`shrink-0 rounded-[4px] border px-2 py-[3px] text-[10px] font-bold ${criticalCount > 0 ? "border-[#e4baba] bg-[#f2dada] text-[#8b2525]" : "border-[#b9d4bf] bg-[#dcebdd] text-[#32663d]"}`}>
                                        {`${criticalCount} Critical`}
                                    </span>
                                </div>
                                <div className="px-3 py-2.5">
                                    {server.drives.map((drive, index) => {
                                        const freePct = Math.min(100, Math.max(0, Number(drive.FreePct) || 0));
                                        const usedPct = 100 - freePct;
                                        const colors = getHealthColor(freePct);
                                        return (
                                            <div key={`${server.server}-${drive.Drive_Letter}`} className={index === server.drives.length - 1 ? "" : "mb-2.5"}>
                                                <div className="mb-1 flex items-center justify-between gap-2">
                                                    <span className="text-xs font-bold text-[#263445]">{drive.Drive_Letter.toUpperCase()}</span>
                                                    <span className="rounded-[2px] px-2 py-[3px] text-[10px] font-bold" style={{ color: colors.text, backgroundColor: colors.bg }}>{freePct.toFixed(0)}% Free</span>
                                                </div>
                                                <ProgressBar value={usedPct} color={colors.bar} />
                                                <div className="mt-1 flex justify-between gap-1 text-[10px] text-[#647386]">
                                                    <span>{formatStorage(Number(drive.FreeSpace) || 0)} Free</span>
                                                    <span>{formatStorage(Number(drive.TotalSpace) || 0)} Total</span>
                                                </div>
                                                <p className="mt-0.5 text-[9px] font-bold" style={{ color: colors.text }}>{colors.label}</p>
                                                {index !== server.drives.length - 1 && <div className="mt-2 border-t border-[#e0e5eb]" />}
                                            </div>
                                        );
                                    })}
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default function StoragePage() {
    const [drives, setDrives] = useState<Drive[]>([]);
    const [activeTab, setActiveTab] = useState(0);
    const [searchTerm, setSearchTerm] = useState("");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadDrives = useCallback(async (isRefresh = false) => {
        console.log("Storage refresh triggered");
        const startTime = Date.now();
        setLoading(true);
        if (isRefresh) setRefreshing(true);
        setError(null);

        try {
            const response = await axios.get<Drive[]>(`${API_BASE_URL}/drivespace/all`, {
                timeout: 15000,
                params: { _refresh: Date.now() },
                headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
            });

            console.log("Storage API response:", response.data);
            if (!Array.isArray(response.data)) throw new Error("The API did not return a valid drive list.");
            setDrives(response.data);
        } catch (err) {
            console.error("Storage refresh failed:", err);
            setError(getApiErrorMessage(err));
        } finally {
            if (isRefresh) {
                const elapsed = Date.now() - startTime;
                const remaining = Math.max(0, 600 - elapsed);
                if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
            }
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => { void loadDrives(); }, [loadDrives]);

    const groupedServers = useMemo<GroupedServer[]>(() => {
        const grouped = drives.reduce<Record<string, Drive[]>>((acc, drive) => {
            (acc[drive.Server] ??= []).push(drive);
            return acc;
        }, {});

        return Object.entries(grouped)
            .map(([server, serverDrives]) => {
                // Sort drives within each server by severity:
                // Critical -> Warning -> Healthy.
                // Within each severity group, show the lowest free-space percentage first.
                const sortedDrives = [...serverDrives].sort((a, b) => {
                    const aFreePct = getNumbers(a).freePct;
                    const bFreePct = getNumbers(b).freePct;
                    const aSeverity = aFreePct < 10 ? 0 : aFreePct < 20 ? 1 : 2;
                    const bSeverity = bFreePct < 10 ? 0 : bFreePct < 20 ? 1 : 2;

                    return (
                        aSeverity - bSeverity ||
                        aFreePct - bFreePct ||
                        a.Drive_Letter.localeCompare(b.Drive_Letter)
                    );
                });

                const freePercentages = sortedDrives.map(
                    (drive) => getNumbers(drive).freePct
                );

                return {
                    server,
                    drives: sortedDrives,
                    criticalCount: freePercentages.filter((freePct) => freePct < 10).length,
                    warningCount: freePercentages.filter(
                        (freePct) => freePct >= 10 && freePct < 20
                    ).length,
                    worstFreePct: Math.min(...freePercentages),
                };
            })
            // Prioritize servers with the greatest storage risk.
            .sort((a, b) =>
                b.criticalCount - a.criticalCount ||
                b.warningCount - a.warningCount ||
                a.worstFreePct - b.worstFreePct ||
                a.server.localeCompare(b.server)
            )
            .map(({ server, drives: serverDrives }) => ({
                server,
                drives: serverDrives,
            }));
    }, [drives]);

    const metrics = useMemo(() => {
        const totals = drives.reduce((acc, drive) => {
            const values = getNumbers(drive);
            acc.total += values.total;
            acc.used += values.used;
            acc.free += values.free;
            return acc;
        }, { total: 0, used: 0, free: 0 });

        const critical = drives.filter((drive) => getNumbers(drive).freePct < 10);
        const warning = drives.filter((drive) => {
            const freePct = getNumbers(drive).freePct;
            return freePct >= 10 && freePct < 20;
        });
        const healthy = drives.filter((drive) => getNumbers(drive).freePct >= 20);

        return {
            ...totals,
            serverCount: new Set(drives.map((drive) => drive.Server)).size,
            driveCount: drives.length,
            usedPct: totals.total > 0 ? (totals.used / totals.total) * 100 : 0,
            critical,
            warning,
            healthy,
        };
    }, [drives]);

    const serverSummaries = useMemo<ServerSummary[]>(() => groupedServers
        .map(({ server, drives: serverDrives }) => {
            const totals = serverDrives.reduce((acc, drive) => {
                const values = getNumbers(drive);
                acc.total += values.total;
                acc.used += values.used;
                acc.free += values.free;
                return acc;
            }, { total: 0, used: 0, free: 0 });

            return {
                server,
                drives: serverDrives.length,
                ...totals,
                usedPct: totals.total > 0 ? (totals.used / totals.total) * 100 : 0,
            };
        })
        .sort((a, b) => b.total - a.total), [groupedServers]);

    const attentionDrives = useMemo(() => drives
        .filter((drive) => getNumbers(drive).freePct < 20)
        .sort((a, b) => getNumbers(a).freePct - getNumbers(b).freePct), [drives]);

    const criticalCount = metrics.critical.length;
    const warningCount = metrics.warning.length;

    // ==========================================
    // CHART 1: OVERALL CAPACITY UTILIZATION
    // ==========================================

    const utilizationChartData = {
        labels: ["Used Capacity", "Free Capacity"],
        datasets: [
            {
                data: [metrics.used, metrics.free],
                backgroundColor: ["#315b86", "#dce4ed"],
                borderWidth: 0,
                hoverOffset: 0,
            },
        ],
    };

    const utilizationChartOptions: ChartOptions<"doughnut"> = {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "80%",
        plugins: {
            legend: {
                display: false,
            },
            tooltip: {
                enabled: false,
            },
        },
    };

    // ==========================================
    // CHART 2: DRIVE HEALTH DISTRIBUTION
    // ==========================================

    const healthChartData = {
        labels: ["Healthy", "Warning", "Critical"],
        datasets: [
            {
                data: [
                    metrics.healthy.length,
                    metrics.warning.length,
                    metrics.critical.length,
                ],
                backgroundColor: ["#39804a", "#bd8618", "#bd3030"],
                borderWidth: 0,
                hoverOffset: 6,
            },
        ],
    };

    const healthChartOptions: ChartOptions<"doughnut"> = {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "68%",
        plugins: {
            legend: {
                position: "bottom",
                labels: {
                    usePointStyle: true,
                    pointStyle: "circle",
                    padding: 18,
                    font: {
                        size: 11,
                    },
                },
            },
            tooltip: {
                callbacks: {
                    label: (context) =>
                        `${context.label}: ${Number(context.raw)} drives`,
                },
            },
        },
    };

    // ==========================================
    // CHART 3: SERVER-WISE CAPACITY
    // ==========================================

    const serverChartData = {
        labels: serverSummaries.map((server) => server.server),
        datasets: [
            {
                label: "Used Capacity",
                data: serverSummaries.map((server) => server.usedPct),
                backgroundColor: serverSummaries.map((server) =>
                    server.usedPct >= 90
                        ? "#bd3030"
                        : server.usedPct >= 80
                            ? "#dba12c"
                            : "#315b86"
                ),
                borderRadius: 4,
                barThickness: 18,
                maxBarThickness: 22,
            },
        ],
    };

    const serverChartOptions: ChartOptions<"bar"> = {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: false,
            },
            tooltip: {
                callbacks: {
                    label: (context) => {
                        const server = serverSummaries[context.dataIndex];

                        return [
                            `Used Capacity: ${Number(context.raw).toFixed(1)}%`,
                            `Used Storage: ${formatStorage(server.used)}`,
                            `Free Storage: ${formatStorage(server.free)}`,
                        ];
                    },
                },
            },
        },
        scales: {
            x: {
                beginAtZero: true,
                min: 0,
                max: 100,
                ticks: {
                    stepSize: 20,
                    callback: (value) => `${value}%`,
                    font: {
                        size: 10,
                    },
                },
                grid: {
                    color: "#edf0f3",
                },
            },
            y: {
                grid: {
                    display: false,
                },
                ticks: {
                    autoSkip: false,
                    font: {
                        size: 11,
                    },
                },
            },
        },
    };

    const kpis = [
        { label: "Total Servers", value: metrics.serverCount.toLocaleString(), description: "Servers reporting drives", icon: "server" as const },
        { label: "Total Drives", value: metrics.driveCount.toLocaleString(), description: "Monitored drives", icon: "storage" as const },
        { label: "Total Capacity", value: formatStorage(metrics.total), description: "Combined drive capacity", icon: "data" as const },
        { label: "Overall Utilization", value: `${metrics.usedPct.toFixed(1)}%`, description: `${formatStorage(metrics.used)} used`, icon: "data" as const },
    ];

    return (
        <div className="flex flex-col gap-5">
            {/* PAGE HEADING */}
            <div className="flex flex-wrap items-start justify-between gap-4 sm:items-center">
                <div>
                    <h1 className="text-[1.5rem] font-extrabold text-[#17243a]">DriveSpace Table Monitoring</h1>
                    <p className="mt-2 text-sm text-gray-500">Monitor storage capacity, utilization and server drive health.</p>
                </div>
                <button
                    onClick={() => void loadDrives(true)}
                    disabled={refreshing || loading}
                    className="inline-flex h-8 items-center gap-2 rounded border border-[#315b86] bg-white px-3 text-xs font-medium text-[#315b86] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {refreshing ? <span className="h-[15px] w-[15px] animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Icon name="refresh" className="h-4 w-4" />}
                    {refreshing ? "Refreshing..." : "Refresh"}
                </button>
            </div>

            {/* API ERROR */}
            {error && (
                <div className="flex items-center justify-between gap-3 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                    <span>{error}</span>
                    <button onClick={() => void loadDrives()} className="rounded px-3 py-1 text-xs font-semibold hover:bg-red-100">Retry</button>
                </div>
            )}

            {/* LOADING */}
            {loading && (
                <div className="flex items-center justify-center gap-3 py-16">
                    <span className="h-[22px] w-[22px] animate-spin rounded-full border-2 border-[#315b86] border-t-transparent" />
                    <span className="text-sm text-gray-500">Loading storage information...</span>
                </div>
            )}

            {!loading && !error && (
                <>
                    {/* TABS */}
                    <div className="border-b border-[#dce1e7]">
                        <div className="flex min-h-[42px] gap-1" role="tablist" aria-label="Storage views">
                            {["Storage Dashboard", "Storage Explorer"].map((tab, index) => (
                                <button
                                    key={tab}
                                    role="tab"
                                    aria-selected={activeTab === index}
                                    onClick={() => setActiveTab(index)}
                                    className={`relative min-h-[42px] px-4 text-[13px] font-semibold transition-colors ${activeTab === index ? "font-extrabold text-[#244c76] after:absolute after:bottom-0 after:left-0 after:h-[3px] after:w-full after:bg-[#315b86]" : "text-gray-600 hover:text-[#244c76]"}`}
                                >
                                    {tab}
                                </button>
                            ))}
                        </div>
                    </div>

                    {drives.length === 0 ? (
                        <div className="rounded border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">The API returned no drive records.</div>
                    ) : (
                        <>
                            {/* STORAGE DASHBOARD */}
                            {activeTab === 0 && (
                                <div className="flex flex-col gap-5">
                                    {/* KPI CARDS */}
                                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                                        {kpis.map((item) => (
                                            <Panel key={item.label}>
                                                <div className="flex justify-between">
                                                    <span className="text-xs font-bold text-gray-500">{item.label}</span>
                                                    <Icon name={item.icon} className="h-5 w-5 text-[#315b86]" />
                                                </div>
                                                <p className="mt-2 text-2xl font-extrabold text-[#17243a]">{item.value}</p>
                                                <p className="text-xs text-gray-500">{item.description}</p>
                                            </Panel>
                                        ))}
                                    </div>

                                    {/* HEALTH SUMMARY */}
                                    <Panel>
                                        <h2 className="text-base font-extrabold text-gray-900">Drive Health Summary</h2>
                                        <p className="text-xs text-gray-500">Classification based on available free space.</p>
                                        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                                            {[
                                                { label: "Healthy", count: metrics.healthy.length, color: "#39804a", bg: "#e1eee4" },
                                                { label: "Warning", count: warningCount, color: "#bd8618", bg: "#fbf0d6" },
                                                { label: "Critical", count: criticalCount, color: "#bd3030", bg: "#f8e1e1" },
                                            ].map((item) => (
                                                <div key={item.label} className="border-l-4 p-3" style={{ backgroundColor: item.bg, borderLeftColor: item.color }}>
                                                    <p className="text-xs text-gray-700">{item.label} Drives</p>
                                                    <p className="text-2xl font-extrabold" style={{ color: item.color }}>{item.count}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </Panel>

                                    {/* CHART.JS VISUALIZATIONS */}
                                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">

                                        {/* CHART 1: OVERALL CAPACITY UTILIZATION */}
                                        <Panel className="flex h-full flex-col">
                                            <h2 className="text-base font-extrabold text-gray-900">
                                                Overall Capacity Utilization
                                            </h2>
                                            <p className="text-xs text-gray-500">
                                                Used capacity compared with free capacity.
                                            </p>

                                            <div className="flex flex-1 flex-col justify-center">
                                                <div className="relative mx-auto mt-4 h-[230px] w-full max-w-[300px]">
                                                    <Doughnut
                                                        data={utilizationChartData}
                                                        options={utilizationChartOptions}
                                                    />
                                                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                                                        <p className="text-2xl font-extrabold text-gray-900">
                                                            {metrics.usedPct.toFixed(1)}%
                                                        </p>
                                                        <p className="text-xs text-gray-500">Used</p>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="mt-5 flex w-full flex-col gap-3">
                                                {[
                                                    { label: "Used Capacity", value: metrics.used, color: "#315b86" },
                                                    { label: "Free Capacity", value: metrics.free, color: "#dce4ed" },
                                                    { label: "Total Capacity", value: metrics.total, color: null },
                                                ].map((item, index) => (
                                                    <div key={item.label}>
                                                        {index === 2 && <div className="mb-2 border-t border-gray-200" />}
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center gap-2">
                                                                {item.color && (
                                                                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                                                                )}
                                                                <span className={index === 2 ? "text-sm font-bold" : "text-sm"}>
                                                                    {item.label}
                                                                </span>
                                                            </div>
                                                            <span className="text-sm font-bold">{formatStorage(item.value)}</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </Panel>

                                        {/* CHART 2: SERVER-WISE CAPACITY */}
                                        <Panel className="flex hp-full flex-col">
                                            <h2 className="text-base font-extrabold text-gray-900">
                                                Server-wise Capacity
                                            </h2>
                                            <p className="text-xs text-gray-500">
                                                Servers ranked by total drive capacity. Color indicates storage utilization risk.
                                            </p>

                                            <div className="mt-4 max-h-[450px] overflow-y-auto rounded border border-[#c5ced8] p-3">
                                                <div
                                                    className="min-w-0"
                                                    style={{
                                                        height: `${Math.max(220, serverSummaries.length * 38)}px`,
                                                    }}
                                                >
                                                    <Bar
                                                        data={serverChartData}
                                                        options={serverChartOptions}
                                                    />
                                                </div>
                                            </div>

                                            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                                                {[
                                                    { label: "Normal", color: "#315b86" },
                                                    { label: "High (80–89%)", color: "#bd8618" },
                                                    { label: "Critical (90%+)", color: "#bd3030" },
                                                ].map((item) => (
                                                    <div key={item.label} className="flex items-center gap-2">
                                                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                                                        <span className="text-[11px] text-gray-600">{item.label}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </Panel>
                                    </div>

                                    {/* LOWEST FREE-SPACE DRIVES */}
                                    <section className="overflow-hidden rounded border border-[#dce1e7] bg-white">
                                        <div className="flex items-center gap-2 p-4">
                                            <Icon name="warning" className="h-5 w-5 text-amber-600" />
                                            <div>
                                                <h2 className="text-base font-extrabold text-gray-900">Drives Requiring Attention</h2>
                                                <p className="text-xs text-gray-500">Critical and warning drives ranked by free-space percentage.</p>
                                            </div>
                                        </div>
                                        <div className="border-t border-gray-200" />
                                        <div className="overflow-x-auto">
                                            <table className="w-full border-collapse text-sm">
                                                <thead className="bg-[#f5f7fa]">
                                                    <tr>
                                                        {["Server", "Drive", "Total", "Used", "Free", "Free %", "Status"].map((heading, index) => (
                                                            <th key={heading} className={`whitespace-nowrap px-4 py-3 text-left font-extrabold text-gray-800 ${index >= 2 && index <= 5 ? "text-right" : ""}`}>{heading}</th>
                                                        ))}
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {attentionDrives.length === 0 ? (
                                                        <tr><td colSpan={7} className="px-4 py-8 text-center font-semibold text-green-700">All drives are healthy. No critical or warning drives found.</td></tr>
                                                    ) : attentionDrives.map((drive, index) => {
                                                        const values = getNumbers(drive);
                                                        const health = getHealth(values.freePct);
                                                        return (
                                                            <tr key={`${drive.Server}-${drive.Drive_Letter}-${index}`} className="border-t border-gray-100">
                                                                <td className="whitespace-nowrap px-4 py-3">{drive.Server}</td>
                                                                <td className="px-4 py-3 font-bold">{drive.Drive_Letter}</td>
                                                                <td className="whitespace-nowrap px-4 py-3 text-right">{formatStorage(values.total)}</td>
                                                                <td className="whitespace-nowrap px-4 py-3 text-right">{formatStorage(values.used)}</td>
                                                                <td className="whitespace-nowrap px-4 py-3 text-right">{formatStorage(values.free)}</td>
                                                                <td className="px-4 py-3 text-right">{values.freePct.toFixed(1)}%</td>
                                                                <td className="px-4 py-3"><span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${health.className}`}>{health.label}</span></td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </section>
                                </div>
                            )}

                            {/* STORAGE EXPLORER TAB */}
                            {activeTab === 1 && (
                                <StorageExplorer
                                    servers={groupedServers}
                                    searchTerm={searchTerm}
                                    setSearchTerm={setSearchTerm}
                                    loading={loading}
                                    error={error}
                                    onRefresh={() => void loadDrives(true)}
                                    totalServers={groupedServers.length}
                                />
                            )}
                        </>
                    )}
                </>
            )}
        </div>
    );
}
