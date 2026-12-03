SELECT DISTINCT Server, Drive_Letter
FROM dbo.DriveSpace
WHERE FreeSpace * 100.0 / TotalSpace < 10;