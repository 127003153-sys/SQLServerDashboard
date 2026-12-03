SELECT
    Server,
    Drive_Letter,
    TotalSpace,
    FreeSpace,
    (FreeSpace * 100.0 / TotalSpace) AS FreePct
FROM dbo.DriveSpace
ORDER BY FreePct;