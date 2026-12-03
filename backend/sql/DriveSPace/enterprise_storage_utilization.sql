SELECT
    SUM(TotalSpace) AS TotalCapacity,
    SUM(FreeSpace) AS TotalFree,
    (SUM(TotalSpace)-SUM(FreeSpace))*100.0/SUM(TotalSpace) AS UtilizationPct
FROM dbo.DriveSpace;