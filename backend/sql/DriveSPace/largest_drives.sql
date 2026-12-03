SELECT
    Server,
    Drive_Letter,
    TotalSpace
FROM dbo.DriveSpace
ORDER BY TotalSpace DESC;