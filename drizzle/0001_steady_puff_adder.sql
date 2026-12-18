CREATE TABLE "visit_source_note" (
	"visit_id" uuid NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"approved_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "visit_source_note_visit_id_title_pk" PRIMARY KEY("visit_id","title")
);
--> statement-breakpoint
ALTER TABLE "visit_source_note" ADD CONSTRAINT "visit_source_note_visit_id_visit_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visit"("id") ON DELETE no action ON UPDATE no action;