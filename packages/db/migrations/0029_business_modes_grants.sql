-- Owners and admins turn WOD and marks on or off in Ajustes; the service checks the role.
GRANT UPDATE (workouts_enabled) ON boxes TO guaranix_app;
--> statement-breakpoint
-- Pilates studios and combat gyms that never published a WOD were only seeing CrossFit
-- screens they do not use. The ones that did publish keep them on.
UPDATE boxes SET workouts_enabled = false
WHERE business_type <> 'functional_box'
  AND NOT EXISTS (SELECT 1 FROM workouts WHERE workouts.box_id = boxes.id);
