SELECT
    Server,
    Drive_Letter,
    TotalSpace,
    FreeSpace,
    CAST(
        FreeSpace * 100.0 / TotalSpace
        AS DECIMAL(10,2)
    ) AS FreePct
FROM dbo.DriveSpace
ORDER BY Server, Drive_Letter;