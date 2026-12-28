export function Storage() {
  return (
    <div>
      <h1 className="text-3xl md:text-4xl font-bold text-white mb-6">Storage Engine</h1>
      
      <p className="text-base md:text-lg text-slate-300 mb-8 leading-relaxed">
        Once a message is committed by the Raft consensus layer, it is handed off to the{' '}
        <code>MessageStore</code>. The storage layer uses a segmented, append-only log design 
        optimized for high-throughput sequential writes and efficient sequential reads.
      </p>

      <h2 className="text-xl md:text-2xl font-semibold text-slate-100 mb-4 mt-10">Log Segments and Sparse Indexing</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">
        Messages for a topic are stored in a dedicated directory (e.g., <code>./data/store/topics/orders/</code>).
        Instead of writing to a single infinitely growing file, the log is split into segments of
        up to <code>100 MB</code>.
      </p>

      <ul className="list-disc list-inside text-slate-300 space-y-3 my-6 pl-4">
        <li>
          <strong>Data File (<code>00000000000000000000.log</code>):</strong> Contains the serialized
          messages. Each record is a length prefix, a <strong>CRC32C checksum</strong>, and the payload.
          A record that fails its checksum is reported as corrupt instead of being parsed as a message.
          Segments written by older releases (no checksum) are still readable.
        </li>
      </ul>

      <p className="text-slate-300 mb-8 leading-relaxed">
        To achieve <code>O(1)</code> random access for consumers, DRMQ builds a 
        <strong> sparse index in memory</strong> (<code>ConcurrentSkipListMap</code>) 
        during broker startup. There are no on-disk <code>.idx</code> files. 
        When a consumer requests a specific offset, the broker binary-searches the in-memory index to find the 
        nearest byte boundary before performing a short linear scan on disk.
      </p>
      <p className="text-slate-300 mb-8 leading-relaxed">
        The index adds an entry about every <code>64 KiB</code> of log (plus one at the start of each segment),
        so the length of the final scan is bounded by bytes rather than by message count. This keeps seeks
        fast whether messages are 100 bytes or several megabytes.
      </p>

      <h2 className="text-xl md:text-2xl font-semibold text-slate-100 mb-4 mt-10">Durability and the Flush Checkpoint</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">
        By default (<code>--log-segment-fsync=false</code>) message writes go to the OS page cache and are
        flushed in the background. To make that safe, the broker periodically (about once per second) fsyncs
        the segments and the consumer offsets, then records the highest Raft index that is now durable in
        <code>&lt;dataDir&gt;/.flush-checkpoint</code>.
      </p>
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-lg p-5 mb-8">
        <ul className="list-disc list-inside text-slate-300 text-sm leading-relaxed space-y-2">
          <li><strong>Compaction is bounded by the checkpoint.</strong> The Raft log is never trimmed past an entry whose effects are not yet durable in the message store.</li>
          <li><strong>Restart replays the tail.</strong> On startup the broker discards segment records past the checkpoint and re-applies those entries from the Raft log. After a crash, up to about one second of recent entries is replayed.</li>
          <li><strong>Snapshots checkpoint too.</strong> Installing a snapshot, and a clean shutdown, both write a checkpoint.</li>
        </ul>
      </div>

      <h2 className="text-xl md:text-2xl font-semibold text-slate-100 mb-4 mt-10">Compaction Candidate Files</h2>
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-lg p-5 mb-10">
        <p className="text-slate-300 text-sm leading-relaxed">
          Because of the segmented design, older completed segments (e.g., <code>00000000.log</code>) become immutable. 
          When topic retention policies run, DRMQ can simply delete the oldest files instantly, without 
          needing to parse or rewrite active data.
        </p>
      </div>

      <h2 className="text-xl md:text-2xl font-semibold text-slate-100 mb-4 mt-10">InfinityLog (Tiered Storage)</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">
        DRMQ features an advanced Tiered Storage architecture called <strong>InfinityLog</strong>. 
        To decouple compute from storage and enable infinite data retention, DRMQ can automatically archive older, inactive log segments 
        to an S3-compatible object store (like Amazon S3 or MinIO). 
      </p>
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-lg p-5 mb-10">
        <p className="text-slate-300 text-sm leading-relaxed mb-4">
          When a consumer requests a historical offset or seeks by a specific timestamp that is no longer present on the broker's local disk, 
          the <code>InfinityLogResolver</code> transparently pauses the consumer, downloads the required segments from the cloud, and resumes consumption. 
        </p>
        <p className="text-slate-300 text-sm leading-relaxed">
          The resolution layer is heavily fortified against "thundering herds". If hundreds of consumers request the same missing historical offset simultaneously, 
          strict atomic locks and `.tmp` file moves guarantee that the segment is downloaded exactly once, preventing network saturation and local disk corruption.
        </p>
      </div>

      <h2 className="text-xl md:text-2xl font-semibold text-slate-100 mb-4 mt-10">Follower Reads (Single Mode Only)</h2>
      <p className="text-slate-300 mb-4 leading-relaxed">
        While the Raft Leader must handle 100% of the write traffic, DRMQ allows <strong>Single Mode</strong> consumers to completely bypass the leader for read operations. This dramatically increases the overall read-throughput of your cluster.
      </p>
      <div className="bg-cyan-900/10 border border-cyan-800/30 rounded-lg p-5">
        <p className="text-cyan-200/80 text-sm leading-relaxed mb-4">
          Because the <code>MessageStore</code> is asynchronously replicated by Raft across all nodes, any Follower node can serve a raw, uncoordinated <code>ConsumeRequest</code> using its local, replicated copy of the MessageStore. This means a 5-node cluster has 5x the read capacity of a 1-node cluster for Single Mode replay or analytics workloads.
        </p>
        <p className="text-cyan-200/80 text-sm leading-relaxed font-semibold">
          Note: Follower Reads are intentionally disabled for Group Mode!
        </p>
        <p className="text-cyan-200/80 text-sm leading-relaxed mt-2">
          If Group Mode consumers were allowed to fetch from followers, two different followers could independently grant leases for the exact same message to two different consumers, completely destroying ordering and exactly-once delivery semantics. To prevent this, if a Group Mode consumer attempts to poll a follower, the follower rejects the request with a <code>NOT_LEADER</code> payload, and the client automatically redirects to the current Leader.
        </p>
      </div>

    </div>
  );
}
