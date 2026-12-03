SELECT
    Server,
    SUM(TotalSpace)/1024 AS TotalCapacity,
    SUM(FreeSpace)/1024 AS TotalFreeSpace,
    SUM(FreeSpace)*100.0/SUM(TotalSpace) AS FreePct
FROM dbo.DriveSpace
GROUP BY Server;