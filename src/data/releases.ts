export type Entry = { title: string; body: string };

export type Release = {
  version: string;
  date: string;
  summary: string;
  upgrade?: string;
  sections: { heading: string; tone: string; entries: Entry[] }[];
};

export const RELEASES: Release[] = [
  {
    version: 'Unreleased',
    date: 'Next release',
    summary: 'A single broker now de-duplicates producer retries, clients can be kept from acting as brokers, a dead-lettered message is written once even across a leader change, and Raft saves its votes and log entries safely.',
    upgrade: 'Set DRMQ_PEER_TOKEN on every broker together if you use it. A broker that has a peer token refuses Raft messages from a peer that does not present it.',
    sections: [
      {
        heading: 'Added',
        tone: 'text-cyan-400',
        entries: [
          {
            title: 'De-duplication on a single broker',
            body: 'A broker started without --peers now records each message\'s producer id and sequence number and rebuilds that record from its log at startup. A resend after a lost acknowledgement is stored once, as in a cluster. Messages written by an older version carry no producer id and cannot be matched.',
          },
          {
            title: 'A peer token',
            body: '--peer-token, or DRMQ_PEER_TOKEN, is a second secret that only brokers know. When it is set, Raft messages (votes, log replication and snapshots) are accepted only on connections that present it, and brokers use it when they connect to each other. See Security.',
          },
          {
            title: 'sendDerived in the Go, Python and TypeScript clients',
            body: 'SendDerived, send_derived and sendDerived number an output by the input it came from, with the same number the Java client produces.',
          },
          {
            title: 'Replicated delivery counts',
            body: 'Each change to a message\'s delivery count is written through the Raft log, so a new leader starts from the counts the old one had.',
          },
        ],
      },
      {
        heading: 'Fixed',
        tone: 'text-emerald-400',
        entries: [
          {
            title: 'A vote could be granted without being saved',
            body: 'If writing the vote to disk failed, the broker still answered yes, so after a restart it could vote again in the same term. The vote is now refused when it cannot be saved, and a broker does not start an election when it cannot record its own vote.',
          },
          {
            title: 'Clients could act as brokers',
            body: 'Anyone who held the client token could send votes, heartbeats or log entries. Raft messages now require the peer token when one is set, and a broker always ignores Raft messages from a sender that is not in its --peers list.',
          },
          {
            title: 'A message could be dead-lettered twice or delivered again',
            body: 'The write to the dead-letter topic and the move of the group\'s offset were separate steps, and delivery counts lived only in the leader\'s memory. The dead-letter write is now numbered so a repeat is stored once, a dead-lettered message is skipped on delivery, and counts survive a leader change.',
          },
          {
            title: 'A broker restored from a snapshot forgot producer stamps and delivery counts',
            body: 'A snapshot carried the messages and group offsets but not the table of producer sequence numbers or the delivery counts, so a restored broker that became leader could store a producer\'s resend twice, and a message delivered several times started counting again. The leader now sends both with the snapshot (the most recent 2,048 sequence numbers of each producer and topic). A leader on an older version does not send them.',
          },
          {
            title: 'A slow disk on a follower could stall its votes and heartbeats',
            body: 'The follower synced its log while holding the broker\'s main lock. The sync now happens after the lock is released, and the reply to the leader is still sent only after it finishes.',
          },
        ],
      },
      {
        heading: 'Known limits of this release',
        tone: 'text-amber-400',
        entries: [
          {
            title: 'What this release does not cover',
            body: 'Delivery counts are not written to disk, so a cluster that restarted entirely counts those messages from zero again. A broker that catches up through a snapshot receives them from the leader. Without --peer-token, a client that holds the client token can still send Raft messages, and the broker logs a warning at startup in cluster mode. The peer token is one secret shared by all brokers, not mutual TLS. On a single broker, an atomic send across several topics is not crash-safe.',
          },
        ],
      },
    ],
  },
  {
    version: 'v1.4.0',
    date: '2026-12-30',
    summary: 'Producers no longer store a message twice when they resend it, atomic sends get the same protection, and Java pipelines can write one output per input however often the input is redelivered. Also fixes a broker exit during shutdown and two dashboard feed problems.',
    upgrade: 'Upgrade every broker before relying on de-duplication: a broker on an older version does not record the numbers.',
    sections: [
      {
        heading: 'Added',
        tone: 'text-cyan-400',
        entries: [
          {
            title: 'Idempotent producers in all four clients',
            body: 'Each client numbers its messages with a producer id and a sequence. The leader remembers what it has stored, so a resend after a crash, a failover or a lost acknowledgement is recognised and answered with the offset of the first copy instead of being stored again. It is on by default. A send is retried for up to a delivery timeout (30 seconds by default) before its error reaches your code. Use setIdempotent and setDeliveryTimeoutMs in Java, DisableIdempotence and DeliveryTimeout in Go, idempotent and delivery_timeout_ms in Python, and idempotent and deliveryTimeoutMs in TypeScript.',
          },
          {
            title: 'Atomic sends are de-duplicated too',
            body: 'A retried cross-topic atomic request is stored once in every topic, or in none, never twice in some of them.',
          },
          {
            title: 'sendDerived for read-process-write in the Java client',
            body: 'producer.sendDerived(topic, payload, key, sourceId, sourceOffset) numbers an output by the input it came from. If the input is delivered again and processed again, the second output is stored once. This covers what is written into DRMQ only: other side effects of your processing still happen again. See Delivery guarantees.',
          },
          {
            title: 'The record of stored sequences survives restarts',
            body: 'The leader\'s table of sequence numbers is saved with each flush checkpoint and loaded at start, so a broker restart does not make a resend look new.',
          },
        ],
      },
      {
        heading: 'Fixed',
        tone: 'text-emerald-400',
        entries: [
          {
            title: 'Stopping a broker in the middle of a write could exit the process',
            body: 'Stopping a node interrupts the thread that applies entries. If that landed in the middle of a write, the failed write was treated as a corrupt state machine and the process exited with status 1. The node now logs it and stops; the entry is applied again on the next start.',
          },
          {
            title: 'The dashboard used the wrong ports for peers',
            body: 'Peer feed ports were derived from a fixed offset. They now come from the broker\'s own configured offset, so a changed WebSocket port or a Docker port mapping is followed.',
          },
          {
            title: 'The dashboard kept retrying addresses that never connect',
            body: 'After five failed attempts it stops and marks that broker as having no feed instead of retrying forever.',
          },
        ],
      },
      {
        heading: 'Known limits of this release',
        tone: 'text-amber-400',
        entries: [
          {
            title: 'What this release does not cover',
            body: 'A producer process that restarts gets a new producer id, so a message it was still retrying when it died can be stored again. The cluster remembers the most recent sequence numbers (up to 8,192 per producer and topic), and a broker that rejoins through a snapshot install starts with none. sendDerived exists in the Java client only, and each input may produce at most one output per topic. Delivery to consumers is still at-least-once.',
          },
        ],
      },
    ],
  },
  {
    version: 'v1.3.1',
    date: '2026-12-30',
    summary: 'Dashboard accuracy fixes: live brokers no longer shown as offline, dead ones no longer shown as healthy, and restarted brokers and new leaders appear correctly.',
    upgrade: 'Upgrade the brokers and the dashboard together. A new dashboard reading an older broker cannot tell whether a broker it has no direct feed from is alive, so it shows that broker as offline.',
    sections: [
      {
        heading: 'Fixed',
        tone: 'text-emerald-400',
        entries: [
          {
            title: 'Live brokers were shown as offline, and dead ones as healthy',
            body: 'After every election the dashboard drew healthy followers as offline for a moment, while a follower that had really died kept showing as healthy and synced. The leader now reports whether each peer has answered recently, and the dashboard marks a broker offline only on that. Followers no longer report peer state they cannot know.',
          },
          {
            title: 'A restarted broker could be missing from the dashboard for good',
            body: 'If the dashboard\'s WebSocket port was still held by connections left over from the previous process, the new broker logged one error and ran without any dashboard feed, so it never showed up and never showed as leader. The port is now bound with address reuse and the bind is retried in the background.',
          },
          {
            title: 'A new leader could be missed, and silent brokers froze the view',
            body: 'The dashboard kept the last frame of a broker that had stopped talking, counted a broker twice when two addresses reached it, and could trust a stale leader. Frames older than five seconds are now dropped, each broker counts once, the leader is the one in the highest term, and a socket that delivers nothing for eight seconds is replaced. Reconnects back off up to eight seconds.',
          },
          {
            title: 'Events from different brokers overwrote each other',
            body: 'Each broker numbers its own events from 1 and the dashboard deduplicated by that number alone. Events are now keyed by the broker that reported them.',
          },
          {
            title: 'Consumption served by followers was not counted',
            body: 'Traffic figures came from the leader only, so reads served by followers were invisible. Rates, throughput, errors, connections and the history charts are now summed across brokers.',
          },
          {
            title: 'Producer and consumer counts were guesses',
            body: 'The broker estimated them from the connection count and the traffic split. It now labels each connection by the requests it sends, so followers that serve reads count their consumers correctly and Raft peers are never counted as clients.',
          },
          {
            title: 'Clusters of more than three brokers were cut off',
            body: 'The dashboard feed listed only two peers. All members are now listed and the topology spreads more than three nodes around a circle.',
          },
          {
            title: 'Rates jumped when the timer ran late',
            body: 'Per-second rates assumed exactly one second between samples. They now use the real elapsed time.',
          },
        ],
      },
      {
        heading: 'Changed',
        tone: 'text-amber-400',
        entries: [
          {
            title: 'Cheaper replication-lag figure',
            body: 'For a follower far behind, the dashboard feed no longer reads and parses thousands of Raft entries every second. A long lag is estimated from a small sample; a short one is still counted exactly.',
          },
        ],
      },
    ],
  },
  {
    version: 'v1.3.0',
    date: '2026-12-30',
    summary: 'Optional TLS and shared-token authentication for brokers and all four clients, and a producer fix. Both security options are off by default.',
    upgrade: 'Turning on a token or TLS needs every broker restarted with the same settings together: a broker that requires a token refuses peers that do not send one. The regenerated Python protocol code needs protobuf 6.32.1 or newer.',
    sections: [
      {
        heading: 'Added',
        tone: 'text-cyan-400',
        entries: [
          {
            title: 'TLS and a shared token for clients and brokers',
            body: 'New broker flags --tls-cert, --tls-key, --tls-trust-cert and --auth-token (or the DRMQ_AUTH_TOKEN environment variable). TLS encrypts the broker port, which carries client traffic and the traffic between brokers. With a token set, a connection must send it first; anything else gets an error and the connection is closed, including Raft messages from a stranger. The Java, Go, Python and TypeScript clients take TLS settings and the token, and a refused token fails at once instead of going through the retry loop. See the Security page.',
          },
          {
            title: 'The dashboard can send an admin token',
            body: 'The Topics and Consumers pages sent no credentials to the admin API, so a broker answered 401. They now send a token saved in the browser and show a field to enter it.',
          },
        ],
      },
      {
        heading: 'Fixed',
        tone: 'text-emerald-400',
        entries: [
          {
            title: 'The admin API still accepted a well-known token after --auth-token was set',
            body: 'The admin HTTP API, which can read message contents, accepted the built-in bearer token admin-secret-token unless a system property overrode it. With --auth-token set, that token is now the only one accepted. Without it the old behaviour is unchanged, so set --auth-token on any broker others can reach.',
          },
          {
            title: 'A producer could store a batch twice after a redirect to the leader',
            body: 'A batch was marked in flight before the producer had a connection. After a redirect the reconnect takes a moment, and in that gap the producer requeued the batch while the original write still went out, so the whole batch was stored twice. It now connects first. This was more likely with TLS, where the reconnect is slower.',
          },
        ],
      },
    ],
  },
  {
    version: 'v1.2.3',
    date: '2026-12-29',
    summary: 'Consumer-group commit fix. If you use consumer groups with manual commits across a leader change, upgrade.',
    sections: [
      {
        heading: 'Fixed',
        tone: 'text-emerald-400',
        entries: [
          {
            title: 'A commit from a consumer whose lease the leader never granted was applied anyway',
            body: 'After a leader change the new leader has no record of the leases the old leader handed out, and a commit from a consumer that held one was written straight to the group\'s offset. One consumer could therefore move the group past ranges other consumers were still processing, and those messages were never redelivered. In a test, a stale commit moved the group to offset 200 while another consumer\'s offsets 0 to 99 were unprocessed. Such a commit is now rejected with a LEASE_LOST error and the messages are redelivered. A commit after the lease expired, which used to return success and do nothing, now fails the same way. Repeating a commit that already took effect is still accepted.',
          },
        ],
      },
      {
        heading: 'Changed',
        tone: 'text-amber-400',
        entries: [
          {
            title: 'Commits that name a consumer are checked against its leases',
            body: 'commit() throws when the broker no longer holds the lease (message starts with LEASE_LOST); treat it as not committed. To set a group\'s offset without acknowledging messages, use the new DRMQConsumer.setCommittedOffset(topic, offset) in Java. seekByTime uses it in the Java, Go, Python and TypeScript clients. A commit() with no earlier poll is now rejected as an acknowledgement. Python and TypeScript commit() take acknowledge=False for the same purpose.',
          },
        ],
      },
    ],
  },
  {
    version: 'v1.2.2',
    date: '2026-12-28',
    summary: 'Snapshot recovery fixes. If a follower can fall far behind the leader, upgrade.',
    sections: [
      {
        heading: 'Fixed',
        tone: 'text-emerald-400',
        entries: [
          {
            title: 'An unfinished snapshot download could overwrite a follower\'s data',
            body: 'A snapshot transfer cut short by a crash, a leader change or a network error left partial files in a staging directory, and the next restart moved them over the follower\'s live segments. In a test a 66,192-byte segment became the 100-byte partial file, losing messages the follower had applied. Staged files are now activated only after the final message arrives and every file matches the expected size; anything else is discarded, including at startup.',
          },
          {
            title: 'A snapshot could never finish while the leader kept trimming its log',
            body: 'The leader could trim its log past a snapshot that was still being sent, so the follower needed another snapshot as soon as it finished, repeating indefinitely under steady writes. The leader now keeps the log from the snapshot index onward until the transfer ends.',
          },
          {
            title: 'Snapshot messages carried the wrong term',
            body: 'They carried the term of the last applied entry instead of the leader\'s current term, so right after an election a follower that already knew the new term rejected them until the first entry of the new term was applied. They now carry the current term.',
          },
        ],
      },
    ],
  },
  {
    version: 'v1.2.1',
    date: '2026-12-28',
    summary: 'Tiered storage (InfinityLog) fixes. If you archive segments to S3, upgrade.',
    sections: [
      {
        heading: 'Fixed',
        tone: 'text-emerald-400',
        entries: [
          {
            title: 'Reads at the end of the log no longer hang with tiered storage on',
            body: 'With an S3 archive configured, any read that wanted more messages than existed (a consumer at the tail, or a read of archived history) could loop forever, listing the bucket hundreds of thousands of times a second. The archive is now only consulted where data can actually be missing.',
          },
          {
            title: 'Messages are no longer skipped while a segment is uploading',
            body: 'An expired segment was removed from the local log before its upload started, so for the length of the upload a read of its offsets found nothing and skipped ahead. It now stays readable until the upload succeeds, and a failed upload leaves it in place. The message cache hid this for recent data; it showed after a restart.',
          },
          {
            title: 'An unreachable archive no longer causes skipped messages',
            body: 'If S3 could not be read, the broker treated that as "no such data" and moved to the next local segment. It now returns what it has and the consumer asks again.',
          },
        ],
      },
      {
        heading: 'Changed',
        tone: 'text-slate-300',
        entries: [
          {
            title: 'Nodes share the archive safely',
            body: 'All nodes archive to the same key. An existing object of the same size is not uploaded again, and one of a different size is never overwritten (the local copy is kept and an error is logged).',
          },
          {
            title: 'Archive reads are bounded',
            body: 'The archive listing is read once per topic instead of on every miss. Segments fetched back from the archive are capped on local disk (--s3-max-restored-segments, default 16). S3 requests time out after --s3-timeout-ms (default 120000).',
          },
          {
            title: 'Follower fetch and tiered storage',
            body: 'With InfinityLog enabled the leader returns the messages itself instead of a bare lease, so setFetchFromFollowers has no effect there. Nothing breaks.',
          },
        ],
      },
    ],
  },
  {
    version: 'v1.2.0',
    date: '2026-12-28',
    summary: 'Consumer groups scale better when several consumers poll at once, and can optionally read message bytes from followers.',
    sections: [
      {
        heading: 'Added',
        tone: 'text-emerald-400',
        entries: [
          {
            title: 'Group consumers can fetch messages from followers (opt-in)',
            body: 'DRMQConsumer.setFetchFromFollowers(true) makes the leader grant only the lease, the offset range a consumer owns, and the client reads that range from another node, falling back to the leader if that node is unreachable, behind or missing the data. The leader still decides ownership, so ordering, redelivery and exactly-once-per-lease behaviour are unchanged. Off by default; older clients and brokers keep working.',
          },
        ],
      },
      {
        heading: 'Performance',
        tone: 'text-cyan-400',
        entries: [
          {
            title: 'Group consumers no longer repeat each other\'s disk reads',
            body: 'When several consumers in one group polled at the same time, each read the same range from the log and all but one threw the result away, so adding consumers could make a group slower. Reads for fresh messages are now taken one consumer at a time, and each message is read once. Consumers that are waiting for new messages still wait together and are not queued behind one another.',
          },
          {
            title: 'Record headers are read in one call',
            body: 'Reading a message from a log segment now fetches the length and checksum together, removing a system call per message.',
          },
        ],
      },
      {
        heading: 'Changed',
        tone: 'text-slate-300',
        entries: [
          {
            title: 'A waiting consumer receives an expired range directly',
            body: 'If a lease expires or is nacked while another consumer is long-polling, that consumer now receives the redelivered range as soon as it wakes, ahead of any new messages. Each offset is still redelivered exactly once.',
          },
        ],
      },
    ],
  },
  {
    version: 'v1.1.1',
    date: '2026-12-28',
    summary: 'A producer fix and a CI gate for releases. Includes everything in v1.1.0.',
    sections: [
      {
        heading: 'Fixed',
        tone: 'text-emerald-400',
        entries: [
          {
            title: 'Producer no longer drops messages when its queue is full',
            body: 'When the sender thread handed unsent messages back to a full accumulator, they were silently discarded and their CompletableFuture never completed, so a caller waiting on get() hung forever. They are now kept in a sender-local carry-over queue, in order.',
          },
        ],
      },
      {
        heading: 'Build and release',
        tone: 'text-slate-300',
        entries: [
          {
            title: 'Tests run on every push and pull request',
            body: 'A new CI workflow runs the unit tests for every module, then the integration tests (timing-sensitive benchmark classes excluded).',
          },
          {
            title: 'Image publishing waits for the unit tests',
            body: 'A version tag only builds and publishes the broker and dashboard images if the unit tests pass. Integration tests run on pushes to main and do not gate tags.',
          },
        ],
      },
    ],
  },
  {
    version: 'v1.1.0',
    date: '2026-12-28',
    summary: 'A reliability release: Raft hardening, checksummed storage, consumer-group fixes, and a durable flush checkpoint that fixes data loss on restart.',
    upgrade:
      'Upgrade every node in the cluster together. This release adds a leader no-op log entry type and a checksummed record format that older brokers cannot read. Downgrading after new-format records have been written is not supported.',
    sections: [
      {
        heading: 'Breaking changes',
        tone: 'text-rose-400',
        entries: [
          {
            title: 'commit() and nack() throw when the broker rejects the request',
            body: 'Previously a rejected explicit commit or nack was swallowed and looked like success. They now throw an IOException. NOT_LEADER is still retried transparently. Auto-commit inside poll() stays best effort and does not throw.',
          },
          {
            title: 'Topic names are validated',
            body: 'Topic names must match [A-Za-z0-9._-]+ and be at most 200 characters. The names ".", "..", "raft", "__consumer_offsets", and any name ending in ".old", ".snapshot-tmp" or ".snapshot-activate" are reserved. Consume, nack, commit and fetch-offset requests are rejected for invalid names, not just produce requests.',
          },
        ],
      },
      {
        heading: 'Fixed: data safety',
        tone: 'text-emerald-400',
        entries: [
          {
            title: 'Messages lost on restart after log compaction',
            body: 'Recovery truncated the newest message and rolled lastApplied back, while compaction ignored how far the message store had actually persisted. A message followed by enough offset commits and a compaction could be lost on restart, leaving the node stuck. The broker now writes a durable flush checkpoint (.flush-checkpoint) and only compacts the Raft log up to it.',
          },
          {
            title: 'Offsets file is fsynced',
            body: 'The consumer-offset file is flushed to disk before the atomic rename, so a power loss cannot leave an empty or stale file.',
          },
          {
            title: 'Invalid committed entries no longer kill the node',
            body: 'A committed entry that fails validation is rejected deterministically on every node (logged and skipped) instead of calling System.exit.',
          },
          {
            title: 'Atomic batches are validated up front and recoverable',
            body: 'A cross-topic batch is validated before any segment is written. It records .atomic-pending-<index> before the first write and .atomic-done-<index> after the last, so recovery can tell a partial batch from a finished one.',
          },
        ],
      },
      {
        heading: 'Fixed: Raft',
        tone: 'text-emerald-400',
        entries: [
          { title: 'New leaders append a no-op entry', body: 'A leader commits a no-op in its own term, so entries from earlier terms can be committed safely.' },
          { title: 'Checksummed log', body: 'Raft log records carry a CRC32C. Older records without one are still readable.' },
          { title: 'Safer elections and term handling', body: 'votedFor and term stay monotonic during stepDown, late pre-vote grants are ignored after hearing from a leader, and the term at the compaction boundary is remembered.' },
          { title: 'Replication and apply path', body: 'Heartbeat replies are processed, follower commitIndex never moves backwards, persistent-state writes are serialized, stale snapshots are dropped, and the log appender no longer blocks while holding the node lock.' },
          { title: 'Snapshots', body: 'Snapshots install on the apply thread, and chunk paths that escape the staging directory are rejected.' },
          { title: 'Log truncation', body: 'Truncation is safe against concurrent readers and compaction.' },
        ],
      },
      {
        heading: 'Fixed: consumer groups',
        tone: 'text-emerald-400',
        entries: [
          { title: 'Lease acquire race', body: 'Two consumers can no longer be handed overlapping ranges.' },
          { title: 'Partial commits', body: 'Committing part of a lease keeps the uncommitted remainder leased. A commit offset beyond the lease is clamped to it.' },
          { title: 'Redelivery', body: 'Expired leases are redelivered from a queue before fresh messages, and the dispatch offset only moves forward. This removes duplicate deliveries caused by rewinding it.' },
          { title: 'NACK ownership', body: 'A NACK is honored only for offsets inside the calling consumer\'s own lease.' },
          { title: 'Failover', body: 'When a node becomes leader in a new term, group state is rebuilt from the replicated committed offset.' },
          { title: 'Reaper and DLQ', body: 'The lease reaper survives unexpected errors. A poison message that cannot be read for DLQ routing is skipped instead of blocking the group. Group names are sanitized when building the DLQ topic name (characters outside [A-Za-z0-9._-] become "_").' },
        ],
      },
      {
        heading: 'Storage',
        tone: 'text-cyan-400',
        entries: [
          { title: 'Checksummed segments', body: 'Message records in .log segments carry a CRC32C, so corruption is detected on read. Legacy records are still readable.' },
          { title: 'Sparse index by byte distance', body: 'The in-memory index adds an entry roughly every 64 KiB of log, instead of every 1000 offsets, so seek cost no longer depends on message size.' },
          { title: 'Larger internal record cap', body: 'Internal record limits rose to 32 MiB, above the 10 MiB client payload limit, so the largest allowed payload with its headers is never refused by the store.' },
          { title: 'Long polling', body: 'waitForMessages no longer misses a wake-up that arrives between its first read and the wait. Retention cleanup restores a segment if archiving it fails.' },
        ],
      },
    ],
  },
];

export const KNOWN_LIMITATIONS = [
  'Delivery to consumers is at-least-once. De-duplication covers producer retries and, with sendDerived, outputs written into DRMQ, not other side effects of your processing.',
  'Consumer-group lease and redelivery state lives in memory. After a leader change, uncommitted messages are redelivered (at-least-once), so consumers must be idempotent.',
  'After a crash, up to about one second of the most recent entries is replayed from the Raft log. Applying them again is safe.',
  'Single MESSAGE entries are not forced to disk individually, even with --log-segment-fsync=true. The flush checkpoint covers them.',
  'A cross-topic batch written by a release before v1.1.0 that was interrupted by a crash cannot be detected as partial.',
];

/** "Fixed: Raft" and "Fixed: data safety" are both filed under "Fixed" for filtering. */
export function sectionKind(heading: string): string {
  return heading.split(':')[0].trim();
}

export function releasePath(version: string): string {
  return `/docs/changelog/${version}`;
}
