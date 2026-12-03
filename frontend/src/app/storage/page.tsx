"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";

import {
    Alert,
    Box,
    Button,
    Card,
    Chip,
    CircularProgress,
    Divider,
    InputAdornment,
    LinearProgress,
    Stack,
    Tab,
    Tabs,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from "@mui/material";

import SearchIcon from "@mui/icons-material/Search";
import RefreshIcon from "@mui/icons-material/Refresh";
import StorageIcon from "@mui/icons-material/Storage";
import DnsRoundedIcon from "@mui/icons-material/DnsRounded";
import StorageRoundedIcon from "@mui/icons-material/StorageRounded";
import DataUsageRoundedIcon from "@mui/icons-material/DataUsageRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";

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

    if (mb >= 1024 * 1024) {
        return `${(mb / (1024 * 1024)).toFixed(1)} TB`;
    }

    if (mb >= 1024) {
        return `${(mb / 1024).toFixed(1)} GB`;
    }

    return `${mb.toFixed(0)} MB`;
}

function getNumbers(drive: Drive) {
    const total = Math.max(0, Number(drive.TotalSpace) || 0);
    const free = Math.min(
        total,
        Math.max(0, Number(drive.FreeSpace) || 0)
    );
    const used = total - free;
    const freePct = total > 0 ? (free / total) * 100 : 0;
    const usedPct = total > 0 ? (used / total) * 100 : 0;

    return { total, free, used, freePct, usedPct };
}

function getHealthColor(freePct: number) {
    if (freePct < 10) {
        return {
            bar: "#a83232",
            bg: "#f2dada",
            text: "#8b2525",
            label: "CRITICAL",
        };
    }

    if (freePct < 20) {
        return {
            bar: "#b78319",
            bg: "#f5e9c9",
            text: "#89620d",
            label: "WARNING",
        };
    }

    return {
        bar: "#397747",
        bg: "#dcebdd",
        text: "#32663d",
        label: "HEALTHY",
    };
}

