
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";

const API_BASE_URL = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

interface BackupRecord {
    server: string;
    backup_start_date: string | null;
    backup_finish_date: string | null;
    backup_duration_ms: number;
    backup_type: string;
    backup_size: number;
    database_name: string;
}

interface BackupGroup {
    server: string;
    database: string;
    backupType: string;
    records: BackupRecord[];
    latestBackup: BackupRecord | null;
    observedIntervalMs: number | null;
    elapsedMs: number | null;
    overdueThresholdMs: number | null;
    status: "On Track" | "Approaching Overdue" | "Overdue" | "Insufficient History";
}

function formatBackupSize(mb: number): string {
    if (!Number.isFinite(mb)) return "—";
    if (mb >= 1024 * 1024) return `${(mb / (1024 * 1024)).toFixed(2)} TB`;
    if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
    return `${mb.toFixed(2)} MB`;
}

function formatDuration(ms: number): string {
    if (!Number.isFinite(ms) || ms < 0) return "—";

    const seconds = Math.floor(ms / 1000);
    if (seconds < 60) return `${seconds} sec`;

    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} min ${seconds % 60} sec`;

    const hours = Math.floor(minutes / 60);
    return `${hours} hr ${minutes % 60} min`;
}

function formatInterval(ms: number | null): string {
    if (ms === null || !Number.isFinite(ms) || ms <= 0) return "—";

    const hours = ms / (1000 * 60 * 60);

    if (hours < 24) return `${hours.toFixed(1)} hours`;

    return `${(hours / 24).toFixed(1)} days`;
}

function formatDate(value: string | null): string {
    if (!value) return "—";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString();
}

function getApiErrorMessage(error: unknown): string {
    if (axios.isAxiosError(error)) {
        if (error.code === "ECONNABORTED") {
            return "The request timed out. Please try again.";
        }

        if (error.response) {
            const detail = error.response.data?.detail;
            return typeof detail === "string"
                ? detail
                : `API Error: ${error.response.status}`;
        }

        if (error.request) {
            return "Cannot connect to the backend. Check whether FastAPI is running.";
        }
    }

    return error instanceof Error
        ? error.message
        : "An unexpected error occurred.";
}

function KpiCard({
    label,
    value,
    description,
}: {
    label: string;
    value: string;
    description: string;
}) {
    return (
        <section className="rounded border border-[#dce1e7] bg-white p-4">
            <p className="text-xs font-bold text-gray-500">{label}</p>
            <p className="mt-2 break-words text-2xl font-extrabold text-[#17243a]">
                {value}
            </p>
            <p className="mt-1 text-xs text-gray-500">{description}</p>
        </section>
    );
}

function StatusBadge({
    status,
}: {
    status: BackupGroup["status"];
}) {
    const styles = {
        "On Track": "bg-green-50 text-green-700 border-green-200",
        "Approaching Overdue": "bg-yellow-50 text-yellow-800 border-yellow-200",
        "Overdue": "bg-red-50 text-red-700 border-red-200",
        "Insufficient History": "bg-gray-100 text-gray-600 border-gray-200",
    };

    return (
        <span className={`inline-flex whitespace-nowrap rounded border px-2 py-1 text-xs font-bold ${styles[status]}`}>
            {status}
        </span>
    );
}

function calculateMedian(values: number[]): number | null {
    if (values.length === 0) return null;

    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);

    if (sorted.length % 2 === 0) {
        return (sorted[middle - 1] + sorted[middle]) / 2;
    }

    return sorted[middle];
}

export default function BackupHistoryPage() {
    const [backups, setBackups] = useState<BackupRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState(0);

    const loadBackups = useCallback(async (isRefresh = false) => {
        const startTime = Date.now();

        setLoading(true);
        if (isRefresh) setRefreshing(true);
        setError(null);

        try {
            const response = await axios.get<BackupRecord[]>(
                `${API_BASE_URL}/backuphistory/all`,
                {
                    timeout: 15000,
                    params: { _refresh: Date.now() },
                    headers: {
                        "Cache-Control": "no-cache",
                        Pragma: "no-cache",
                    },
                }
            );

            if (!Array.isArray(response.data)) {
                throw new Error("The API did not return a valid backup list.");
            }

            setBackups(response.data);
        } catch (err) {
            setError(getApiErrorMessage(err));
        } finally {
            if (isRefresh) {
                const elapsed = Date.now() - startTime;
                const remaining = Math.max(0, 600 - elapsed);

                if (remaining > 0) {
                    await new Promise((resolve) => setTimeout(resolve, remaining));
                }
            }

            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        void loadBackups();
    }, [loadBackups]);

    // ==========================================
    // GENERAL BACKUP METRICS
    // ==========================================

    const metrics = useMemo(() => {
        const totalSize = backups.reduce(
            (sum, backup) => sum + (Number(backup.backup_size) || 0),
            0
        );

        const durations = backups
            .map((backup) => Number(backup.backup_duration_ms))
            .filter((duration) => Number.isFinite(duration) && duration >= 0);

        const latestBackup = backups.reduce<string | null>((latest, backup) => {
            const current = backup.backup_finish_date;

            if (!current) return latest;
            if (!latest) return current;

            return new Date(current).getTime() > new Date(latest).getTime()
                ? current
                : latest;
        }, null);

        return {
            totalBackups: backups.length,
            serverCount: new Set(backups.map((b) => b.server).filter(Boolean)).size,
            databaseCount: new Set(backups.map((b) => b.database_name).filter(Boolean)).size,
            totalSize,
            latestBackup,
            averageDuration:
                durations.length > 0
                    ? durations.reduce((sum, duration) => sum + duration, 0) / durations.length
                    : 0,
        };
    }, [backups]);

    // ==========================================
    // GROUP BACKUPS AND CALCULATE FREQUENCY
    // ==========================================

    const backupGroups = useMemo(() => {
        const groups = new Map<string, BackupRecord[]>();

        backups.forEach((backup) => {
            const server = (backup.server || "Unknown").trim();
            const database = (backup.database_name || "Unknown").trim();
            const backupType = (backup.backup_type || "Unknown").trim();

            // Group separately by server, database and backup type.
            const key = JSON.stringify([
                server.toLowerCase(),
                database.toLowerCase(),
                backupType.toLowerCase(),
            ]);

            if (!groups.has(key)) {
                groups.set(key, []);
            }

            groups.get(key)!.push(backup);
        });

        const now = Date.now();

        return Array.from(groups.values()).map((records): BackupGroup => {
            const sortedRecords = [...records].sort((a, b) => {
                const dateA = a.backup_finish_date
                    ? new Date(a.backup_finish_date).getTime()
                    : 0;

                const dateB = b.backup_finish_date
                    ? new Date(b.backup_finish_date).getTime()
                    : 0;

                return dateA - dateB;
            });

            const validRecords = sortedRecords.filter((record) => {
                if (!record.backup_finish_date) return false;

                return Number.isFinite(
                    new Date(record.backup_finish_date).getTime()
                );
            });

            const latestBackup = validRecords.length > 0
                ? validRecords[validRecords.length - 1]
                : null;

            // Calculate gaps between consecutive backup completion times.
            const intervals: number[] = [];

            for (let i = 1; i < validRecords.length; i++) {
                const previous = new Date(
                    validRecords[i - 1].backup_finish_date!
                ).getTime();

                const current = new Date(
                    validRecords[i].backup_finish_date!
                ).getTime();

                const gap = current - previous;

                if (gap > 0) {
                    intervals.push(gap);
                }
            }

            // Median is less affected by unusually long or short gaps.
            const observedIntervalMs = calculateMedian(intervals);

            const elapsedMs = latestBackup
                ? Math.max(
                    0,
                    now - new Date(latestBackup.backup_finish_date!).getTime()
                )
                : null;

            // POC rule: overdue threshold = 2 times observed interval.
            const overdueThresholdMs = observedIntervalMs !== null
                ? observedIntervalMs * 2
                : null;

            let status: BackupGroup["status"] = "Insufficient History";

            if (
                observedIntervalMs !== null &&
                observedIntervalMs > 0 &&
                elapsedMs !== null
            ) {
                const ratio = elapsedMs / observedIntervalMs;

                if (ratio < 1.5) {
                    status = "On Track";
                } else if (ratio <= 2) {
                    status = "Approaching Overdue";
                } else {
                    status = "Overdue";
                }
            }

            return {
                server: (records[0].server || "Unknown").trim(),
                database: (records[0].database_name || "Unknown").trim(),
                backupType: (records[0].backup_type || "Unknown").trim(),
                records: validRecords,
                latestBackup,
                observedIntervalMs,
                elapsedMs,
                overdueThresholdMs,
                status,
            };
        }).sort((a, b) => {
            const dateA = a.latestBackup?.backup_finish_date
                ? new Date(a.latestBackup.backup_finish_date).getTime()
                : 0;

            const dateB = b.latestBackup?.backup_finish_date
                ? new Date(b.latestBackup.backup_finish_date).getTime()
                : 0;

            return dateB - dateA;
        });
    }, [backups]);

    // ==========================================
    // HEALTH SUMMARY
    // ==========================================

    const healthMetrics = useMemo(() => ({
        total: backupGroups.length,
        onTrack: backupGroups.filter((g) => g.status === "On Track").length,
        approaching: backupGroups.filter((g) => g.status === "Approaching Overdue").length,
        overdue: backupGroups.filter((g) => g.status === "Overdue").length,
        insufficient: backupGroups.filter((g) => g.status === "Insufficient History").length,
    }), [backupGroups]);

    const kpis = [
        {
            label: "Total Backups",
            value: metrics.totalBackups.toLocaleString(),
            description: "Backup records returned by the API",
        },
        {
            label: "Servers",
            value: metrics.serverCount.toLocaleString(),
            description: "Distinct reporting servers",
        },
        {
            label: "Databases",
            value: metrics.databaseCount.toLocaleString(),
            description: "Distinct databases backed up",
        },
        {
            label: "Total Backup Size",
            value: formatBackupSize(metrics.totalSize / (1024 * 1024)),
            description: "Combined size of returned backup records",
        },
        {
            label: "Latest Backup",
            value: metrics.latestBackup ? formatDate(metrics.latestBackup) : "—",
            description: "Most recent backup finish date",
        },
        {
            label: "Average Duration",
            value: formatDuration(metrics.averageDuration),
            description: "Average recorded backup duration",
        },
    ];

    return (
        <div className="flex flex-col gap-5">

            {/* PAGE HEADER */}

            <div className="flex flex-wrap items-start justify-between gap-4 sm:items-center">
                <div>
                    <h1 className="text-[1.5rem] font-extrabold text-[#17243a]">
                        Backup History Monitoring
                    </h1>
                    <p className="mt-2 text-sm text-gray-500">
                        Monitor backup frequency, recent activity and estimated backup health.
                    </p>
                </div>

                <button
                    onClick={() => void loadBackups(true)}
                    disabled={loading || refreshing}
                    className="inline-flex h-8 items-center gap-2 rounded border border-[#315b86] bg-white px-3 text-xs font-medium text-[#315b86] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    <span className={refreshing ? "h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" : ""}>
                        {!refreshing && "↻"}
                    </span>
                    {refreshing ? "Refreshing..." : "Refresh"}
                </button>
            </div>

            {/* ERROR */}

            {error && (
                <div className="flex items-center justify-between gap-3 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                    <span>{error}</span>
                    <button
                        onClick={() => void loadBackups()}
                        className="rounded px-3 py-1 text-xs font-semibold hover:bg-red-100"
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* LOADING */}

            {loading && (
                <div className="flex items-center justify-center gap-3 py-16">
                    <span className="h-[22px] w-[22px] animate-spin rounded-full border-2 border-[#315b86] border-t-transparent" />
                    <span className="text-sm text-gray-500">
                        Loading backup information...
                    </span>
                </div>
            )}

            {!loading && !error && (
                <>
                    {backups.length === 0 ? (
                        <div className="rounded border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
                            The API returned no backup records.
                        </div>
                    ) : (
                        <>
                            {/* TAB NAVIGATION */}

                            <div className="border-b border-[#dce1e7]">
                                <div
                                    className="flex min-h-[42px] gap-1"
                                    role="tablist"
                                    aria-label="Backup history views"
                                >
                                    {[
                                        "Last Backup & Backup Frequency",
                                        "Backup Health / Overdue Monitoring",
                                    ].map((tab, index) => (
                                        <button
                                            key={tab}
                                            role="tab"
                                            aria-selected={activeTab === index}
                                            onClick={() => setActiveTab(index)}
                                            className={`relative min-h-[42px] px-4 text-[13px] font-semibold transition-colors ${
                                                activeTab === index
                                                    ? "font-extrabold text-[#244c76] after:absolute after:bottom-0 after:left-0 after:h-[3px] after:w-full after:bg-[#315b86]"
                                                    : "text-gray-600 hover:text-[#244c76]"
                                            }`}
                                        >
                                            {tab}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* ================================== */}
                            {/* TAB 1: LAST BACKUP & FREQUENCY     */}
                            {/* ================================== */}

                            {activeTab === 0 && (
                                <div className="flex flex-col gap-5">

                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                        {kpis.map((item) => (
                                            <KpiCard
                                                key={item.label}
                                                label={item.label}
                                                value={item.value}
                                                description={item.description}
                                            />
                                        ))}
                                    </div>

                                    <section className="overflow-hidden rounded border border-[#dce1e7] bg-white">
                                        <div className="border-b border-[#dce1e7] p-4">
                                            <h2 className="text-sm font-bold text-[#17243a]">
                                                Last Backup & Observed Frequency
                                            </h2>
                                            <p className="mt-1 text-xs text-gray-500">
                                                Latest backup and median historical interval for each server, database and backup type.
                                            </p>
                                        </div>

                                        <div className="overflow-x-auto">
                                            <table className="w-full min-w-[1050px] text-left text-xs">
                                                <thead className="bg-[#f5f7fa] text-gray-600">
                                                    <tr>
                                                        <th className="px-4 py-3 font-bold">Server</th>
                                                        <th className="px-4 py-3 font-bold">Database</th>
                                                        <th className="px-4 py-3 font-bold">Backup Type</th>
                                                        <th className="px-4 py-3 font-bold">Last Backup</th>
                                                        <th className="px-4 py-3 font-bold">Backup Size</th>
                                                        <th className="px-4 py-3 font-bold">Duration</th>
                                                        <th className="px-4 py-3 font-bold">Backup Count</th>
                                                        <th className="px-4 py-3 font-bold">Observed Frequency</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-[#edf0f3]">
                                                    {backupGroups.map((group, index) => (
                                                        <tr key={`${group.server}-${group.database}-${group.backupType}-${index}`} className="hover:bg-gray-50">
                                                            <td className="px-4 py-3 font-semibold text-[#26364b]">{group.server}</td>
                                                            <td className="px-4 py-3 text-gray-700">{group.database}</td>
                                                            <td className="px-4 py-3 text-gray-700">{group.backupType}</td>
                                                            <td className="px-4 py-3 text-gray-600">
                                                                {formatDate(group.latestBackup?.backup_finish_date ?? null)}
                                                            </td>
                                                            <td className="px-4 py-3 text-gray-600">
                                                                {group.latestBackup
                                                                    ? formatBackupSize(Number(group.latestBackup.backup_size) / (1024 * 1024))
                                                                    : "—"}
                                                            </td>
                                                            <td className="px-4 py-3 text-gray-600">
                                                                {group.latestBackup
                                                                    ? formatDuration(Number(group.latestBackup.backup_duration_ms))
                                                                    : "—"}
                                                            </td>
                                                            <td className="px-4 py-3 text-gray-600">
                                                                {group.records.length}
                                                            </td>
                                                            <td className="px-4 py-3 font-semibold text-[#315b86]">
                                                                {formatInterval(group.observedIntervalMs)}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </section>

                                    <p className="text-xs text-gray-500">
                                        Observed frequency is calculated using the median time between consecutive backup completion times. It is not an official configured backup schedule.
                                    </p>
                                </div>
                            )}

                            {/* ================================== */}
                            {/* TAB 2: BACKUP HEALTH               */}
                            {/* ================================== */}

                            {activeTab === 1 && (
                                <div className="flex flex-col gap-5">

                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                        <KpiCard
                                            label="On Track"
                                            value={healthMetrics.onTrack.toString()}
                                            description="Within the expected historical interval"
                                        />
                                        <KpiCard
                                            label="Approaching Overdue"
                                            value={healthMetrics.approaching.toString()}
                                            description="At least 1.5× the typical interval"
                                        />
                                        <KpiCard
                                            label="Overdue"
                                            value={healthMetrics.overdue.toString()}
                                            description="More than 2× the typical interval"
                                        />
                                        <KpiCard
                                            label="Insufficient History"
                                            value={healthMetrics.insufficient.toString()}
                                            description="Not enough valid records to estimate frequency"
                                        />
                                    </div>

                                    <section className="overflow-hidden rounded border border-[#dce1e7] bg-white">
                                        <div className="border-b border-[#dce1e7] p-4">
                                            <h2 className="text-sm font-bold text-[#17243a]">
                                                Backup Health Assessment
                                            </h2>
                                            <p className="mt-1 text-xs text-gray-500">
                                                Health is estimated by comparing elapsed time since the latest backup against its historical frequency.
                                            </p>
                                        </div>

                                        <div className="overflow-x-auto">
                                            <table className="w-full min-w-[1100px] text-left text-xs">
                                                <thead className="bg-[#f5f7fa] text-gray-600">
                                                    <tr>
                                                        <th className="px-4 py-3 font-bold">Server</th>
                                                        <th className="px-4 py-3 font-bold">Database</th>
                                                        <th className="px-4 py-3 font-bold">Backup Type</th>
                                                        <th className="px-4 py-3 font-bold">Last Backup</th>
                                                        <th className="px-4 py-3 font-bold">Time Since Backup</th>
                                                        <th className="px-4 py-3 font-bold">Typical Interval</th>
                                                        <th className="px-4 py-3 font-bold">Overdue Threshold</th>
                                                        <th className="px-4 py-3 font-bold">Health Status</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-[#edf0f3]">
                                                    {backupGroups.map((group, index) => (
                                                        <tr key={`${group.server}-${group.database}-${group.backupType}-${index}`} className="hover:bg-gray-50">
                                                            <td className="px-4 py-3 font-semibold text-[#26364b]">{group.server}</td>
                                                            <td className="px-4 py-3 text-gray-700">{group.database}</td>
                                                            <td className="px-4 py-3 text-gray-700">{group.backupType}</td>
                                                            <td className="px-4 py-3 text-gray-600">
                                                                {formatDate(group.latestBackup?.backup_finish_date ?? null)}
                                                            </td>
                                                            <td className="px-4 py-3 text-gray-600">
                                                                {group.elapsedMs !== null
                                                                    ? formatInterval(group.elapsedMs)
                                                                    : "—"}
                                                            </td>
                                                            <td className="px-4 py-3 text-gray-600">
                                                                {formatInterval(group.observedIntervalMs)}
                                                            </td>
                                                            <td className="px-4 py-3 text-gray-600">
                                                                {formatInterval(group.overdueThresholdMs)}
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <StatusBadge status={group.status} />
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </section>

                                    <section className="rounded border border-blue-200 bg-blue-50 p-4">
                                        <h3 className="text-xs font-bold text-blue-900">
                                            POC Health Classification Rules
                                        </h3>
                                        <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-blue-900 sm:grid-cols-2">
                                            <p><strong>On Track:</strong> Less than 1.5× typical interval.</p>
                                            <p><strong>Approaching Overdue:</strong> 1.5× to 2× typical interval.</p>
                                            <p><strong>Overdue:</strong> More than 2× typical interval.</p>
                                            <p><strong>Insufficient History:</strong> No usable historical interval.</p>
                                        </div>
                                        <p className="mt-3 text-xs text-blue-800">
                                            These are provisional dashboard rules, not your organization's official backup policy. This assessment does not identify failed backups.
                                        </p>
                                    </section>
                                </div>
                            )}
                        </>
                    )}
                </>
            )}
        </div>
    );
}
