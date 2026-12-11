-- Owners and admins turn exercise progress on or off in Ajustes; the service checks the role.
GRANT UPDATE (progress_enabled) ON boxes TO guaranix_app;
--> statement-breakpoint
-- Gyms and combat gyms follow lifts, skills and tests instead of WOD marks (decision 0020).
UPDATE boxes SET progress_enabled = true WHERE business_type IN ('gym', 'combat_gym');
