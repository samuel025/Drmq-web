type Entry = { title: string; body: string };

type Release = {
  version: string;
  date: string;
  summary: string;
  upgrade?: string;
  sections: { heading: string; tone: string; entries: Entry[] }[];
};

const RELEASES: Release[] = [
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

const KNOWN_LIMITATIONS = [
  'Consumer-group lease and redelivery state lives in memory. After a leader change, uncommitted messages are redelivered (at-least-once), so consumers must be idempotent.',
  'After a crash, up to about one second of the most recent entries is replayed from the Raft log. Applying them again is safe.',
  'Single MESSAGE entries are not forced to disk individually, even with --log-segment-fsync=true. The flush checkpoint covers them.',
  'A cross-topic batch written by a release before v1.1.0 that was interrupted by a crash cannot be detected as partial.',
];

export function Changelog() {
  return (
    <div>
      <div className="inline-block text-xs font-mono tracking-widest text-cyan-500 border border-cyan-500/30 bg-cyan-500/10 rounded px-3 py-1 mb-4">RELEASES</div>
      <h1 className="text-4xl font-bold text-white mb-6">Changelog</h1>
      <p className="text-lg text-slate-300 mb-8 leading-relaxed">
        What changed in each DRMQ release. Releases are tagged on GitHub and published as broker and dashboard container images.
      </p>

      {RELEASES.map((release) => (
        <section key={release.version} className="mb-14">
          <div className="flex flex-wrap items-baseline gap-3 mb-2 border-b border-slate-700/50 pb-3">
            <h2 className="text-2xl font-semibold text-slate-100">{release.version}</h2>
            <span className="text-sm text-slate-500">{release.date}</span>
          </div>
          <p className="text-slate-300 mb-4 leading-relaxed">{release.summary}</p>

          {release.upgrade && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4 mb-6">
              <p className="text-sm text-amber-200/80 leading-relaxed">
                <strong>Upgrade note:</strong> {release.upgrade}
              </p>
            </div>
          )}

          {release.sections.map((section) => (
            <div key={section.heading} className="mb-6">
              <h3 className={`text-sm font-bold uppercase tracking-wider mb-3 ${section.tone}`}>{section.heading}</h3>
              <ul className="space-y-3">
                {section.entries.map((entry) => (
                  <li key={entry.title} className="bg-slate-800/40 border border-slate-700/50 rounded-lg p-4">
                    <div className="font-semibold text-slate-200 mb-1">{entry.title}</div>
                    <p className="text-sm text-slate-400 leading-relaxed">{entry.body}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}

      <h2 className="text-2xl font-semibold text-slate-100 mt-10 mb-4">Known limitations</h2>
      <ul className="list-disc list-inside text-slate-300 space-y-2 mb-8 ml-2">
        {KNOWN_LIMITATIONS.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
