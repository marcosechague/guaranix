-- Commands get their number from an identity sequence the app role must be able to use.
GRANT USAGE ON SEQUENCE access_door_commands_number_seq TO guaranix_app;
--> statement-breakpoint
-- A pass through a door is a record of what happened: written once, never edited.
REVOKE UPDATE, DELETE ON access_events FROM guaranix_app;
