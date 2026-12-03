----------------------------------------------------------------------------------------------------
-- dbo.DriveSPace
----------------------------------------------------------------------------------------------------

-- Grouped Result with all rows and server group number
SELECT *, DENSE_RANK() OVER(ORDER BY Server) AS ServerGroupNo FROM dbo.DriveSPace;

-- Drive Free Space Percentage
SELECT
    Server,
    Drive_Letter,
    TotalSpace,
    FreeSpace,
    (FreeSpace * 100.0 / TotalSpace) AS FreePct
FROM dbo.DriveSpace
ORDER BY FreePct;


-- Top 10 Drives with Least Free Space
SELECT TOP 10
    Server,
    Drive_Letter,
    FreeSpace
FROM dbo.DriveSpace
ORDER BY FreeSpace;

-- Server  Capacity Summary
SELECT
    Server,
    SUM(TotalSpace)/1024 AS TotalCapacity,
    SUM(FreeSpace)/1024 AS TotalFreeSpace,
    SUM(FreeSpace)*100.0/SUM(TotalSpace) AS FreePct
FROM dbo.DriveSpace
GROUP BY Server;

-- Largest Drives
SELECT
    Server,
    Drive_Letter,
    TotalSpace
FROM dbo.DriveSpace
ORDER BY TotalSpace DESC;

-- Drive Distribution By Server
SELECT
    Server,
    COUNT(*) AS NumberOfDrives
FROM dbo.DriveSpace
GROUP BY Server;

-- Critical Servers and its Drives
SELECT DISTINCT Server, Drive_Letter
FROM dbo.DriveSpace
WHERE FreeSpace * 100.0 / TotalSpace < 10;

-- Enterprise Storage Utilization
SELECT
    SUM(TotalSpace) AS TotalCapacity,
    SUM(FreeSpace) AS TotalFree,
    (SUM(TotalSpace)-SUM(FreeSpace))*100.0/SUM(TotalSpace) AS UtilizationPct
FROM dbo.DriveSpace;

SELECT Server, Drive_Letter , COUNT(Server) FROM dbo.DriveSPace GROUP BY Server;


----------------------------------------------------------------------------------------------------
-- dbo.Backup_History
----------------------------------------------------------------------------------------------------

SELECT *, DENSE_RANK() OVER(PARTITION BY Server ORDER BY Server) FROM dbo.Backup_History;