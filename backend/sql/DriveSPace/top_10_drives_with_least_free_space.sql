SELECT TOP 10
    Server,
    Drive_Letter,
    FreeSpace
FROM dbo.DriveSpace
ORDER BY FreeSpace;