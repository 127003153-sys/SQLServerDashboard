select 
	trim(server) as server,
	backup_start_date,
	backup_finish_date,
	datediff(millisecond, backup_start_date, backup_finish_date) as backup_duration_ms,
	backup_type,
	backup_size,
	trim(database_name) as database_name
from Backup_History order by backup_finish_date desc;