function getHealth(freePct: number) {
    if (freePct < 10) {
        return {
            label: "Critical",
            color: "error" as const,
            bar: "#bd3030",
        };
    }

    if (freePct < 20) {
        return {
            label: "Warning",
            color: "warning" as const,
            bar: "#bd8618",
        };
    }

    return {
        label: "Healthy",
        color: "success" as const,
        bar: "#39804a",
    };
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

const panelSx = {
    p: 2,
    border: "1px solid #dce1e7",
    borderRadius: 1,
    boxShadow: "none",
    bgcolor: "#fff",
};

const panelHeaderStyle = {
    background: "#dce5ee",
    borderBottom: "1px solid #aebbc9",
    px: 2,
    py: 1.2,
};

/* -------------------------------------------------------
   ORIGINAL STORAGE EXPLORER
   Kept in this same file and displayed inside its tab.
------------------------------------------------------- */

interface StorageExplorerProps {
    servers: GroupedServer[];
    searchTerm: string;
    setSearchTerm: (value: string) => void;
    loading: boolean;
    error: string | null;
    onRefresh: () => void;
    totalServers: number;
}

function StorageExplorer({
    servers,
    searchTerm,
    setSearchTerm,
    loading,
    error,
    onRefresh,
    totalServers,
}: StorageExplorerProps) {
    const filteredServers = useMemo(() => {
        const term = searchTerm.toLowerCase().trim();

        // Search only the server name, never the drive letter.
        return servers.filter((server) =>
            server.server.toLowerCase().includes(term)
        );
    }, [servers, searchTerm]);

    const allDrives = servers.flatMap((server) => server.drives);

    const summary = {
        servers: servers.length,
        drives: allDrives.length,
        critical: allDrives.filter(
            (drive) => Number(drive.FreePct) < 10
        ).length,
        warning: allDrives.filter(
            (drive) =>
                Number(drive.FreePct) >= 10 &&
                Number(drive.FreePct) < 20
        ).length,
    };

    return (
        <Box sx={{ width: "100%", minWidth: 0 }}>
            {/* SEARCH PANEL */}

            <Card
                variant="outlined"
                sx={{
                    borderRadius: "2px",
                    border: "1px solid #c5ced8",
                    mb: 2,
                    boxShadow: "none",
                }}
            >
                <Box sx={panelHeaderStyle}>
                    <Typography
                        sx={{
                            fontSize: 13,
                            fontWeight: 700,
                            color: "#172d46",
                        }}
                    >
                        Server Search
                    </Typography>
                </Box>

                <Box sx={{ p: 2 }}>
                    <TextField
                        size="small"
                        placeholder="Search server..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon
                                            sx={{ color: "#647386", fontSize: 17 }}
                                        />
                                    </InputAdornment>
                                ),
                            },
                        }}
                        sx={{
                            width: { xs: "100%", sm: 300 },
                            "& .MuiOutlinedInput-root": {
                                borderRadius: "2px",
                                fontSize: 11,
                                height: 34,
                            },
                        }}
                    />

                    <Typography
                        sx={{
                            fontSize: 11,
                            color: "#647386",
                            mt: 1,
                        }}
                    >
                        Showing {filteredServers.length} of {totalServers} servers
                    </Typography>
                </Box>
            </Card>

            {/* LOADING STATE */}

            {loading && (
                <Card
                    variant="outlined"
                    sx={{ p: 3, borderRadius: "2px" }}
                >
                    <Typography sx={{ fontSize: 13, mb: 1 }}>
                        Loading storage information...
                    </Typography>
                    <LinearProgress />
                </Card>
            )}

            {/* ERROR STATE */}

            {!loading && error && (
                <Alert
                    severity="error"
                    sx={{
                        borderRadius: "2px",
                        mb: 2,
                    }}
                    action={
                        <Button
                            color="inherit"
                            size="small"
                            onClick={onRefresh}
                        >
                            Retry
                        </Button>
                    }
                >
                    {error}
                </Alert>
            )}

            {/* EMPTY STATE */}

            {!loading && !error && filteredServers.length === 0 && (
                <Card
                    variant="outlined"
                    sx={{
                        borderRadius: "2px",
                        border: "1px solid #c5ced8",
                        textAlign: "center",
                        py: 5,
                    }}
                >
                    <StorageIcon
                        sx={{
                            fontSize: 42,
                            color: "#8295a9",
                            mb: 1,
                        }}
                    />

                    <Typography
                        sx={{
                            fontWeight: 700,
                            color: "#172d46",
                        }}
                    >
                        {servers.length === 0
                            ? "No storage records available"
                            : "No matching servers found"}
                    </Typography>

                    <Typography
                        sx={{
                            fontSize: 12,
                            color: "#647386",
                            mt: 0.5,
                        }}
                    >
                        {servers.length === 0
                            ? "The API returned no drive information."
                            : "Try searching with a different server name."}
                    </Typography>
                </Card>
            )}

            {/* ORIGINAL SERVER CARDS */}

            {!loading && !error && filteredServers.length > 0 && (
                <Box
                    sx={{
                        display: "grid",
                        gridTemplateColumns: {
                            xs: "1fr",
                            md: "repeat(2, minmax(0, 1fr))",
                            xl: "repeat(3, minmax(0, 1fr))",
                        },
                        gap: 2,
                        alignItems: "start",
                    }}
                >
                    {filteredServers.map((server) => {
                        const totalCapacity = server.drives.reduce(
                            (sum, drive) =>
                                sum + Number(drive.TotalSpace || 0),
                            0
                        );

                        const criticalCount = server.drives.filter(
                            (drive) => Number(drive.FreePct) < 10
                        ).length;

                        return (
                            <Card
                                key={server.server}
                                variant="outlined"
                                sx={{
                                    borderRadius: "2px",
                                    border: "1px solid #b8c5d2",
                                    backgroundColor: "#ffffff",
                                    boxShadow: "none",
                                    overflow: "hidden",
                                    alignSelf: "start",
                                }}
                            >
                                {/* SERVER HEADER */}

                                <Box
                                    sx={{
                                        ...panelHeaderStyle,
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        gap: 1,
                                        py: 0.7,
                                        px: 1.2,
                                    }}
                                >
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography
                                            sx={{
                                                fontSize: 13,
                                                fontWeight: 700,
                                                color: "#172d46",
                                                overflowWrap: "anywhere",
                                            }}
                                        >
                                            {server.server}
                                        </Typography>

                                        <Typography
                                            sx={{
                                                fontSize: 10,
                                                color: "#647386",
                                                mt: 0.3,
                                            }}
                                        >
                                            {server.drives.length} Drives |{" "}
                                            {formatStorage(totalCapacity)} Total
                                        </Typography>
                                    </Box>

                                    {criticalCount > 0 ? (
                                        <Chip
                                            label={`${criticalCount} Critical`}
                                            size="small"
                                            sx={{
                                                height: 22,
                                                borderRadius: "2px",
                                                fontSize: 10,
                                                fontWeight: 700,
                                                color: "#8b2525",
                                                backgroundColor: "#f2dada",
                                                border: "1px solid #e4baba",
                                            }}
                                        />
                                    ) : (
                                        <Chip
                                            label="Operational"
                                            size="small"
                                            sx={{
                                                height: 22,
                                                borderRadius: "2px",
                                                fontSize: 10,
                                                fontWeight: 700,
                                                color: "#32663d",
                                                backgroundColor: "#dcebdd",
                                                border: "1px solid #b9d4bf",
                                            }}
                                        />
                                    )}
                                </Box>

                                {/* DRIVE INFORMATION */}

                                <Box sx={{ p: 2 }}>
                                    {server.drives.map((drive, index) => {
                                        const freePct = Math.min(
                                            100,
                                            Math.max(0, Number(drive.FreePct) || 0)
                                        );

                                        const usedPct = 100 - freePct;
                                        const colors = getHealthColor(freePct);

                                        return (
                                            <Box
                                                key={`${server.server}-${drive.Drive_Letter}`}
                                                sx={{
                                                    mb:
                                                        index === server.drives.length - 1
                                                            ? 0
                                                            : 2,
                                                }}
                                            >
                                                <Box
                                                    sx={{
                                                        display: "flex",
                                                        justifyContent: "space-between",
                                                        alignItems: "center",
                                                        mb: 0.7,
                                                        gap: 1,
                                                    }}
                                                >
                                                    <Typography
                                                        sx={{
                                                            fontSize: 12,
                                                            fontWeight: 700,
                                                            color: "#263445",
                                                        }}
                                                    >
                                                        {drive.Drive_Letter.toUpperCase()}
                                                    </Typography>

                                                    <Chip
                                                        label={`${freePct.toFixed(0)}% Free`}
                                                        size="small"
                                                        sx={{
                                                            height: 20,
                                                            borderRadius: "2px",
                                                            fontSize: 10,
                                                            fontWeight: 700,
                                                            color: colors.text,
                                                            backgroundColor: colors.bg,
                                                        }}
                                                    />
                                                </Box>

                                                <LinearProgress
                                                    variant="determinate"
                                                    value={usedPct}
                                                    sx={{
                                                        height: 6,
                                                        minHeight: 6,
                                                        maxHeight: 6,
                                                        borderRadius: "1px",
                                                        backgroundColor: "#e5e9ed",
                                                        "& .MuiLinearProgress-bar": {
                                                            backgroundColor: colors.bar,
                                                            borderRadius: "1px",
                                                        },
                                                    }}
                                                />

                                                <Box
                                                    sx={{
                                                        display: "flex",
                                                        justifyContent: "space-between",
                                                        mt: 0.6,
                                                        gap: 1,
                                                    }}
                                                >
                                                    <Typography
                                                        sx={{
                                                            fontSize: 10,
                                                            color: "#647386",
                                                        }}
                                                    >
                                                        {formatStorage(
                                                            Number(drive.FreeSpace) || 0
                                                        )}{" "}
                                                        Free
                                                    </Typography>

                                                    <Typography
                                                        sx={{
                                                            fontSize: 10,
                                                            color: "#647386",
                                                        }}
                                                    >
                                                        {formatStorage(
                                                            Number(drive.TotalSpace) || 0
                                                        )}{" "}
                                                        Total
                                                    </Typography>
                                                </Box>

                                                <Typography
                                                    sx={{
                                                        fontSize: 9,
                                                        fontWeight: 700,
                                                        color: colors.text,
                                                        mt: 0.3,
                                                    }}
                                                >
                                                    {colors.label}
                                                </Typography>

                                                {index !== server.drives.length - 1 && (
                                                    <Divider
                                                        sx={{
                                                            mt: 1.5,
                                                            borderColor: "#e0e5eb",
                                                        }}
                                                    />
                                                )}
                                            </Box>
                                        );
                                    })}
                                </Box>
                            </Card>
                        );
                    })}
                </Box>
            )}
        </Box>
    );
}

