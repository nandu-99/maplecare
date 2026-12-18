# Architecture

[Project overview](../README.md)

The Next.js service hosts the pages and API. PostgreSQL stores the current handoff state, its activity history, and background jobs. The signed-in simulator processes due jobs on demand in the web service. The caregiver browser keeps a pending acknowledgment in IndexedDB and retries when the view reconnects or reopens.

Coverage, briefing readiness, and attendance are separate. Readiness requires an assigned caregiver, an acknowledgment of the current published briefing for that assignment, and resolution of any blocking question. The server checks the assignment and briefing again when it receives a response.

## Offline acknowledgment after a briefing update

The saved response carries both the assignment ID and the briefing version ID. When it arrives after a new version is published, the server records why it was rejected and the caregiver is prompted to acknowledge the latest version.

```mermaid
sequenceDiagram
    autonumber
    actor Caregiver
    participant Device as Caregiver browser
    participant Local as IndexedDB
    actor Office
    participant App as Next.js API
    participant DB as PostgreSQL

    Caregiver->>Device: Acknowledge version 1 while offline
    Device->>Local: Save assignment A and version 1
    Device-->>Caregiver: Saved on this device, waiting to sync
    Office->>App: Save draft and publish version 2
    App->>DB: Insert version 2 and record publication
    Device->>Local: Restore pending response on reconnect
    Device->>App: Submit acknowledgment for A and version 1
    App->>DB: Lock the visit and check current assignment and briefing
    DB-->>App: Assignment A, version 2
    App->>DB: Record briefing_changed rejection
    App-->>Device: 409 Conflict
    Device->>Local: Remove the rejected response
    Device->>App: Refresh visit
    App-->>Device: Version 2 and briefing still pending
    Caregiver->>Device: Read and acknowledge version 2
    Device->>App: Submit acknowledgment for A and version 2
    App->>DB: Record acknowledgment for the current pair
    App-->>Device: Confirm acknowledgment
```

[Caregiver retry logic](../src/ui/caregiver-actions.tsx) · [Workflow transactions](../src/server/workflow.ts)

## Reassignment and provider event ordering

The simulator gives each delivery a stable event ID and tracks a revision cursor for each visit and stream. A delivery without a revision is reconciled against the simulator’s current source record. The active caregiver and published briefing determine which acknowledgment is required.

```mermaid
sequenceDiagram
    autonumber
    actor Office
    participant Sim as Provider simulator API
    participant DB as PostgreSQL
    participant Replay as Activity replay

    Office->>Sim: Deliver Jordan assignment, revision 2
    Sim->>DB: Lock visit, insert receipt, and read assignment cursor
    Sim->>DB: Replace Maya, record activity, and advance cursor
    Sim-->>Office: Applied
    Office->>Sim: Deliver Maya assignment, revision 1
    Sim->>DB: Compare revision 1 with cursor 2
    Sim->>DB: Record stale delivery
    Sim-->>Office: Stale
    Office->>Sim: Deliver the same event ID again
    Sim->>DB: Detect duplicate receipt and record ignored delivery
    Sim-->>Office: Duplicate
    Office->>Sim: Inspect the visit
    Sim->>DB: Read live state and ordered activity
    Sim->>Replay: Rebuild handoff from activity
    Replay-->>Sim: Reconstructed state
    Sim-->>Office: Display live state, replay, and whether they match
```

[Provider simulator](../src/server/simulator.ts) · [Replay logic](../src/server/replay.ts)

## Reminder and cutoff jobs

Job identities include the assignment, briefing, and schedule revision. A time-limited lease lets a later invocation reclaim an interrupted job. Before acting, the processor checks the current handoff and any stored acknowledgment.

```mermaid
sequenceDiagram
    autonumber
    actor Office
    participant App as Next.js workflow
    participant DB as PostgreSQL job queue

    App->>DB: Persist handoff changes and applicable jobs in one transaction
    Office->>App: Run due jobs for the open demo visit
    App->>DB: Claim a due job with a time-limited lease
    App->>DB: Re-read the visit, assignment, briefing, and acknowledgment
    alt Handoff changed or acknowledgment already recorded
        App->>DB: Skip obsolete job
    else Cutoff elapsed without acknowledgment
        App->>DB: Open one issue for this handoff
    else Notification simulation succeeds
        App->>DB: Record simulated delivery and finish job
    else Notification simulation fails
        App->>DB: Record the attempt and retry within the attempt limit
    end
```

[Job processing](../src/server/handoff-jobs.ts) · [Simulator API](../src/app/api/simulator/%5Bid%5D/route.ts)
