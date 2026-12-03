SELECT
    Server,
    COUNT(*) AS NumberOfDrives
FROM dbo.DriveSpace
GROUP BY Server;