/* -------------------------------------------------------
   MAIN STORAGE PAGE
------------------------------------------------------- */

export default function StoragePage() {
    const [drives, setDrives] = useState<Drive[]>([]);
    const [activeTab, setActiveTab] = useState(0);
    const [searchTerm, setSearchTerm] = useState("");

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Fetch data once and share it between both tabs.
    const loadDrives = useCallback(async (isRefresh = false) => {
        console.log("Storage refresh triggered");

        const startTime = Date.now();

        setLoading(true);

        if (isRefresh) {
            setRefreshing(true);
        }

        setError(null);

        try {
            const response = await axios.get<Drive[]>(
                `${API_BASE_URL}/drivespace/all`,
                {
                    timeout: 15000,
                    params: {
                        _refresh: Date.now(),
                    },
                    headers: {
                        "Cache-Control": "no-cache",
                        Pragma: "no-cache",
                    },
                }
            );

            console.log("Storage API response:", response.data);

            if (!Array.isArray(response.data)) {
                throw new Error("The API did not return a valid drive list.");
            }

            setDrives(response.data);

        } catch (err) {
            console.error("Storage refresh failed:", err);
            setError(getApiErrorMessage(err));

        } finally {
            // Keep the refresh indicator visible for at least 600 ms.
            if (isRefresh) {
                const elapsed = Date.now() - startTime;
                const remaining = Math.max(0, 600 - elapsed);

                if (remaining > 0) {
                    await new Promise(resolve => setTimeout(resolve, remaining));
                }
            }

            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        void loadDrives();
    }, [loadDrives]);

    // Group drives for the original Explorer cards.
    const groupedServers = useMemo<GroupedServer[]>(() => {
        const grouped = drives.reduce<Record<string, Drive[]>>(
            (acc, drive) => {
                (acc[drive.Server] ??= []).push(drive);
                return acc;
            },
            {}
        );

        return Object.entries(grouped)
            .map(([server, serverDrives]) => ({
                server,
                drives: [...serverDrives].sort((a, b) =>
                    a.Drive_Letter.localeCompare(b.Drive_Letter)
                ),
            }))
            .sort((a, b) => a.server.localeCompare(b.server));
    }, [drives]);

    // Dashboard metrics.
    const metrics = useMemo(() => {
        const totals = drives.reduce(
            (acc, drive) => {
                const values = getNumbers(drive);

                acc.total += values.total;
                acc.used += values.used;
                acc.free += values.free;

                return acc;
            },
            { total: 0, used: 0, free: 0 }
        );

        const critical = drives.filter(
            (drive) => getNumbers(drive).freePct < 10
        );

        const warning = drives.filter((drive) => {
            const freePct = getNumbers(drive).freePct;
            return freePct >= 10 && freePct < 20;
        });

        const healthy = drives.filter(
            (drive) => getNumbers(drive).freePct >= 20
        );

        return {
            ...totals,
            serverCount: new Set(drives.map((drive) => drive.Server)).size,
            driveCount: drives.length,
            usedPct:
                totals.total > 0
                    ? (totals.used / totals.total) * 100
                    : 0,
            critical,
            warning,
            healthy,
        };
    }, [drives]);

    // Server-wise capacity.
    const serverSummaries = useMemo<ServerSummary[]>(() => {
        return groupedServers
            .map(({ server, drives: serverDrives }) => {
                const totals = serverDrives.reduce(
                    (acc, drive) => {
                        const values = getNumbers(drive);

                        acc.total += values.total;
                        acc.used += values.used;
                        acc.free += values.free;

                        return acc;
                    },
                    { total: 0, used: 0, free: 0 }
                );

                return {
                    server,
                    drives: serverDrives.length,
                    ...totals,
                    usedPct:
                        totals.total > 0
                            ? (totals.used / totals.total) * 100
                            : 0,
                };
            })
            .sort((a, b) => b.total - a.total);
    }, [groupedServers]);

    // Drives requiring attention: Critical and Warning only.
    const attentionDrives = useMemo(
        () =>
            drives
                .filter((drive) => getNumbers(drive).freePct < 20)
                .sort(
                    (a, b) =>
                        getNumbers(a).freePct - getNumbers(b).freePct
                ),
        [drives]
    );

    const criticalCount = metrics.critical.length;
    const warningCount = metrics.warning.length;

    const kpis = [
        {
            label: "Total Servers",
            value: metrics.serverCount.toLocaleString(),
            description: "Servers reporting drives",
            icon: <DnsRoundedIcon />,
        },
        {
            label: "Total Drives",
            value: metrics.driveCount.toLocaleString(),
            description: "Monitored drives",
            icon: <StorageRoundedIcon />,
        },
        {
            label: "Total Capacity",
            value: formatStorage(metrics.total),
            description: "Combined drive capacity",
            icon: <DataUsageRoundedIcon />,
        },
        {
            label: "Overall Utilization",
            value: `${metrics.usedPct.toFixed(1)}%`,
            description: `${formatStorage(metrics.used)} used`,
            icon: <DataUsageRoundedIcon />,
        },
    ];

    return (
        <Stack spacing={2.5}>
            {/* PAGE HEADING */}

            <Box
                sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: { xs: "flex-start", sm: "center" },
                    flexWrap: "wrap",
                    gap: 2,
                }}
            >
                <Box>
                    <Typography
                        variant="h5"
                        sx={{ fontWeight: 800, color: "#17243a" }}
                    >
                        DriveSpace Table Monitoring
                    </Typography>

                    <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: 0.5 }}
                    >
                        Monitor storage capacity, utilization and server drive health.
                    </Typography>
                </Box>

                <Button
                    variant="outlined"
                    size="small"
                    startIcon={
                        refreshing ? (
                            <CircularProgress size={15} color="inherit" />
                        ) : (
                            <RefreshIcon />
                        )
                    }
                    onClick={() => void loadDrives(true)}
                    disabled={refreshing || loading}
                >
                    {refreshing ? "Refreshing..." : "Refresh"}
                </Button>
            </Box>

            {/* API ERROR */}

            {error && (
                <Alert
                    severity="error"
                    action={
                        <Button
                            color="inherit"
                            size="small"
                            onClick={() => void loadDrives()}
                        >
                            Retry
                        </Button>
                    }
                >
                    {error}
                </Alert>
            )}

            {/* LOADING */}

            {loading && (
                <Box
                    sx={{
                        py: 8,
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        gap: 1.5,
                    }}
                >
                    <CircularProgress size={22} />
                    <Typography color="text.secondary">
                        Loading storage information...
                    </Typography>
                </Box>
            )}

            {!loading && !error && (
                <>
                    {/* TABS */}

                    <Box sx={{ borderBottom: "1px solid #dce1e7" }}>
                        <Tabs
                            value={activeTab}
                            onChange={(_, newValue: number) => setActiveTab(newValue)}
                            sx={{
                                minHeight: 42,
                                "& .MuiTab-root": {
                                    minHeight: 42,
                                    textTransform: "none",
                                    fontWeight: 600,
                                    fontSize: 13,
                                },
                                "& .Mui-selected": {
                                    color: "#244c76",
                                    fontWeight: 800,
                                },
                                "& .MuiTabs-indicator": {
                                    height: 3,
                                    backgroundColor: "#315b86",
                                },
                            }}
                        >
                            <Tab label="Storage Dashboard" />
                            <Tab label="Storage Explorer" />
                        </Tabs>
                    </Box>

                    {drives.length === 0 ? (
                        <Alert severity="info">
                            The API returned no drive records.
                        </Alert>
                    ) : (
                        <>
                            {/* STORAGE DASHBOARD */}

                            {activeTab === 0 && (
                                <Stack spacing={2.5}>
                                    {/* KPI CARDS */}

                                    <Box
                                        sx={{
                                            display: "grid",
                                            gridTemplateColumns: {
                                                xs: "repeat(2, minmax(0, 1fr))",
                                                lg: "repeat(4, minmax(0, 1fr))",
                                            },
                                            gap: 1.5,
                                        }}
                                    >
                                        {kpis.map((item) => (
                                            <Card key={item.label} sx={panelSx}>
                                                <Box
                                                    sx={{
                                                        display: "flex",
                                                        justifyContent: "space-between",
                                                    }}
                                                >
                                                    <Typography
                                                        variant="caption"
                                                        color="text.secondary"
                                                        sx={{ fontWeight: 700 }}
                                                    >
                                                        {item.label}
                                                    </Typography>

                                                    <Box sx={{ color: "#315b86" }}>
                                                        {item.icon}
                                                    </Box>
                                                </Box>

                                                <Typography
                                                    variant="h5"
                                                    sx={{
                                                        mt: 1,
                                                        fontWeight: 800,
                                                        color: "#17243a",
                                                    }}
                                                >
                                                    {item.value}
                                                </Typography>

                                                <Typography
                                                    variant="caption"
                                                    color="text.secondary"
                                                >
                                                    {item.description}
                                                </Typography>
                                            </Card>
                                        ))}
                                    </Box>

                                    {/* HEALTH SUMMARY */}

                                    <Card sx={panelSx}>
                                        <Typography
                                            variant="subtitle1"
                                            sx={{ fontWeight: 800 }}
                                        >
                                            Drive Health Summary
                                        </Typography>

                                        <Typography
                                            variant="caption"
                                            color="text.secondary"
                                        >
                                            Classification based on available free space.
                                        </Typography>

                                        <Box
                                            sx={{
                                                display: "grid",
                                                gridTemplateColumns: {
                                                    xs: "1fr",
                                                    sm: "repeat(3, minmax(0, 1fr))",
                                                },
                                                gap: 1.5,
                                                mt: 2,
                                            }}
                                        >
                                            {[
                                                {
                                                    label: "Healthy",
                                                    count: metrics.healthy.length,
                                                    color: "#39804a",
                                                    bg: "#e1eee4",
                                                },
                                                {
                                                    label: "Warning",
                                                    count: warningCount,
                                                    color: "#bd8618",
                                                    bg: "#fbf0d6",
                                                },
                                                {
                                                    label: "Critical",
                                                    count: criticalCount,
                                                    color: "#bd3030",
                                                    bg: "#f8e1e1",
                                                },
                                            ].map((item) => (
                                                <Box
                                                    key={item.label}
                                                    sx={{
                                                        p: 1.5,
                                                        bgcolor: item.bg,
                                                        borderLeft: `4px solid ${item.color}`,
                                                    }}
                                                >
                                                    <Typography variant="caption">
                                                        {item.label} Drives
                                                    </Typography>

                                                    <Typography
                                                        variant="h5"
                                                        sx={{
                                                            fontWeight: 800,
                                                            color: item.color,
                                                        }}
                                                    >
                                                        {item.count}
                                                    </Typography>
                                                </Box>
                                            ))}
                                        </Box>
                                    </Card>

                                    {/* UTILIZATION AND SERVER CAPACITY */}

                                    <Box
                                        sx={{
                                            display: "grid",
                                            gridTemplateColumns: {
                                                xs: "1fr",
                                                lg: "minmax(0, 0.85fr) minmax(0, 1.65fr)",
                                            },
                                            gap: 2,
                                        }}
                                    >
                                        {/* OVERALL UTILIZATION */}

                                        <Card
                                            sx={{
                                                ...panelSx,
                                                height: "100%",
                                                display: "flex",
                                                flexDirection: "column",
                                            }}
                                        >
                                            <Typography
                                                variant="subtitle1"
                                                sx={{ fontWeight: 800 }}
                                            >
                                                Overall Capacity Utilization
                                            </Typography>

                                            <Typography
                                                variant="caption"
                                                color="text.secondary"
                                            >
                                                Used capacity compared with free capacity.
                                            </Typography>

                                            <Box
                                                sx={{
                                                    flex: 1,
                                                    display: "flex",
                                                    flexDirection: "column",
                                                    justifyContent: "center",
                                                    minHeight: 260,
                                                }}
                                            >
                                                <Box
                                                    sx={{
                                                        width: 210,
                                                        height: 210,
                                                        borderRadius: "50%",
                                                        background: `conic-gradient(#315b86 0% ${metrics.usedPct}%, #dce4ed ${metrics.usedPct}% 100%)`,
                                                        display: "grid",
                                                        placeItems: "center",
                                                        mx: "auto",
                                                        my: "auto",
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    <Box
                                                        sx={{
                                                            width: 125,
                                                            height: 125,
                                                            borderRadius: "50%",
                                                            bgcolor: "#fff",
                                                            display: "flex",
                                                            flexDirection: "column",
                                                            alignItems: "center",
                                                            justifyContent: "center",
                                                        }}
                                                    >
                                                        <Typography
                                                            variant="h5"
                                                            sx={{ fontWeight: 800 }}
                                                        >
                                                            {metrics.usedPct.toFixed(1)}%
                                                        </Typography>

                                                        <Typography
                                                            variant="caption"
                                                            color="text.secondary"
                                                        >
                                                            Used
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                            </Box>

                                            <Stack
                                                spacing={1.5}
                                                sx={{
                                                    mt: 3,
                                                    width: "100%",
                                                }}
                                            >
                                                {[
                                                    ["Used Capacity", metrics.used],
                                                    ["Free Capacity", metrics.free],
                                                    ["Total Capacity", metrics.total],
                                                ].map(([label, value], index) => (
                                                    <Box key={String(label)}>
                                                        {index === 2 && <Divider sx={{ mb: 1 }} />}

                                                        <Box
                                                            sx={{
                                                                display: "flex",
                                                                justifyContent: "space-between",
                                                            }}
                                                        >
                                                            <Typography
                                                                variant="body2"
                                                                sx={{
                                                                    fontWeight: index === 2 ? 700 : 400,
                                                                }}
                                                            >
                                                                {label}
                                                            </Typography>

                                                            <Typography
                                                                variant="body2"
                                                                sx={{ fontWeight: 700 }}
                                                            >
                                                                {formatStorage(Number(value))}
                                                            </Typography>
                                                        </Box>
                                                    </Box>
                                                ))}
                                            </Stack>
                                        </Card>

                                        {/* SERVER-WISE CAPACITY */}

                                        <Card sx={panelSx}>
                                            <Typography
                                                variant="subtitle1"
                                                sx={{ fontWeight: 800 }}
                                            >
                                                Server-wise Capacity
                                            </Typography>

                                            <Typography
                                                variant="caption"
                                                color="text.secondary"
                                            >
                                                Servers ranked by total drive capacity.
                                            </Typography>

                                            <Stack
                                                spacing={2}
                                                sx={{
                                                    mt: 2.5,
                                                    maxHeight: 450,
                                                    overflowY: "auto",
                                                    border: "1px solid #c5ced8",
                                                    borderRadius: "4px",
                                                    p: 2,
                                                    pr: 2,
                                                    "&::-webkit-scrollbar": {
                                                        width: "10px",
                                                    },
                                                    "&::-webkit-scrollbar-thumb": {
                                                        backgroundColor: "#000000",
                                                        borderRadius: "4px",
                                                    },
                                                    "&::-webkit-scrollbar-track": {
                                                        backgroundColor: "#f1f3f5",
                                                    },
                                                }}
                                            >
                                                {serverSummaries.map((server) => (
                                                    <Box key={server.server}>
                                                        <Box
                                                            sx={{
                                                                display: "flex",
                                                                justifyContent: "space-between",
                                                                gap: 2,
                                                                mb: 0.6,
                                                            }}
                                                        >
                                                            <Box sx={{ minWidth: 0 }}>
                                                                <Typography
                                                                    variant="body2"
                                                                    sx={{
                                                                        fontWeight: 700,
                                                                        overflowWrap: "anywhere",
                                                                    }}
                                                                >
                                                                    {server.server}
                                                                </Typography>

                                                                <Typography
                                                                    variant="caption"
                                                                    color="text.secondary"
                                                                >
                                                                    {server.drives} drives ·{" "}
                                                                    {formatStorage(server.total)}
                                                                </Typography>
                                                            </Box>

                                                            <Typography
                                                                variant="body2"
                                                                sx={{ fontWeight: 700 }}
                                                            >
                                                                {server.usedPct.toFixed(1)}%
                                                            </Typography>
                                                        </Box>

                                                        <LinearProgress
                                                            variant="determinate"
                                                            value={server.usedPct}
                                                            sx={{
                                                                height: 5,
                                                                borderRadius: 1,
                                                                bgcolor: "#e1e6ec",
                                                                "& .MuiLinearProgress-bar": {
                                                                    bgcolor:
                                                                        server.usedPct >= 90
                                                                            ? "#bd3030"
                                                                            : server.usedPct >= 80
                                                                                ? "#bd8618"
                                                                                : "#315b86",
                                                                },
                                                            }}
                                                        />
                                                    </Box>
                                                ))}
                                            </Stack>

                                            {serverSummaries.length > 8 && (
                                                <Typography
                                                    variant="caption"
                                                    color="text.secondary"
                                                    sx={{ display: "block", mt: 2 }}
                                                >
                                                    Showing {serverSummaries.length} servers.
                                                </Typography>
                                            )}
                                        </Card>
                                    </Box>

                                    {/* LOWEST FREE-SPACE DRIVES */}

                                    <Card
                                        sx={{
                                            ...panelSx,
                                            p: 0,
                                            overflow: "hidden",
                                        }}
                                    >
                                        <Box
                                            sx={{
                                                p: 2,
                                                display: "flex",
                                                alignItems: "center",
                                                gap: 1,
                                            }}
                                        >
                                            <WarningAmberRoundedIcon color="warning" />

                                            <Box>
                                                <Typography
                                                    variant="subtitle1"
                                                    sx={{ fontWeight: 800 }}
                                                >
                                                    Drives Requiring Attention
                                                </Typography>

                                                <Typography
                                                    variant="caption"
                                                    color="text.secondary"
                                                >
                                                    Critical and warning drives ranked by free-space percentage.
                                                </Typography>
                                            </Box>
                                        </Box>

                                        <Divider />

                                        <Box sx={{ overflowX: "auto" }}>
                                            <Table size="small">
                                                <TableHead>
                                                    <TableRow sx={{ bgcolor: "#f5f7fa" }}>
                                                        {[
                                                            "Server",
                                                            "Drive",
                                                            "Total",
                                                            "Used",
                                                            "Free",
                                                            "Free %",
                                                            "Status",
                                                        ].map((heading, index) => (
                                                            <TableCell
                                                                key={heading}
                                                                align={
                                                                    index >= 2 && index <= 5
                                                                        ? "right"
                                                                        : "left"
                                                                }
                                                                sx={{ fontWeight: 800 }}
                                                            >
                                                                {heading}
                                                            </TableCell>
                                                        ))}
                                                    </TableRow>
                                                </TableHead>

                                                <TableBody>
                                                    {attentionDrives.length === 0 ? (
                                                        <TableRow>
                                                            <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                                                                <Typography
                                                                    sx={{
                                                                        color: "success.main",
                                                                        fontWeight: 600,
                                                                        textAlign: "center",
                                                                    }}
                                                                >
                                                                    All drives are healthy. No critical or warning drives found.
                                                                </Typography>
                                                            </TableCell>
                                                        </TableRow>
                                                    ) : (
                                                        attentionDrives.map((drive, index) => {
                                                            const values = getNumbers(drive);
                                                            const health = getHealth(values.freePct);

                                                            return (
                                                                <TableRow
                                                                    key={`${drive.Server}-${drive.Drive_Letter}-${index}`}
                                                                >
                                                                    <TableCell>{drive.Server}</TableCell>

                                                                    <TableCell sx={{ fontWeight: 700 }}>
                                                                        {drive.Drive_Letter}
                                                                    </TableCell>

                                                                    <TableCell align="right">
                                                                        {formatStorage(values.total)}
                                                                    </TableCell>

                                                                    <TableCell align="right">
                                                                        {formatStorage(values.used)}
                                                                    </TableCell>

                                                                    <TableCell align="right">
                                                                        {formatStorage(values.free)}
                                                                    </TableCell>

                                                                    <TableCell align="right">
                                                                        {values.freePct.toFixed(1)}%
                                                                    </TableCell>

                                                                    <TableCell>
                                                                        <Chip
                                                                            size="small"
                                                                            label={health.label}
                                                                            color={health.color}
                                                                        />
                                                                    </TableCell>
                                                                </TableRow>
                                                            );
                                                        })
                                                    )}
                                                </TableBody>
                                            </Table>
                                        </Box>
                                    </Card>
                                </Stack>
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
        </Stack>
    );
}
