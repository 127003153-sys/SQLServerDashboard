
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

export default function BackupHistoryPage() {
    const [backups, setBackups] = useState<BackupRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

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
            serverCount: new Set(backups.map((backup) => backup.server).filter(Boolean)).size,
            databaseCount: new Set(
                backups.map((backup) => backup.database_name).filter(Boolean)
            ).size,
            totalSize,
            latestBackup,
            averageDuration:
                durations.length > 0
                    ? durations.reduce((sum, duration) => sum + duration, 0) /
                      durations.length
                    : 0,
        };
    }, [backups]);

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
            value: formatBackupSize(metrics.totalSize/(1024 * 1024)),
            description: "Combined size of returned backup records",
        },
        {
            label: "Latest Backup",
            value: metrics.latestBackup
                ? formatDate(metrics.latestBackup)
                : "—",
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
            <div className="flex flex-wrap items-start justify-between gap-4 sm:items-center">
                <div>
                    <h1 className="text-[1.5rem] font-extrabold text-[#17243a]">
                        Backup History Monitoring
                    </h1>
                    <p className="mt-2 text-sm text-gray-500">
                        Overview of backup activity, volume and duration.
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
                    )}
                </>
            )}
        </div>
    );
}
